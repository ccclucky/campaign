package com.campaign.domain.model;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * 创意组常用包领域模型。
 */
public record CreativeGroup(
        UUID id,
        UserId userId,
        String name,
        List<String> assetIds,
        List<String> adTexts,
        String landingPageType,
        String landingPageUrl,
        String cta,
        CreativeExtensions extensions,
        Instant createdAt,
        Instant updatedAt
) {
}
