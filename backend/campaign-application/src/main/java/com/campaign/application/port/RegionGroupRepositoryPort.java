package com.campaign.application.port;

import com.campaign.domain.model.RegionGroup;
import com.campaign.domain.model.UserId;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * 地区组常用包仓储端口（全栈黄金样本，强制显式传入 ownerId）。
 */
public interface RegionGroupRepositoryPort {

    List<RegionGroup> listByOwner(UserId ownerId);

    Optional<RegionGroup> findByIdAndOwner(UUID id, UserId ownerId);

    RegionGroup insert(UserId ownerId, String name, List<String> countries, List<String> languages);

    Optional<RegionGroup> updateByOwner(
            UUID id,
            UserId ownerId,
            String name,
            List<String> countries,
            List<String> languages
    );

    boolean deleteByIdAndOwner(UUID id, UserId ownerId);
}
