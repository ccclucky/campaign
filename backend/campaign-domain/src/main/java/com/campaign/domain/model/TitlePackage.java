package com.campaign.domain.model;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * 标题包领域模型（1-5 条广告文案集合）。
 */
public record TitlePackage(
        UUID id,
        UserId userId,
        String name,
        List<String> titles,
        Instant createdAt,
        Instant updatedAt
) {
}
