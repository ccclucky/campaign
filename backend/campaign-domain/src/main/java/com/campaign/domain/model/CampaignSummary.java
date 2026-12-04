package com.campaign.domain.model;

import java.util.UUID;

/**
 * 已有推广系列摘要（用于工作区初始化与 Append 模式选择）。
 */
public record CampaignSummary(
        UUID id,
        String name,
        String objective,
        String campaignType,
        String budgetMode,
        String cboBudgetType,
        Double cboBudgetAmount
) {
}
