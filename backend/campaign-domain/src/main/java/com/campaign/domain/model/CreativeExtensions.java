package com.campaign.domain.model;

/**
 * 创意组强类型扩展配置（对应 PostgreSQL creative_groups.extensions JSONB）。
 */
public record CreativeExtensions(
        String landingPageSubtype,
        String instantPageId,
        boolean deeplinkPriority,
        String ctaMode,
        String impressionTrackingUrl,
        boolean autoFixVideo
) {

    public static CreativeExtensions empty() {
        return new CreativeExtensions("website", "", false, "fixed", "", true);
    }
}
