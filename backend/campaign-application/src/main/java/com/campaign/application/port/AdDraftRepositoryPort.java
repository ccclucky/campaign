package com.campaign.application.port;

import com.campaign.domain.model.AdDraft;
import com.campaign.domain.model.UserId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * 活跃草稿与广告模板仓储端口（强制显式传入 ownerId）。
 */
public interface AdDraftRepositoryPort {

    Optional<AdDraft> findActiveByOwner(UserId ownerId);

    List<AdDraft> listTemplatesByOwner(UserId ownerId);

    AdDraft insertActiveDraft(UserId ownerId, String name, String payloadJson);

    Optional<AdDraft> updateActiveDraftWithOptimisticLock(
            UUID id,
            UserId ownerId,
            int expectedVersion,
            String name,
            String payloadJson
    );

    AdDraft insertTemplate(UserId ownerId, String name, String payloadJson);

    boolean deleteTemplateByIdAndOwner(UUID templateId, UserId ownerId);
}
