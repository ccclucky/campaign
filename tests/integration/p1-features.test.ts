import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import { createTestDb, type TestDbContext } from "@/db/test-db";
import {
  createDefaultDraftPayload,
  creativeExtensionsSchema,
  targetingExtensionsSchema,
} from "@/contracts/ad-creator";
import { SESSION_COOKIE_NAME } from "@/lib/auth";
import { POST as loginPost } from "@/app/api/auth/login/route";
import { GET as workspaceInitGet } from "@/app/api/workspace/init/route";
import {
  GET as titlesGet,
  POST as titlesPost,
} from "@/app/api/packages/titles/route";
import {
  PATCH as titlePatch,
  DELETE as titleDelete,
} from "@/app/api/packages/titles/[id]/route";
import { POST as regionPost } from "@/app/api/packages/regions/route";
import {
  PATCH as regionPatch,
  DELETE as regionDelete,
} from "@/app/api/packages/regions/[id]/route";
import { POST as targetingPost } from "@/app/api/packages/targetings/route";
import {
  PATCH as targetingPatch,
  DELETE as targetingDelete,
} from "@/app/api/packages/targetings/[id]/route";
import { POST as creativePost } from "@/app/api/packages/creatives/route";
import {
  PATCH as creativePatch,
  DELETE as creativeDelete,
} from "@/app/api/packages/creatives/[id]/route";
import {
  GET as templatesGet,
  POST as templatesPost,
} from "@/app/api/templates/route";
import { DELETE as templateDelete } from "@/app/api/templates/[id]/route";
import { POST as submitPost } from "@/app/api/tasks/submit/route";
import { POST as cloneTaskPost } from "@/app/api/tasks/[id]/clone/route";
import { POST as mediaUploadPost } from "@/app/api/media/upload/route";
import { GET as mediaFileGet } from "@/app/api/media/file/[id]/route";
import { DELETE as mediaDelete } from "@/app/api/media/[id]/route";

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

