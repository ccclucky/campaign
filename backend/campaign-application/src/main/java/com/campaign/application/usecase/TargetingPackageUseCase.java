package com.campaign.application.usecase;

import com.campaign.application.port.TargetingPackageRepositoryPort;
import com.campaign.domain.exception.DomainException;
import com.campaign.domain.exception.ErrorCode;
import com.campaign.domain.model.TargetingExtensions;
import com.campaign.domain.model.TargetingPackage;
import com.campaign.domain.model.UserId;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 定向包常用包用例。
 */
@Service
public class TargetingPackageUseCase {

    private final TargetingPackageRepositoryPort repository;

    public TargetingPackageUseCase(TargetingPackageRepositoryPort repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public List<TargetingPackage> list(UserId ownerId) {
        return repository.listByOwner(ownerId);
    }

    @Transactional
    public TargetingPackage create(UserId ownerId, UpsertCommand cmd) {
        validate(cmd);
        return repository.insert(
                ownerId,
                cmd.name().trim(),
                defaultString(cmd.gender(), "all"),
                cmd.ages() == null ? List.of("18-24", "25-34") : cmd.ages(),
                defaultString(cmd.os(), "all"),
                defaultString(cmd.spendingPower(), "all"),
                cmd.interests() == null ? List.of() : cmd.interests(),
                cmd.extensions() == null ? TargetingExtensions.empty() : cmd.extensions()
        );
    }

    @Transactional
    public TargetingPackage update(UserId ownerId, UUID id, UpsertCommand cmd) {
        validate(cmd);
        return repository.updateByOwner(
                id,
                ownerId,
                new TargetingPackageRepositoryPort.WriteCommand(
                        cmd.name().trim(),
                        defaultString(cmd.gender(), "all"),
                        cmd.ages() == null ? List.of("18-24", "25-34") : cmd.ages(),
                        defaultString(cmd.os(), "all"),
                        defaultString(cmd.spendingPower(), "all"),
                        cmd.interests() == null ? List.of() : cmd.interests(),
                        cmd.extensions() == null ? TargetingExtensions.empty() : cmd.extensions()
                )
        ).orElseThrow(() -> new DomainException(ErrorCode.RESOURCE_NOT_FOUND, "未找到对应的定向包"));
    }

    @Transactional
    public void delete(UserId ownerId, UUID id) {
        if (!repository.deleteByIdAndOwner(id, ownerId)) {
            throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, "未找到对应的定向包");
        }
    }

    private void validate(UpsertCommand cmd) {
        if (cmd.name() == null || cmd.name().trim().isEmpty() || cmd.name().trim().length() > 80) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "定向包名称长度须在 1 到 80 个字符之间");
        }
    }

    private String defaultString(String raw, String fallback) {
        return raw == null || raw.isBlank() ? fallback : raw;
    }

    public record UpsertCommand(
            String name,
            String gender,
            List<String> ages,
            String os,
            String spendingPower,
            List<String> interests,
            TargetingExtensions extensions
    ) {
    }
}
