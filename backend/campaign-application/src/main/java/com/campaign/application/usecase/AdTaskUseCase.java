package com.campaign.application.usecase;

import com.campaign.application.port.AdDraftRepositoryPort;
import com.campaign.application.port.AdTaskRepositoryPort;
import com.campaign.application.port.AdTaskRepositoryPort.SubmitPersistenceCommand;
import com.campaign.application.port.DraftPayloadCodecPort;
import com.campaign.application.port.MediaAssetRepositoryPort;
import com.campaign.application.port.UserRepositoryPort;
import com.campaign.application.port.WorkspaceQueryPort;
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
import com.campaign.domain.model.AdTaskModels.AdTaskDetail;
import com.campaign.domain.model.AdTaskModels.AdTaskSummary;
import com.campaign.domain.model.AuthUser;
import com.campaign.domain.model.MediaAsset;
import com.campaign.domain.model.UserId;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 幂等批量提交、月度配额硬拦截、历史任务回看与一键复制用例。
 */
@Service
public class AdTaskUseCase {

    private final AdTaskRepositoryPort taskRepository;
    private final AdDraftRepositoryPort draftRepository;
    private final UserRepositoryPort userRepository;
    private final WorkspaceQueryPort workspaceQuery;
    private final MediaAssetRepositoryPort mediaAssetRepository;
    private final DraftPayloadCodecPort payloadCodec;

    public AdTaskUseCase(
            AdTaskRepositoryPort taskRepository,
            AdDraftRepositoryPort draftRepository,
            UserRepositoryPort userRepository,
            WorkspaceQueryPort workspaceQuery,
            MediaAssetRepositoryPort mediaAssetRepository,
            DraftPayloadCodecPort payloadCodec
    ) {
        this.taskRepository = taskRepository;
        this.draftRepository = draftRepository;
        this.userRepository = userRepository;
        this.workspaceQuery = workspaceQuery;
        this.mediaAssetRepository = mediaAssetRepository;
        this.payloadCodec = payloadCodec;
    }

    @Transactional(readOnly = true)
    public List<AdTaskSummary> list(UserId ownerId) {
        return taskRepository.listByOwner(ownerId);
    }

    @Transactional(readOnly = true)
    public AdTaskDetail getDetail(UserId ownerId, UUID taskId) {
        return taskRepository.findDetailByIdAndOwner(taskId, ownerId)
                .orElseThrow(() -> new DomainException(ErrorCode.RESOURCE_NOT_FOUND, "未找到对应的批量创建任务"));
    }

