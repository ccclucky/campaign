import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { createTestDb, type TestDbContext } from "@/db/test-db";
import { mediaAssets } from "@/db/schema";
import { SESSION_COOKIE_NAME } from "@/lib/auth";
import { GET as healthGet } from "@/app/api/health/route";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { POST as guestPost } from "@/app/api/auth/guest/route";
import { POST as logoutPost } from "@/app/api/auth/logout/route";
import { GET as meGet } from "@/app/api/auth/me/route";
import { POST as onboardingPost } from "@/app/api/onboarding/route";
import { GET as workspaceInitGet } from "@/app/api/workspace/init/route";
import { GET as mediaGet } from "@/app/api/media/route";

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

describe("工单 01：工程底座、轻量鉴权隔离、全局主数据与冷启动引导", () => {
  let ctx: TestDbContext;

  beforeEach(async () => {
    process.env.AUTH_SECRET = "test-auth-secret-key-at-least-32-chars-long";
    delete process.env.BLOB_READ_WRITE_TOKEN;
    ctx = await createTestDb();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it("健康检查接口返回数据库连通与对象存储降级状态", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.status).toBe("ok");
    expect(data.database.connected).toBe(true);
    expect(data.blob.configured).toBe(false);
    expect(data.blob.mode).toBe("preset_assets_only");
  });

  it("新用户名自动创建登录用户（onboardingCompleted=false）并签发 HttpOnly Cookie", async () => {
    const loginRes = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "  alice_buyer  ", password: "password123" },
      })
    );
    expect(loginRes.status).toBe(201);
    const loginData = await loginRes.json();
    expect(loginData.isNewUser).toBe(true);
    expect(loginData.user.username).toBe("alice_buyer");
    expect(loginData.user.monthlyQuota).toBe(300);
    expect(loginData.user.onboardingCompleted).toBe(false);

    const setCookieHeader = loginRes.headers.get("set-cookie") ?? "";
    expect(setCookieHeader).toContain("HttpOnly");
    expect(setCookieHeader.toLowerCase()).toContain("samesite=lax");

    const cookie = extractSessionCookie(loginRes);
    const meRes = await meGet(
      makeRequest("http://localhost/api/auth/me", { cookie })
    );
    expect(meRes.status).toBe(200);
    const meData = await meRes.json();
    expect(meData.user.username).toBe("alice_buyer");
  });

  it("已有用户名校验正确密码成功、错误密码返回 401、短密码返回 422", async () => {
    // 短密码返回 422
    const shortRes = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "bob_buyer", password: "123" },
      })
    );
    expect(shortRes.status).toBe(422);
    const shortData = await shortRes.json();
    expect(shortData.error.code).toBe("VALIDATION_ERROR");

    // 首次创建
    const firstRes = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "bob_buyer", password: "secret_password" },
      })
    );
    expect(firstRes.status).toBe(201);

    // 错密码返回 401
    const wrongRes = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "bob_buyer", password: "wrong_password" },
      })
    );
    expect(wrongRes.status).toBe(401);
    const wrongData = await wrongRes.json();
    expect(wrongData.error.code).toBe("INVALID_CREDENTIALS");

    // 正确密码返回 200 且 isNewUser=false
    const okRes = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "bob_buyer", password: "secret_password" },
      })
    );
    expect(okRes.status).toBe(200);
    const okData = await okRes.json();
    expect(okData.isNewUser).toBe(false);
    expect(okData.user.username).toBe("bob_buyer");
  });

  it("未认证或伪造 Cookie 访问受保护接口统一返回 401", async () => {
    const res1 = await workspaceInitGet(
      makeRequest("http://localhost/api/workspace/init")
    );
    expect(res1.status).toBe(401);
    const d1 = await res1.json();
    expect(d1.error.code).toBe("UNAUTHORIZED");

    const res2 = await meGet(
      makeRequest("http://localhost/api/auth/me", {
        cookie: `${SESSION_COOKIE_NAME}=forged.signature`,
      })
    );
    expect(res2.status).toBe(401);

    const logoutRes = await logoutPost();
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get("set-cookie")).toContain("Max-Age=0");
  });

  it("一键体验创建随机访客工作区且 onboardingCompleted=true，手动用户完成引导后持久化", async () => {
    const guestRes = await guestPost();
    expect(guestRes.status).toBe(201);
    const guestData = await guestRes.json();
    expect(guestData.user.isGuest).toBe(true);
    expect(guestData.user.onboardingCompleted).toBe(true);
    expect(guestData.demoImported).toBe(true);
    expect(guestData.demoSummary.estimatedAdGroups).toBe(8);

    // 手动注册用户完成引导
    const loginRes = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "manual_user", password: "password123" },
      })
    );
    const cookie = extractSessionCookie(loginRes);

    const obRes = await onboardingPost(
      makeRequest("http://localhost/api/onboarding", {
        method: "POST",
        cookie,
        body: { action: "import_demo" },
      })
    );
    expect(obRes.status).toBe(200);
    const obData = await obRes.json();
    expect(obData.user.onboardingCompleted).toBe(true);
    expect(obData.demoImported).toBe(true);

    // 刷新重新读取 /api/auth/me 依然为 true
    const meRes = await meGet(
      makeRequest("http://localhost/api/auth/me", { cookie })
    );
    const meData = await meRes.json();
    expect(meData.user.onboardingCompleted).toBe(true);
  });

  it("工作台初始化返回全局主数据与 UTC 配额，素材查询严格按登录用户隔离", async () => {
    const userARes = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "user_a", password: "password123" },
      })
    );
    const userAData = await userARes.json();
    const cookieA = extractSessionCookie(userARes);

    const userBRes = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "user_b", password: "password123" },
      })
    );
    const cookieB = extractSessionCookie(userBRes);

    // 为用户 A 插入一条私有素材
    await ctx.db.insert(mediaAssets).values({
      id: "asset_private_a",
      userId: userAData.user.id,
      name: "用户A私有素材",
      type: "video",
      fileUrl: "/assets/private-a.svg",
      coverUrl: "/assets/private-a.svg",
      aspectRatio: "9:16",
      durationSec: 12,
    });

    // 用户 A 应看到 8 条预置 + 1 条自己的私有素材 = 9 条
    const initARes = await workspaceInitGet(
      makeRequest("http://localhost/api/workspace/init", { cookie: cookieA })
    );
    expect(initARes.status).toBe(200);
    const initAData = await initARes.json();
    expect(initAData.masterData.adAccounts.length).toBe(4);
    expect(initAData.masterData.identities.length).toBe(6);
    expect(initAData.masterData.products.length).toBe(4);
    expect(initAData.masterData.pixels.length).toBe(4);
    expect(initAData.masterData.mediaAssets.length).toBe(9);
    expect(initAData.quota.used).toBe(0);
    expect(initAData.quota.limit).toBe(300);

    // 用户 B 只能看到 8 条全局预置素材，绝看不到用户 A 的私有素材
    const mediaBRes = await mediaGet(
      makeRequest("http://localhost/api/media", { cookie: cookieB })
    );
    expect(mediaBRes.status).toBe(200);
    const mediaBData = await mediaBRes.json();
    expect(mediaBData.mediaAssets.length).toBe(8);
    expect(
      mediaBData.mediaAssets.some(
        (a: { id: string }) => a.id === "asset_private_a"
      )
    ).toBe(false);
  });
});
