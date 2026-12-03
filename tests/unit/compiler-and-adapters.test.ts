import { describe, it, expect } from "vitest";
import {
  createDefaultDraftPayload,
  createDemoDraftPayload,
  type WorkspaceDraftPayload,
} from "@/contracts/ad-creator";
import {
  compileAdPlan,
  getAllowedSplitOptions,
  resolveNamingTemplate,
} from "@/domain/compiler";
import {
  MetaAdapter,
  TikTokAdapter,
  validateAdGroupAcrossPlatforms,
  type AdapterMediaAssetInfo,
} from "@/domain/adapters";

const TEST_ASSETS = new Map<string, AdapterMediaAssetInfo>([
  [
    "asset_v_916_unbox",
    {
      id: "asset_v_916_unbox",
      name: "爆款开箱15s",
      type: "video",
      aspectRatio: "9:16",
      durationSec: 15,
    },
  ],
  [
    "asset_v_916_compare",
    {
      id: "asset_v_916_compare",
      name: "前后对比24s",
      type: "video",
      aspectRatio: "9:16",
      durationSec: 24,
    },
  ],
  [
    "asset_v_916_long",
    {
      id: "asset_v_916_long",
      name: "深度测评75s",
      type: "video",
      aspectRatio: "9:16",
      durationSec: 75,
    },
  ],
  [
    "asset_v_169_brand",
    {
      id: "asset_v_169_brand",
      name: "横屏宣传片20s",
      type: "video",
      aspectRatio: "16:9",
      durationSec: 20,
    },
  ],
  [
    "asset_img_11_promo",
    {
      id: "asset_img_11_promo",
      name: "大促方图",
      type: "image",
      aspectRatio: "1:1",
      durationSec: null,
    },
  ],
]);

