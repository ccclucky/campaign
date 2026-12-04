package com.campaign.application.usecase;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.campaign.application.port.AdDraftRepositoryPort;
import com.campaign.application.port.CreativeGroupRepositoryPort;
import com.campaign.application.port.PasswordHasherPort;
import com.campaign.application.port.RegionGroupRepositoryPort;
import com.campaign.application.port.SessionServicePort;
import com.campaign.application.port.TargetingPackageRepositoryPort;
import com.campaign.application.port.UserRepositoryPort;
import com.campaign.application.usecase.AuthUseCase.GuestLoginResult;
import com.campaign.application.usecase.AuthUseCase.LoginResult;
import com.campaign.domain.exception.DomainException;
import com.campaign.domain.exception.ErrorCode;
import com.campaign.domain.model.AdDraft;
import com.campaign.domain.model.AuthUser;
import com.campaign.domain.model.CreativeExtensions;
import com.campaign.domain.model.CreativeGroup;
import com.campaign.domain.model.RegionGroup;
import com.campaign.domain.model.TargetingExtensions;
import com.campaign.domain.model.TargetingPackage;
import com.campaign.domain.model.UserId;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class AuthUseCaseTest {

    private InMemoryUserRepo userRepo;
    private InMemoryRegionRepo regionRepo;
    private InMemoryTargetingRepo targetingRepo;
    private InMemoryCreativeRepo creativeRepo;
    private InMemoryDraftRepo draftRepo;
    private AuthUseCase authUseCase;

    @BeforeEach
    void setUp() {
        userRepo = new InMemoryUserRepo();
        regionRepo = new InMemoryRegionRepo();
        targetingRepo = new InMemoryTargetingRepo();
        creativeRepo = new InMemoryCreativeRepo();
        draftRepo = new InMemoryDraftRepo();
        authUseCase = new AuthUseCase(
                userRepo,
                new FakePasswordHasher(),
                new FakeSessionService(),
                regionRepo,
                targetingRepo,
                creativeRepo,
                draftRepo
        );
    }

    @Test
    void loginOrRegisterShouldAutoCreateThenVerifyPassword() {
        LoginResult first = authUseCase.loginOrRegister("  alice  ", "secret123");
        assertTrue(first.isNewUser());
        assertEquals("alice", first.user().username());
        assertEquals("token:" + first.user().id(), first.sessionToken());

        LoginResult second = authUseCase.loginOrRegister("alice", "secret123");
        assertFalse(second.isNewUser());
        assertEquals(first.user().id(), second.user().id());

        DomainException wrongPassword = assertThrows(
                DomainException.class,
                () -> authUseCase.loginOrRegister("alice", "wrongpass")
        );
        assertEquals(ErrorCode.UNAUTHORIZED, wrongPassword.errorCode());
    }

    @Test
    void loginOrRegisterShouldValidateUsernameAndPassword() {
        DomainException shortUser = assertThrows(
                DomainException.class,
                () -> authUseCase.loginOrRegister("a", "secret123")
        );
        assertEquals(ErrorCode.INVALID_ARGUMENT, shortUser.errorCode());

        DomainException shortPassword = assertThrows(
                DomainException.class,
                () -> authUseCase.loginOrRegister("alice", "12345")
        );
        assertEquals(ErrorCode.INVALID_ARGUMENT, shortPassword.errorCode());
    }

    @Test
    void createGuestSessionShouldSeedDemoDataAndIssueToken() {
        GuestLoginResult guest = authUseCase.createGuestSession();

        assertTrue(guest.user().guest());
        assertTrue(guest.user().onboardingCompleted());
        assertTrue(guest.user().username().startsWith("guest_"));
        assertEquals(2, guest.demoSummary().regionGroups());
        assertEquals(2, guest.demoSummary().targetingPackages());
        assertEquals(2, guest.demoSummary().creativeGroups());
        assertEquals(8, guest.demoSummary().estimatedAdGroups());
        assertEquals(2, regionRepo.listByOwner(guest.user().id()).size());
        assertEquals(2, targetingRepo.listByOwner(guest.user().id()).size());
        assertEquals(2, creativeRepo.listByOwner(guest.user().id()).size());
        assertTrue(draftRepo.findActiveByOwner(guest.user().id()).isPresent());
    }

    @Test
    void getCurrentUserShouldThrowUnauthorizedWhenMissing() {
        DomainException missing = assertThrows(
                DomainException.class,
                () -> authUseCase.getCurrentUser(UserId.random())
        );
        assertEquals(ErrorCode.UNAUTHORIZED, missing.errorCode());
    }

    private static final class FakePasswordHasher implements PasswordHasherPort {

        @Override
        public String hash(String rawPassword) {
            return "hashed:" + rawPassword;
        }

        @Override
        public boolean matches(String rawPassword, String storedHash) {
            return storedHash.equals("hashed:" + rawPassword);
        }
    }

    private static final class FakeSessionService implements SessionServicePort {

        @Override
        public String issueToken(UserId userId, String username) {
            return "token:" + userId;
        }

        @Override
        public Optional<UserId> verifyToken(String token) {
            if (token != null && token.startsWith("token:")) {
                return Optional.of(UserId.of(token.substring("token:".length())));
            }
            return Optional.empty();
        }
    }

    private static final class InMemoryUserRepo implements UserRepositoryPort {

        private final Map<UserId, AuthUser> byId = new LinkedHashMap<>();
        private final Map<String, AuthUser> byName = new LinkedHashMap<>();

        @Override
        public Optional<AuthUser> findByUsername(String username) {
            return Optional.ofNullable(byName.get(username));
        }

        @Override
        public Optional<AuthUser> findById(UserId userId) {
            return Optional.ofNullable(byId.get(userId));
        }

        @Override
        public AuthUser insert(String username, String passwordHash, boolean onboardingCompleted, boolean guest) {
            AuthUser user = new AuthUser(
                    UserId.random(),
                    username,
                    passwordHash,
                    300,
                    onboardingCompleted,
                    guest,
                    Instant.now()
            );
            byId.put(user.id(), user);
            byName.put(username, user);
            return user;
        }

        @Override
        public void markOnboardingCompleted(UserId userId) {
            AuthUser existing = byId.get(userId);
            if (existing != null) {
                AuthUser updated = new AuthUser(
                        existing.id(),
                        existing.username(),
                        existing.passwordHash(),
                        existing.monthlyQuota(),
                        true,
                        existing.guest(),
                        existing.createdAt()
                );
                byId.put(userId, updated);
                byName.put(updated.username(), updated);
            }
        }
    }

    private static final class InMemoryRegionRepo implements RegionGroupRepositoryPort {

        private final Map<UUID, RegionGroup> store = new LinkedHashMap<>();

        @Override
        public List<RegionGroup> listByOwner(UserId ownerId) {
            return store.values().stream().filter(r -> r.userId().equals(ownerId)).toList();
        }

        @Override
        public Optional<RegionGroup> findByIdAndOwner(UUID id, UserId ownerId) {
            return Optional.ofNullable(store.get(id)).filter(r -> r.userId().equals(ownerId));
        }

        @Override
        public RegionGroup insert(UserId ownerId, String name, List<String> countries, List<String> languages) {
            UUID id = UUID.randomUUID();
            Instant now = Instant.now();
            RegionGroup created = new RegionGroup(id, ownerId, name, countries, languages, now, now);
            store.put(id, created);
            return created;
        }

        @Override
        public Optional<RegionGroup> updateByOwner(
                UUID id, UserId ownerId, String name, List<String> countries, List<String> languages
        ) {
            return Optional.empty();
        }

        @Override
        public boolean deleteByIdAndOwner(UUID id, UserId ownerId) {
            return false;
        }
    }

    private static final class InMemoryTargetingRepo implements TargetingPackageRepositoryPort {

        private final Map<UUID, TargetingPackage> store = new LinkedHashMap<>();

        @Override
        public List<TargetingPackage> listByOwner(UserId ownerId) {
            return store.values().stream().filter(t -> t.userId().equals(ownerId)).toList();
        }

        @Override
        public TargetingPackage insert(
                UserId ownerId,
                String name,
                String gender,
                List<String> ages,
                String os,
                String spendingPower,
                List<String> interests,
                TargetingExtensions extensions
        ) {
            UUID id = UUID.randomUUID();
            Instant now = Instant.now();
            TargetingPackage created = new TargetingPackage(
                    id, ownerId, name, gender, ages, os, spendingPower, interests, extensions, now, now
            );
            store.put(id, created);
            return created;
        }

        @Override
        public Optional<TargetingPackage> updateByOwner(UUID id, UserId ownerId, WriteCommand data) {
            return Optional.empty();
        }

        @Override
        public boolean deleteByIdAndOwner(UUID id, UserId ownerId) {
            return false;
        }
    }

    private static final class InMemoryCreativeRepo implements CreativeGroupRepositoryPort {

        private final Map<UUID, CreativeGroup> store = new LinkedHashMap<>();

        @Override
        public List<CreativeGroup> listByOwner(UserId ownerId) {
            return store.values().stream().filter(c -> c.userId().equals(ownerId)).toList();
        }

        @Override
        public CreativeGroup insert(
                UserId ownerId,
                String name,
                List<String> assetIds,
                List<String> adTexts,
                String landingPageType,
                String landingPageUrl,
                String cta,
                CreativeExtensions extensions
        ) {
            UUID id = UUID.randomUUID();
            Instant now = Instant.now();
            CreativeGroup created = new CreativeGroup(
                    id, ownerId, name, assetIds, adTexts, landingPageType, landingPageUrl, cta, extensions, now, now
            );
            store.put(id, created);
            return created;
        }

        @Override
        public Optional<CreativeGroup> updateByOwner(UUID id, UserId ownerId, WriteCommand data) {
            return Optional.empty();
        }

        @Override
        public boolean deleteByIdAndOwner(UUID id, UserId ownerId) {
            return false;
        }
    }

    private static final class InMemoryDraftRepo implements AdDraftRepositoryPort {

        private final Map<UUID, AdDraft> store = new LinkedHashMap<>();

        @Override
        public Optional<AdDraft> findActiveByOwner(UserId ownerId) {
            return store.values().stream()
                    .filter(d -> d.userId().equals(ownerId) && d.active())
                    .findFirst();
        }

        @Override
        public List<AdDraft> listTemplatesByOwner(UserId ownerId) {
            return List.of();
        }

        @Override
        public AdDraft insertActiveDraft(UserId ownerId, String name, String payloadJson) {
            UUID id = UUID.randomUUID();
            Instant now = Instant.now();
            AdDraft draft = new AdDraft(id, ownerId, name, true, false, payloadJson, 1, now, now);
            store.put(id, draft);
            return draft;
        }

        @Override
        public Optional<AdDraft> updateActiveDraftWithOptimisticLock(
                UUID id, UserId ownerId, int expectedVersion, String name, String payloadJson
        ) {
            return Optional.empty();
        }

        @Override
        public AdDraft insertTemplate(UserId ownerId, String name, String payloadJson) {
            throw new UnsupportedOperationException();
        }

        @Override
        public boolean deleteTemplateByIdAndOwner(UUID templateId, UserId ownerId) {
            return false;
        }
    }
}
