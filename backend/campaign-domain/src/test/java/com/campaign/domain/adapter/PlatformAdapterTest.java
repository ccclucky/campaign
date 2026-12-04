package com.campaign.domain.adapter;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.campaign.domain.adapter.PlatformAdapter.AdapterMediaAssetInfo;
import com.campaign.domain.adapter.PlatformAdapter.AdapterValidationResult;
import com.campaign.domain.compiler.AdPlanCompiler;
import com.campaign.domain.compiler.CompileResult;
import com.campaign.domain.compiler.CompileResult.CompiledAdGroup;
import com.campaign.domain.compiler.WorkspaceDraftPayload;
import com.campaign.domain.compiler.WorkspaceDraftPayload.BasicConfig;
import com.campaign.domain.compiler.WorkspaceDraftPayload.BiddingTab;
import com.campaign.domain.compiler.WorkspaceDraftPayload.CampaignConfig;
import com.campaign.domain.compiler.WorkspaceDraftPayload.ChannelBinding;
import com.campaign.domain.compiler.WorkspaceDraftPayload.CreativeSettings;
import com.campaign.domain.compiler.WorkspaceDraftPayload.CreativeTab;
import com.campaign.domain.compiler.WorkspaceDraftPayload.DeliveryConfig;
import com.campaign.domain.compiler.WorkspaceDraftPayload.EntryConfig;
import com.campaign.domain.compiler.WorkspaceDraftPayload.PlacementConfig;
import com.campaign.domain.compiler.WorkspaceDraftPayload.RegionTab;
import com.campaign.domain.compiler.WorkspaceDraftPayload.SplitRules;
import com.campaign.domain.compiler.WorkspaceDraftPayload.TargetingTab;
import com.campaign.domain.model.CreativeExtensions;
import com.campaign.domain.model.TargetingExtensions;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class PlatformAdapterTest {

    @Test
    void tiktokAndMetaShouldPassWhenBindingsAndAssetsAreValid() {
        CompiledAdGroup adGroup = compileSingle("auto", "https://shop.novaglow.test/p/1", "conversion");
        Map<String, AdapterMediaAssetInfo> assets = Map.of(
                "a1", new AdapterMediaAssetInfo("a1", "竖屏视频", "video", "9:16", 15)
        );

        Map<String, AdapterValidationResult> results = PlatformAdapterRegistry.validateAdGroupAcrossPlatforms(
                adGroup,
                List.of("tiktok", "meta"),
                Map.of(
                        "tiktok", new ChannelBinding("acc_tt", "id_tt", "px_tt"),
                        "meta", new ChannelBinding("acc_meta", "id_meta", "px_meta")
                ),
                assets
        );

        assertEquals("pass", results.get("tiktok").status());
        assertEquals("pass", results.get("meta").status());
    }

    @Test
    void metaShouldWarnPlacementFallbackAndErrorOnNonHttpsUrl() {
        CompiledAdGroup adGroup = compileSingle("tiktok_pangle", "http://insecure.test/p/1", "conversion");
        Map<String, AdapterMediaAssetInfo> assets = Map.of(
                "a1", new AdapterMediaAssetInfo("a1", "竖屏视频", "video", "9:16", 15)
        );

        AdapterValidationResult metaRes = PlatformAdapterRegistry.get("meta").validate(
                adGroup,
                new ChannelBinding("acc_meta", "id_meta", ""),
                assets
        );

        assertEquals("error", metaRes.status());
        assertTrue(metaRes.messages().stream().anyMatch(m -> "META_MISSING_PIXEL_FOR_CONVERSION".equals(m.code())));
        assertTrue(metaRes.messages().stream().anyMatch(m -> "META_PLACEMENT_FALLBACK".equals(m.code())));
        assertTrue(metaRes.messages().stream().anyMatch(m -> "META_MISSING_ASSET_OR_HTTPS_URL".equals(m.code())));
    }

    private CompiledAdGroup compileSingle(String placementType, String url, String goal) {
        WorkspaceDraftPayload draft = new WorkspaceDraftPayload(
                new EntryConfig("create", null, null, "manual"),
                new BasicConfig(List.of("tiktok", "meta"), Map.of(), "销量", "prod_1", ""),
                new CampaignConfig("{推广目标}_{日期}_{序号}", "abo", "daily", 500.0),
                new DeliveryConfig("{推广目标}_{序号}", "landing_page"),
                List.of(new RegionTab("r1", "北美", "include", List.of("美国 (US)"), List.of("英语"),
                        List.of(), null)),
                new PlacementConfig(placementType, "none", true, true, false, true),
                List.of(new TargetingTab("t1", "核心", "all", List.of("18-24"), "all", "all",
                        List.of(), TargetingExtensions.empty(), null)),
                List.of(new BiddingTab("b1", "出价", "daily", 50.0, "2026-12-05T08:00", null,
                        goal, "cost_cap", 1.0, "standard")),
                new CreativeSettings(false, "{创意组}_{序号}", false, false, "", "none"),
                List.of(new CreativeTab("c1", "开箱", List.of("a1"), List.of("好物推荐"),
                        "web", url, "立即购买", CreativeExtensions.empty(), null)),
                new SplitRules("ad_group", "ad_group", "ad_group", "ad_group")
        );
        CompileResult result = AdPlanCompiler.compile(draft, Instant.parse("2026-12-05T08:00:00Z"));
        return result.adGroups().get(0);
    }
}
