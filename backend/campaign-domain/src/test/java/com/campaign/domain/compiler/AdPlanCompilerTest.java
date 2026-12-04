package com.campaign.domain.compiler;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.campaign.domain.compiler.AdPlanCompiler.MacroContext;
import com.campaign.domain.compiler.CompileResult.CompileErrorCode;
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
import com.campaign.domain.compiler.WorkspaceDraftPayload.TargetCampaignSnapshot;
import com.campaign.domain.compiler.WorkspaceDraftPayload.TargetingTab;
import com.campaign.domain.model.CreativeExtensions;
import com.campaign.domain.model.TargetingExtensions;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;

class AdPlanCompilerTest {

    private static final Instant FIXED_NOW = Instant.parse("2026-12-05T08:00:00Z");

    @Test
    void compile2x2x1x2ShouldProduce8AdGroupsAndResolveMacros() {
        WorkspaceDraftPayload draft = buildSampleDraft("create", "abo", new SplitRules(
                "ad_group", "ad_group", "ad_group", "ad_group"
        ));

        CompileResult result = AdPlanCompiler.compile(draft, FIXED_NOW);

        assertTrue(result.ok());
        assertEquals(1, result.campaigns().size());
        assertEquals(8, result.adGroups().size());
        assertEquals(8, result.formula().adsCount());
        assertEquals("销量_20261205_01", result.campaigns().get(0).name());
        assertEquals(640.0, result.formula().estimatedDailyBudgetUsd());
        assertFalse(result.adGroups().get(0).budgetMaskedByCbo());
        assertEquals("daily", result.adGroups().get(0).effectiveBudgetType());
    }

    @Test
    void compileWithCboShouldMaskAdGroupBudgetsAndComputeCboTotal() {
        WorkspaceDraftPayload draft = buildSampleDraft("create", "cbo", new SplitRules(
                "campaign", "ad_group", "ad_group", "ad"
        ));

        CompileResult result = AdPlanCompiler.compile(draft, FIXED_NOW);

        assertTrue(result.ok());
        assertEquals(2, result.campaigns().size());
        assertEquals(4, result.adGroups().size());
        assertEquals(8, result.formula().adsCount());
        assertEquals(1000.0, result.formula().estimatedDailyBudgetUsd());
        assertTrue(result.adGroups().get(0).budgetMaskedByCbo());
        assertNull(result.adGroups().get(0).effectiveBudgetAmount());
    }

    @Test
    void compileShouldRejectCboWithBiddingSplitByCampaign() {
        WorkspaceDraftPayload draft = buildSampleDraft("create", "cbo", new SplitRules(
                "ad_group", "ad_group", "campaign", "ad_group"
        ));

        CompileResult result = AdPlanCompiler.compile(draft, FIXED_NOW);

        assertFalse(result.ok());
        assertEquals(CompileErrorCode.INVALID_SPLIT_RULE, result.errorCode());
    }

    @Test
    void compileShouldRejectAppendWithCampaignSplitOrMissingTarget() {
        WorkspaceDraftPayload missingTarget = buildSampleDraft("append", "abo", new SplitRules(
                "ad_group", "ad_group", "ad_group", "ad_group"
        ));
        CompileResult missingRes = AdPlanCompiler.compile(missingTarget, FIXED_NOW);
        assertFalse(missingRes.ok());
        assertEquals(CompileErrorCode.MISSING_TARGET_CAMPAIGN, missingRes.errorCode());

        WorkspaceDraftPayload base = buildSampleDraft("append", "abo", new SplitRules(
                "campaign", "ad_group", "ad_group", "ad_group"
        ));
        WorkspaceDraftPayload withTarget = new WorkspaceDraftPayload(
                new EntryConfig(
                        "append",
                        "cmp-existing-1",
                        new TargetCampaignSnapshot("cmp-existing-1", "已有黑五系列", "销量", "manual", "abo", null, null),
                        "manual"
                ),
                base.basic(), base.campaign(), base.delivery(), base.regions(),
                base.placement(), base.targetings(), base.biddings(), base.creativeSettings(),
                base.creatives(), base.splitRules()
        );
        CompileResult badSplitRes = AdPlanCompiler.compile(withTarget, FIXED_NOW);
        assertFalse(badSplitRes.ok());
        assertEquals(CompileErrorCode.INVALID_SPLIT_RULE, badSplitRes.errorCode());
    }

