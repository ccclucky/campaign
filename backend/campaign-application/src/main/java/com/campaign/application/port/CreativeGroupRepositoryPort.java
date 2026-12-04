package com.campaign.application.port;

import com.campaign.domain.model.CreativeExtensions;
import com.campaign.domain.model.CreativeGroup;
import com.campaign.domain.model.UserId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * 创意组仓储端口（强制显式传入 ownerId）。
 */
public interface CreativeGroupRepositoryPort {

    List<CreativeGroup> listByOwner(UserId ownerId);

    CreativeGroup insert(
            UserId ownerId,
            String name,
            List<String> assetIds,
            List<String> adTexts,
            String landingPageType,
            String landingPageUrl,
            String cta,
            CreativeExtensions extensions
    );

    Optional<CreativeGroup> updateByOwner(UUID id, UserId ownerId, WriteCommand data);

    boolean deleteByIdAndOwner(UUID id, UserId ownerId);

    record WriteCommand(
            String name,
            List<String> assetIds,
            List<String> adTexts,
            String landingPageType,
            String landingPageUrl,
            String cta,
            CreativeExtensions extensions
    ) {
    }
}