describe("测试接缝 1：纯函数三层组合编译引擎与双平台适配器", () => {
  describe("1. 三层拆分规则全组合（表驱动）", () => {
    it.each([
      {
        label: "全部按 Ad Group 拆分（2×2×1×2 => 1 推广系列, 8 广告组, 8 广告）",
        splitRules: {
          region: "ad_group" as const,
          targeting: "ad_group" as const,
          bidding: "ad_group" as const,
          creative: "ad_group" as const,
        },
        expected: { campaigns: 1, adGroups: 8, ads: 8, adsPerGroup: 1 },
      },
      {
        label: "创意按 Ad 合并进同一广告组（2×2×1×2 => 1 推广系列, 4 广告组, 8 广告）",
        splitRules: {
          region: "ad_group" as const,
          targeting: "ad_group" as const,
          bidding: "ad_group" as const,
          creative: "ad" as const,
        },
        expected: { campaigns: 1, adGroups: 4, ads: 8, adsPerGroup: 2 },
      },
      {
        label: "地区按 Campaign、创意按 Ad（2×2×1×2 => 2 推广系列, 4 广告组, 8 广告）",
        splitRules: {
          region: "campaign" as const,
          targeting: "ad_group" as const,
          bidding: "ad_group" as const,
          creative: "ad" as const,
        },
        expected: { campaigns: 2, adGroups: 4, ads: 8, adsPerGroup: 2 },
      },
      {
        label: "地区+定向按 Campaign、创意按 Campaign（2×2×1×2 => 8 推广系列, 8 广告组, 8 广告）",
        splitRules: {
          region: "campaign" as const,
          targeting: "campaign" as const,
          bidding: "ad_group" as const,
          creative: "campaign" as const,
        },
        expected: { campaigns: 8, adGroups: 8, ads: 8, adsPerGroup: 1 },
      },
    ])("$label", ({ splitRules, expected }) => {
      const draft = createDemoDraftPayload();
      draft.splitRules = splitRules;

      const result = compileAdPlan(draft, {
        now: new Date("2026-12-03T10:00:00Z"),
      });
      expect(result.ok).toBe(true);
      if (!result.ok) return;

      expect(result.campaigns.length).toBe(expected.campaigns);
      expect(result.adGroups.length).toBe(expected.adGroups);
      expect(result.formula.adsCount).toBe(expected.ads);
      for (const ag of result.adGroups) {
        expect(ag.ads.length).toBe(expected.adsPerGroup);
      }
    });
  });

  describe("2. CBO / ABO 与 Append 模式约束", () => {
    it("开启 CBO 时屏蔽广告组预算，且禁止出价和预算按 Campaign 拆分", () => {
      const draft = createDemoDraftPayload();
      draft.campaign.budgetMode = "cbo";
      draft.campaign.cboBudgetType = "daily";
      draft.campaign.cboBudgetAmount = 600;
      draft.splitRules.bidding = "campaign";

      const rejected = compileAdPlan(draft);
      expect(rejected.ok).toBe(false);
      if (!rejected.ok) {
        expect(rejected.errorCode).toBe("INVALID_SPLIT_RULE");
      }

      // 改为 ad_group 后成功，且广告组层预算被屏蔽但排期和出价保留
      draft.splitRules.bidding = "ad_group";
      const ok = compileAdPlan(draft);
      expect(ok.ok).toBe(true);
      if (!ok.ok) return;

      expect(ok.effectiveBudgetMode).toBe("cbo");
      expect(ok.formula.estimatedDailyBudgetUsd).toBe(600);
      for (const ag of ok.adGroups) {
        expect(ag.budgetMaskedByCbo).toBe(true);
        expect(ag.effectiveBudgetType).toBeNull();
        expect(ag.effectiveBudgetAmount).toBeNull();
        expect(ag.bidding.bidStrategy).toBe("cost_cap");
        expect(ag.bidding.startTime).toBeTruthy();
      }

      const allowed = getAllowedSplitOptions({
        mode: "create",
        effectiveBudgetMode: "cbo",
      });
      expect(allowed.bidding).toEqual(["ad_group"]);
    });

    it("Append 模式锁定原推广系列属性、拒绝 Campaign 拆分，且原系列为 CBO 时联动隐藏广告组预算", () => {
      const draft = createDemoDraftPayload();
      draft.entry.mode = "append";
      draft.entry.targetCampaignId = "cmp_existing_99";
      draft.entry.targetCampaignSnapshot = {
        id: "cmp_existing_99",
        name: "既有Q4黑五CBO主系列",
        objective: "应用推广",
        campaignType: "smart_plus",
        budgetMode: "cbo",
        cboBudgetType: "daily",
        cboBudgetAmount: 1000,
      };
      // 即使表单里写的是 ABO，也必须被锁定的原推广系列 CBO 覆盖
      draft.campaign.budgetMode = "abo";
      draft.splitRules.region = "campaign";

      const rejected = compileAdPlan(draft);
      expect(rejected.ok).toBe(false);
      if (!rejected.ok) {
        expect(rejected.errorCode).toBe("INVALID_SPLIT_RULE");
      }

      draft.splitRules.region = "ad_group";
      const ok = compileAdPlan(draft);
      expect(ok.ok).toBe(true);
      if (!ok.ok) return;

      expect(ok.campaigns.length).toBe(1);
      expect(ok.campaigns[0].existingCampaignId).toBe("cmp_existing_99");
      expect(ok.campaigns[0].name).toBe("既有Q4黑五CBO主系列");
      expect(ok.campaigns[0].objective).toBe("应用推广");
      expect(ok.campaigns[0].budgetMode).toBe("cbo");
      expect(ok.adGroups[0].budgetMaskedByCbo).toBe(true);
      expect(ok.adGroups[0].effectiveBudgetAmount).toBeNull();
    });
  });

  describe("3. 命名宏白名单、UTC 日期、父容器序号与重名/空名兜底", () => {
    it("正确替换白名单占位符，保留未知占位符，按 UTC 格式化日期", () => {
      const resolved = resolveNamingTemplate(
        "{推广目标}_{地区组}_{日期}_{序号}_{未知宏}",
        {
          objective: "销量",
          region: "北美核心区",
          placement: "自动版位",
          dateUtc: "20261203",
          seq: "02",
        }
      );
      expect(resolved).toBe("销量_北美核心区_20261203_02_{未知宏}");
    });

    it("同父容器重名或解析为空字符串时自动追加 -01 / -02 兜底，序号在父容器内独立递增", () => {
      const draft = createDemoDraftPayload();
      draft.splitRules.region = "campaign";
      draft.campaign.nameTemplate = "固定系列名";
      draft.delivery.adGroupNameTemplate = "{序号}_固定组名";
      draft.creativeSettings.adNameTemplate = "   ";

      const res = compileAdPlan(draft, {
        now: new Date("2026-12-03T23:55:00Z"),
      });
      expect(res.ok).toBe(true);
      if (!res.ok) return;

      // 2 个推广系列重名兜底
      expect(res.campaigns.map((c) => c.name)).toEqual([
        "固定系列名",
        "固定系列名-01",
      ]);

      // 每个推广系列内的广告组序号均从 01 独立递增
      expect(res.campaigns[0].adGroups.map((g) => g.name)).toEqual([
        "01_固定组名",
        "02_固定组名",
        "03_固定组名",
        "04_固定组名",
      ]);
      expect(res.campaigns[1].adGroups.map((g) => g.name)).toEqual([
        "01_固定组名",
        "02_固定组名",
        "03_固定组名",
        "04_固定组名",
      ]);

      // 解析为空字符串兜底
      expect(res.campaigns[0].adGroups[0].ads[0].name).toBe("未命名-01");
    });
  });

  describe("4. 编译前熔断（0 维度 / >300 广告组 / >1000 广告）", () => {
    it("任一必填维度为 0 时拒绝编译", () => {
      const draft = createDefaultDraftPayload();
      draft.regions = [];
      const res = compileAdPlan(draft);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errorCode).toBe("EMPTY_DIMENSION");
      }
    });

    it("广告组超过 300 个时触发熔断", () => {
      const draft: WorkspaceDraftPayload = createDefaultDraftPayload();
      draft.regions = Array.from({ length: 16 }, (_, i) => ({
        ...draft.regions[0],
        id: `r_${i}`,
        name: `地区${i + 1}`,
      }));
      draft.targetings = Array.from({ length: 19 }, (_, i) => ({
        ...draft.targetings[0],
        id: `t_${i}`,
        name: `定向${i + 1}`,
      }));
      // 16 * 19 = 304 > 300
      const res = compileAdPlan(draft);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errorCode).toBe("CIRCUIT_BREAKER_AD_GROUPS");
        expect(res.formula.adGroupsCount).toBe(304);
      }
    });

    it("广告总数超过 1000 条（即使广告组 <= 300）时触发熔断", () => {
      const draft: WorkspaceDraftPayload = createDefaultDraftPayload();
      draft.splitRules.creative = "ad";
      draft.regions = Array.from({ length: 11 }, (_, i) => ({
        ...draft.regions[0],
        id: `r_${i}`,
        name: `地区${i + 1}`,
      }));
      draft.targetings = Array.from({ length: 10 }, (_, i) => ({
        ...draft.targetings[0],
        id: `t_${i}`,
        name: `定向${i + 1}`,
      }));
      draft.creatives = Array.from({ length: 10 }, (_, i) => ({
        ...draft.creatives[0],
        id: `c_${i}`,
        name: `创意${i + 1}`,
      }));
      // 110 个广告组 <= 300，但 110 * 10 = 1100 条广告 > 1000
      const res = compileAdPlan(draft);
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.errorCode).toBe("CIRCUIT_BREAKER_ADS");
        expect(res.formula.adsCount).toBe(1100);
      }
    });
  });

  describe("5. 双平台适配器差异化校验（TikTokAdapter vs MetaAdapter）", () => {
    it("110 字符文案在 TikTok 触发 warning，在 Meta 为 pass", () => {
      const draft = createDefaultDraftPayload();
      draft.creatives[0].adTexts = ["A".repeat(110)];
      const compiled = compileAdPlan(draft);
      expect(compiled.ok).toBe(true);
      if (!compiled.ok) return;

      const results = validateAdGroupAcrossPlatforms(
        compiled.adGroups[0],
        ["tiktok", "meta"],
        draft.basic.channelBindings,
        TEST_ASSETS
      );

      expect(results.tiktok.status).toBe("warning");
      expect(
        results.tiktok.messages.some((m) => m.code === "TIKTOK_TEXT_TOO_LONG")
      ).toBe(true);
      expect(results.meta.status).toBe("pass");
    });

    it("转化目标缺少 Pixel 时双平台均报 error，Meta 还会拦截非 https:// URL", () => {
      const draft = createDefaultDraftPayload();
      draft.biddings[0].optimizationGoal = "conversion";
      draft.basic.channelBindings.tiktok.pixelId = null;
      draft.basic.channelBindings.meta.pixelId = null;
      draft.creatives[0].landingPageUrl = "http://insecure.example.com";

      const compiled = compileAdPlan(draft);
      expect(compiled.ok).toBe(true);
      if (!compiled.ok) return;

      const tt = TikTokAdapter.validate(
        compiled.adGroups[0],
        draft.basic.channelBindings.tiktok,
        TEST_ASSETS
      );
      expect(tt.status).toBe("error");
      expect(
        tt.messages.some((m) => m.code === "TIKTOK_MISSING_PIXEL_FOR_CONVERSION")
      ).toBe(true);

      const meta = MetaAdapter.validate(
        compiled.adGroups[0],
        draft.basic.channelBindings.meta,
        TEST_ASSETS
      );
      expect(meta.status).toBe("error");
      expect(
        meta.messages.some((m) => m.code === "META_MISSING_PIXEL_FOR_CONVERSION")
      ).toBe(true);
      expect(
        meta.messages.some((m) => m.code === "META_MISSING_ASSET_OR_HTTPS_URL")
      ).toBe(true);
    });

    it("75s 竖屏视频在 TikTok 触发时长 warning，16:9 横屏视频和 TikTok 专属版位在 Meta 触发 warning", () => {
      const draft = createDefaultDraftPayload();
      draft.placement.type = "tiktok_only";
      draft.creatives[0].assetIds = ["asset_v_916_long", "asset_v_169_brand"];

      const compiled = compileAdPlan(draft);
      expect(compiled.ok).toBe(true);
      if (!compiled.ok) return;

      const results = validateAdGroupAcrossPlatforms(
        compiled.adGroups[0],
        ["tiktok", "meta"],
        draft.basic.channelBindings,
        TEST_ASSETS
      );

      expect(results.tiktok.status).toBe("warning");
      expect(
        results.tiktok.messages.some(
          (m) => m.code === "TIKTOK_VIDEO_DURATION_OVER_60S"
        )
      ).toBe(true);
      expect(
        results.tiktok.messages.some(
          (m) => m.code === "TIKTOK_NON_VERTICAL_ASPECT_RATIO"
        )
      ).toBe(true);

      expect(results.meta.status).toBe("warning");
      expect(
        results.meta.messages.some((m) => m.code === "META_PLACEMENT_FALLBACK")
      ).toBe(true);
      expect(
        results.meta.messages.some(
          (m) => m.code === "META_VIDEO_RATIO_UNSUPPORTED"
        )
      ).toBe(true);

      const transformed = MetaAdapter.transform(
        compiled.adGroups[0],
        draft.basic.channelBindings.meta,
        TEST_ASSETS
      );
      expect(transformed.placementMode).toBe("meta_auto_fallback");
    });
  });
});