    @Test
    void compileShouldTriggerCircuitBreakerOver300AdGroups() {
        WorkspaceDraftPayload base = buildSampleDraft("create", "abo", new SplitRules(
                "ad_group", "ad_group", "ad_group", "ad_group"
        ));
        List<RegionTab> manyRegions = new ArrayList<>();
        for (int i = 1; i <= 20; i++) {
            manyRegions.add(new RegionTab("r" + i, "地区" + i, "include", List.of("美国 (US)"), List.of("英语"),
                    List.of(), null));
        }
        List<TargetingTab> manyTargetings = new ArrayList<>();
        for (int i = 1; i <= 16; i++) {
            manyTargetings.add(new TargetingTab("t" + i, "定向" + i, "all", List.of("18-24"), "all", "all",
                    List.of(), TargetingExtensions.empty(), null));
        }
        WorkspaceDraftPayload huge = new WorkspaceDraftPayload(
                base.entry(), base.basic(), base.campaign(), base.delivery(),
                manyRegions, base.placement(), manyTargetings, base.biddings(),
                base.creativeSettings(), base.creatives(), base.splitRules()
        );

        CompileResult result = AdPlanCompiler.compile(huge, FIXED_NOW);
        assertFalse(result.ok());
        assertEquals(CompileErrorCode.CIRCUIT_BREAKER_AD_GROUPS, result.errorCode());
        assertEquals(640, result.formula().adGroupsCount());
    }

    @Test
    void compileShouldFilterExcludedGroupKeys() {
        WorkspaceDraftPayload draft = buildSampleDraft("create", "abo", new SplitRules(
                "ad_group", "ad_group", "ad_group", "ad_group"
        ));
        CompileResult full = AdPlanCompiler.compile(draft, FIXED_NOW);
        String firstKey = full.adGroups().get(0).key();

        CompileResult filtered = AdPlanCompiler.compile(draft, FIXED_NOW, Set.of(firstKey));
        assertTrue(filtered.ok());
        assertEquals(7, filtered.adGroups().size());
    }

    @Test
    void resolveNamingTemplateShouldKeepUnknownMacros() {
        String resolved = AdPlanCompiler.resolveNamingTemplate(
                "{推广目标}_{地区组}_{未知宏}_{序号}",
                new MacroContext("销量", "北美", "", "", "", "自动版位", "20261205", "01")
        );
        assertEquals("销量_北美_{未知宏}_01", resolved);
    }

    private WorkspaceDraftPayload buildSampleDraft(String mode, String budgetMode, SplitRules splitRules) {
        return new WorkspaceDraftPayload(
                new EntryConfig(mode, null, null, "manual"),
                new BasicConfig(
                        List.of("tiktok", "meta"),
                        Map.of(
                                "tiktok", new ChannelBinding("acc_tt_1", "id_tt_1", "px_tt_1"),
                                "meta", new ChannelBinding("acc_meta_1", "id_meta_1", "px_meta_1")
                        ),
                        "销量",
                        "prod_1",
                        ""
                ),
                new CampaignConfig("{推广目标}_{日期}_{序号}", budgetMode, "daily", 500.0),
                new DeliveryConfig("{推广目标}_{地区组}_{定向包}_{出价组}_{创意组}", "landing_page"),
                List.of(
                        new RegionTab("r1", "北美核心区", "include", List.of("美国 (US)"), List.of("英语"),
                                List.of(), null),
                        new RegionTab("r2", "西欧高客单区", "include", List.of("英国 (GB)"), List.of("英语"),
                                List.of(), null)
                ),
                new PlacementConfig("auto", "none", true, true, false, true),
                List.of(
                        new TargetingTab("t1", "美妆人群", "female", List.of("18-24"), "ios", "high",
                                List.of("美妆护肤护理"), TargetingExtensions.empty(), null),
                        new TargetingTab("t2", "泛人群", "all", List.of("25-34"), "all", "all",
                                List.of(), TargetingExtensions.empty(), null)
                ),
                List.of(
                        new BiddingTab("b1", "转化出价80", "daily", 80.0, "2026-12-05T08:00", null,
                                "conversion", "cost_cap", 1.2, "standard")
                ),
                new CreativeSettings(false, "{创意组}_{序号}", false, false, "", "none"),
                List.of(
                        new CreativeTab("c1", "开箱15s", List.of("asset_v_916_unbox"), List.of("焕亮水光肌"),
                                "web", "https://shop.novaglow.test/p/1", "立即购买",
                                CreativeExtensions.empty(), null),
                        new CreativeTab("c2", "对比24s", List.of("asset_v_916_compare"), List.of("7天真实对比"),
                                "web", "https://shop.novaglow.test/p/1", "查看详情",
                                CreativeExtensions.empty(), null)
                ),
                splitRules
        );
    }
}
