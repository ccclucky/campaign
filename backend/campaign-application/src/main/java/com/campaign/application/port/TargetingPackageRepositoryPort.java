package com.campaign.application.port;

import com.campaign.domain.model.TargetingExtensions;
import com.campaign.domain.model.TargetingPackage;
import com.campaign.domain.model.UserId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * 定向包仓储端口（强制显式传入 ownerId）。
 */
public interface TargetingPackageRepositoryPort {

    List<TargetingPackage> listByOwner(UserId ownerId);

    TargetingPackage insert(
            UserId ownerId,
            String name,
            String gender,
            List<String> ages,
            String os,
            String spendingPower,
            List<String> interests,
            TargetingExtensions extensions
    );

    Optional<TargetingPackage> updateByOwner(UUID id, UserId ownerId, WriteCommand data);

    boolean deleteByIdAndOwner(UUID id, UserId ownerId);

    record WriteCommand(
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
