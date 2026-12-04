package com.campaign.application.usecase;

import com.campaign.application.port.AdDraftRepositoryPort;
import com.campaign.application.port.MediaAssetRepositoryPort;
import com.campaign.domain.adapter.PlatformAdapter.AdapterMediaAssetInfo;
import com.campaign.domain.adapter.PlatformAdapter.AdapterValidationResult;
import com.campaign.domain.adapter.PlatformAdapterRegistry;
import com.campaign.domain.compiler.AdPlanCompiler;
import com.campaign.domain.compiler.CompileResult;
import com.campaign.domain.compiler.CompileResult.CompiledAdGroup;
import com.campaign.domain.compiler.WorkspaceDraftPayload;
import com.campaign.domain.exception.DomainException;
import com.campaign.domain.exception.ErrorCode;
import com.campaign.domain.model.AdDraft;
import com.campaign.domain.model.MediaAsset;
import com.campaign.domain.model.UserId;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 活跃草稿读取、单飞乐观锁保存、重置与服务端权威编译预演用例。
 */
@Service
public class DraftUseCase {

    private final AdDraftRepositoryPort draftRepository;
    private final MediaAssetRepositoryPort mediaAssetRepository;

    public DraftUseCase(
            AdDraftRepositoryPort draftRepository,
            MediaAssetRepositoryPort mediaAssetRepository
    ) {
        this.draftRepository = draftRepository;
        this.mediaAssetRepository = mediaAssetRepository;
    }

    @Transactional
    public AdDraft getOrCreateActive(UserId ownerId) {
        return draftRepository.findActiveByOwner(ownerId)
                .orElseGet(() -> draftRepository.insertActiveDraft(
                        ownerId,
                        "当前工作草稿",
                        DefaultDraftSupport.buildDefaultDraftJson()
                ));
    }

    @Transactional
    public AdDraft saveActive(UserId ownerId, int expectedVersion, String name, String payloadJson) {
        if (payloadJson == null || payloadJson.isBlank()) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "草稿配置内容不能为空");
        }
        AdDraft existing = getOrCreateActive(ownerId);
        String resolvedName = (name == null || name.isBlank()) ? existing.name() : name.trim();
        return draftRepository.updateActiveDraftWithOptimisticLock(
                existing.id(),
                ownerId,
                expectedVersion,
                resolvedName,
                payloadJson
        ).orElseThrow(() -> new DomainException(
                ErrorCode.DRAFT_VERSION_CONFLICT,
                "活跃草稿版本号冲突（当前最新版本号为 " + existing.version() + "），请刷新或覆盖恢复"
        ));
    }

    @Transactional
    public AdDraft resetActive(UserId ownerId) {
        AdDraft existing = getOrCreateActive(ownerId);
        return draftRepository.updateActiveDraftWithOptimisticLock(
                existing.id(),
                ownerId,
                existing.version(),
                "当前工作草稿",
                DefaultDraftSupport.buildDefaultDraftJson()
        ).orElseThrow(() -> new DomainException(
                ErrorCode.DRAFT_VERSION_CONFLICT,
                "重置草稿时发生并发冲突，请重试"
        ));
    }

    @Transactional(readOnly = true)
    public CompilePreviewSnapshot compilePreview(
            UserId ownerId,
            WorkspaceDraftPayload payload,
            Set<String> excludedGroupKeys
    ) {
        CompileResult compileResult = AdPlanCompiler.compile(payload, Instant.now(), excludedGroupKeys);
        if (!compileResult.ok()) {
            return new CompilePreviewSnapshot(compileResult, Map.of());
        }

        Map<String, AdapterMediaAssetInfo> assetsById = mediaAssetRepository.listVisibleByOwner(ownerId).stream()
                .collect(Collectors.toMap(
                        MediaAsset::id,
                        a -> new AdapterMediaAssetInfo(a.id(), a.name(), a.type(), a.aspectRatio(), a.durationSec()),
                        (a, b) -> a
                ));

        Map<String, Map<String, AdapterValidationResult>> validations = new LinkedHashMap<>();
        for (CompiledAdGroup ag : compileResult.adGroups()) {
            validations.put(
                    ag.key(),
                    PlatformAdapterRegistry.validateAdGroupAcrossPlatforms(
                            ag,
                            payload.basic().platforms(),
                            payload.basic().channelBindings(),
                            assetsById
                    )
            );
        }
        return new CompilePreviewSnapshot(compileResult, validations);
    }

    public record CompilePreviewSnapshot(
            CompileResult compileResult,
            Map<String, Map<String, AdapterValidationResult>> validationsByGroupKey
    ) {
    }
}
