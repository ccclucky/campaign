package com.campaign.infrastructure.persistence;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.campaign.application.port.TitlePackageRepositoryPort;
import com.campaign.domain.model.TitlePackage;
import com.campaign.domain.model.UserId;
import com.campaign.infrastructure.persistence.mapper.TitlePackageMapper;
import com.campaign.infrastructure.persistence.po.TitlePackagePo;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/**
 * 标题包仓储适配器（所有操作强制绑定 user_id）。
 */
@Repository
public class TitlePackageRepositoryAdapter implements TitlePackageRepositoryPort {

    private final TitlePackageMapper mapper;

    public TitlePackageRepositoryAdapter(TitlePackageMapper mapper) {
        this.mapper = mapper;
    }

    @Override
    public List<TitlePackage> listByOwner(UserId ownerId) {
        return mapper.selectList(new LambdaQueryWrapper<TitlePackagePo>()
                        .eq(TitlePackagePo::getUserId, ownerId.value())
                        .orderByDesc(TitlePackagePo::getUpdatedAt))
                .stream()
                .map(this::toDomain)
                .toList();
    }

    @Override
    public TitlePackage insert(UserId ownerId, String name, List<String> titles) {
        Instant now = Instant.now();
        TitlePackagePo po = new TitlePackagePo();
        po.setId(UUID.randomUUID());
        po.setUserId(ownerId.value());
        po.setName(name);
        po.setTitles(titles);
        po.setCreatedAt(now);
        po.setUpdatedAt(now);
        mapper.insert(po);
        return toDomain(po);
    }

    @Override
    public Optional<TitlePackage> updateByOwner(UUID id, UserId ownerId, String name, List<String> titles) {
        Instant now = Instant.now();
        int updated = mapper.update(null, new LambdaUpdateWrapper<TitlePackagePo>()
                .eq(TitlePackagePo::getId, id)
                .eq(TitlePackagePo::getUserId, ownerId.value())
                .set(TitlePackagePo::getName, name)
                .set(TitlePackagePo::getTitles, titles)
                .set(TitlePackagePo::getUpdatedAt, now));
        if (updated == 0) {
            return Optional.empty();
        }
        TitlePackagePo reloaded = mapper.selectOne(new LambdaQueryWrapper<TitlePackagePo>()
                .eq(TitlePackagePo::getId, id)
                .eq(TitlePackagePo::getUserId, ownerId.value())
                .last("LIMIT 1"));
        return Optional.ofNullable(reloaded).map(this::toDomain);
    }

    @Override
    public boolean deleteByIdAndOwner(UUID id, UserId ownerId) {
        return mapper.delete(new LambdaQueryWrapper<TitlePackagePo>()
                .eq(TitlePackagePo::getId, id)
                .eq(TitlePackagePo::getUserId, ownerId.value())) > 0;
    }

    private TitlePackage toDomain(TitlePackagePo po) {
        return new TitlePackage(
                po.getId(),
                new UserId(po.getUserId()),
                po.getName(),
                po.getTitles() == null ? List.of() : po.getTitles(),
                po.getCreatedAt(),
                po.getUpdatedAt()
        );
    }
}
