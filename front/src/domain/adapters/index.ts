import type { ChannelBinding, Platform } from "@/contracts/ad-creator";
import type { CompiledAdGroup } from "@/domain/compiler";

export type ValidationLevel = "pass" | "warning" | "error";

export interface ValidationMessage {
  level: "warning" | "error";
  code: string;
  message: string;
}

export interface AdapterValidationResult {
  platform: Platform;
  status: ValidationLevel;
  messages: ValidationMessage[];
}

export interface AdapterMediaAssetInfo {
  id: string;
  name: string;
  type: string;
  aspectRatio: string;
  durationSec: number | null;
}

const META_VIDEO_RATIOS = new Set(["4:5", "1:1", "9:16"]);

function deriveStatus(messages: ValidationMessage[]): ValidationLevel {
  if (messages.some((m) => m.level === "error")) return "error";
  if (messages.some((m) => m.level === "warning")) return "warning";
  return "pass";
}

function validateTikTok(
  adGroup: CompiledAdGroup,
  binding: ChannelBinding,
  assetsById: ReadonlyMap<string, AdapterMediaAssetInfo>
): AdapterValidationResult {
  const messages: ValidationMessage[] = [];
  if (!binding.adAccountId.trim()) {
    messages.push({ level: "error", code: "TIKTOK_MISSING_AD_ACCOUNT", message: "未绑定 TikTok 广告账户" });
  }
  if (!binding.identityId.trim()) {
    messages.push({ level: "error", code: "TIKTOK_MISSING_IDENTITY", message: "未绑定 TikTok 发帖身份" });
  }
  if (adGroup.bidding.optimizationGoal === "conversion" && !binding.pixelId?.trim()) {
    messages.push({
      level: "error",
      code: "TIKTOK_MISSING_PIXEL_FOR_CONVERSION",
      message: "优化目标为转化（conversion）时，必须绑定 TikTok Pixel",
    });
  }
  let missing = false;
  let longText = false;
  let nonVertical = false;
  let longVideo = false;
  for (const ad of adGroup.ads) {
    const validAssets = ad.creative.assetIds
      .map((id) => assetsById.get(id))
      .filter((a): a is AdapterMediaAssetInfo => Boolean(a));
    const texts = ad.creative.adTexts.map((t) => t.trim()).filter(Boolean);
    if ((validAssets.length === 0 || texts.length === 0) && !missing) {
      missing = true;
      messages.push({
        level: "error",
        code: "TIKTOK_MISSING_CREATIVE_ASSET_OR_TEXT",
        message: "创意组缺少有效素材或广告文案为空",
      });
    }
    if (!longText && texts.some((t) => t.length > 100)) {
      longText = true;
      messages.push({
        level: "warning",
        code: "TIKTOK_TEXT_TOO_LONG",
        message: "单条广告文案超过 100 字符，在 TikTok 信息流中可能被截断",
      });
    }
    for (const asset of validAssets) {
      if (!nonVertical && asset.aspectRatio !== "9:16") {
        nonVertical = true;
        messages.push({
          level: "warning",
          code: "TIKTOK_NON_VERTICAL_ASPECT_RATIO",
          message: `素材「${asset.name}」比例为 ${asset.aspectRatio}，TikTok 推荐使用 9:16 竖屏素材`,
        });
      }
      if (!longVideo && asset.type === "video" && asset.durationSec !== null && asset.durationSec > 60) {
        longVideo = true;
        messages.push({
          level: "warning",
          code: "TIKTOK_VIDEO_DURATION_OVER_60S",
          message: `视频素材「${asset.name}」时长 ${asset.durationSec} 秒超过 60 秒建议阈值`,
        });
      }
    }
  }
  return { platform: "tiktok", status: deriveStatus(messages), messages };
}

function validateMeta(
  adGroup: CompiledAdGroup,
  binding: ChannelBinding,
  assetsById: ReadonlyMap<string, AdapterMediaAssetInfo>
): AdapterValidationResult {
  const messages: ValidationMessage[] = [];
  if (!binding.adAccountId.trim()) {
    messages.push({ level: "error", code: "META_MISSING_AD_ACCOUNT", message: "未绑定 Meta 广告账户" });
  }
  if (!binding.identityId.trim()) {
    messages.push({ level: "error", code: "META_MISSING_IDENTITY", message: "未绑定 Meta 发帖身份（Facebook 主页）" });
  }
  if (adGroup.bidding.optimizationGoal === "conversion" && !binding.pixelId?.trim()) {
    messages.push({
      level: "error",
      code: "META_MISSING_PIXEL_FOR_CONVERSION",
      message: "优化目标为转化（conversion）时，必须绑定 Meta Pixel",
    });
  }
  if (adGroup.placement.type === "tiktok_only" || adGroup.placement.type === "tiktok_pangle") {
    messages.push({
      level: "warning",
      code: "META_PLACEMENT_FALLBACK",
      message: "选用了 TikTok 专属版位配置，分发至 Meta 时将自动回退为 Meta 自动版位",
    });
  }
  let missing = false;
  let longText = false;
  let badRatio = false;
  for (const ad of adGroup.ads) {
    const validAssets = ad.creative.assetIds
      .map((id) => assetsById.get(id))
      .filter((a): a is AdapterMediaAssetInfo => Boolean(a));
    const urlValid = ad.creative.landingPageUrl.trim().startsWith("https://");
    if ((validAssets.length === 0 || !urlValid) && !missing) {
      missing = true;
      messages.push({
        level: "error",
        code: "META_MISSING_ASSET_OR_HTTPS_URL",
        message: "创意组缺少有效素材，或目标页 URL 未以 https:// 开头",
      });
    }
    const texts = ad.creative.adTexts.map((t) => t.trim()).filter(Boolean);
    if (!longText && texts.some((t) => t.length > 125)) {
      longText = true;
      messages.push({
        level: "warning",
        code: "META_TEXT_OVER_125",
        message: "单条广告文案超过 125 字符，将触发 Meta 正文折叠阈值",
      });
    }
    for (const asset of validAssets) {
      if (!badRatio && asset.type === "video" && !META_VIDEO_RATIOS.has(asset.aspectRatio)) {
        badRatio = true;
        messages.push({
          level: "warning",
          code: "META_VIDEO_RATIO_UNSUPPORTED",
          message: `视频素材「${asset.name}」比例为 ${asset.aspectRatio}，Meta 建议使用 4:5、1:1 或 9:16`,
        });
      }
    }
  }
  return { platform: "meta", status: deriveStatus(messages), messages };
}

export function validateAdGroupAcrossPlatforms(
  adGroup: CompiledAdGroup,
  platforms: Platform[],
  channelBindings: Record<Platform, ChannelBinding>,
  assetsById: ReadonlyMap<string, AdapterMediaAssetInfo>
): Record<Platform, AdapterValidationResult> {
  const results = {} as Record<Platform, AdapterValidationResult>;
  for (const platform of platforms) {
    results[platform] =
      platform === "tiktok"
        ? validateTikTok(adGroup, channelBindings.tiktok, assetsById)
        : validateMeta(adGroup, channelBindings.meta, assetsById);
  }
  return results;
}
