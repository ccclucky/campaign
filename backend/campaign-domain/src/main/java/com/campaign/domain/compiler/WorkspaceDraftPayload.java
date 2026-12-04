package com.campaign.domain.compiler;

import com.campaign.domain.model.CreativeExtensions;
import com.campaign.domain.model.TargetingExtensions;
import java.util.List;
import java.util.Map;

/**
 * 工作台 9 大区块草稿载荷强类型领域模型（纯 Java 17，零框架依赖）。
 */
public record WorkspaceDraftPayload(
        EntryConfig entry,
        BasicConfig basic,
        CampaignConfig campaign,
        DeliveryConfig delivery,
        List<RegionTab> regions,
        PlacementConfig placement,
        List<TargetingTab> targetings,
        List<BiddingTab> biddings,
        CreativeSettings creativeSettings,
        List<CreativeTab> creatives,
        SplitRules splitRules
) {

    public record TargetCampaignSnapshot(
            String id,
            String name,
            String objective,
            String campaignType,
            String budgetMode,
            String cboBudgetType,
            Double cboBudgetAmount
    ) {
    }

    public record EntryConfig(
            String mode,
            String targetCampaignId,
            TargetCampaignSnapshot targetCampaignSnapshot,
            String campaignType
    ) {
    }

    public record ChannelBinding(
            String adAccountId,
            String identityId,
            String pixelId
    ) {
    }

    public record BasicConfig(
            List<String> platforms,
            Map<String, ChannelBinding> channelBindings,
            String objective,
            String productId,
            String clickTrackingUrl
    ) {
    }

    public record CampaignConfig(
            String nameTemplate,
            String budgetMode,
            String cboBudgetType,
            Double cboBudgetAmount
    ) {
    }

    public record DeliveryConfig(
            String adGroupNameTemplate,
            String optimizationLocation
    ) {
    }

    public record RegionTab(
            String id,
            String name,
            String mode,
            List<String> countries,
            List<String> languages,
            List<String> tags,
            String sourcePackageId
    ) {
    }

    public record PlacementConfig(
            String type,
            String pangleBlockList,
            boolean searchAdsEnabled,
            boolean commentsEnabled,
            boolean videoDownloadEnabled,
            boolean videoSharingEnabled
    ) {
    }

    public record TargetingTab(
            String id,
            String name,
            String gender,
            List<String> ages,
            String os,
            String spendingPower,
            List<String> interests,
            TargetingExtensions extensions,
            String sourcePackageId
    ) {
    }

    public record BiddingTab(
            String id,
            String name,
            String budgetType,
            double budgetAmount,
            String startTime,
            String endTime,
            String optimizationGoal,
            String bidStrategy,
            double bidAmount,
            String pacing
    ) {
    }

    public record CreativeSettings(
            boolean smartCreativeEnabled,
            String adNameTemplate,
            boolean sparkAdsEnabled,
            boolean customIdentityEnabled,
            String customIdentityName,
            String interactiveStyle
    ) {
    }

    public record CreativeTab(
            String id,
            String name,
            List<String> assetIds,
            List<String> adTexts,
            String landingPageType,
            String landingPageUrl,
            String cta,
            CreativeExtensions extensions,
            String sourcePackageId
    ) {
    }

    public record SplitRules(
            String region,
            String targeting,
            String bidding,
            String creative
    ) {
    }
}
