import { z } from "zod";

export const PLATFORM_VALUES = ["tiktok", "meta"] as const;
export const platformSchema = z.enum(PLATFORM_VALUES);
export type Platform = z.infer<typeof platformSchema>;

export const OBJECTIVE_VALUES = [
  "应用推广",
  "访问量",
  "销量",
  "线索收集",
] as const;
export const objectiveSchema = z.enum(OBJECTIVE_VALUES);
export type Objective = z.infer<typeof objectiveSchema>;

export const CAMPAIGN_TYPE_VALUES = [
  "manual",
  "smart_plus",
  "smart_plus_v2",
] as const;
export const campaignTypeSchema = z.enum(CAMPAIGN_TYPE_VALUES);
export type CampaignType = z.infer<typeof campaignTypeSchema>;

export const BUDGET_MODE_VALUES = ["abo", "cbo"] as const;
export const budgetModeSchema = z.enum(BUDGET_MODE_VALUES);
export type BudgetMode = z.infer<typeof budgetModeSchema>;

export const BUDGET_TYPE_VALUES = ["daily", "lifetime"] as const;
export const budgetTypeSchema = z.enum(BUDGET_TYPE_VALUES);
export type BudgetType = z.infer<typeof budgetTypeSchema>;

export const PLACEMENT_VALUES = [
  "auto",
  "tiktok_only",
  "tiktok_pangle",
] as const;
export const placementTypeSchema = z.enum(PLACEMENT_VALUES);
export type PlacementType = z.infer<typeof placementTypeSchema>;

export const OPTIMIZATION_GOAL_VALUES = [
  "click",
  "lp_view",
  "conversion",
] as const;
export const optimizationGoalSchema = z.enum(OPTIMIZATION_GOAL_VALUES);
export type OptimizationGoal = z.infer<typeof optimizationGoalSchema>;

export const BID_STRATEGY_VALUES = ["cost_cap", "max_delivery"] as const;
export const bidStrategySchema = z.enum(BID_STRATEGY_VALUES);
export type BidStrategy = z.infer<typeof bidStrategySchema>;

export const PACING_VALUES = ["standard", "accelerated"] as const;
export const pacingSchema = z.enum(PACING_VALUES);
export type Pacing = z.infer<typeof pacingSchema>;

export const CTA_VALUES = [
  "查看详情",
  "立即购买",
  "立即下载",
  "了解更多",
] as const;
export const ctaSchema = z.enum(CTA_VALUES);
export type CtaType = z.infer<typeof ctaSchema>;

export const splitLevelTwoSchema = z.enum(["campaign", "ad_group"]);
export const splitLevelThreeSchema = z.enum(["campaign", "ad_group", "ad"]);

export const splitRulesSchema = z.object({
  region: splitLevelTwoSchema.default("ad_group"),
  targeting: splitLevelTwoSchema.default("ad_group"),
  bidding: splitLevelTwoSchema.default("ad_group"),
  creative: splitLevelThreeSchema.default("ad_group"),
});
export type SplitRules = z.infer<typeof splitRulesSchema>;

export const channelBindingSchema = z.object({
  adAccountId: z.string().default(""),
  identityId: z.string().default(""),
  pixelId: z.string().nullable().default(null),
});
export type ChannelBinding = z.infer<typeof channelBindingSchema>;

export const targetCampaignSnapshotSchema = z.object({
  id: z.string(),
  name: z.string(),
  objective: objectiveSchema,
  campaignType: campaignTypeSchema,
  budgetMode: budgetModeSchema,
  cboBudgetType: budgetTypeSchema.nullable().default(null),
  cboBudgetAmount: z.number().nullable().default(null),
});
export type TargetCampaignSnapshot = z.infer<
  typeof targetCampaignSnapshotSchema
>;

export const regionTabSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, "地区组名称不能为空"),
  countries: z.array(z.string().min(1)).min(1, "至少选择一个投放国家或地区"),
  languages: z.array(z.string().min(1)).default(["不限"]),
  sourcePackageId: z.string().nullable().optional(),
});
export type RegionTab = z.infer<typeof regionTabSchema>;

export const targetingTabSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, "定向包名称不能为空"),
  gender: z.enum(["all", "male", "female"]).default("all"),
  ages: z.array(z.string()).default(["18-24", "25-34"]),
  os: z.enum(["all", "ios", "android"]).default("all"),
  spendingPower: z.enum(["all", "high"]).default("all"),
  interests: z.array(z.string()).default([]),
  extensions: z.record(z.unknown()).default({}),
  sourcePackageId: z.string().nullable().optional(),
});
export type TargetingTab = z.infer<typeof targetingTabSchema>;

