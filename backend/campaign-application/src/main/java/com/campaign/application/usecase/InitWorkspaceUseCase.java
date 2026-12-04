package com.campaign.application.usecase;

import com.campaign.application.port.AdDraftRepositoryPort;
import com.campaign.application.port.CreativeGroupRepositoryPort;
import com.campaign.application.port.MediaAssetRepositoryPort;
import com.campaign.application.port.RegionGroupRepositoryPort;
import com.campaign.application.port.TargetingPackageRepositoryPort;
import com.campaign.application.port.TitlePackageRepositoryPort;
import com.campaign.application.port.UserRepositoryPort;
import com.campaign.application.port.WorkspaceQueryPort;
import com.campaign.domain.exception.DomainException;
import com.campaign.domain.exception.ErrorCode;
import com.campaign.domain.model.AdDraft;
import com.campaign.domain.model.AuthUser;
import com.campaign.domain.model.CampaignSummary;
import com.campaign.domain.model.CreativeGroup;
import com.campaign.domain.model.MasterDataBundle;
import com.campaign.domain.model.MediaAsset;
import com.campaign.domain.model.RegionGroup;
import com.campaign.domain.model.TargetingPackage;
import com.campaign.domain.model.TitlePackage;
import com.campaign.domain.model.UserId;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 工作区初始化聚合用例：一次性返回主数据、个人资产库、活跃草稿与 UTC 月度配额占用。
 */
@Service
public class InitWorkspaceUseCase {

    private final UserRepositoryPort userRepository;
    private final WorkspaceQueryPort workspaceQuery;
    private final MediaAssetRepositoryPort mediaAssetRepository;
    private final RegionGroupRepositoryPort regionRepository;
    private final TargetingPackageRepositoryPort targetingRepository;
    private final CreativeGroupRepositoryPort creativeRepository;
    private final TitlePackageRepositoryPort titleRepository;
    private final AdDraftRepositoryPort draftRepository;

    public InitWorkspaceUseCase(
            UserRepositoryPort userRepository,
            WorkspaceQueryPort workspaceQuery,
            MediaAssetRepositoryPort mediaAssetRepository,
            RegionGroupRepositoryPort regionRepository,
            TargetingPackageRepositoryPort targetingRepository,
            CreativeGroupRepositoryPort creativeRepository,
            TitlePackageRepositoryPort titleRepository,
            AdDraftRepositoryPort draftRepository
    ) {
        this.userRepository = userRepository;
        this.workspaceQuery = workspaceQuery;
        this.mediaAssetRepository = mediaAssetRepository;
        this.regionRepository = regionRepository;
        this.targetingRepository = targetingRepository;
        this.creativeRepository = creativeRepository;
        this.titleRepository = titleRepository;
        this.draftRepository = draftRepository;
    }

    @Transactional(readOnly = true)
    public WorkspaceInitSnapshot execute(UserId userId) {
        AuthUser user = userRepository.findById(userId)
                .orElseThrow(() -> new DomainException(ErrorCode.UNAUTHORIZED, "请先登录后再继续操作"));

        Instant utcMonthStart = ZonedDateTime.now(ZoneOffset.UTC)
                .withDayOfMonth(1)
                .toLocalDate()
                .atStartOfDay(ZoneOffset.UTC)
                .toInstant();

        MasterDataBundle masterData = workspaceQuery.loadMasterData();
        List<MediaAsset> mediaAssets = mediaAssetRepository.listVisibleByOwner(userId);
        List<RegionGroup> regions = regionRepository.listByOwner(userId);
        List<TargetingPackage> targetings = targetingRepository.listByOwner(userId);
        List<CreativeGroup> creatives = creativeRepository.listByOwner(userId);
        List<TitlePackage> titles = titleRepository.listByOwner(userId);
        List<AdDraft> templates = draftRepository.listTemplatesByOwner(userId);
        AdDraft activeDraft = draftRepository.findActiveByOwner(userId).orElse(null);
        List<CampaignSummary> existingCampaigns = workspaceQuery.listExistingCampaignsByOwner(userId);
        int usedQuota = workspaceQuery.sumMonthlyUsedQuota(userId, utcMonthStart);

        QuotaSnapshot quota = new QuotaSnapshot(
                usedQuota,
                user.monthlyQuota(),
                Math.max(0, user.monthlyQuota() - usedQuota),
                utcMonthStart
        );

        return new WorkspaceInitSnapshot(
                user,
                masterData,
                mediaAssets,
                regions,
                targetings,
                creatives,
                titles,
                templates,
                activeDraft,
                existingCampaigns,
                quota
        );
    }

    public record QuotaSnapshot(int used, int limit, int remaining, Instant periodStartUtc) {
    }

    public record WorkspaceInitSnapshot(
            AuthUser user,
            MasterDataBundle masterData,
            List<MediaAsset> mediaAssets,
            List<RegionGroup> regions,
            List<TargetingPackage> targetings,
            List<CreativeGroup> creatives,
            List<TitlePackage> titles,
            List<AdDraft> templates,
            AdDraft activeDraft,
            List<CampaignSummary> existingCampaigns,
            QuotaSnapshot quota
    ) {
    }
}
