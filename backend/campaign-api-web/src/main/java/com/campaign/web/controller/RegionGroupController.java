package com.campaign.web.controller;

import com.campaign.application.usecase.RegionGroupUseCase;
import com.campaign.application.usecase.RegionGroupUseCase.UpsertCommand;
import com.campaign.domain.model.RegionGroup;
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
 * 地区组常用包 REST 控制器（全栈黄金样本）。
 */
@RestController
@RequestMapping("/api/packages/regions")
public class RegionGroupController {

    private final RegionGroupUseCase regionGroupUseCase;

    public RegionGroupController(RegionGroupUseCase regionGroupUseCase) {
        this.regionGroupUseCase = regionGroupUseCase;
    }

    @GetMapping
    public List<RegionGroupDto> list(@CurrentUser UserId userId) {
        return regionGroupUseCase.list(userId).stream()
                .map(RegionGroupController::toDto)
                .toList();
    }

    @PostMapping
    public ResponseEntity<RegionGroupDto> create(
            @CurrentUser UserId userId,
            @Valid @RequestBody RegionGroupUpsertRequest request
    ) {
        RegionGroup created = regionGroupUseCase.create(
                userId,
                new UpsertCommand(request.name(), request.countries(), request.languages())
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(toDto(created));
    }

    @PutMapping("/{id}")
    public RegionGroupDto update(
            @CurrentUser UserId userId,
            @PathVariable UUID id,
            @Valid @RequestBody RegionGroupUpsertRequest request
    ) {
        RegionGroup updated = regionGroupUseCase.update(
                userId,
                id,
                new UpsertCommand(request.name(), request.countries(), request.languages())
        );
        return toDto(updated);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@CurrentUser UserId userId, @PathVariable UUID id) {
        regionGroupUseCase.delete(userId, id);
        return ResponseEntity.noContent().build();
    }

    public static RegionGroupDto toDto(RegionGroup model) {
        return new RegionGroupDto(
                model.id().toString(),
                model.name(),
                model.countries(),
                model.languages(),
                model.createdAt(),
                model.updatedAt()
        );
    }

    public record RegionGroupUpsertRequest(
            @NotBlank String name,
            @NotEmpty List<String> countries,
            List<String> languages
    ) {
    }

    public record RegionGroupDto(
            String id,
            String name,
            List<String> countries,
            List<String> languages,
            Instant createdAt,
            Instant updatedAt
    ) {
    }
}
