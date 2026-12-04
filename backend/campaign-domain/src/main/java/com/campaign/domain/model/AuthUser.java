package com.campaign.domain.model;

import java.time.Instant;

/**
 * 登录用户领域模型。
 */
public record AuthUser(
        UserId id,
        String username,
        String passwordHash,
        int monthlyQuota,
        boolean onboardingCompleted,
        boolean guest,
        Instant createdAt
) {
}
