package com.campaign.domain.model;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * 定向包常用包领域模型。
 */
public record TargetingPackage(
        UUID id,
        UserId userId,
        String name,
        String gender,
        List<String> ages,
        String os,
        String spendingPower,
        List<String> interests,
        TargetingExtensions extensions,
        Instant createdAt,
        Instant updatedAt
) {
}
