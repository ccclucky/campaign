import { z } from "zod";
import type { ChannelBinding } from "@/contracts/ad-creator";
import type { CompiledAdGroup } from "@/domain/compiler";
import {
  deriveStatusFromMessages,
  type AdapterMediaAssetInfo,
  type AdapterValidationResult,
  type PlatformAdapter,
  type PlatformTransformedPayload,
  type ValidationMessage,
} from "./types";

const metaExtraFieldsSchema = z.object({
  advantagePlusPlacementFallback: z.boolean().optional(),
});

const META_VIDEO_RATIOS = new Set(["4:5", "1:1", "9:16"]);

export const MetaAdapter: PlatformAdapter = {
  platform: "meta",
  displayName: "Meta Ads",
  capabilities: {
    supportsCbo: true,
    maxAdTextLengthRecommended: 125,
    preferredAspectRatios: ["4:5", "1:1", "9:16"],
    requiresPixelForConversion: true,
  },
  extraFieldsSchema: metaExtraFieldsSchema,

  validate(
    adGroup: CompiledAdGroup,
    binding: ChannelBinding,
    assetsById: ReadonlyMap<string, AdapterMediaAssetInfo>
  ): AdapterValidationResult {
    const messages: ValidationMessage[] = [];

    // Error 规则
    if (!binding.adAccountId.trim()) {
      messages.push({
        level: "error",
        code: "META_MISSING_AD_ACCOUNT",
        message: "未绑定 Meta 广告账户",
      });
    }
    if (!binding.identityId.trim()) {
      messages.push({
        level: "error",
        code: "META_MISSING_IDENTITY",
        message: "未绑定 Meta 发帖身份（Facebook 主页）",
      });
    }
    if (
      adGroup.bidding.optimizationGoal === "conversion" &&
      !binding.pixelId?.trim()
    ) {
      messages.push({
        level: "error",
        code: "META_MISSING_PIXEL_FOR_CONVERSION",
        message: "优化目标为转化（conversion）时，必须绑定 Meta Pixel",
      });
    }

    // Warning：TikTok 专属版位自动回退为 Meta 自动版位
    if (
      adGroup.placement.type === "tiktok_only" ||
      adGroup.placement.type === "tiktok_pangle"
    ) {
      messages.push({
        level: "warning",
        code: "META_PLACEMENT_FALLBACK",
        message: "选用了 TikTok 专属版位配置，分发至 Meta 时将自动回退为 Meta 自动版位",
      });
    }

    let missingAssetOrUrlReported = false;
    let longTextReported = false;
    let badVideoRatioReported = false;

    for (const ad of adGroup.ads) {
      const validAssets = ad.creative.assetIds
        .map((id) => assetsById.get(id))
        .filter((a): a is AdapterMediaAssetInfo => Boolean(a));

      const urlValid = ad.creative.landingPageUrl.trim().startsWith("https://");

      if ((validAssets.length === 0 || !urlValid) && !missingAssetOrUrlReported) {
        missingAssetOrUrlReported = true;
        messages.push({
          level: "error",
          code: "META_MISSING_ASSET_OR_HTTPS_URL",
          message: "创意组缺少有效素材，或目标页 URL 未以 https:// 开头",
        });
      }

      const nonEmptyTexts = ad.creative.adTexts
        .map((t) => t.trim())
        .filter((t) => t.length > 0);
      if (!longTextReported && nonEmptyTexts.some((t) => t.length > 125)) {
        longTextReported = true;
        messages.push({
          level: "warning",
          code: "META_TEXT_OVER_125",
          message: "单条广告文案超过 125 字符，将触发 Meta 正文折叠阈值",
        });
      }

      for (const asset of validAssets) {
        if (
          !badVideoRatioReported &&
          asset.type === "video" &&
          !META_VIDEO_RATIOS.has(asset.aspectRatio)
        ) {
          badVideoRatioReported = true;
          messages.push({
            level: "warning",
            code: "META_VIDEO_RATIO_UNSUPPORTED",
            message: `视频素材「${asset.name}」比例为 ${asset.aspectRatio}，Meta 建议使用 4:5、1:1 或 9:16`,
          });
        }
      }
    }

    return {
      platform: "meta",
      status: deriveStatusFromMessages(messages),
      messages,
    };
  },

  transform(
    adGroup: CompiledAdGroup,
    binding: ChannelBinding
  ): PlatformTransformedPayload {
    const placementMode =
      adGroup.placement.type === "tiktok_only" ||
      adGroup.placement.type === "tiktok_pangle"
        ? "meta_auto_fallback"
        : "meta_auto";
    return {
      platform: "meta",
      adAccountId: binding.adAccountId,
      identityId: binding.identityId,
      pixelId: binding.pixelId,
      placementMode,
      adGroupName: adGroup.name,
      adCount: adGroup.ads.length,
    };
  },
};
