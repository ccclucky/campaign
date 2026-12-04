package com.campaign.domain.model;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * 地区组常用包领域模型（全栈黄金样本实体）。
 */
public record RegionGroup(
        UUID id,
        UserId userId,
        String name,
        List<String> countries,
        List<String> languages,
        Instant createdAt,
        Instant updatedAt
) {
}
