package com.campaign.domain.adapter;

import com.campaign.domain.compiler.CompileResult.CompiledAd;
import com.campaign.domain.compiler.CompileResult.CompiledAdGroup;
import com.campaign.domain.compiler.WorkspaceDraftPayload.ChannelBinding;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * Meta 渠道兼容性校验与载荷转换适配器。
 */
public final class MetaAdapter implements PlatformAdapter {

    private static final Set<String> META_VIDEO_RATIOS = Set.of("4:5", "1:1", "9:16");

    @Override
    public String platform() {
        return "meta";
    }

    @Override
    public String displayName() {
        return "Meta Ads";
    }

    @Override
    public AdapterValidationResult validate(
            CompiledAdGroup adGroup,
            ChannelBinding binding,
            Map<String, AdapterMediaAssetInfo> assetsById
    ) {
        List<ValidationMessage> messages = new ArrayList<>();
        validateBindingAndPlacement(adGroup, binding, messages);
        validateAds(adGroup, assetsById, messages);
        return new AdapterValidationResult("meta", PlatformAdapter.deriveStatus(messages), List.copyOf(messages));
    }

    private void validateBindingAndPlacement(
            CompiledAdGroup adGroup,
            ChannelBinding binding,
            List<ValidationMessage> messages
    ) {
        if (binding == null || isBlank(binding.adAccountId())) {
            messages.add(new ValidationMessage("error", "META_MISSING_AD_ACCOUNT", "未绑定 Meta 广告账户"));
        }
        if (binding == null || isBlank(binding.identityId())) {
            messages.add(new ValidationMessage(
                    "error",
                    "META_MISSING_IDENTITY",
                    "未绑定 Meta 发帖身份（Facebook 主页）"
            ));
        }
        if ("conversion".equals(adGroup.bidding().optimizationGoal())
                && (binding == null || isBlank(binding.pixelId()))) {
            messages.add(new ValidationMessage(
                    "error",
                    "META_MISSING_PIXEL_FOR_CONVERSION",
                    "优化目标为转化（conversion）时，必须绑定 Meta Pixel"
            ));
        }
        String placementType = adGroup.placement().type();
        if ("tiktok_only".equals(placementType) || "tiktok_pangle".equals(placementType)) {
            messages.add(new ValidationMessage(
                    "warning",
                    "META_PLACEMENT_FALLBACK",
                    "选用了 TikTok 专属版位配置，分发至 Meta 时将自动回退为 Meta 自动版位"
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
        boolean badVideoRatioReported = false;

        for (CompiledAd ad : adGroup.ads()) {
            List<AdapterMediaAssetInfo> validAssets = ad.creative().assetIds().stream()
                    .map(assetsById::get)
                    .filter(Objects::nonNull)
                    .toList();
            String url = ad.creative().landingPageUrl() == null ? "" : ad.creative().landingPageUrl().trim();
            boolean urlValid = url.startsWith("https://");

            if (!missingReported && (validAssets.isEmpty() || !urlValid)) {
                missingReported = true;
                messages.add(new ValidationMessage(
                        "error",
                        "META_MISSING_ASSET_OR_HTTPS_URL",
                        "创意组缺少有效素材，或目标页 URL 未以 https:// 开头"
                ));
            }
            List<String> nonEmptyTexts = ad.creative().adTexts().stream()
                    .map(String::trim)
                    .filter(t -> !t.isEmpty())
                    .toList();
            if (!longTextReported && nonEmptyTexts.stream().anyMatch(t -> t.length() > 125)) {
                longTextReported = true;
                messages.add(new ValidationMessage(
                        "warning",
                        "META_TEXT_OVER_125",
                        "单条广告文案超过 125 字符，将触发 Meta 正文折叠阈值"
                ));
            }
            for (AdapterMediaAssetInfo asset : validAssets) {
                if (!badVideoRatioReported
                        && "video".equals(asset.type())
                        && !META_VIDEO_RATIOS.contains(asset.aspectRatio())) {
                    badVideoRatioReported = true;
                    messages.add(new ValidationMessage(
                            "warning",
                            "META_VIDEO_RATIO_UNSUPPORTED",
                            "视频素材「" + asset.name() + "」比例为 " + asset.aspectRatio()
                                    + "，Meta 建议使用 4:5、1:1 或 9:16"
                    ));
                }
            }
        }
    }

    @Override
    public PlatformTransformedPayload transform(CompiledAdGroup adGroup, ChannelBinding binding) {
        String placementType = adGroup.placement().type();
        String placementMode = ("tiktok_only".equals(placementType) || "tiktok_pangle".equals(placementType))
                ? "meta_auto_fallback"
                : "meta_auto";
        return new PlatformTransformedPayload(
                "meta",
                binding.adAccountId(),
                binding.identityId(),
                binding.pixelId(),
                placementMode,
                adGroup.name(),
                adGroup.ads().size()
        );
    }

    private static boolean isBlank(String val) {
        return val == null || val.isBlank();
    }
}
