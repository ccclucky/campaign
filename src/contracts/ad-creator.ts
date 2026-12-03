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
  mode: z.enum(["include", "exclude"]).default("include"),
  countries: z.array(z.string().min(1)).min(1, "至少选择一个投放国家或地区"),
  languages: z.array(z.string().min(1)).default(["不限"]),
  tags: z.array(z.string()).default([]),
  sourcePackageId: z.string().nullable().optional(),
});
export type RegionTab = z.infer<typeof regionTabSchema>;

export const targetingExtensionsSchema = z.object({
  audienceMode: z.enum(["all", "custom"]).default("all"),
  includeAudiences: z.array(z.string()).default([]),
  excludeAudiences: z.array(z.string()).default([]),
  interestKeywords: z.array(z.string()).default([]),
  purchaseIntents: z.array(z.string()).default([]),
  videoCategories: z.array(z.string()).default([]),
  creatorCategories: z.array(z.string()).default([]),
  hashtagInteractions: z.array(z.string()).default([]),
  pangleTrafficPackage: z
    .enum(["all", "high_value", "gaming", "ecommerce"])
    .default("all"),
  osVersion: z.string().default("不限"),
  deviceModels: z.array(z.string()).default([]),
  networkTypes: z.array(z.string()).default([]),
  carriers: z.array(z.string()).default([]),
  isp: z.string().default("不限"),
  devicePriceMode: z.enum(["all", "custom"]).default("all"),
  devicePriceRange: z
    .object({
      min: z.number().min(0).default(200),
      max: z.number().min(0).default(1500),
    })
    .default({ min: 200, max: 1500 }),
});
export type TargetingExtensions = z.infer<typeof targetingExtensionsSchema>;

export const targetingTabSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, "定向包名称不能为空"),
  gender: z.enum(["all", "male", "female"]).default("all"),
  ages: z.array(z.string()).default(["18-24", "25-34"]),
  os: z.enum(["all", "ios", "android"]).default("all"),
  spendingPower: z.enum(["all", "high"]).default("all"),
  interests: z.array(z.string()).default([]),
  extensions: targetingExtensionsSchema.default({}),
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

export const creativeExtensionsSchema = z.object({
  landingPageSubtype: z
    .enum(["website", "tiktok_instant_page"])
    .default("website"),
  instantPageId: z.string().default(""),
  deeplinkPriority: z.boolean().default(false),
  ctaMode: z.enum(["fixed", "dynamic"]).default("fixed"),
  impressionTrackingUrl: z.string().default(""),
  autoFixVideo: z.boolean().default(true),
});
export type CreativeExtensions = z.infer<typeof creativeExtensionsSchema>;

export const creativeTabSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1, "创意组名称不能为空"),
  assetIds: z
    .array(z.string().min(1))
    .max(50, "单创意组最多关联 50 个素材")
    .default([]),
  adTexts: z
    .array(z.string())
    .max(5, "单个创意组最多包含 5 条广告文案")
    .default([""]),
  landingPageType: z.enum(["web", "app_store"]).default("web"),
  landingPageUrl: z.string().default(""),
  cta: ctaSchema.default("查看详情"),
  extensions: creativeExtensionsSchema.default({}),
  sourcePackageId: z.string().nullable().optional(),
});
export type CreativeTab = z.infer<typeof creativeTabSchema>;

export const interactiveStyleSchema = z.enum([
  "none",
  "display_card",
  "gift_code",
  "countdown",
]);
export type InteractiveStyle = z.infer<typeof interactiveStyleSchema>;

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
    pangleBlockList: z.string().default("none"),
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
    customIdentityEnabled: z.boolean().default(false),
    customIdentityName: z.string().default(""),
    interactiveStyle: interactiveStyleSchema.default("none"),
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

