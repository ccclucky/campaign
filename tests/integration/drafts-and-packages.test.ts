import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { createTestDb, type TestDbContext } from "@/db/test-db";
import { adDrafts, regionGroups } from "@/db/schema";
import { createDefaultDraftPayload } from "@/contracts/ad-creator";
import { SESSION_COOKIE_NAME } from "@/lib/auth";
import { POST as loginPost } from "@/app/api/auth/login/route";
import {
  GET as activeDraftGet,
  PUT as activeDraftPut,
} from "@/app/api/drafts/active/route";
import { POST as resetDraftPost } from "@/app/api/drafts/reset/route";
import {
  GET as regionPkgGet,
  POST as regionPkgPost,
} from "@/app/api/packages/regions/route";
import {
  GET as targetingPkgGet,
  POST as targetingPkgPost,
} from "@/app/api/packages/targetings/route";
import {
  GET as creativePkgGet,
  POST as creativePkgPost,
} from "@/app/api/packages/creatives/route";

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

describe("工单 03：活跃草稿乐观锁、单活跃草稿唯一约束与常用包副本隔离", () => {
  let ctx: TestDbContext;

  beforeEach(async () => {
    process.env.AUTH_SECRET = "test-auth-secret-key-at-least-32-chars-long";
    ctx = await createTestDb();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it("活跃草稿版本乐观锁：正常保存自增 version，过期 version 返回 409 且不覆盖最新内容", async () => {
    const loginRes = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "draft_owner", password: "password123" },
      })
    );
    const cookie = extractSessionCookie(loginRes);

    // 首次保存 -> version 1
    const payloadV1 = createDefaultDraftPayload();
    payloadV1.campaign.nameTemplate = "首版系列名_{序号}";
    const put1 = await activeDraftPut(
      makeRequest("http://localhost/api/drafts/active", {
        method: "PUT",
        cookie,
        body: { version: null, payload: payloadV1 },
      })
    );
    expect(put1.status).toBe(201);
    const d1 = await put1.json();
    expect(d1.draft.version).toBe(1);

    // 携带正确 version=1 更新 -> version 2
    const payloadV2 = createDefaultDraftPayload();
    payloadV2.campaign.nameTemplate = "第二版系列名_{序号}";
    const put2 = await activeDraftPut(
      makeRequest("http://localhost/api/drafts/active", {
        method: "PUT",
        cookie,
        body: { version: 1, payload: payloadV2 },
      })
    );
    expect(put2.status).toBe(200);
    const d2 = await put2.json();
    expect(d2.draft.version).toBe(2);

    // 过期 version=1 再次写入 -> 409 Conflict，且数据库保留第二版内容
    const stalePayload = createDefaultDraftPayload();
    stalePayload.campaign.nameTemplate = "脏数据不应覆盖";
    const putStale = await activeDraftPut(
      makeRequest("http://localhost/api/drafts/active", {
        method: "PUT",
        cookie,
        body: { version: 1, payload: stalePayload },
      })
    );
    expect(putStale.status).toBe(409);
    const staleData = await putStale.json();
    expect(staleData.error.code).toBe("DRAFT_VERSION_CONFLICT");
    expect(staleData.error.details.latestDraft.version).toBe(2);

    const getRes = await activeDraftGet(
      makeRequest("http://localhost/api/drafts/active", { cookie })
    );
    const current = await getRes.json();
    expect(current.draft.version).toBe(2);
    expect(current.draft.payload.campaign.nameTemplate).toBe(
      "第二版系列名_{序号}"
    );

    // 重置草稿后恢复默认配置并递增版本号
    const resetRes = await resetDraftPost(
      makeRequest("http://localhost/api/drafts/reset", {
        method: "POST",
        cookie,
      })
    );
    expect(resetRes.status).toBe(200);
    const resetData = await resetRes.json();
    expect(resetData.draft.version).toBe(3);
    expect(resetData.draft.payload.campaign.nameTemplate).toBe(
      "{推广目标}_{日期}_{序号}"
    );
  });

  it("PostgreSQL 部分唯一索引强制单登录用户至多 1 条 is_active=true 活跃草稿", async () => {
    const loginRes = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "unique_idx_user", password: "password123" },
      })
    );
    const { user } = await loginRes.json();
    const payload = createDefaultDraftPayload();

    await ctx.db.insert(adDrafts).values({
      userId: user.id,
      name: "活跃草稿1",
      isActive: true,
      payload,
      version: 1,
    });

    // 允许写入非活跃模板草稿
    await ctx.db.insert(adDrafts).values({
      userId: user.id,
      name: "模版草稿",
      isActive: false,
      isTemplate: true,
      payload,
      version: 1,
    });

    // 尝试插入第二条 is_active=true 活跃草稿必须被数据库部分唯一索引拒绝
    await expect(
      ctx.db.insert(adDrafts).values({
        userId: user.id,
        name: "非法重复活跃草稿",
        isActive: true,
        payload,
        version: 1,
      })
    ).rejects.toThrow();
  });

  it("三类常用包按用户严格隔离，且导入草稿页签后修改草稿绝不反向污染常用包原包（Copy-on-Load）", async () => {
    const loginA = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "pkg_user_a", password: "password123" },
      })
    );
    const cookieA = extractSessionCookie(loginA);

    const loginB = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "pkg_user_b", password: "password123" },
      })
    );
    const cookieB = extractSessionCookie(loginB);

    // 用户 A 保存三类常用包
    const rPost = await regionPkgPost(
      makeRequest("http://localhost/api/packages/regions", {
        method: "POST",
        cookie: cookieA,
        body: {
          name: "原版北美包",
          countries: ["美国 (US)", "加拿大 (CA)"],
          languages: ["英语"],
        },
      })
    );
    expect(rPost.status).toBe(201);
    const { item: savedRegionPkg } = await rPost.json();

    const tPost = await targetingPkgPost(
      makeRequest("http://localhost/api/packages/targetings", {
        method: "POST",
        cookie: cookieA,
        body: {
          name: "原版美妆定向",
          gender: "female",
          ages: ["18-24"],
          os: "ios",
          spendingPower: "high",
          interests: ["美妆与个人护理"],
        },
      })
    );
    expect(tPost.status).toBe(201);

    const cPost = await creativePkgPost(
      makeRequest("http://localhost/api/packages/creatives", {
        method: "POST",
        cookie: cookieA,
        body: {
          name: "原版开箱创意",
          assetIds: ["asset_v_916_unbox"],
          adTexts: ["原版文案"],
          landingPageType: "web",
          landingPageUrl: "https://shop.novaglow.test/products/serum",
          cta: "立即购买",
        },
      })
    );
    expect(cPost.status).toBe(201);

    // 用户 B 查询三类常用包均为空（跨用户隔离）
    const [rB, tB, cB] = await Promise.all([
      regionPkgGet(
        makeRequest("http://localhost/api/packages/regions", { cookie: cookieB })
      ),
      targetingPkgGet(
        makeRequest("http://localhost/api/packages/targetings", {
          cookie: cookieB,
        })
      ),
      creativePkgGet(
        makeRequest("http://localhost/api/packages/creatives", {
          cookie: cookieB,
        })
      ),
    ]);
    expect((await rB.json()).items).toHaveLength(0);
    expect((await tB.json()).items).toHaveLength(0);
    expect((await cB.json()).items).toHaveLength(0);

    // 模拟 Copy-on-Load：导入到活跃草稿并修改国家为英国，再保存活跃草稿
    const draftPayload = createDefaultDraftPayload();
    draftPayload.regions[0] = {
      id: "reg_copy_1",
      name: "草稿修改后的英国区",
      mode: "include",
      countries: ["英国 (GB)"],
      languages: ["英语"],
      tags: [],
      sourcePackageId: savedRegionPkg.id,
    };

    const putRes = await activeDraftPut(
      makeRequest("http://localhost/api/drafts/active", {
        method: "PUT",
        cookie: cookieA,
        body: { version: null, payload: draftPayload },
      })
    );
    expect(putRes.status).toBe(201);

    // 校验常用包库原包完全未受草稿修改影响
    const [origPkg] = await ctx.db
      .select()
      .from(regionGroups)
      .where(eq(regionGroups.id, savedRegionPkg.id));
    expect(origPkg.name).toBe("原版北美包");
    expect(origPkg.countries).toEqual(["美国 (US)", "加拿大 (CA)"]);
  });
});
