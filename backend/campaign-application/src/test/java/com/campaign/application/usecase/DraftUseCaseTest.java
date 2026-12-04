package com.campaign.application.usecase;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.campaign.application.port.AdDraftRepositoryPort;
import com.campaign.application.port.MediaAssetRepositoryPort;
import com.campaign.domain.exception.DomainException;
import com.campaign.domain.exception.ErrorCode;
import com.campaign.domain.model.AdDraft;
import com.campaign.domain.model.MediaAsset;
import com.campaign.domain.model.UserId;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class DraftUseCaseTest {

    private DraftUseCase draftUseCase;
    private UserId ownerId;

    @BeforeEach
    void setUp() {
        draftUseCase = new DraftUseCase(new InMemoryDraftRepo(), new EmptyMediaRepo());
        ownerId = UserId.random();
    }

    @Test
    void saveActiveShouldIncrementVersionAndRejectStaleVersionWith409() {
        AdDraft initial = draftUseCase.getOrCreateActive(ownerId);
        assertEquals(1, initial.version());

        AdDraft saved = draftUseCase.saveActive(ownerId, 1, "草稿 v2", "{\"ok\":true}");
        assertEquals(2, saved.version());
        assertEquals("草稿 v2", saved.name());

        DomainException conflict = assertThrows(
                DomainException.class,
                () -> draftUseCase.saveActive(ownerId, 1, "过期覆盖", "{\"stale\":true}")
        );
        assertEquals(ErrorCode.DRAFT_VERSION_CONFLICT, conflict.errorCode());
        assertEquals(409, conflict.errorCode().httpStatus());
    }

    private static final class InMemoryDraftRepo implements AdDraftRepositoryPort {

        private final Map<UUID, AdDraft> store = new LinkedHashMap<>();

        @Override
        public Optional<AdDraft> findActiveByOwner(UserId owner) {
            return store.values().stream()
                    .filter(d -> d.userId().equals(owner) && d.active())
                    .findFirst();
        }

        @Override
        public List<AdDraft> listTemplatesByOwner(UserId owner) {
            return List.of();
        }

        @Override
        public AdDraft insertActiveDraft(UserId owner, String name, String payloadJson) {
            UUID id = UUID.randomUUID();
            Instant now = Instant.now();
            AdDraft draft = new AdDraft(id, owner, name, true, false, payloadJson, 1, now, now);
            store.put(id, draft);
            return draft;
        }

        @Override
        public Optional<AdDraft> updateActiveDraftWithOptimisticLock(
                UUID id, UserId owner, int expectedVersion, String name, String payloadJson
        ) {
            AdDraft existing = store.get(id);
            if (existing == null || !existing.userId().equals(owner) || existing.version() != expectedVersion) {
                return Optional.empty();
            }
            AdDraft updated = new AdDraft(
                    id, owner, name, true, false, payloadJson, expectedVersion + 1, existing.createdAt(), Instant.now()
            );
            store.put(id, updated);
            return Optional.of(updated);
        }

        @Override
        public AdDraft insertTemplate(UserId owner, String name, String payloadJson) {
            throw new UnsupportedOperationException();
        }

        @Override
        public boolean deleteTemplateByIdAndOwner(UUID templateId, UserId owner) {
            return false;
        }
    }

    private static final class EmptyMediaRepo implements MediaAssetRepositoryPort {

        @Override
        public List<MediaAsset> listVisibleByOwner(UserId owner) {
            return List.of();
        }

        @Override
        public Optional<MediaAsset> findById(String assetId) {
            return Optional.empty();
        }

        @Override
        public MediaAsset insert(MediaAsset asset) {
            return asset;
        }

        @Override
        public boolean deleteByIdAndOwner(String assetId, UserId owner) {
            return false;
        }
    }
}
