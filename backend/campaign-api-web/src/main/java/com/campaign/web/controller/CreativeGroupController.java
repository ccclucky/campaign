package com.campaign.web.controller;

import com.campaign.application.usecase.CreativeGroupUseCase;
import com.campaign.application.usecase.CreativeGroupUseCase.UpsertCommand;
import com.campaign.domain.model.CreativeExtensions;
import com.campaign.domain.model.CreativeGroup;
import com.campaign.domain.model.UserId;
import com.campaign.web.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 创意组常用包 REST 控制器。
 */
@RestController
@RequestMapping("/api/packages/creatives")
public class CreativeGroupController {

    private final CreativeGroupUseCase creativeGroupUseCase;

    public CreativeGroupController(CreativeGroupUseCase creativeGroupUseCase) {
        this.creativeGroupUseCase = creativeGroupUseCase;
    }

    @GetMapping
    public List<CreativeGroupDto> list(@CurrentUser UserId userId) {
        return creativeGroupUseCase.list(userId).stream()
                .map(CreativeGroupController::toDto)
                .toList();
    }

    @PostMapping
    public ResponseEntity<CreativeGroupDto> create(
            @CurrentUser UserId userId,
            @Valid @RequestBody CreativeGroupUpsertRequest request
    ) {
        CreativeGroup created = creativeGroupUseCase.create(userId, toCommand(request));
        return ResponseEntity.status(HttpStatus.CREATED).body(toDto(created));
    }

    @PutMapping("/{id}")
    public CreativeGroupDto update(
            @CurrentUser UserId userId,
            @PathVariable UUID id,
            @Valid @RequestBody CreativeGroupUpsertRequest request
    ) {
        CreativeGroup updated = creativeGroupUseCase.update(userId, id, toCommand(request));
        return toDto(updated);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@CurrentUser UserId userId, @PathVariable UUID id) {
        creativeGroupUseCase.delete(userId, id);
        return ResponseEntity.noContent().build();
    }

    private UpsertCommand toCommand(CreativeGroupUpsertRequest request) {
        return new UpsertCommand(
                request.name(),
                request.assetIds(),
                request.adTexts(),
                request.landingPageType(),
                request.landingPageUrl(),
                request.cta(),
                request.extensions()
        );
    }

    public static CreativeGroupDto toDto(CreativeGroup model) {
        return new CreativeGroupDto(
                model.id().toString(),
                model.name(),
                model.assetIds(),
                model.adTexts(),
                model.landingPageType(),
                model.landingPageUrl(),
                model.cta(),
                model.extensions(),
                model.createdAt(),
                model.updatedAt()
        );
    }

    public record CreativeGroupUpsertRequest(
            @NotBlank String name,
            @NotEmpty List<String> assetIds,
            @NotEmpty List<String> adTexts,
            String landingPageType,
            @NotBlank String landingPageUrl,
            String cta,
            CreativeExtensions extensions
    ) {
    }

    public record CreativeGroupDto(
            String id,
            String name,
            List<String> assetIds,
            List<String> adTexts,
            String landingPageType,
            String landingPageUrl,
            String cta,
            CreativeExtensions extensions,
            Instant createdAt,
            Instant updatedAt
    ) {
    }
}
