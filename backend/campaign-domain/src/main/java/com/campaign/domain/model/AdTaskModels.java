package com.campaign.domain.model;

import com.campaign.domain.compiler.WorkspaceDraftPayload.SplitRules;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * 批量创建任务摘要与三层详情领域模型（纯 Java 17，零框架依赖）。
 */
public final class AdTaskModels {

    private AdTaskModels() {
    }

    public record AdTaskSummary(
            UUID id,
            UserId userId,
            String clientRequestId,
            String mode,
            UUID targetCampaignId,
            List<String> platforms,
            SplitRules splitRules,
            int campaignsCount,
            int adGroupsCount,
            int adsCount,
            int totalDeploymentsAdsCount,
            String status,
            Instant createdAt
    ) {
    }

    public record TaskCampaignItem(
            UUID id,
            String name,
            String objective,
            String campaignType,
            String budgetMode,
            String cboBudgetType,
            Double cboBudgetAmount
    ) {
    }

    public record TaskAdGroupItem(
            UUID id,
            UUID campaignId,
            String name,
            boolean budgetMaskedByCbo,
            String effectiveBudgetType,
            Double effectiveBudgetAmount
    ) {
    }

    public record TaskDeploymentItem(
            UUID id,
            UUID adGroupId,
            String platform,
            String adAccountId,
            String identityId,
            String pixelId,
            int adCount,
            String validationStatus,
            List<ValidationMessageItem> validationMessages
    ) {
    }

    public record ValidationMessageItem(String level, String code, String message) {
    }

    public record AdTaskDetail(
            AdTaskSummary summary,
            List<TaskCampaignItem> campaigns,
            List<TaskAdGroupItem> adGroups,
            List<TaskDeploymentItem> deployments,
            String cloneableDraftJson
    ) {
    }
}
