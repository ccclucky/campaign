package com.campaign.infrastructure.persistence;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.campaign.application.port.RegionGroupRepositoryPort;
import com.campaign.domain.model.RegionGroup;
import com.campaign.domain.model.UserId;
import com.campaign.infrastructure.persistence.mapper.RegionGroupMapper;
import com.campaign.infrastructure.persistence.po.RegionGroupPo;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/**
 * 地区组常用包仓储适配器（全栈黄金样本，所有操作强制绑定 user_id）。
 */
@Repository
public class RegionGroupRepositoryAdapter implements RegionGroupRepositoryPort {

    private final RegionGroupMapper mapper;

    public RegionGroupRepositoryAdapter(RegionGroupMapper mapper) {
        this.mapper = mapper;
    }

    @Override
    public List<RegionGroup> listByOwner(UserId ownerId) {
        return mapper.selectList(new LambdaQueryWrapper<RegionGroupPo>()
                        .eq(RegionGroupPo::getUserId, ownerId.value())
                        .orderByDesc(RegionGroupPo::getUpdatedAt))
                .stream()
                .map(this::toDomain)
                .toList();
    }

    @Override
    public Optional<RegionGroup> findByIdAndOwner(UUID id, UserId ownerId) {
        RegionGroupPo po = mapper.selectOne(new LambdaQueryWrapper<RegionGroupPo>()
                .eq(RegionGroupPo::getId, id)
                .eq(RegionGroupPo::getUserId, ownerId.value())
                .last("LIMIT 1"));
        return Optional.ofNullable(po).map(this::toDomain);
    }

    @Override
    public RegionGroup insert(UserId ownerId, String name, List<String> countries, List<String> languages) {
        Instant now = Instant.now();
        RegionGroupPo po = new RegionGroupPo();
        po.setId(UUID.randomUUID());
        po.setUserId(ownerId.value());
        po.setName(name);
        po.setCountries(countries);
        po.setLanguages(languages);
        po.setCreatedAt(now);
        po.setUpdatedAt(now);
        mapper.insert(po);
        return toDomain(po);
    }

    @Override
    public Optional<RegionGroup> updateByOwner(
            UUID id,
            UserId ownerId,
            String name,
            List<String> countries,
            List<String> languages
    ) {
        Instant now = Instant.now();
        int updated = mapper.update(null, new LambdaUpdateWrapper<RegionGroupPo>()
                .eq(RegionGroupPo::getId, id)
                .eq(RegionGroupPo::getUserId, ownerId.value())
                .set(RegionGroupPo::getName, name)
                .set(RegionGroupPo::getCountries, countries)
                .set(RegionGroupPo::getLanguages, languages)
                .set(RegionGroupPo::getUpdatedAt, now));
        if (updated == 0) {
            return Optional.empty();
        }
        return findByIdAndOwner(id, ownerId);
    }

    @Override
    public boolean deleteByIdAndOwner(UUID id, UserId ownerId) {
        return mapper.delete(new LambdaQueryWrapper<RegionGroupPo>()
                .eq(RegionGroupPo::getId, id)
                .eq(RegionGroupPo::getUserId, ownerId.value())) > 0;
    }

    private RegionGroup toDomain(RegionGroupPo po) {
        return new RegionGroup(
                po.getId(),
                new UserId(po.getUserId()),
                po.getName(),
                po.getCountries() == null ? List.of() : po.getCountries(),
                po.getLanguages() == null ? List.of() : po.getLanguages(),
                po.getCreatedAt(),
                po.getUpdatedAt()
        );
    }
}
