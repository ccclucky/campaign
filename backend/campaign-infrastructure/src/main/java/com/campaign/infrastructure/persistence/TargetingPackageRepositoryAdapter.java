package com.campaign.infrastructure.persistence;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.campaign.application.port.TargetingPackageRepositoryPort;
import com.campaign.domain.model.TargetingExtensions;
import com.campaign.domain.model.TargetingPackage;
import com.campaign.domain.model.UserId;
import com.campaign.infrastructure.persistence.mapper.TargetingPackageMapper;
import com.campaign.infrastructure.persistence.po.TargetingPackagePo;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/**
 * 定向包仓储适配器（所有操作强制绑定 user_id）。
 */
@Repository
public class TargetingPackageRepositoryAdapter implements TargetingPackageRepositoryPort {

    private final TargetingPackageMapper mapper;

    public TargetingPackageRepositoryAdapter(TargetingPackageMapper mapper) {
        this.mapper = mapper;
    }

    @Override
    public List<TargetingPackage> listByOwner(UserId ownerId) {
        return mapper.selectList(new LambdaQueryWrapper<TargetingPackagePo>()
                        .eq(TargetingPackagePo::getUserId, ownerId.value())
                        .orderByDesc(TargetingPackagePo::getUpdatedAt))
                .stream()
                .map(this::toDomain)
                .toList();
    }

    @Override
    public TargetingPackage insert(
            UserId ownerId,
            String name,
            String gender,
            List<String> ages,
            String os,
            String spendingPower,
            List<String> interests,
            TargetingExtensions extensions
    ) {
        Instant now = Instant.now();
        TargetingPackagePo po = new TargetingPackagePo();
        po.setId(UUID.randomUUID());
        po.setUserId(ownerId.value());
        po.setName(name);
        po.setGender(gender);
        po.setAges(ages);
        po.setOs(os);
        po.setSpendingPower(spendingPower);
        po.setInterests(interests);
        po.setExtensions(extensions);
        po.setCreatedAt(now);
        po.setUpdatedAt(now);
        mapper.insert(po);
        return toDomain(po);
    }

    @Override
    public Optional<TargetingPackage> updateByOwner(UUID id, UserId ownerId, WriteCommand data) {
        Instant now = Instant.now();
        int updated = mapper.update(null, new LambdaUpdateWrapper<TargetingPackagePo>()
                .eq(TargetingPackagePo::getId, id)
                .eq(TargetingPackagePo::getUserId, ownerId.value())
                .set(TargetingPackagePo::getName, data.name())
                .set(TargetingPackagePo::getGender, data.gender())
                .set(TargetingPackagePo::getAges, data.ages())
                .set(TargetingPackagePo::getOs, data.os())
                .set(TargetingPackagePo::getSpendingPower, data.spendingPower())
                .set(TargetingPackagePo::getInterests, data.interests())
                .set(TargetingPackagePo::getExtensions, data.extensions())
                .set(TargetingPackagePo::getUpdatedAt, now));
        if (updated == 0) {
            return Optional.empty();
        }
        TargetingPackagePo reloaded = mapper.selectOne(new LambdaQueryWrapper<TargetingPackagePo>()
                .eq(TargetingPackagePo::getId, id)
                .eq(TargetingPackagePo::getUserId, ownerId.value())
                .last("LIMIT 1"));
        return Optional.ofNullable(reloaded).map(this::toDomain);
    }

    @Override
    public boolean deleteByIdAndOwner(UUID id, UserId ownerId) {
        return mapper.delete(new LambdaQueryWrapper<TargetingPackagePo>()
                .eq(TargetingPackagePo::getId, id)
                .eq(TargetingPackagePo::getUserId, ownerId.value())) > 0;
    }

    private TargetingPackage toDomain(TargetingPackagePo po) {
        return new TargetingPackage(
                po.getId(),
                new UserId(po.getUserId()),
                po.getName(),
                po.getGender(),
                po.getAges() == null ? List.of() : po.getAges(),
                po.getOs(),
                po.getSpendingPower(),
                po.getInterests() == null ? List.of() : po.getInterests(),
                po.getExtensions() == null ? TargetingExtensions.empty() : po.getExtensions(),
                po.getCreatedAt(),
                po.getUpdatedAt()
        );
    }
}
