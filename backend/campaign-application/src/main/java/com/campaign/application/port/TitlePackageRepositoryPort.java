package com.campaign.application.port;

import com.campaign.domain.model.TitlePackage;
import com.campaign.domain.model.UserId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * 标题包仓储端口（强制显式传入 ownerId）。
 */
public interface TitlePackageRepositoryPort {

    List<TitlePackage> listByOwner(UserId ownerId);

    TitlePackage insert(UserId ownerId, String name, List<String> titles);

    Optional<TitlePackage> updateByOwner(UUID id, UserId ownerId, String name, List<String> titles);

    boolean deleteByIdAndOwner(UUID id, UserId ownerId);
}
