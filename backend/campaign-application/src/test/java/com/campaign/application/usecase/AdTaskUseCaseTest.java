package com.campaign.application.usecase;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.campaign.application.port.AdDraftRepositoryPort;
import com.campaign.application.port.AdTaskRepositoryPort;
import com.campaign.application.port.DraftPayloadCodecPort;
import com.campaign.application.port.MediaAssetRepositoryPort;
import com.campaign.application.port.UserRepositoryPort;
import com.campaign.application.port.WorkspaceQueryPort;
import com.campaign.application.usecase.AdTaskUseCase.SubmitResult;
import com.campaign.domain.compiler.WorkspaceDraftPayload;
import com.campaign.domain.compiler.WorkspaceDraftPayload.BasicConfig;
import com.campaign.domain.compiler.WorkspaceDraftPayload.BiddingTab;
import com.campaign.domain.compiler.WorkspaceDraftPayload.CampaignConfig;
import com.campaign.domain.compiler.WorkspaceDraftPayload.ChannelBinding;
import com.campaign.domain.compiler.WorkspaceDraftPayload.CreativeSettings;
import com.campaign.domain.compiler.WorkspaceDraftPayload.CreativeTab;
import com.campaign.domain.compiler.WorkspaceDraftPayload.DeliveryConfig;
import com.campaign.domain.compiler.WorkspaceDraftPayload.EntryConfig;
import com.campaign.domain.compiler.WorkspaceDraftPayload.PlacementConfig;
import com.campaign.domain.compiler.WorkspaceDraftPayload.RegionTab;
import com.campaign.domain.compiler.WorkspaceDraftPayload.SplitRules;
import com.campaign.domain.compiler.WorkspaceDraftPayload.TargetingTab;
import com.campaign.domain.exception.DomainException;
import com.campaign.domain.exception.ErrorCode;
import com.campaign.domain.model.AdDraft;
import com.campaign.domain.model.AdTaskModels.AdTaskDetail;
import com.campaign.domain.model.AdTaskModels.AdTaskSummary;
import com.campaign.domain.model.AuthUser;
import com.campaign.domain.model.CampaignSummary;
import com.campaign.domain.model.CreativeExtensions;
import com.campaign.domain.model.MasterDataBundle;
import com.campaign.domain.model.MediaAsset;
import com.campaign.domain.model.TargetingExtensions;
import com.campaign.domain.model.UserId;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class AdTaskUseCaseTest {

    private InMemoryTaskRepo taskRepo;
    private InMemoryDraftRepo draftRepo;
    private FakeWorkspaceQuery workspaceQuery;
    private AdTaskUseCase useCase;
    private UserId ownerId;

    @BeforeEach
    void setUp() {
        ownerId = UserId.random();
        taskRepo = new InMemoryTaskRepo();
        draftRepo = new InMemoryDraftRepo(ownerId);
        workspaceQuery = new FakeWorkspaceQuery();
        useCase = new AdTaskUseCase(
                taskRepo,
                draftRepo,
                new FakeUserRepo(ownerId),
                workspaceQuery,
                new FakeMediaRepo(),
                new FakeCodec()
        );
    }

    @Test
    void submitShouldBeIdempotentAndNotDoubleChargeQuota() {
        SubmitResult first = useCase.submit(ownerId, "req-12345678", Set.of());
        assertFalse(first.idempotentReplay());
        assertEquals(2, first.summary().totalDeploymentsAdsCount());

        SubmitResult replay = useCase.submit(ownerId, "req-12345678", Set.of());
        assertTrue(replay.idempotentReplay());
        assertEquals(first.summary().id(), replay.summary().id());
        assertEquals(1, taskRepo.saveCalls);
    }

    @Test
    void submitShouldRejectWhenMonthlyQuotaExceeded() {
        workspaceQuery.usedQuota = 299;

        DomainException ex = assertThrows(
                DomainException.class,
                () -> useCase.submit(ownerId, "req-quota-overflow", Set.of())
        );
        assertEquals(ErrorCode.QUOTA_EXCEEDED, ex.errorCode());
        assertEquals(422, ex.errorCode().httpStatus());
    }

    @Test
    void getDetailShouldEnforceOwnerIsolation() {
        SubmitResult created = useCase.submit(ownerId, "req-owner-check", Set.of());
        UserId otherUser = UserId.random();

        DomainException forbidden = assertThrows(
                DomainException.class,
                () -> useCase.getDetail(otherUser, created.summary().id())
        );
        assertEquals(ErrorCode.RESOURCE_NOT_FOUND, forbidden.errorCode());
    }

    private static final class InMemoryTaskRepo implements AdTaskRepositoryPort {

        private final Map<UUID, AdTaskDetail> store = new LinkedHashMap<>();
        private int saveCalls = 0;

        @Override
        public Optional<AdTaskSummary> findByOwnerAndClientRequestId(UserId owner, String clientRequestId) {
            return store.values().stream()
                    .map(AdTaskDetail::summary)
                    .filter(s -> s.userId().equals(owner) && s.clientRequestId().equals(clientRequestId))
                    .findFirst();
        }

        @Override
        public List<AdTaskSummary> listByOwner(UserId owner) {
            return store.values().stream()
                    .map(AdTaskDetail::summary)
                    .filter(s -> s.userId().equals(owner))
                    .toList();
        }

        @Override
        public Optional<AdTaskDetail> findDetailByIdAndOwner(UUID taskId, UserId owner) {
            AdTaskDetail detail = store.get(taskId);
            if (detail == null || !detail.summary().userId().equals(owner)) {
                return Optional.empty();
            }
            return Optional.of(detail);
        }

        @Override
        public AdTaskSummary saveSubmittedTaskAtomically(UserId owner, SubmitPersistenceCommand cmd) {
            saveCalls += 1;
            UUID id = UUID.randomUUID();
            AdTaskSummary summary = new AdTaskSummary(
                    id,
                    owner,
                    cmd.clientRequestId(),
                    cmd.compileResult().mode(),
                    null,
                    cmd.draftPayload().basic().platforms(),
                    cmd.draftPayload().splitRules(),
                    cmd.compileResult().campaigns().size(),
                    cmd.compileResult().adGroups().size(),
                    cmd.compileResult().formula().adsCount(),
                    cmd.totalDeploymentsAdsCount(),
                    "completed",
                    Instant.now()
            );
            store.put(id, new AdTaskDetail(summary, List.of(), List.of(), List.of(), "{}"));
            return summary;
        }
    }

    private static final class InMemoryDraftRepo implements AdDraftRepositoryPort {

        private final AdDraft active;

        InMemoryDraftRepo(UserId ownerId) {
            this.active = new AdDraft(
                    UUID.randomUUID(), ownerId, "默认草稿", true, false, "{}", 1, Instant.now(), Instant.now()
            );
        }

        @Override
        public Optional<AdDraft> findActiveByOwner(UserId ownerId) {
            return active.userId().equals(ownerId) ? Optional.of(active) : Optional.empty();
        }

        @Override
        public List<AdDraft> listTemplatesByOwner(UserId ownerId) {
            return List.of();
        }

        @Override
        public AdDraft insertActiveDraft(UserId ownerId, String name, String payloadJson) {
            return active;
        }

        @Override
        public Optional<AdDraft> updateActiveDraftWithOptimisticLock(
                UUID id, UserId ownerId, int expectedVersion, String name, String payloadJson
        ) {
            return Optional.of(active);
        }

        @Override
        public AdDraft insertTemplate(UserId ownerId, String name, String payloadJson) {
            return active;
        }

        @Override
        public boolean deleteTemplateByIdAndOwner(UUID templateId, UserId ownerId) {
            return false;
        }
    }

    private static final class FakeUserRepo implements UserRepositoryPort {

        private final AuthUser user;

        FakeUserRepo(UserId ownerId) {
            this.user = new AuthUser(ownerId, "alice", "hash", 300, true, false, Instant.now());
        }

        @Override
        public Optional<AuthUser> findByUsername(String username) {
            return Optional.empty();
        }

        @Override
        public Optional<AuthUser> findById(UserId userId) {
            return user.id().equals(userId) ? Optional.of(user) : Optional.empty();
        }

        @Override
        public AuthUser insert(String username, String passwordHash, boolean onboardingCompleted, boolean guest) {
            return user;
        }

        @Override
        public void markOnboardingCompleted(UserId userId) {
        }
    }

    private static final class FakeWorkspaceQuery implements WorkspaceQueryPort {

        private int usedQuota = 0;

        @Override
        public MasterDataBundle loadMasterData() {
            return new MasterDataBundle(List.of(), List.of(), List.of(), List.of());
        }

        @Override
        public List<CampaignSummary> listExistingCampaignsByOwner(UserId ownerId) {
            return List.of();
        }

        @Override
        public int sumMonthlyUsedQuota(UserId ownerId, Instant utcMonthStart) {
            return usedQuota;
        }
    }

    private static final class FakeMediaRepo implements MediaAssetRepositoryPort {

        @Override
        public List<MediaAsset> listVisibleByOwner(UserId ownerId) {
            return List.of(new MediaAsset(
                    "a1", null, "竖屏视频", "video", "/a1.mp4", "/a1.svg", "9:16", 15, Instant.now()
            ));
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
        public boolean deleteByIdAndOwner(String assetId, UserId ownerId) {
            return false;
        }
    }

    private static final class FakeCodec implements DraftPayloadCodecPort {

        @Override
        public WorkspaceDraftPayload decode(String rawJson) {
            return new WorkspaceDraftPayload(
                    new EntryConfig("create", null, null, "manual"),
                    new BasicConfig(
                            List.of("tiktok", "meta"),
                            Map.of(
                                    "tiktok", new ChannelBinding("acc_tt", "id_tt", "px_tt"),
                                    "meta", new ChannelBinding("acc_meta", "id_meta", "px_meta")
                            ),
                            "销量",
                            "prod_1",
                            ""
                    ),
                    new CampaignConfig("{推广目标}_{日期}_{序号}", "abo", "daily", 500.0),
                    new DeliveryConfig("{推广目标}_{序号}", "landing_page"),
                    List.of(new RegionTab("r1", "北美", "include", List.of("美国 (US)"), List.of("英语"),
                            List.of(), null)),
                    new PlacementConfig("auto", "none", true, true, false, true),
                    List.of(new TargetingTab("t1", "核心", "all", List.of("18-24"), "all", "all",
                            List.of(), TargetingExtensions.empty(), null)),
                    List.of(new BiddingTab("b1", "出价", "daily", 50.0, "2026-12-05T08:00", null,
                            "conversion", "cost_cap", 1.0, "standard")),
                    new CreativeSettings(false, "{创意组}_{序号}", false, false, "", "none"),
                    List.of(new CreativeTab("c1", "开箱", List.of("a1"), List.of("好物推荐"),
                            "web", "https://shop.novaglow.test/p/1", "立即购买",
                            CreativeExtensions.empty(), null)),
                    new SplitRules("ad_group", "ad_group", "ad_group", "ad_group")
            );
        }

        @Override
        public String encode(WorkspaceDraftPayload payload) {
            return "{}";
        }
    }
}
