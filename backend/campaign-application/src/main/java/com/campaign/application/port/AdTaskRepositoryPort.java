package com.campaign.application.port;

import com.campaign.domain.adapter.PlatformAdapter.AdapterValidationResult;
import com.campaign.domain.compiler.CompileResult;
import com.campaign.domain.compiler.WorkspaceDraftPayload;
import com.campaign.domain.model.AdTaskModels.AdTaskDetail;
import com.campaign.domain.model.AdTaskModels.AdTaskSummary;
import com.campaign.domain.model.UserId;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

/**
 * 批量创建任务与三层结构原子落库仓储端口（强制显式传入 ownerId）。
 */
public interface AdTaskRepositoryPort {

    Optional<AdTaskSummary> findByOwnerAndClientRequestId(UserId ownerId, String clientRequestId);

    List<AdTaskSummary> listByOwner(UserId ownerId);

    Optional<AdTaskDetail> findDetailByIdAndOwner(UUID taskId, UserId ownerId);

    AdTaskSummary saveSubmittedTaskAtomically(UserId ownerId, SubmitPersistenceCommand cmd);

    record SubmitPersistenceCommand(
            String clientRequestId,
            WorkspaceDraftPayload draftPayload,
            CompileResult compileResult,
            Map<String, Map<String, AdapterValidationResult>> validationsByGroupKey,
            int totalDeploymentsAdsCount
    ) {
    }
}