export const biddingTabSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, "出价组名称不能为空"),
  budgetType: budgetTypeSchema.default("daily"),
  budgetAmount: z.number().min(20, "预算金额不能低于 20 USD").default(50),
  startTime: z.string().min(1),
  endTime: z.string().nullable().default(null),
  optimizationGoal: optimizationGoalSchema.default("click"),
  bidStrategy: bidStrategySchema.default("cost_cap"),
  bidAmount: z.number().positive("出价金额必须大于 0").default(0.5),
  pacing: pacingSchema.default("standard"),
});
export type BiddingTab = z.infer<typeof biddingTabSchema>;

export const creativeTabSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, "创意组名称不能为空"),
  assetIds: z.array(z.string().min(1)).default([]),
  adTexts: z.array(z.string()).default([""]),
  landingPageType: z.enum(["web", "app_store"]).default("web"),
  landingPageUrl: z.string().default(""),
  cta: ctaSchema.default("查看详情"),
  extensions: z.record(z.unknown()).default({}),
  sourcePackageId: z.string().nullable().optional(),
});
export type CreativeTab = z.infer<typeof creativeTabSchema>;

export const workspaceDraftPayloadSchema = z.object({
  entry: z.object({
    mode: z.enum(["create", "append"]).default("create"),
    targetCampaignId: z.string().nullable().default(null),
    targetCampaignSnapshot: targetCampaignSnapshotSchema.nullable().default(null),
    campaignType: campaignTypeSchema.default("manual"),
  }),
  basic: z.object({
    platforms: z.array(platformSchema).min(1, "至少选择一个目标渠道").default(["tiktok"]),
    channelBindings: z.object({
      tiktok: channelBindingSchema,
      meta: channelBindingSchema,
    }),
    objective: objectiveSchema.default("销量"),
    productId: z.string().default(""),
    clickTrackingUrl: z.string().default(""),
  }),
  campaign: z.object({
    nameTemplate: z.string().min(1).default("{推广目标}_{日期}_{序号}"),
    budgetMode: budgetModeSchema.default("abo"),
    cboBudgetType: budgetTypeSchema.default("daily"),
    cboBudgetAmount: z.number().min(20).default(500),
  }),
  delivery: z.object({
    adGroupNameTemplate: z
      .string()
      .min(1)
      .default("{推广目标}_{地区组}_{定向包}_{出价组}_{创意组}"),
    optimizationLocation: z.enum(["landing_page", "app"]).default("landing_page"),
  }),
  regions: z.array(regionTabSchema).max(50),
  placement: z.object({
    type: placementTypeSchema.default("auto"),
    searchAdsEnabled: z.boolean().default(true),
    commentsEnabled: z.boolean().default(true),
    videoDownloadEnabled: z.boolean().default(false),
    videoSharingEnabled: z.boolean().default(true),
  }),
  targetings: z.array(targetingTabSchema).max(20),
  biddings: z.array(biddingTabSchema).max(20),
  creativeSettings: z.object({
    smartCreativeEnabled: z.boolean().default(false),
    adNameTemplate: z.string().min(1).default("{创意组}_{序号}"),
    sparkAdsEnabled: z.boolean().default(false),
  }),
  creatives: z.array(creativeTabSchema).max(50),
  splitRules: splitRulesSchema,
});

export type WorkspaceDraftPayload = z.infer<typeof workspaceDraftPayloadSchema>;

export const PRESET_COUNTRIES = [
  "美国 (US)",
  "加拿大 (CA)",
  "英国 (GB)",
  "德国 (DE)",
  "法国 (FR)",
  "澳大利亚 (AU)",
  "日本 (JP)",
  "韩国 (KR)",
  "新加坡 (SG)",
  "马来西亚 (MY)",
  "泰国 (TH)",
  "印度尼西亚 (ID)",
] as const;

export const PRESET_LANGUAGES = [
  "不限",
  "英语",
  "日语",
  "韩语",
  "德语",
  "法语",
  "西班牙语",
  "简体中文",
] as const;

export const PRESET_AGES = [
  "不限",
  "13-17",
  "18-24",
  "25-34",
  "35-44",
  "45-54",
  "55+",
] as const;

export const PRESET_INTERESTS = [
  "美妆与个人护理",
  "时尚穿搭",
  "消费电子",
  "移动游戏",
  "运动健身",
  "家居生活",
  "母婴育儿",
  "户外旅行",
] as const;

