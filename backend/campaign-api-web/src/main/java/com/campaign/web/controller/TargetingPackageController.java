package com.campaign.web.controller;

import com.campaign.application.usecase.TargetingPackageUseCase;
import com.campaign.application.usecase.TargetingPackageUseCase.UpsertCommand;
import com.campaign.domain.model.TargetingExtensions;
import com.campaign.domain.model.TargetingPackage;
import com.campaign.domain.model.UserId;
import com.campaign.web.security.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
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
 * 定向包常用包 REST 控制器。
 */
@RestController
@RequestMapping("/api/packages/targetings")
public class TargetingPackageController {

    private final TargetingPackageUseCase targetingPackageUseCase;

    public TargetingPackageController(TargetingPackageUseCase targetingPackageUseCase) {
        this.targetingPackageUseCase = targetingPackageUseCase;
    }

    @GetMapping
    public List<TargetingPackageDto> list(@CurrentUser UserId userId) {
        return targetingPackageUseCase.list(userId).stream()
                .map(TargetingPackageController::toDto)
                .toList();
    }

    @PostMapping
    public ResponseEntity<TargetingPackageDto> create(
            @CurrentUser UserId userId,
            @Valid @RequestBody TargetingPackageUpsertRequest request
    ) {
        TargetingPackage created = targetingPackageUseCase.create(userId, toCommand(request));
        return ResponseEntity.status(HttpStatus.CREATED).body(toDto(created));
    }

    @PutMapping("/{id}")
    public TargetingPackageDto update(
            @CurrentUser UserId userId,
            @PathVariable UUID id,
            @Valid @RequestBody TargetingPackageUpsertRequest request
    ) {
        TargetingPackage updated = targetingPackageUseCase.update(userId, id, toCommand(request));
        return toDto(updated);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@CurrentUser UserId userId, @PathVariable UUID id) {
        targetingPackageUseCase.delete(userId, id);
        return ResponseEntity.noContent().build();
    }

    private UpsertCommand toCommand(TargetingPackageUpsertRequest request) {
        return new UpsertCommand(
                request.name(),
                request.gender(),
                request.ages(),
                request.os(),
                request.spendingPower(),
                request.interests(),
                request.extensions()
        );
    }

    public static TargetingPackageDto toDto(TargetingPackage model) {
        return new TargetingPackageDto(
                model.id().toString(),
                model.name(),
                model.gender(),
                model.ages(),
                model.os(),
                model.spendingPower(),
                model.interests(),
                model.extensions(),
                model.createdAt(),
                model.updatedAt()
        );
    }

    public record TargetingPackageUpsertRequest(
            @NotBlank String name,
            String gender,
            List<String> ages,
            String os,
            String spendingPower,
            List<String> interests,
            TargetingExtensions extensions
    ) {
    }

    public record TargetingPackageDto(
            String id,
            String name,
            String gender,
            List<String> ages,
            String os,
            String spendingPower,
            List<String> interests,
            TargetingExtensions extensions,
            Instant createdAt,
            Instant updatedAt
    ) {
    }
}
