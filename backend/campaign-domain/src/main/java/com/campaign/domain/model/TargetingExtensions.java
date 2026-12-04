package com.campaign.domain.model;

import java.util.List;

/**
 * 定向包强类型扩展配置（对应 PostgreSQL targeting_packages.extensions JSONB）。
 */
public record TargetingExtensions(
        String audienceMode,
        List<String> includeAudiences,
        List<String> excludeAudiences,
        List<String> interestKeywords,
        List<String> purchaseIntents,
        List<String> videoCategories,
        List<String> creatorCategories,
        List<String> hashtagInteractions,
        String pangleTrafficPackage,
        String osVersion,
        List<String> deviceModels,
        List<String> networkTypes,
        List<String> carriers,
        String isp,
        String devicePriceMode,
        DevicePriceRange devicePriceRange
) {

    public static TargetingExtensions empty() {
        return new TargetingExtensions(
                "all",
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                List.of(),
                "all",
                "不限",
                List.of(),
                List.of(),
                List.of(),
                "不限",
                "all",
                new DevicePriceRange(200, 1500)
        );
    }

    public record DevicePriceRange(int min, int max) {
    }
}