export const PRESET_COUNTRY_GROUPS = [
  { label: "北美核心", countries: ["美国 (US)", "加拿大 (CA)"] },
  { label: "西欧重点", countries: ["英国 (GB)", "德国 (DE)", "法国 (FR)"] },
  {
    label: "亚太发达",
    countries: ["日本 (JP)", "韩国 (KR)", "澳大利亚 (AU)", "新加坡 (SG)"],
  },
  {
    label: "东南亚",
    countries: ["新加坡 (SG)", "马来西亚 (MY)", "泰国 (TH)", "印度尼西亚 (ID)"],
  },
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

export const PRESET_REGION_TAGS = [
  "T1核心市场",
  "高客单区",
  "放量测试",
  "英语区",
  "东南亚新兴",
] as const;

export const PRESET_PANGLE_BLOCK_LISTS = [
  { value: "none", label: "不使用媒体屏蔽列表" },
  {
    value: "pangle_low_cvr_ecomm",
    label: "Pangle 电商低转化媒体屏蔽包 (128 个媒体)",
  },
  {
    value: "pangle_high_bounce",
    label: "Pangle 高误触跳出流量屏蔽清单 (86 个媒体)",
  },
  {
    value: "pangle_brand_safety",
    label: "品牌安全严格过滤列表 (240 个媒体)",
  },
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
  "美妆护肤护理",
  "服饰鞋帽箱包",
  "家电数码",
  "手机电脑",
  "游戏",
  "运动户外",
  "家居日用品",
  "家居装修",
  "母婴",
  "旅游",
  "电子商务(非应用)",
  "商务服务",
  "教育",
  "生活服务",
  "应用软件",
  "宠物生活",
  "新闻资讯",
  "车辆与运输",
  "餐饮美食",
  "金融",
] as const;

export const PRESET_AUDIENCES = [
  "近30天加购未下单用户",
  "官网高价值访客(Lookalike 2%)",
  "视频完播互动人群",
  "历史已转化老客(排除用)",
  "品牌粉丝及主页互动人群",
] as const;

export const PRESET_PURCHASE_INTENTS = [
  "高转化电商买家",
  "美妆护肤高频复购",
  "节日送礼高意向",
  "折扣敏感型消费者",
  "新品尝鲜消费人群",
] as const;

export const PRESET_VIDEO_CATEGORIES = [
  "美妆教程与测评",
  "开箱与好物推荐",
  "生活方式Vlog",
  "剧情短剧",
  "科技数码评测",
  "健身运动教学",
] as const;

export const PRESET_CREATOR_CATEGORIES = [
  "美妆时尚达人",
  "生活好物博主",
  "垂直测评KOL",
  "娱乐搞笑创作者",
] as const;

export const PRESET_HASHTAG_INTERACTIONS = [
  "#TikTokMadeMeBuyIt",
  "#SkincareRoutine",
  "#GlowUp",
  "#Unboxing",
  "#BeautyHacks",
] as const;

export const PRESET_PANGLE_PACKAGES = [
  { value: "all", label: "不限流量包" },
  { value: "high_value", label: "高价值转化流量包" },
  { value: "ecommerce", label: "跨境电商精选流量包" },
  { value: "gaming", label: "重度游戏变现流量包" },
] as const;

export const PRESET_OS_VERSIONS = [
  "不限",
  "iOS 15.0+",
  "iOS 16.0+",
  "iOS 17.0+",
  "Android 11.0+",
  "Android 12.0+",
  "Android 13.0+",
] as const;

export const PRESET_DEVICE_MODELS = [
  "iPhone 15 / 15 Pro",
  "iPhone 14 / 14 Pro",
  "iPhone 13 系列",
  "Samsung Galaxy S23/S24",
  "Google Pixel 系列",
] as const;

export const PRESET_NETWORK_TYPES = ["WIFI", "2G", "3G", "4G", "5G"] as const;

export const PRESET_CARRIERS = [
  "AT&T",
  "Verizon",
  "T-Mobile",
  "Vodafone",
  "Orange",
  "SoftBank",
] as const;

export const PRESET_ISP_OPTIONS = [
  "不限",
  "移动运营商",
  "固定宽带",
] as const;

export const PRESET_INTERACTIVE_STYLES = [
  { value: "none", label: "不使用互动样式" },
  { value: "display_card", label: "展示卡片 (Display Card)" },
  { value: "gift_code", label: "优惠券礼盒 (Gift Code)" },
  { value: "countdown", label: "限时倒计时贴纸 (Countdown)" },
] as const;

export const PRESET_INSTANT_PAGES = [
  { value: "instant_serum_v1", label: "NovaGlow 水光精华即时体验页 v1" },
  { value: "instant_holiday_bundle", label: "黑五组合装极速加载落地页" },
  { value: "instant_brand_story", label: "品牌旗舰故事与领券页" },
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
        mode: "include",
        countries: ["美国 (US)", "加拿大 (CA)"],
        languages: ["英语"],
        tags: ["T1核心市场"],
        sourcePackageId: null,
      },
    ],
    placement: {
      type: "auto",
      pangleBlockList: "none",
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
        interests: ["美妆护肤护理"],
        extensions: targetingExtensionsSchema.parse({}),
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
      customIdentityEnabled: false,
      customIdentityName: "",
      interactiveStyle: "none",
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
        extensions: creativeExtensionsSchema.parse({}),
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
        mode: "include",
        countries: ["美国 (US)", "加拿大 (CA)"],
        languages: ["英语"],
        tags: ["T1核心市场"],
        sourcePackageId: null,
      },
      {
        id: "reg_demo_eu",
        name: "西欧高客单区",
        mode: "include",
        countries: ["英国 (GB)", "德国 (DE)", "法国 (FR)"],
        languages: ["英语", "德语", "法语"],
        tags: ["高客单区"],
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
        interests: ["美妆护肤护理", "服饰鞋帽箱包"],
        extensions: targetingExtensionsSchema.parse({
          networkTypes: ["WIFI", "5G"],
        }),
        sourcePackageId: null,
      },
      {
        id: "tgt_demo_broad",
        name: "25-44泛人群放量包",
        gender: "all",
        ages: ["25-34", "35-44"],
        os: "all",
        spendingPower: "all",
        interests: ["家居日用品"],
        extensions: targetingExtensionsSchema.parse({}),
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
        extensions: creativeExtensionsSchema.parse({}),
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
        extensions: creativeExtensionsSchema.parse({}),
        sourcePackageId: null,
      },
    ],
  };
}
