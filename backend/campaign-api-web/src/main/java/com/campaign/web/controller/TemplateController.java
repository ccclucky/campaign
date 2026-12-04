package com.campaign.web.controller;

import com.campaign.application.usecase.TemplateUseCase;
import com.campaign.domain.exception.DomainException;
import com.campaign.domain.exception.ErrorCode;
import com.campaign.domain.model.AdDraft;
import com.campaign.domain.model.UserId;
import com.campaign.web.security.CurrentUser;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 广告模板管理 REST 控制器。
 */
@RestController
@RequestMapping("/api/templates")
public class TemplateController {

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();
    private final TemplateUseCase templateUseCase;

    public TemplateController(TemplateUseCase templateUseCase) {
        this.templateUseCase = templateUseCase;
    }

    @GetMapping
    public List<TemplateDto> list(@CurrentUser UserId userId) {
        return templateUseCase.list(userId).stream()
                .map(TemplateController::toDto)
                .toList();
    }

    @PostMapping
    public ResponseEntity<TemplateDto> create(
            @CurrentUser UserId userId,
            @Valid @RequestBody TemplateUpsertRequest request
    ) {
        String payloadJson = writeJson(request.payload());
        AdDraft created = templateUseCase.create(userId, request.name(), payloadJson);
        return ResponseEntity.status(HttpStatus.CREATED).body(toDto(created));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@CurrentUser UserId userId, @PathVariable UUID id) {
        templateUseCase.delete(userId, id);
        return ResponseEntity.noContent().build();
    }

    public static TemplateDto toDto(AdDraft model) {
        return new TemplateDto(
                model.id().toString(),
                model.name(),
                parseJson(model.payloadJson()),
                model.createdAt(),
                model.updatedAt()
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
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "模板配置 JSON 格式非法");
        }
    }

    public record TemplateUpsertRequest(@NotBlank String name, @NotNull JsonNode payload) {
    }

    public record TemplateDto(
            String id,
            String name,
            JsonNode payload,
            Instant createdAt,
            Instant updatedAt
    ) {
    }
}