export function createDefaultDraftPayload(): WorkspaceDraftPayload {
  const nowIso = new Date().toISOString().slice(0, 16);
  return {
    entry: {
      mode: "create",
      targetCampaignId: null,
      targetCampaignSnapshot: null,
      campaignType: "manual",
    },
    basic: {
      platforms: ["tiktok"],
      channelBindings: {
        tiktok: {
          adAccountId: "acc_tt_us_01",
          identityId: "id_tt_brand_01",
          pixelId: "px_tt_us_01",
        },
        meta: {
          adAccountId: "acc_meta_us_01",
          identityId: "id_meta_page_01",
          pixelId: "px_meta_us_01",
        },
      },
      objective: "销量",
      productId: "prod_glow_serum",
      clickTrackingUrl: "",
    },
    campaign: {
      nameTemplate: "{推广目标}_{日期}_{序号}",
      budgetMode: "abo",
      cboBudgetType: "daily",
      cboBudgetAmount: 500,
    },
    delivery: {
      adGroupNameTemplate: "{推广目标}_{地区组}_{定向包}_{出价组}_{创意组}",
      optimizationLocation: "landing_page",
    },
    regions: [
      {
        id: "reg_default_1",
        name: "北美核心区",
        countries: ["美国 (US)", "加拿大 (CA)"],
        languages: ["英语"],
        sourcePackageId: null,
      },
    ],
    placement: {
      type: "auto",
      searchAdsEnabled: true,
      commentsEnabled: true,
      videoDownloadEnabled: false,
      videoSharingEnabled: true,
    },
    targetings: [
      {
        id: "tgt_default_1",
        name: "18-34美妆高频人群",
        gender: "female",
        ages: ["18-24", "25-34"],
        os: "all",
        spendingPower: "all",
        interests: ["美妆与个人护理"],
        extensions: {},
        sourcePackageId: null,
      },
    ],
    biddings: [
      {
        id: "bid_default_1",
        name: "转化成本上限-50刀",
        budgetType: "daily",
        budgetAmount: 50,
        startTime: nowIso,
        endTime: null,
        optimizationGoal: "conversion",
        bidStrategy: "cost_cap",
        bidAmount: 0.5,
        pacing: "standard",
      },
    ],
    creativeSettings: {
      smartCreativeEnabled: false,
      adNameTemplate: "{创意组}_{序号}",
      sparkAdsEnabled: false,
    },
    creatives: [
      {
        id: "cre_default_1",
        name: "爆款开箱15s",
        assetIds: ["asset_v_916_unbox"],
        adTexts: ["3 秒焕亮水光肌，限时 7 折立即抢购！"],
        landingPageType: "web",
        landingPageUrl: "https://shop.novaglow.test/products/serum",
        cta: "立即购买",
        extensions: {},
        sourcePackageId: null,
      },
    ],
    splitRules: {
      region: "ad_group",
      targeting: "ad_group",
      bidding: "ad_group",
      creative: "ad_group",
    },
  };
}

/**
 * 2×2×1×2 经典演示配置（8 个广告组，支持 TikTok + Meta 跨平台预览）
 */
export function createDemoDraftPayload(): WorkspaceDraftPayload {
  const base = createDefaultDraftPayload();
  const nowIso = new Date().toISOString().slice(0, 16);
  return {
    ...base,
    basic: {
      ...base.basic,
      platforms: ["tiktok", "meta"],
    },
    regions: [
      {
        id: "reg_demo_us",
        name: "北美核心区",
        countries: ["美国 (US)", "加拿大 (CA)"],
        languages: ["英语"],
        sourcePackageId: null,
      },
      {
        id: "reg_demo_eu",
        name: "西欧高客单区",
        countries: ["英国 (GB)", "德国 (DE)", "法国 (FR)"],
        languages: ["英语", "德语", "法语"],
        sourcePackageId: null,
      },
    ],
    targetings: [
      {
        id: "tgt_demo_beauty",
        name: "18-34美妆核心人群",
        gender: "female",
        ages: ["18-24", "25-34"],
        os: "ios",
        spendingPower: "high",
        interests: ["美妆与个人护理", "时尚穿搭"],
        extensions: {},
        sourcePackageId: null,
      },
      {
        id: "tgt_demo_broad",
        name: "25-44泛人群放量包",
        gender: "all",
        ages: ["25-34", "35-44"],
        os: "all",
        spendingPower: "all",
        interests: ["家居生活"],
        extensions: {},
        sourcePackageId: null,
      },
    ],
    biddings: [
      {
        id: "bid_demo_conv",
        name: "转化出价-日预算80USD",
        budgetType: "daily",
        budgetAmount: 80,
        startTime: nowIso,
        endTime: null,
        optimizationGoal: "conversion",
        bidStrategy: "cost_cap",
        bidAmount: 1.2,
        pacing: "standard",
      },
    ],
    creatives: [
      {
        id: "cre_demo_unbox",
        name: "爆款开箱15s竖屏",
        assetIds: ["asset_v_916_unbox"],
        adTexts: ["3 秒焕亮水光肌，秋冬修护口碑爆款，限时买一赠小样！"],
        landingPageType: "web",
        landingPageUrl: "https://shop.novaglow.test/products/serum",
        cta: "立即购买",
        extensions: {},
        sourcePackageId: null,
      },
      {
        id: "cre_demo_compare",
        name: "前后对比24s竖屏",
        assetIds: ["asset_v_916_compare"],
        adTexts: ["连续使用 7 天真实对比，敏感肌也能安心入的修护精华！"],
        landingPageType: "web",
        landingPageUrl: "https://shop.novaglow.test/products/serum",
        cta: "查看详情",
        extensions: {},
        sourcePackageId: null,
      },
    ],
  };
}
