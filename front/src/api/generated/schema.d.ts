/**
 * 本文件由 contracts/openapi/campaign-api.yaml 映射生成（make gen）。
 * 工单 02 扩充全量鉴权、工作区初始化与个人资产库强类型契约。
 */

export interface ProblemDetail {
  type?: string;
  title: string;
  status: number;
  detail?: string;
  code: string;
  traceId?: string;
  fieldErrors?: Array<{
    field: string;
    message: string;
  }>;
}

export interface OkResponse {
  ok: boolean;
}

export interface HealthResponse {
  status: "UP" | "DOWN";
  service: string;
  database: "UP" | "DOWN";
  databaseMode: string;
  timestamp: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface AuthUserResponse {
  id: string;
  username: string;
  monthlyQuota: number;
  onboardingCompleted: boolean;
  isGuest: boolean;
  createdAt?: string;
}

export interface LoginResponse {
  user: AuthUserResponse;
  isNewUser: boolean;
}

export interface DemoImportSummary {
  regionGroups: number;
  targetingPackages: number;
  biddingTabs: number;
  creativeGroups: number;
  estimatedAdGroups: number;
}

export interface GuestResponse {
  user: AuthUserResponse;
  isNewUser: boolean;
  demoImported: boolean;
  demoSummary: DemoImportSummary;
}

export interface MeResponse {
  user: AuthUserResponse;
}

export interface RegionGroupDto {
  id: string;
  name: string;
  countries: string[];
  languages: string[];
  createdAt?: string;
  updatedAt: string;
}

export interface RegionGroupUpsertRequest {
  name: string;
  countries: string[];
  languages?: string[];
}

export interface TargetingExtensions {
  audienceMode: string;
  includeAudiences: string[];
  excludeAudiences: string[];
  interestKeywords: string[];
  purchaseIntents: string[];
  videoCategories: string[];
  creatorCategories: string[];
  hashtagInteractions: string[];
  pangleTrafficPackage: string;
  osVersion: string;
  deviceModels: string[];
  networkTypes: string[];
  carriers: string[];
  isp: string;
  devicePriceMode: string;
  devicePriceRange: {
    min: number;
    max: number;
  };
}

export interface TargetingPackageDto {
  id: string;
  name: string;
  gender: string;
  ages: string[];
  os: string;
  spendingPower: string;
  interests: string[];
  extensions: TargetingExtensions;
  createdAt?: string;
  updatedAt?: string;
}

export interface TargetingPackageUpsertRequest {
  name: string;
  gender?: string;
  ages?: string[];
  os?: string;
  spendingPower?: string;
  interests?: string[];
  extensions?: TargetingExtensions;
}

export interface CreativeExtensions {
  landingPageSubtype: string;
  instantPageId: string;
  deeplinkPriority: boolean;
  ctaMode: string;
  impressionTrackingUrl: string;
  autoFixVideo: boolean;
}

export interface CreativeGroupDto {
  id: string;
  name: string;
  assetIds: string[];
  adTexts: string[];
  landingPageType: string;
  landingPageUrl: string;
  cta: string;
  extensions: CreativeExtensions;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreativeGroupUpsertRequest {
  name: string;
  assetIds: string[];
  adTexts: string[];
  landingPageType?: string;
  landingPageUrl: string;
  cta?: string;
  extensions?: CreativeExtensions;
}

export interface TitlePackageDto {
  id: string;
  name: string;
  titles: string[];
  createdAt?: string;
  updatedAt?: string;
}

export interface TitlePackageUpsertRequest {
  name: string;
  titles: string[];
}

export interface TemplateDto {
  id: string;
  name: string;
  payload: Record<string, unknown>;
  createdAt?: string;
  updatedAt: string;
}

export interface TemplateUpsertRequest {
  name: string;
  payload: Record<string, unknown>;
}

export interface MediaAssetDto {
  id: string;
  isPreset?: boolean;
  name: string;
  type: "video" | "image" | "carousel";
  fileUrl: string;
  coverUrl: string;
  aspectRatio: string;
  durationSec?: number | null;
  createdAt?: string;
}

export interface AdAccountInfo {
  id: string;
  platform: string;
  name: string;
  currency: string;
  status: string;
}

export interface IdentityInfo {
  id: string;
  platform: string;
  adAccountId: string;
  name: string;
  identityType: string;
}

export interface ProductInfo {
  id: string;
  name: string;
  category: string;
  defaultUrl: string;
}

export interface PixelInfo {
  id: string;
  platform: string;
  adAccountId: string;
  name: string;
  externalId: string;
}

export interface QuotaSnapshot {
  used: number;
  limit: number;
  remaining: number;
  periodStartUtc: string;
}

export interface CampaignSummaryDto {
  id: string;
  name: string;
  objective: string;
  campaignType: string;
  budgetMode: string;
  cboBudgetType: string | null;
  cboBudgetAmount: number | null;
}

export interface ActiveDraftDto {
  id: string;
  name: string;
  version: number;
  payload: WorkspaceDraftPayload;
  updatedAt: string;
}

export interface SaveDraftRequest {
  name?: string;
  version: number;
  payload: WorkspaceDraftPayload;
}

export interface ChannelBinding {
  adAccountId: string;
  identityId: string;
  pixelId: string | null;
}

export interface RegionTab {
  id: string;
  name: string;
  mode: "include" | "exclude";
  countries: string[];
  languages: string[];
  tags: string[];
  sourcePackageId?: string | null;
}

export interface TargetingTab {
  id: string;
  name: string;
  gender: "all" | "male" | "female";
  ages: string[];
  os: "all" | "ios" | "android";
  spendingPower: "all" | "high";
  interests: string[];
  extensions?: TargetingExtensions;
  sourcePackageId?: string | null;
}

export interface BiddingTab {
  id: string;
  name: string;
  budgetType: "daily" | "lifetime";
  budgetAmount: number;
  startTime: string;
  endTime: string | null;
  optimizationGoal: "click" | "lp_view" | "conversion";
  bidStrategy: "cost_cap" | "max_delivery";
  bidAmount: number;
  pacing: "standard" | "accelerated";
}

export interface CreativeTab {
  id: string;
  name: string;
  assetIds: string[];
  adTexts: string[];
  landingPageType: "web" | "app_store";
  landingPageUrl: string;
  cta: string;
  extensions?: CreativeExtensions;
  sourcePackageId?: string | null;
}

export interface SplitRules {
  region: "campaign" | "ad_group";
  targeting: "campaign" | "ad_group";
  bidding: "campaign" | "ad_group";
  creative: "campaign" | "ad_group" | "ad";
}

export interface WorkspaceDraftPayload {
  entry: {
    mode: "create" | "append";
    targetCampaignId: string | null;
    targetCampaignSnapshot: CampaignSummaryDto | null;
    campaignType: "manual" | "smart_plus" | "smart_plus_v2";
  };
  basic: {
    platforms: Array<"tiktok" | "meta">;
    channelBindings: Record<string, ChannelBinding>;
    objective: string;
    productId: string;
    clickTrackingUrl: string;
  };
  campaign: {
    nameTemplate: string;
    budgetMode: "abo" | "cbo";
    cboBudgetType: "daily" | "lifetime";
    cboBudgetAmount: number;
  };
  delivery: {
    adGroupNameTemplate: string;
    optimizationLocation: "landing_page" | "app";
  };
  regions: RegionTab[];
  placement: {
    type: "auto" | "tiktok_only" | "tiktok_pangle";
    pangleBlockList: string;
    searchAdsEnabled: boolean;
    commentsEnabled: boolean;
    videoDownloadEnabled: boolean;
    videoSharingEnabled: boolean;
  };
  targetings: TargetingTab[];
  biddings: BiddingTab[];
  creativeSettings: {
    smartCreativeEnabled: boolean;
    adNameTemplate: string;
    sparkAdsEnabled: boolean;
    customIdentityEnabled: boolean;
    customIdentityName: string;
    interactiveStyle: string;
  };
  creatives: CreativeTab[];
  splitRules: SplitRules;
}

export interface CompileFormula {
  regionsCount: number;
  targetingsCount: number;
  biddingsCount: number;
  creativesCount: number;
  campaignsCount: number;
  adGroupsCount: number;
  adsCount: number;
  estimatedDailyBudgetUsd: number;
  expression: string;
}

export interface CompiledAd {
  key: string;
  index: number;
  name: string;
  creativeTabId: string;
  creativeName: string;
  creative: CreativeTab;
  smartCreativeEnabled: boolean;
  sparkAdsEnabled: boolean;
}

export interface CompiledAdGroup {
  key: string;
  globalIndex: number;
  indexInCampaign: number;
  campaignKey: string;
  campaignName: string;
  name: string;
  regionTabId: string;
  targetingTabId: string;
  biddingTabId: string;
  creativeTabIds: string[];
  budgetMaskedByCbo: boolean;
  effectiveBudgetType: string | null;
  effectiveBudgetAmount: number | null;
  ads: CompiledAd[];
}

export interface CompiledCampaign {
  key: string;
  index: number;
  name: string;
  mode: string;
  existingCampaignId: string | null;
  objective: string;
  campaignType: string;
  budgetMode: string;
  cboBudgetType: string | null;
  cboBudgetAmount: number | null;
  adGroups: CompiledAdGroup[];
}

export interface ValidationMessage {
  level: "warning" | "error";
  code: string;
  message: string;
}

export interface AdapterValidationResult {
  platform: string;
  status: "pass" | "warning" | "error";
  messages: ValidationMessage[];
}

export interface CompilePreviewRequest {
  payload: WorkspaceDraftPayload;
  excludedGroupKeys?: string[];
}

export interface CompilePreviewResponse {
  ok: boolean;
  errorCode: string | null;
  message: string | null;
  formula: CompileFormula;
  effectiveBudgetMode: string;
  mode: string;
  campaigns: CompiledCampaign[];
  adGroups: CompiledAdGroup[];
  validationsByGroupKey: Record<string, Record<string, AdapterValidationResult>>;
}

export interface SubmitTaskRequest {
  clientRequestId: string;
  excludedGroupKeys?: string[];
}

export interface AdTaskSummaryDto {
  id: string;
  clientRequestId: string;
  mode: string;
  campaignsCount: number;
  adGroupsCount: number;
  adsCount: number;
  totalDeploymentsAdsCount: number;
  status: string;
  createdAt: string;
}

export interface PlatformDeploymentDto {
  id: string;
  adGroupId: string;
  platform: string;
  adAccountId: string;
  identityId: string;
  pixelId: string | null;
  adCount: number;
  validationStatus: string;
  validationMessages: ValidationMessage[];
}

export interface AdTaskDetailDto extends AdTaskSummaryDto {
  platforms: string[];
  splitRules: SplitRules;
  campaigns: Array<{
    id: string;
    name: string;
    objective: string;
    campaignType: string;
    budgetMode: string;
    cboBudgetType: string | null;
    cboBudgetAmount: number | null;
  }>;
  adGroups: Array<{
    id: string;
    campaignId: string;
    name: string;
    budgetMaskedByCbo: boolean;
    effectiveBudgetType: string | null;
    effectiveBudgetAmount: number | null;
  }>;
  deployments: PlatformDeploymentDto[];
}

export interface WorkspaceInitResponse {
  user: AuthUserResponse;
  masterData: {
    adAccounts: AdAccountInfo[];
    identities: IdentityInfo[];
    products: ProductInfo[];
    pixels: PixelInfo[];
    mediaAssets: MediaAssetDto[];
  };
  packages: {
    regions: RegionGroupDto[];
    targetings: TargetingPackageDto[];
    creatives: CreativeGroupDto[];
    titles: TitlePackageDto[];
  };
  templates: TemplateDto[];
  quota: QuotaSnapshot;
  existingCampaigns: CampaignSummaryDto[];
  activeDraft: ActiveDraftDto | null;
  features: {
    blobUploadEnabled: boolean;
  };
}
