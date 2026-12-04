package com.campaign.domain.adapter;

import com.campaign.domain.adapter.PlatformAdapter.AdapterMediaAssetInfo;
import com.campaign.domain.adapter.PlatformAdapter.AdapterValidationResult;
import com.campaign.domain.compiler.CompileResult.CompiledAdGroup;
import com.campaign.domain.compiler.WorkspaceDraftPayload.ChannelBinding;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 渠道适配器注册表。
 */
public final class PlatformAdapterRegistry {

    private static final Map<String, PlatformAdapter> REGISTRY = Map.of(
            "tiktok", new TikTokAdapter(),
            "meta", new MetaAdapter()
    );

    private PlatformAdapterRegistry() {
    }

    public static PlatformAdapter get(String platform) {
        PlatformAdapter adapter = REGISTRY.get(platform);
        if (adapter == null) {
            throw new IllegalArgumentException("不支持的目标渠道: " + platform);
        }
        return adapter;
    }

    public static Map<String, AdapterValidationResult> validateAdGroupAcrossPlatforms(
            CompiledAdGroup adGroup,
            List<String> platforms,
            Map<String, ChannelBinding> channelBindings,
            Map<String, AdapterMediaAssetInfo> assetsById
    ) {
        Map<String, AdapterValidationResult> results = new LinkedHashMap<>();
        if (platforms == null) {
            return results;
        }
        for (String platform : platforms) {
            PlatformAdapter adapter = REGISTRY.get(platform);
            if (adapter != null) {
                ChannelBinding binding = channelBindings != null ? channelBindings.get(platform) : null;
                results.put(platform, adapter.validate(adGroup, binding, assetsById));
            }
        }
        return results;
    }
}
