package com.campaign.application.usecase;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import com.campaign.application.port.RegionGroupRepositoryPort;
import com.campaign.application.usecase.RegionGroupUseCase.UpsertCommand;
import com.campaign.domain.exception.DomainException;
import com.campaign.domain.exception.ErrorCode;
import com.campaign.domain.model.RegionGroup;
import com.campaign.domain.model.UserId;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class RegionGroupUseCaseTest {

    private InMemoryRegionGroupRepository repository;
    private RegionGroupUseCase useCase;
    private UserId ownerA;
    private UserId ownerB;

    @BeforeEach
    void setUp() {
        repository = new InMemoryRegionGroupRepository();
        useCase = new RegionGroupUseCase(repository);
        ownerA = UserId.random();
        ownerB = UserId.random();
    }

    @Test
    void createShouldTrimNameAndDefaultLanguages() {
        RegionGroup created = useCase.create(
                ownerA,
                new UpsertCommand("  北美核心区  ", List.of("美国 (US)", "加拿大 (CA)"), List.of())
        );

        assertEquals("北美核心区", created.name());
        assertEquals(List.of("美国 (US)", "加拿大 (CA)"), created.countries());
        assertEquals(List.of("不限"), created.languages());
        assertEquals(ownerA, created.userId());
    }

    @Test
    void createShouldRejectInvalidNameOrEmptyCountries() {
        DomainException badName = assertThrows(
                DomainException.class,
                () -> useCase.create(ownerA, new UpsertCommand("   ", List.of("美国 (US)"), List.of("英语")))
        );
        assertEquals(ErrorCode.INVALID_ARGUMENT, badName.errorCode());

        DomainException badCountries = assertThrows(
                DomainException.class,
                () -> useCase.create(ownerA, new UpsertCommand("北美区", List.of(), List.of("英语")))
        );
        assertEquals(ErrorCode.INVALID_ARGUMENT, badCountries.errorCode());
    }

    @Test
    void listUpdateAndDeleteShouldEnforceOwnerIsolation() {
        RegionGroup groupA = useCase.create(
                ownerA,
                new UpsertCommand("北美核心区", List.of("美国 (US)"), List.of("英语"))
        );
        useCase.create(
                ownerB,
                new UpsertCommand("西欧高客单区", List.of("英国 (GB)"), List.of("英语"))
        );

        assertEquals(1, useCase.list(ownerA).size());
        assertEquals("北美核心区", useCase.list(ownerA).get(0).name());

        DomainException updateForbidden = assertThrows(
                DomainException.class,
                () -> useCase.update(
                        ownerB,
                        groupA.id(),
                        new UpsertCommand("越权修改", List.of("日本 (JP)"), List.of("日语"))
                )
        );
        assertEquals(ErrorCode.RESOURCE_NOT_FOUND, updateForbidden.errorCode());

        RegionGroup updated = useCase.update(
                ownerA,
                groupA.id(),
                new UpsertCommand("北美拓展区", List.of("美国 (US)", "墨西哥 (MX)"), List.of("英语", "西班牙语"))
        );
        assertEquals("北美拓展区", updated.name());

        DomainException deleteForbidden = assertThrows(
                DomainException.class,
                () -> useCase.delete(ownerB, groupA.id())
        );
        assertEquals(ErrorCode.RESOURCE_NOT_FOUND, deleteForbidden.errorCode());

        useCase.delete(ownerA, groupA.id());
        assertEquals(0, useCase.list(ownerA).size());
        assertEquals(1, useCase.list(ownerB).size());
    }

    private static final class InMemoryRegionGroupRepository implements RegionGroupRepositoryPort {

        private final Map<UUID, RegionGroup> store = new LinkedHashMap<>();

        @Override
        public List<RegionGroup> listByOwner(UserId ownerId) {
            List<RegionGroup> result = new ArrayList<>();
            for (RegionGroup item : store.values()) {
                if (item.userId().equals(ownerId)) {
                    result.add(item);
                }
            }
            return result;
        }

        @Override
        public Optional<RegionGroup> findByIdAndOwner(UUID id, UserId ownerId) {
            RegionGroup item = store.get(id);
            if (item == null || !item.userId().equals(ownerId)) {
                return Optional.empty();
            }
            return Optional.of(item);
        }

        @Override
        public RegionGroup insert(UserId ownerId, String name, List<String> countries, List<String> languages) {
            UUID id = UUID.randomUUID();
            Instant now = Instant.now();
            RegionGroup created = new RegionGroup(
                    id,
                    ownerId,
                    name,
                    List.copyOf(countries),
                    List.copyOf(languages),
                    now,
                    now
            );
            store.put(id, created);
            return created;
        }

        @Override
        public Optional<RegionGroup> updateByOwner(
                UUID id,
                UserId ownerId,
                String name,
                List<String> countries,
                List<String> languages
        ) {
            RegionGroup existing = store.get(id);
            if (existing == null || !existing.userId().equals(ownerId)) {
                return Optional.empty();
            }
            RegionGroup updated = new RegionGroup(
                    id,
                    ownerId,
                    name,
                    List.copyOf(countries),
                    List.copyOf(languages),
                    existing.createdAt(),
                    Instant.now()
            );
            store.put(id, updated);
            return Optional.of(updated);
        }

        @Override
        public boolean deleteByIdAndOwner(UUID id, UserId ownerId) {
            RegionGroup existing = store.get(id);
            if (existing == null || !existing.userId().equals(ownerId)) {
                return false;
            }
            store.remove(id);
            return true;
        }
    }
}
