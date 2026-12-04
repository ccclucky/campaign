package com.campaign.domain.model;

import java.time.Instant;

/**
 * 媒体素材领域模型（userId 为 null 时表示系统预置素材）。
 */
public record MediaAsset(
        String id,
        UserId userId,
        String name,
        String type,
        String fileUrl,
        String coverUrl,
        String aspectRatio,
        Integer durationSec,
        Instant createdAt
) {
}