    @Transactional
    public SubmitResult submit(UserId ownerId, String clientRequestId, Set<String> excludedGroupKeys) {
        String key = clientRequestId == null ? "" : clientRequestId.trim();
        if (key.length() < 8) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "clientRequestId 长度不能少于 8 个字符");
        }

        Optional<AdTaskSummary> existing = taskRepository.findByOwnerAndClientRequestId(ownerId, key);
        if (existing.isPresent()) {
            return new SubmitResult(existing.get(), true);
        }

        AuthUser user = userRepository.findById(ownerId)
                .orElseThrow(() -> new DomainException(ErrorCode.UNAUTHORIZED, "请先登录后再继续操作"));
        AdDraft activeDraft = draftRepository.findActiveByOwner(ownerId)
                .orElseThrow(() -> new DomainException(ErrorCode.RESOURCE_NOT_FOUND, "当前无活跃草稿可提交"));

        WorkspaceDraftPayload payload = payloadCodec.decode(activeDraft.payloadJson());
        CompileResult compiled = AdPlanCompiler.compile(payload, Instant.now(), excludedGroupKeys);
        if (!compiled.ok()) {
            ErrorCode code = isCircuitBreaker(compiled)
                    ? ErrorCode.AD_GROUP_LIMIT_EXCEEDED
                    : ErrorCode.INVALID_ARGUMENT;
            throw new DomainException(code, compiled.message());
        }
        if (compiled.adGroups().isEmpty()) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "至少保留 1 个待提交广告组");
        }

        Map<String, Map<String, AdapterValidationResult>> validations = validateChannels(ownerId, payload, compiled);
        int platformCount = Math.max(1, payload.basic().platforms().size());
        int totalDeploymentsAdsCount = compiled.formula().adsCount() * platformCount;
        enforceMonthlyQuota(ownerId, user, totalDeploymentsAdsCount);

        AdTaskSummary created = taskRepository.saveSubmittedTaskAtomically(
                ownerId,
                new SubmitPersistenceCommand(key, payload, compiled, validations, totalDeploymentsAdsCount)
        );
        return new SubmitResult(created, false);
    }

    @Transactional
    public AdDraft cloneToDraft(UserId ownerId, UUID taskId) {
        AdTaskDetail detail = getDetail(ownerId, taskId);
        String cloneJson = detail.cloneableDraftJson();
        if (cloneJson == null || cloneJson.isBlank()) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "该历史任务缺少可还原的草稿快照");
        }
        AdDraft active = draftRepository.findActiveByOwner(ownerId)
                .orElseGet(() -> draftRepository.insertActiveDraft(ownerId, "当前工作草稿", cloneJson));
        return draftRepository.updateActiveDraftWithOptimisticLock(
                active.id(),
                ownerId,
                active.version(),
                "复制自任务-" + detail.summary().createdAt().toString().substring(0, 10),
                cloneJson
        ).orElseThrow(() -> new DomainException(ErrorCode.DRAFT_VERSION_CONFLICT, "覆盖活跃草稿时发生版本冲突，请重试"));
    }

    private Map<String, Map<String, AdapterValidationResult>> validateChannels(
            UserId ownerId,
            WorkspaceDraftPayload payload,
            CompileResult compiled
    ) {
        Map<String, AdapterMediaAssetInfo> assetsById = mediaAssetRepository.listVisibleByOwner(ownerId).stream()
                .collect(Collectors.toMap(
                        MediaAsset::id,
                        a -> new AdapterMediaAssetInfo(a.id(), a.name(), a.type(), a.aspectRatio(), a.durationSec()),
                        (a, b) -> a
                ));
        Map<String, Map<String, AdapterValidationResult>> validations = new LinkedHashMap<>();
        for (CompiledAdGroup ag : compiled.adGroups()) {
            Map<String, AdapterValidationResult> perPlatform = PlatformAdapterRegistry.validateAdGroupAcrossPlatforms(
                    ag,
                    payload.basic().platforms(),
                    payload.basic().channelBindings(),
                    assetsById
            );
            for (AdapterValidationResult res : perPlatform.values()) {
                if ("error".equals(res.status())) {
                    String firstMsg = res.messages().isEmpty() ? "渠道校验失败" : res.messages().get(0).message();
                    throw new DomainException(
                            ErrorCode.CHANNEL_VALIDATION_FAILED,
                            "广告组「" + ag.name() + "」在 " + res.platform() + " 校验未通过：" + firstMsg
                    );
                }
            }
            validations.put(ag.key(), perPlatform);
        }
        return validations;
    }

    private void enforceMonthlyQuota(UserId ownerId, AuthUser user, int requestedAdsCount) {
        Instant utcMonthStart = ZonedDateTime.now(ZoneOffset.UTC)
                .withDayOfMonth(1)
                .toLocalDate()
                .atStartOfDay(ZoneOffset.UTC)
                .toInstant();
        int used = workspaceQuery.sumMonthlyUsedQuota(ownerId, utcMonthStart);
        if (used + requestedAdsCount > user.monthlyQuota()) {
            throw new DomainException(
                    ErrorCode.QUOTA_EXCEEDED,
                    "本月配额不足：已使用 " + used + "/" + user.monthlyQuota()
                            + "，本次需扣减 " + requestedAdsCount + " 条广告分发配额"
            );
        }
    }

    private boolean isCircuitBreaker(CompileResult compiled) {
        return compiled.errorCode() == CompileResult.CompileErrorCode.CIRCUIT_BREAKER_AD_GROUPS
                || compiled.errorCode() == CompileResult.CompileErrorCode.CIRCUIT_BREAKER_ADS;
    }

    public record SubmitResult(AdTaskSummary summary, boolean idempotentReplay) {
    }
}
