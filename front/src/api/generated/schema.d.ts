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
  payload: Record<string, unknown>;
  updatedAt: string;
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
