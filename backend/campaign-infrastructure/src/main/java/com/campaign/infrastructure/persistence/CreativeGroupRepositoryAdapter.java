package com.campaign.infrastructure.persistence;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.campaign.application.port.CreativeGroupRepositoryPort;
import com.campaign.domain.model.CreativeExtensions;
import com.campaign.domain.model.CreativeGroup;
import com.campaign.domain.model.UserId;
import com.campaign.infrastructure.persistence.mapper.CreativeGroupMapper;
import com.campaign.infrastructure.persistence.po.CreativeGroupPo;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/**
 * 创意组仓储适配器（所有操作强制绑定 user_id）。
 */
@Repository
public class CreativeGroupRepositoryAdapter implements CreativeGroupRepositoryPort {

    private final CreativeGroupMapper mapper;

    public CreativeGroupRepositoryAdapter(CreativeGroupMapper mapper) {
        this.mapper = mapper;
    }

    @Override
    public List<CreativeGroup> listByOwner(UserId ownerId) {
        return mapper.selectList(new LambdaQueryWrapper<CreativeGroupPo>()
                        .eq(CreativeGroupPo::getUserId, ownerId.value())
                        .orderByDesc(CreativeGroupPo::getUpdatedAt))
                .stream()
                .map(this::toDomain)
                .toList();
    }

    @Override
    public CreativeGroup insert(
            UserId ownerId,
            String name,
            List<String> assetIds,
            List<String> adTexts,
            String landingPageType,
            String landingPageUrl,
            String cta,
            CreativeExtensions extensions
    ) {
        Instant now = Instant.now();
        CreativeGroupPo po = new CreativeGroupPo();
        po.setId(UUID.randomUUID());
        po.setUserId(ownerId.value());
        po.setName(name);
        po.setAssetIds(assetIds);
        po.setAdTexts(adTexts);
        po.setLandingPageType(landingPageType);
        po.setLandingPageUrl(landingPageUrl);
        po.setCta(cta);
        po.setExtensions(extensions);
        po.setCreatedAt(now);
        po.setUpdatedAt(now);
        mapper.insert(po);
        return toDomain(po);
    }

    @Override
    public Optional<CreativeGroup> updateByOwner(UUID id, UserId ownerId, WriteCommand data) {
        Instant now = Instant.now();
        int updated = mapper.update(null, new LambdaUpdateWrapper<CreativeGroupPo>()
                .eq(CreativeGroupPo::getId, id)
                .eq(CreativeGroupPo::getUserId, ownerId.value())
                .set(CreativeGroupPo::getName, data.name())
                .set(CreativeGroupPo::getAssetIds, data.assetIds())
                .set(CreativeGroupPo::getAdTexts, data.adTexts())
                .set(CreativeGroupPo::getLandingPageType, data.landingPageType())
                .set(CreativeGroupPo::getLandingPageUrl, data.landingPageUrl())
                .set(CreativeGroupPo::getCta, data.cta())
                .set(CreativeGroupPo::getExtensions, data.extensions())
                .set(CreativeGroupPo::getUpdatedAt, now));
        if (updated == 0) {
            return Optional.empty();
        }
        CreativeGroupPo reloaded = mapper.selectOne(new LambdaQueryWrapper<CreativeGroupPo>()
                .eq(CreativeGroupPo::getId, id)
                .eq(CreativeGroupPo::getUserId, ownerId.value())
                .last("LIMIT 1"));
        return Optional.ofNullable(reloaded).map(this::toDomain);
    }

    @Override
    public boolean deleteByIdAndOwner(UUID id, UserId ownerId) {
        return mapper.delete(new LambdaQueryWrapper<CreativeGroupPo>()
                .eq(CreativeGroupPo::getId, id)
                .eq(CreativeGroupPo::getUserId, ownerId.value())) > 0;
    }

    private CreativeGroup toDomain(CreativeGroupPo po) {
        return new CreativeGroup(
                po.getId(),
                new UserId(po.getUserId()),
                po.getName(),
                po.getAssetIds() == null ? List.of() : po.getAssetIds(),
                po.getAdTexts() == null ? List.of() : po.getAdTexts(),
                po.getLandingPageType(),
                po.getLandingPageUrl(),
                po.getCta(),
                po.getExtensions() == null ? CreativeExtensions.empty() : po.getExtensions(),
                po.getCreatedAt(),
                po.getUpdatedAt()
        );
    }
}
