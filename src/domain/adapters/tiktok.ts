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

const tiktokExtraFieldsSchema = z.object({
  sparkAdsEnabled: z.boolean().optional(),
  commentsEnabled: z.boolean().optional(),
  videoDownloadEnabled: z.boolean().optional(),
});

export const TikTokAdapter: PlatformAdapter = {
  platform: "tiktok",
  displayName: "TikTok Ads",
  capabilities: {
    supportsCbo: true,
    maxAdTextLengthRecommended: 100,
    preferredAspectRatios: ["9:16"],
    requiresPixelForConversion: true,
  },
  extraFieldsSchema: tiktokExtraFieldsSchema,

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
        code: "TIKTOK_MISSING_AD_ACCOUNT",
        message: "未绑定 TikTok 广告账户",
      });
    }
    if (!binding.identityId.trim()) {
      messages.push({
        level: "error",
        code: "TIKTOK_MISSING_IDENTITY",
        message: "未绑定 TikTok 发帖身份",
      });
    }
    if (
      adGroup.bidding.optimizationGoal === "conversion" &&
      !binding.pixelId?.trim()
    ) {
      messages.push({
        level: "error",
        code: "TIKTOK_MISSING_PIXEL_FOR_CONVERSION",
        message: "优化目标为转化（conversion）时，必须绑定 TikTok Pixel",
      });
    }

    let missingAssetOrTextReported = false;
    let longTextReported = false;
    let nonVerticalReported = false;
    let longVideoReported = false;

    for (const ad of adGroup.ads) {
      const validAssets = ad.creative.assetIds
        .map((id) => assetsById.get(id))
        .filter((a): a is AdapterMediaAssetInfo => Boolean(a));

      const nonEmptyTexts = ad.creative.adTexts
        .map((t) => t.trim())
        .filter((t) => t.length > 0);

      if ((validAssets.length === 0 || nonEmptyTexts.length === 0) && !missingAssetOrTextReported) {
        missingAssetOrTextReported = true;
        messages.push({
          level: "error",
          code: "TIKTOK_MISSING_CREATIVE_ASSET_OR_TEXT",
          message: "创意组缺少有效素材或广告文案为空",
        });
      }

      if (!longTextReported && nonEmptyTexts.some((t) => t.length > 100)) {
        longTextReported = true;
        messages.push({
          level: "warning",
          code: "TIKTOK_TEXT_TOO_LONG",
          message: "单条广告文案超过 100 字符，在 TikTok 信息流中可能被截断",
        });
      }

      for (const asset of validAssets) {
        if (!nonVerticalReported && asset.aspectRatio !== "9:16") {
          nonVerticalReported = true;
          messages.push({
            level: "warning",
            code: "TIKTOK_NON_VERTICAL_ASPECT_RATIO",
            message: `素材「${asset.name}」比例为 ${asset.aspectRatio}，TikTok 推荐使用 9:16 竖屏素材`,
          });
        }
        if (
          !longVideoReported &&
          asset.type === "video" &&
          asset.durationSec !== null &&
          asset.durationSec > 60
        ) {
          longVideoReported = true;
          messages.push({
            level: "warning",
            code: "TIKTOK_VIDEO_DURATION_OVER_60S",
            message: `视频素材「${asset.name}」时长 ${asset.durationSec} 秒超过 60 秒建议阈值`,
          });
        }
      }
    }

    return {
      platform: "tiktok",
      status: deriveStatusFromMessages(messages),
      messages,
    };
  },

  transform(
    adGroup: CompiledAdGroup,
    binding: ChannelBinding
  ): PlatformTransformedPayload {
    return {
      platform: "tiktok",
      adAccountId: binding.adAccountId,
      identityId: binding.identityId,
      pixelId: binding.pixelId,
      placementMode: adGroup.placement.type,
      adGroupName: adGroup.name,
      adCount: adGroup.ads.length,
    };
  },
};
