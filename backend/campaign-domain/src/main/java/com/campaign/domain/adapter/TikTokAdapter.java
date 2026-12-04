package com.campaign.domain.adapter;

import com.campaign.domain.compiler.CompileResult.CompiledAd;
import com.campaign.domain.compiler.CompileResult.CompiledAdGroup;
import com.campaign.domain.compiler.WorkspaceDraftPayload.ChannelBinding;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * TikTok 渠道兼容性校验与载荷转换适配器。
 */
public final class TikTokAdapter implements PlatformAdapter {

    @Override
    public String platform() {
        return "tiktok";
    }

    @Override
    public String displayName() {
        return "TikTok Ads";
    }

    @Override
    public AdapterValidationResult validate(
            CompiledAdGroup adGroup,
            ChannelBinding binding,
            Map<String, AdapterMediaAssetInfo> assetsById
    ) {
        List<ValidationMessage> messages = new ArrayList<>();
        validateBinding(adGroup, binding, messages);
        validateAds(adGroup, assetsById, messages);
        return new AdapterValidationResult("tiktok", PlatformAdapter.deriveStatus(messages), List.copyOf(messages));
    }

    private void validateBinding(
            CompiledAdGroup adGroup,
            ChannelBinding binding,
            List<ValidationMessage> messages
    ) {
        if (binding == null || isBlank(binding.adAccountId())) {
            messages.add(new ValidationMessage("error", "TIKTOK_MISSING_AD_ACCOUNT", "未绑定 TikTok 广告账户"));
        }
        if (binding == null || isBlank(binding.identityId())) {
            messages.add(new ValidationMessage("error", "TIKTOK_MISSING_IDENTITY", "未绑定 TikTok 发帖身份"));
        }
        if ("conversion".equals(adGroup.bidding().optimizationGoal())
                && (binding == null || isBlank(binding.pixelId()))) {
            messages.add(new ValidationMessage(
                    "error",
                    "TIKTOK_MISSING_PIXEL_FOR_CONVERSION",
                    "优化目标为转化（conversion）时，必须绑定 TikTok Pixel"
            ));
        }
    }

    private void validateAds(
            CompiledAdGroup adGroup,
            Map<String, AdapterMediaAssetInfo> assetsById,
            List<ValidationMessage> messages
    ) {
        boolean missingReported = false;
        boolean longTextReported = false;
        boolean nonVerticalReported = false;
        boolean longVideoReported = false;

        for (CompiledAd ad : adGroup.ads()) {
            List<AdapterMediaAssetInfo> validAssets = ad.creative().assetIds().stream()
                    .map(assetsById::get)
                    .filter(Objects::nonNull)
                    .toList();
            List<String> nonEmptyTexts = ad.creative().adTexts().stream()
                    .map(String::trim)
                    .filter(t -> !t.isEmpty())
                    .toList();

            if (!missingReported && (validAssets.isEmpty() || nonEmptyTexts.isEmpty())) {
                missingReported = true;
                messages.add(new ValidationMessage(
                        "error",
                        "TIKTOK_MISSING_CREATIVE_ASSET_OR_TEXT",
                        "创意组缺少有效素材或广告文案为空"
                ));
            }
            if (!longTextReported && nonEmptyTexts.stream().anyMatch(t -> t.length() > 100)) {
                longTextReported = true;
                messages.add(new ValidationMessage(
                        "warning",
                        "TIKTOK_TEXT_TOO_LONG",
                        "单条广告文案超过 100 字符，在 TikTok 信息流中可能被截断"
                ));
            }
            for (AdapterMediaAssetInfo asset : validAssets) {
                if (!nonVerticalReported && !"9:16".equals(asset.aspectRatio())) {
                    nonVerticalReported = true;
                    messages.add(new ValidationMessage(
                            "warning",
                            "TIKTOK_NON_VERTICAL_ASPECT_RATIO",
                            "素材「" + asset.name() + "」比例为 " + asset.aspectRatio() + "，TikTok 推荐使用 9:16 竖屏素材"
                    ));
                }
                if (!longVideoReported
                        && "video".equals(asset.type())
                        && asset.durationSec() != null
                        && asset.durationSec() > 60) {
                    longVideoReported = true;
                    messages.add(new ValidationMessage(
                            "warning",
                            "TIKTOK_VIDEO_DURATION_OVER_60S",
                            "视频素材「" + asset.name() + "」时长 " + asset.durationSec() + " 秒超过 60 秒建议阈值"
                    ));
                }
            }
        }
    }

    @Override
    public PlatformTransformedPayload transform(CompiledAdGroup adGroup, ChannelBinding binding) {
        return new PlatformTransformedPayload(
                "tiktok",
                binding.adAccountId(),
                binding.identityId(),
                binding.pixelId(),
                adGroup.placement().type(),
                adGroup.name(),
                adGroup.ads().size()
        );
    }

    private static boolean isBlank(String val) {
        return val == null || val.isBlank();
    }
}
