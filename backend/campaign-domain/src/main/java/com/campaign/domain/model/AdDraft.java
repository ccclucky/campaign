package com.campaign.domain.model;

import java.time.Instant;
import java.util.UUID;

/**
 * 活跃草稿与广告模板领域模型。
 */
public record AdDraft(
        UUID id,
        UserId userId,
        String name,
        boolean active,
        boolean template,
        String payloadJson,
        int version,
        Instant createdAt,
        Instant updatedAt
) {
}
