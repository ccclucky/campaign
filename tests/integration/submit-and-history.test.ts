import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { createTestDb, type TestDbContext } from "@/db/test-db";
import {
  adGroups,
  ads,
  adTasks,
  campaigns,
  platformDeployments,
  users,
} from "@/db/schema";
import {
  createDefaultDraftPayload,
  createDemoDraftPayload,
} from "@/contracts/ad-creator";
import { SESSION_COOKIE_NAME } from "@/lib/auth";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as submitTaskPost } from "@/app/api/tasks/submit/route";
import { GET as listTasksGet } from "@/app/api/tasks/route";
import { GET as taskDetailGet } from "@/app/api/tasks/[id]/route";
import { GET as workspaceInitGet } from "@/app/api/workspace/init/route";

function extractSessionCookie(response: Response): string {
  const setCookie = response.headers.get("set-cookie");
  if (!setCookie) throw new Error("Expected set-cookie header");
  const match = setCookie.match(new RegExp(`${SESSION_COOKIE_NAME}=([^;]+)`));
  if (!match) throw new Error("Session cookie not found");
  return `${SESSION_COOKIE_NAME}=${match[1]}`;
}

function makeRequest(
  url: string,
  options?: { method?: string; body?: unknown; cookie?: string }
): NextRequest {
  const headers = new Headers();
  if (options?.body !== undefined) {
    headers.set("content-type", "application/json");
  }
  if (options?.cookie) {
    headers.set("cookie", options.cookie);
  }
  return new NextRequest(url, {
    method: options?.method ?? "GET",
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

describe("测试接缝 2：批量提交交互式事务、配额边界回滚、幂等防重与 Append 精确回显", () => {
  let ctx: TestDbContext;

  beforeEach(async () => {
    process.env.AUTH_SECRET = "test-auth-secret-key-at-least-32-chars-long";
    ctx = await createTestDb();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it("月度配额临界值：刚好 300 通过，第 301 条返回 422 且五表原子回滚零脏数据", async () => {
    const loginRes = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "quota_tester", password: "password123" },
      })
    );
    const { user } = await loginRes.json();
    const cookie = extractSessionCookie(loginRes);

    // 构造 15 地区 × 10 定向 = 150 广告组，TikTok + Meta 双渠道 => 150 × 2 = 300 精确踩线
    const payload300 = createDefaultDraftPayload();
    payload300.basic.platforms = ["tiktok", "meta"];
    payload300.regions = Array.from({ length: 15 }, (_, i) => ({
      ...payload300.regions[0],
      id: `reg_${i}`,
      name: `地区${i + 1}`,
    }));
    payload300.targetings = Array.from({ length: 10 }, (_, i) => ({
      ...payload300.targetings[0],
      id: `tgt_${i}`,
      name: `定向${i + 1}`,
    }));

    const okRes = await submitTaskPost(
      makeRequest("http://localhost/api/tasks/submit", {
        method: "POST",
        cookie,
        body: {
          clientRequestId: "req-exact-300",
          payload: payload300,
          excludedAdGroupKeys: [],
        },
      })
    );
    expect(okRes.status).toBe(201);
    const okData = await okRes.json();
    expect(okData.quota.used).toBe(300);
    expect(okData.quota.remaining).toBe(0);

    // 再次尝试提交 1 条（总计 301 > 300）必须返回 422 且所有 5 表记录数不变
    const payload1 = createDefaultDraftPayload();
    payload1.basic.platforms = ["tiktok"];
    const failRes = await submitTaskPost(
      makeRequest("http://localhost/api/tasks/submit", {
        method: "POST",
        cookie,
        body: {
          clientRequestId: "req-exceed-301",
          payload: payload1,
          excludedAdGroupKeys: [],
        },
      })
    );
    expect(failRes.status).toBe(422);
    const failData = await failRes.json();
    expect(failData.error.code).toBe("MONTHLY_QUOTA_EXCEEDED");

    const tasksAfter = await ctx.db
      .select()
      .from(adTasks)
      .where(eq(adTasks.userId, user.id));
    const campaignsAfter = await ctx.db
      .select()
      .from(campaigns)
      .where(eq(campaigns.userId, user.id));
    const adGroupsAfter = await ctx.db
      .select()
      .from(adGroups)
      .where(eq(adGroups.userId, user.id));
    const adsAfter = await ctx.db
      .select()
      .from(ads)
      .where(eq(ads.userId, user.id));
    const depsAfter = await ctx.db
      .select()
      .from(platformDeployments)
      .where(eq(platformDeployments.userId, user.id));

    expect(tasksAfter).toHaveLength(1);
    expect(campaignsAfter).toHaveLength(1);
    expect(adGroupsAfter).toHaveLength(150);
    expect(adsAfter).toHaveLength(150);
    expect(depsAfter).toHaveLength(300);
  });

  it("存在未剔除的 error 适配校验卡片返回 422；剔除后可正常提交", async () => {
    const loginRes = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "adapter_err_user", password: "password123" },
      })
    );
    const cookie = extractSessionCookie(loginRes);

    // 2 个创意组，其中第 2 个创意组缺少素材（触发 error），第 1 个正常
    const payload = createDefaultDraftPayload();
    payload.creatives = [
      payload.creatives[0],
      {
        ...payload.creatives[0],
        id: "cre_broken",
        name: "无素材错误创意",
        assetIds: [],
      },
    ];

    const blockedRes = await submitTaskPost(
      makeRequest("http://localhost/api/tasks/submit", {
        method: "POST",
        cookie,
        body: {
          clientRequestId: "req-has-error",
          payload,
          excludedAdGroupKeys: [],
        },
      })
    );
    expect(blockedRes.status).toBe(422);
    const blockedData = await blockedRes.json();
    expect(blockedData.error.code).toBe("ADAPTER_VALIDATION_ERROR");

    // 剔除第 2 个广告组卡片（cmp_01__ag_02）后提交成功
    const okRes = await submitTaskPost(
      makeRequest("http://localhost/api/tasks/submit", {
        method: "POST",
        cookie,
        body: {
          clientRequestId: "req-after-exclude",
          payload,
          excludedAdGroupKeys: ["cmp_01__ag_02"],
        },
      })
    );
    expect(okRes.status).toBe(201);
    const okData = await okRes.json();
    expect(okData.task.adGroupsCount).toBe(1);
  });

  it("相同 clientRequestId 重复提交保持幂等，不重复落库与扣减配额", async () => {
    const loginRes = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "idempotent_user", password: "password123" },
      })
    );
    const { user } = await loginRes.json();
    const cookie = extractSessionCookie(loginRes);

    const payload = createDemoDraftPayload(); // 8 adGroups * 2 platforms = 16 quota
    const first = await submitTaskPost(
      makeRequest("http://localhost/api/tasks/submit", {
        method: "POST",
        cookie,
        body: {
          clientRequestId: "req-idem-001",
          payload,
          excludedAdGroupKeys: [],
        },
      })
    );
    expect(first.status).toBe(201);
    const d1 = await first.json();
    expect(d1.idempotentReplay).toBe(false);
    expect(d1.quota.used).toBe(16);

    // 重复提交相同 clientRequestId
    const second = await submitTaskPost(
      makeRequest("http://localhost/api/tasks/submit", {
        method: "POST",
        cookie,
        body: {
          clientRequestId: "req-idem-001",
          payload,
          excludedAdGroupKeys: [],
        },
      })
    );
    expect(second.status).toBe(200);
    const d2 = await second.json();
    expect(d2.idempotentReplay).toBe(true);
    expect(d2.task.id).toBe(d1.task.id);
    expect(d2.quota.used).toBe(16);

    const allTasks = await ctx.db
      .select()
      .from(adTasks)
      .where(eq(adTasks.userId, user.id));
    expect(allTasks).toHaveLength(1);
  });

  it("Append 模式挂接既有 campaign_id，历史任务详情按 task_id 仅返回本次新增广告组且跨用户隔离", async () => {
    const loginA = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "append_owner", password: "password123" },
      })
    );
    const cookieA = extractSessionCookie(loginA);

    const loginB = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "other_user_b", password: "password123" },
      })
    );
    const cookieB = extractSessionCookie(loginB);

    // 1. 先创建初始推广系列（1 个广告组）
    const createPayload = createDefaultDraftPayload();
    const res1 = await submitTaskPost(
      makeRequest("http://localhost/api/tasks/submit", {
        method: "POST",
        cookie: cookieA,
        body: {
          clientRequestId: "req-create-1",
          payload: createPayload,
          excludedAdGroupKeys: [],
        },
      })
    );
    expect(res1.status).toBe(201);
    const task1 = (await res1.json()).task;

    // 通过 workspace/init 拉取已有推广系列列表
    const initRes = await workspaceInitGet(
      makeRequest("http://localhost/api/workspace/init", { cookie: cookieA })
    );
    const initData = await initRes.json();
    expect(initData.existingCampaigns).toHaveLength(1);
    const existingCmp = initData.existingCampaigns[0];

    // 2. Append 模式向该既有推广系列追加 2 个新广告组
    const appendPayload = createDefaultDraftPayload();
    appendPayload.entry = {
      mode: "append",
      targetCampaignId: existingCmp.id,
      targetCampaignSnapshot: existingCmp,
      campaignType: existingCmp.campaignType,
    };
    appendPayload.regions = [
      appendPayload.regions[0],
      {
        id: "reg_append_2",
        name: "追加日本区",
        mode: "include",
        countries: ["日本 (JP)"],
        languages: ["日语"],
        tags: [],
        sourcePackageId: null,
      },
    ];

    const res2 = await submitTaskPost(
      makeRequest("http://localhost/api/tasks/submit", {
        method: "POST",
        cookie: cookieA,
        body: {
          clientRequestId: "req-append-2",
          payload: appendPayload,
          excludedAdGroupKeys: [],
        },
      })
    );
    expect(res2.status).toBe(201);
    const task2 = (await res2.json()).task;
    expect(task2.mode).toBe("append");
    expect(task2.targetCampaignId).toBe(existingCmp.id);

    // 历史任务列表应有 2 条
    const listRes = await listTasksGet(
      makeRequest("http://localhost/api/tasks", { cookie: cookieA })
    );
    const listData = await listRes.json();
    expect(listData.tasks).toHaveLength(2);

    // 查看 task2 详情：应精确只返回本次追加的 2 个广告组，绝不混入 task1 的历史广告组
    const detail2Res = await taskDetailGet(
      makeRequest(`http://localhost/api/tasks/${task2.id}`, {
        cookie: cookieA,
      }),
      { params: Promise.resolve({ id: task2.id }) }
    );
    expect(detail2Res.status).toBe(200);
    const detail2 = await detail2Res.json();
    expect(detail2.adGroups).toHaveLength(2);
    expect(detail2.campaigns).toHaveLength(1);
    expect(detail2.campaigns[0].id).toBe(existingCmp.id);

    // 查看 task1 详情：依然只包含最初的 1 个广告组
    const detail1Res = await taskDetailGet(
      makeRequest(`http://localhost/api/tasks/${task1.id}`, {
        cookie: cookieA,
      }),
      { params: Promise.resolve({ id: task1.id }) }
    );
    const detail1 = await detail1Res.json();
    expect(detail1.adGroups).toHaveLength(1);

    // 用户 B 越权查看用户 A 的任务详情返回 404
    const forbiddenRes = await taskDetailGet(
      makeRequest(`http://localhost/api/tasks/${task2.id}`, {
        cookie: cookieB,
      }),
      { params: Promise.resolve({ id: task2.id }) }
    );
    expect(forbiddenRes.status).toBe(404);

    // 校验数据库中 users 表依然健在（行锁无异常）
    const [uRow] = await ctx.db
      .select()
      .from(users)
      .where(eq(users.username, "append_owner"));
    expect(uRow.monthlyQuota).toBe(300);
  });
});
