package com.campaign.domain.compiler;

import com.campaign.domain.compiler.WorkspaceDraftPayload.BiddingTab;
import com.campaign.domain.compiler.WorkspaceDraftPayload.CreativeTab;
import com.campaign.domain.compiler.WorkspaceDraftPayload.PlacementConfig;
import com.campaign.domain.compiler.WorkspaceDraftPayload.RegionTab;
import com.campaign.domain.compiler.WorkspaceDraftPayload.TargetingTab;
import java.util.List;

/**
 * 3 层笛卡尔积编译结果树与统计公式。
 */
public record CompileResult(
        boolean ok,
        CompileErrorCode errorCode,
        String message,
        List<CompiledCampaign> campaigns,
        List<CompiledAdGroup> adGroups,
        CompileFormula formula,
        String effectiveBudgetMode,
        String mode
) {

    public static CompileResult success(
            List<CompiledCampaign> campaigns,
            List<CompiledAdGroup> adGroups,
            CompileFormula formula,
            String effectiveBudgetMode,
            String mode
    ) {
        return new CompileResult(true, null, null, campaigns, adGroups, formula, effectiveBudgetMode, mode);
    }

    public static CompileResult failure(
            CompileErrorCode errorCode,
            String message,
            CompileFormula formula,
            String effectiveBudgetMode,
            String mode
    ) {
        return new CompileResult(false, errorCode, message, List.of(), List.of(), formula, effectiveBudgetMode, mode);
    }

    public enum CompileErrorCode {
        EMPTY_DIMENSION,
        INVALID_SPLIT_RULE,
        MISSING_TARGET_CAMPAIGN,
        CIRCUIT_BREAKER_AD_GROUPS,
        CIRCUIT_BREAKER_ADS
    }

    public record CompileFormula(
            int regionsCount,
            int targetingsCount,
            int biddingsCount,
            int creativesCount,
            int campaignsCount,
            int adGroupsCount,
            int adsCount,
            double estimatedDailyBudgetUsd,
            String expression
    ) {
    }

    public record CompiledAd(
            String key,
            int index,
            String name,
            String creativeTabId,
            String creativeName,
            CreativeTab creative,
            boolean smartCreativeEnabled,
            boolean sparkAdsEnabled
    ) {
    }

    public record CompiledAdGroup(
            String key,
            int globalIndex,
            int indexInCampaign,
            String campaignKey,
            String campaignName,
            String name,
            String regionTabId,
            String targetingTabId,
            String biddingTabId,
            List<String> creativeTabIds,
            RegionTab region,
            TargetingTab targeting,
            BiddingTab bidding,
            boolean budgetMaskedByCbo,
            String effectiveBudgetType,
            Double effectiveBudgetAmount,
            PlacementConfig placement,
            String optimizationLocation,
            List<CompiledAd> ads
    ) {
    }

    public record CompiledCampaign(
            String key,
            int index,
            String name,
            String mode,
            String existingCampaignId,
            String objective,
            String campaignType,
            String budgetMode,
            String cboBudgetType,
            Double cboBudgetAmount,
            List<CompiledAdGroup> adGroups
    ) {
    }
}
