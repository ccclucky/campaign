package com.campaign.web.controller;

import com.campaign.application.usecase.TitlePackageUseCase;
import com.campaign.application.usecase.TitlePackageUseCase.UpsertCommand;
import com.campaign.domain.model.TitlePackage;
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
 * 标题包 REST 控制器。
 */
@RestController
@RequestMapping("/api/packages/titles")
public class TitlePackageController {

    private final TitlePackageUseCase titlePackageUseCase;

    public TitlePackageController(TitlePackageUseCase titlePackageUseCase) {
        this.titlePackageUseCase = titlePackageUseCase;
    }

    @GetMapping
    public List<TitlePackageDto> list(@CurrentUser UserId userId) {
        return titlePackageUseCase.list(userId).stream()
                .map(TitlePackageController::toDto)
                .toList();
    }

    @PostMapping
    public ResponseEntity<TitlePackageDto> create(
            @CurrentUser UserId userId,
            @Valid @RequestBody TitlePackageUpsertRequest request
    ) {
        TitlePackage created = titlePackageUseCase.create(
                userId,
                new UpsertCommand(request.name(), request.titles())
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(toDto(created));
    }

    @PutMapping("/{id}")
    public TitlePackageDto update(
            @CurrentUser UserId userId,
            @PathVariable UUID id,
            @Valid @RequestBody TitlePackageUpsertRequest request
    ) {
        TitlePackage updated = titlePackageUseCase.update(
                userId,
                id,
                new UpsertCommand(request.name(), request.titles())
        );
        return toDto(updated);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@CurrentUser UserId userId, @PathVariable UUID id) {
        titlePackageUseCase.delete(userId, id);
        return ResponseEntity.noContent().build();
    }

    public static TitlePackageDto toDto(TitlePackage model) {
        return new TitlePackageDto(
                model.id().toString(),
                model.name(),
                model.titles(),
                model.createdAt(),
                model.updatedAt()
        );
    }

    public record TitlePackageUpsertRequest(
            @NotBlank String name,
            @NotEmpty List<String> titles
    ) {
    }

    public record TitlePackageDto(
            String id,
            String name,
            List<String> titles,
            Instant createdAt,
            Instant updatedAt
    ) {
    }
}
