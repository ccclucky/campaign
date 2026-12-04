package com.campaign.web.controller;

import com.campaign.application.usecase.AdTaskUseCase;
import com.campaign.application.usecase.AdTaskUseCase.SubmitResult;
import com.campaign.domain.model.AdTaskModels.AdTaskDetail;
import com.campaign.domain.model.AdTaskModels.AdTaskSummary;
import com.campaign.domain.model.AdTaskModels.TaskAdGroupItem;
import com.campaign.domain.model.AdTaskModels.TaskCampaignItem;
import com.campaign.domain.model.AdTaskModels.TaskDeploymentItem;
import com.campaign.domain.model.UserId;
import com.campaign.web.controller.DraftController.ActiveDraftDto;
import com.campaign.web.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 幂等批量提交、历史任务回看与一键复制 REST 控制器。
 */
@RestController
@RequestMapping("/api/tasks")
public class TaskController {

    private final AdTaskUseCase adTaskUseCase;

    public TaskController(AdTaskUseCase adTaskUseCase) {
        this.adTaskUseCase = adTaskUseCase;
    }

    @GetMapping
    public List<AdTaskSummaryDto> list(@CurrentUser UserId userId) {
        return adTaskUseCase.list(userId).stream()
                .map(TaskController::toSummaryDto)
                .toList();
    }

    @PostMapping("/submit")
    public ResponseEntity<AdTaskSummaryDto> submit(
            @CurrentUser UserId userId,
            @Valid @RequestBody SubmitTaskRequest request
    ) {
        Set<String> excluded = request.excludedGroupKeys() == null
                ? Set.of()
                : new HashSet<>(request.excludedGroupKeys());
        SubmitResult result = adTaskUseCase.submit(userId, request.clientRequestId(), excluded);
        HttpStatus status = result.idempotentReplay() ? HttpStatus.OK : HttpStatus.CREATED;
        return ResponseEntity.status(status).body(toSummaryDto(result.summary()));
    }

    @GetMapping("/{id}")
    public AdTaskDetailDto getDetail(@CurrentUser UserId userId, @PathVariable UUID id) {
        AdTaskDetail detail = adTaskUseCase.getDetail(userId, id);
        AdTaskSummary s = detail.summary();
        return new AdTaskDetailDto(
                s.id().toString(),
                s.clientRequestId(),
                s.mode(),
                s.campaignsCount(),
                s.adGroupsCount(),
                s.adsCount(),
                s.totalDeploymentsAdsCount(),
                s.status(),
                s.createdAt(),
                s.platforms(),
                detail.campaigns(),
                detail.adGroups(),
                detail.deployments()
        );
    }

    @PostMapping("/{id}/clone")
    public ActiveDraftDto cloneToDraft(@CurrentUser UserId userId, @PathVariable UUID id) {
        return DraftController.toDto(adTaskUseCase.cloneToDraft(userId, id));
    }

    private static AdTaskSummaryDto toSummaryDto(AdTaskSummary s) {
        return new AdTaskSummaryDto(
                s.id().toString(),
                s.clientRequestId(),
                s.mode(),
                s.campaignsCount(),
                s.adGroupsCount(),
                s.adsCount(),
                s.totalDeploymentsAdsCount(),
                s.status(),
                s.createdAt()
        );
    }

    public record SubmitTaskRequest(
            @NotBlank String clientRequestId,
            List<String> excludedGroupKeys
    ) {
    }

    public record AdTaskSummaryDto(
            String id,
            String clientRequestId,
            String mode,
            int campaignsCount,
            int adGroupsCount,
            int adsCount,
            int totalDeploymentsAdsCount,
            String status,
            Instant createdAt
    ) {
    }

    public record AdTaskDetailDto(
            String id,
            String clientRequestId,
            String mode,
            int campaignsCount,
            int adGroupsCount,
            int adsCount,
            int totalDeploymentsAdsCount,
            String status,
            Instant createdAt,
            List<String> platforms,
            List<TaskCampaignItem> campaigns,
            List<TaskAdGroupItem> adGroups,
            List<TaskDeploymentItem> deployments
    ) {
    }
}
