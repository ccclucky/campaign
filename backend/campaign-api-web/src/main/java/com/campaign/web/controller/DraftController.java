package com.campaign.web.controller;

import com.campaign.application.usecase.DraftUseCase;
import com.campaign.application.usecase.DraftUseCase.CompilePreviewSnapshot;
import com.campaign.domain.adapter.PlatformAdapter.AdapterValidationResult;
import com.campaign.domain.compiler.CompileResult;
import com.campaign.domain.compiler.CompileResult.CompileFormula;
import com.campaign.domain.compiler.CompileResult.CompiledAdGroup;
import com.campaign.domain.compiler.CompileResult.CompiledCampaign;
import com.campaign.domain.compiler.WorkspaceDraftPayload;
import com.campaign.domain.exception.DomainException;
import com.campaign.domain.exception.ErrorCode;
import com.campaign.domain.model.AdDraft;
import com.campaign.domain.model.UserId;
import com.campaign.web.security.CurrentUser;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 活跃草稿单飞乐观锁与服务端权威编译预演 REST 控制器。
 */
@RestController
@RequestMapping("/api/drafts")
public class DraftController {

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();
    private final DraftUseCase draftUseCase;

    public DraftController(DraftUseCase draftUseCase) {
        this.draftUseCase = draftUseCase;
    }

    @GetMapping("/active")
    public ActiveDraftDto getActive(@CurrentUser UserId userId) {
        return toDto(draftUseCase.getOrCreateActive(userId));
    }

    @PutMapping("/active")
    public ActiveDraftDto saveActive(
            @CurrentUser UserId userId,
            @Valid @RequestBody SaveDraftRequest request
    ) {
        String payloadJson = writeJson(request.payload());
        AdDraft saved = draftUseCase.saveActive(userId, request.version(), request.name(), payloadJson);
        return toDto(saved);
    }

    @PostMapping("/reset")
    public ActiveDraftDto resetActive(@CurrentUser UserId userId) {
        return toDto(draftUseCase.resetActive(userId));
    }

    @PostMapping("/active/compile-preview")
    public CompilePreviewDto compilePreview(
            @CurrentUser UserId userId,
            @Valid @RequestBody CompilePreviewRequest request
    ) {
        Set<String> excluded = request.excludedGroupKeys() == null
                ? Set.of()
                : new HashSet<>(request.excludedGroupKeys());
        CompilePreviewSnapshot snapshot = draftUseCase.compilePreview(userId, request.payload(), excluded);
        CompileResult res = snapshot.compileResult();
        return new CompilePreviewDto(
                res.ok(),
                res.errorCode() == null ? null : res.errorCode().name(),
                res.message(),
                res.formula(),
                res.effectiveBudgetMode(),
                res.mode(),
                res.campaigns(),
                res.adGroups(),
                snapshot.validationsByGroupKey()
        );
    }

    public static ActiveDraftDto toDto(AdDraft draft) {
        return new ActiveDraftDto(
                draft.id().toString(),
                draft.name(),
                draft.version(),
                parseJson(draft.payloadJson()),
                draft.updatedAt()
        );
    }

    private static JsonNode parseJson(String raw) {
        try {
            return OBJECT_MAPPER.readTree(raw);
        } catch (Exception ex) {
            return OBJECT_MAPPER.createObjectNode();
        }
    }

    private static String writeJson(JsonNode payload) {
        try {
            return OBJECT_MAPPER.writeValueAsString(payload);
        } catch (Exception ex) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "草稿配置 JSON 格式非法");
        }
    }

    public record SaveDraftRequest(
            String name,
            @NotNull Integer version,
            @NotNull JsonNode payload
    ) {
    }

    public record ActiveDraftDto(
            String id,
            String name,
            int version,
            JsonNode payload,
            Instant updatedAt
    ) {
    }

    public record CompilePreviewRequest(
            @NotNull WorkspaceDraftPayload payload,
            List<String> excludedGroupKeys
    ) {
    }

    public record CompilePreviewDto(
            boolean ok,
            String errorCode,
            String message,
            CompileFormula formula,
            String effectiveBudgetMode,
            String mode,
            List<CompiledCampaign> campaigns,
            List<CompiledAdGroup> adGroups,
            Map<String, Map<String, AdapterValidationResult>> validationsByGroupKey
    ) {
    }
}