describe("工单 05：标题包、原型全字段定向/创意、本地媒体上传、常用包管理与模板/任务复制", () => {
  let ctx: TestDbContext;

  beforeEach(async () => {
    process.env.AUTH_SECRET = "test-auth-secret-key-at-least-32-chars-long";
    delete process.env.BLOB_READ_WRITE_TOKEN;
    ctx = await createTestDb();
  });

  afterEach(async () => {
    await ctx.cleanup();
  });

  it("支持标题包 CRUD 及跨用户隔离，并在 workspace/init 中返回", async () => {
    const loginA = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "title_user_a", password: "password123" },
      })
    );
    const cookieA = extractSessionCookie(loginA);

    const loginB = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "title_user_b", password: "password123" },
      })
    );
    const cookieB = extractSessionCookie(loginB);

    const createRes = await titlesPost(
      makeRequest("http://localhost/api/packages/titles", {
        method: "POST",
        cookie: cookieA,
        body: {
          name: "黑五爆款文案包",
          titles: ["限时 7 折抢购", "买一赠正装小样"],
        },
      })
    );
    expect(createRes.status).toBe(201);
    const { item: created } = await createRes.json();
    expect(created.name).toBe("黑五爆款文案包");
    expect(created.titles).toHaveLength(2);

    // 用户 B 查询为空且越权修改/删除返回 404
    const listB = await titlesGet(
      makeRequest("http://localhost/api/packages/titles", { cookie: cookieB })
    );
    expect((await listB.json()).items).toHaveLength(0);

    const patchB = await titlePatch(
      makeRequest(`http://localhost/api/packages/titles/${created.id}`, {
        method: "PATCH",
        cookie: cookieB,
        body: { name: "非法篡改" },
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(patchB.status).toBe(404);

    // 用户 A 正常编辑并在 workspace/init 可见
    const patchA = await titlePatch(
      makeRequest(`http://localhost/api/packages/titles/${created.id}`, {
        method: "PATCH",
        cookie: cookieA,
        body: { name: "黑五爆款文案包-v2" },
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(patchA.status).toBe(200);
    expect((await patchA.json()).item.name).toBe("黑五爆款文案包-v2");

    const initRes = await workspaceInitGet(
      makeRequest("http://localhost/api/workspace/init", { cookie: cookieA })
    );
    const initData = await initRes.json();
    expect(initData.packages.titles).toHaveLength(1);
    expect(initData.packages.titles[0].name).toBe("黑五爆款文案包-v2");

    const delA = await titleDelete(
      makeRequest(`http://localhost/api/packages/titles/${created.id}`, {
        method: "DELETE",
        cookie: cookieA,
      }),
      { params: Promise.resolve({ id: created.id }) }
    );
    expect(delA.status).toBe(200);
  });

  it("支持三类常用包编辑/重命名/删除及强类型原型 extensions 持久化", async () => {
    const loginRes = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "pkg_crud_user", password: "password123" },
      })
    );
    const cookie = extractSessionCookie(loginRes);

    // 地区组 PATCH / DELETE
    const regCreate = await regionPost(
      makeRequest("http://localhost/api/packages/regions", {
        method: "POST",
        cookie,
        body: {
          name: "北美区",
          countries: ["美国 (US)"],
          languages: ["英语"],
        },
      })
    );
    const regId = (await regCreate.json()).item.id;
    const regUpd = await regionPatch(
      makeRequest(`http://localhost/api/packages/regions/${regId}`, {
        method: "PATCH",
        cookie,
        body: { name: "北美与加拿大区", countries: ["美国 (US)", "加拿大 (CA)"] },
      }),
      { params: Promise.resolve({ id: regId }) }
    );
    expect(regUpd.status).toBe(200);
    expect((await regUpd.json()).item.name).toBe("北美与加拿大区");
    const regDel = await regionDelete(
      makeRequest(`http://localhost/api/packages/regions/${regId}`, {
        method: "DELETE",
        cookie,
      }),
      { params: Promise.resolve({ id: regId }) }
    );
    expect(regDel.status).toBe(200);

    // 定向包强类型 extensions + PATCH / DELETE
    const tgtExt = targetingExtensionsSchema.parse({
      audienceMode: "custom",
      includeAudiences: ["近30天加购未下单用户"],
      interestKeywords: ["skincare"],
      networkTypes: ["WIFI", "5G"],
      devicePriceMode: "custom",
      devicePriceRange: { min: 400, max: 1600 },
    });
    const tgtCreate = await targetingPost(
      makeRequest("http://localhost/api/packages/targetings", {
        method: "POST",
        cookie,
        body: {
          name: "高净值美妆定向",
          gender: "female",
          ages: ["25-34"],
          os: "ios",
          spendingPower: "high",
          interests: ["美妆护肤护理"],
          extensions: tgtExt,
        },
      })
    );
    expect(tgtCreate.status).toBe(201);
    const tgtItem = (await tgtCreate.json()).item;
    expect(tgtItem.extensions.networkTypes).toEqual(["WIFI", "5G"]);

    const tgtUpd = await targetingPatch(
      makeRequest(`http://localhost/api/packages/targetings/${tgtItem.id}`, {
        method: "PATCH",
        cookie,
        body: { name: "高净值美妆定向-精修" },
      }),
      { params: Promise.resolve({ id: tgtItem.id }) }
    );
    expect(tgtUpd.status).toBe(200);
    expect((await tgtUpd.json()).item.name).toBe("高净值美妆定向-精修");

    const tgtDel = await targetingDelete(
      makeRequest(`http://localhost/api/packages/targetings/${tgtItem.id}`, {
        method: "DELETE",
        cookie,
      }),
      { params: Promise.resolve({ id: tgtItem.id }) }
    );
    expect(tgtDel.status).toBe(200);

    // 创意组强类型 extensions + PATCH / DELETE
    const creExt = creativeExtensionsSchema.parse({
      landingPageSubtype: "tiktok_instant_page",
      instantPageId: "instant_serum_v1",
      deeplinkPriority: true,
      ctaMode: "dynamic",
      impressionTrackingUrl: "https://track.novaglow.test/imp",
    });
    const creCreate = await creativePost(
      makeRequest("http://localhost/api/packages/creatives", {
        method: "POST",
        cookie,
        body: {
          name: "即时体验页创意",
          assetIds: ["asset_v_916_unbox"],
          adTexts: ["文案1", "文案2"],
          landingPageType: "web",
          landingPageUrl: "https://shop.novaglow.test/products/serum",
          cta: "立即购买",
          extensions: creExt,
        },
      })
    );
    expect(creCreate.status).toBe(201);
    const creItem = (await creCreate.json()).item;
    expect(creItem.extensions.ctaMode).toBe("dynamic");

    const creUpd = await creativePatch(
      makeRequest(`http://localhost/api/packages/creatives/${creItem.id}`, {
        method: "PATCH",
        cookie,
        body: { name: "即时体验页创意-v2" },
      }),
      { params: Promise.resolve({ id: creItem.id }) }
    );
    expect(creUpd.status).toBe(200);
    const creDel = await creativeDelete(
      makeRequest(`http://localhost/api/packages/creatives/${creItem.id}`, {
        method: "DELETE",
        cookie,
      }),
      { params: Promise.resolve({ id: creItem.id }) }
    );
    expect(creDel.status).toBe(200);
  });

  it("本地媒体上传、文件读取、MIME 白名单拦截与预置/越权删除保护", async () => {
    const loginA = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "media_user_a", password: "password123" },
      })
    );
    const cookieA = extractSessionCookie(loginA);

    const loginB = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "media_user_b", password: "password123" },
      })
    );
    const cookieB = extractSessionCookie(loginB);

    // 1. 非法 MIME 类型被拒绝 (422)
    const badForm = new FormData();
    badForm.append(
      "file",
      new File(["alert(1)"], "evil.html", { type: "text/html" })
    );
    const badRes = await mediaUploadPost(
      new NextRequest("http://localhost/api/media/upload", {
        method: "POST",
        headers: { cookie: cookieA },
        body: badForm,
      })
    );
    expect(badRes.status).toBe(422);

    // 2. 合法 PNG 上传成功，且可通过 /api/media/file/[id] 读取
    const pngBytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0]);
    const okForm = new FormData();
    okForm.append("file", new File([pngBytes], "banner.png", { type: "image/png" }));
    okForm.append("name", "黑五主图banner");

    const okRes = await mediaUploadPost(
      new NextRequest("http://localhost/api/media/upload", {
        method: "POST",
        headers: { cookie: cookieA },
        body: okForm,
      })
    );
    expect(okRes.status).toBe(201);
    const { item: uploaded } = await okRes.json();
    expect(uploaded.name).toBe("黑五主图banner");
    expect(uploaded.fileUrl).toBe(`/api/media/file/${uploaded.id}`);

    const fileRes = await mediaFileGet(
      makeRequest(`http://localhost/api/media/file/${uploaded.id}`, {
        cookie: cookieA,
      }),
      { params: Promise.resolve({ id: uploaded.id }) }
    );
    expect(fileRes.status).toBe(200);
    expect(fileRes.headers.get("content-type")).toBe("image/png");

    // 3. 系统预置素材不可删除 (403)
    const presetDel = await mediaDelete(
      makeRequest("http://localhost/api/media/asset_v_916_unbox", {
        method: "DELETE",
        cookie: cookieA,
      }),
      { params: Promise.resolve({ id: "asset_v_916_unbox" }) }
    );
    expect(presetDel.status).toBe(403);
    expect((await presetDel.json()).error.code).toBe("PRESET_ASSET_PROTECTED");

    // 4. 用户 B 无法删除用户 A 的素材 (403)
    const crossDel = await mediaDelete(
      makeRequest(`http://localhost/api/media/${uploaded.id}`, {
        method: "DELETE",
        cookie: cookieB,
      }),
      { params: Promise.resolve({ id: uploaded.id }) }
    );
    expect(crossDel.status).toBe(403);

    // 5. 用户 A 正常删除自己的素材
    const ownDel = await mediaDelete(
      makeRequest(`http://localhost/api/media/${uploaded.id}`, {
        method: "DELETE",
        cookie: cookieA,
      }),
      { params: Promise.resolve({ id: uploaded.id }) }
    );
    expect(ownDel.status).toBe(200);
  });

  it("支持保存广告模板、删除模板以及从历史任务一键复制为活跃草稿", async () => {
    const loginRes = await loginPost(
      makeRequest("http://localhost/api/auth/login", {
        method: "POST",
        body: { username: "tpl_clone_user", password: "password123" },
      })
    );
    const cookie = extractSessionCookie(loginRes);

    // 1. 保存并查询、删除模板
    const payload = createDefaultDraftPayload();
    payload.creativeSettings.customIdentityEnabled = true;
    payload.creativeSettings.customIdentityName = "NovaGlow Studio";

    const tplCreate = await templatesPost(
      makeRequest("http://localhost/api/templates", {
        method: "POST",
        cookie,
        body: { name: "北美美妆标准模板", payload },
      })
    );
    expect(tplCreate.status).toBe(201);
    const { item: tpl } = await tplCreate.json();

    const tplList = await templatesGet(
      makeRequest("http://localhost/api/templates", { cookie })
    );
    expect((await tplList.json()).items).toHaveLength(1);

    // 2. 提交正式批量任务后执行 clone
    const submitRes = await submitPost(
      makeRequest("http://localhost/api/tasks/submit", {
        method: "POST",
        cookie,
        body: {
          clientRequestId: "req_clone_test_01",
          payload,
        },
      })
    );
    expect(submitRes.status).toBe(201);
    const { taskId } = await submitRes.json();

    const cloneRes = await cloneTaskPost(
      makeRequest(`http://localhost/api/tasks/${taskId}/clone`, {
        method: "POST",
        cookie,
      }),
      { params: Promise.resolve({ id: taskId }) }
    );
    expect(cloneRes.status).toBe(200);
    const { draft } = await cloneRes.json();
    expect(draft.payload.basic.platforms).toEqual(["tiktok"]);
    expect(draft.payload.regions.length).toBeGreaterThanOrEqual(1);
    expect(draft.payload.creatives.length).toBeGreaterThanOrEqual(1);

    // 3. 删除模板
    const tplDel = await templateDelete(
      makeRequest(`http://localhost/api/templates/${tpl.id}`, {
        method: "DELETE",
        cookie,
      }),
      { params: Promise.resolve({ id: tpl.id }) }
    );
    expect(tplDel.status).toBe(200);
  });
});
