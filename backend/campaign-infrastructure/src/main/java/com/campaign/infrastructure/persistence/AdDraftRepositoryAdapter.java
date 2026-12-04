package com.campaign.infrastructure.persistence;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.campaign.application.port.AdDraftRepositoryPort;
import com.campaign.domain.model.AdDraft;
import com.campaign.domain.model.UserId;
import com.campaign.infrastructure.persistence.mapper.AdDraftMapper;
import com.campaign.infrastructure.persistence.po.AdDraftPo;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/**
 * 活跃草稿与广告模板仓储适配器。
 */
@Repository
public class AdDraftRepositoryAdapter implements AdDraftRepositoryPort {

    private final AdDraftMapper mapper;

    public AdDraftRepositoryAdapter(AdDraftMapper mapper) {
        this.mapper = mapper;
    }

    @Override
    public Optional<AdDraft> findActiveByOwner(UserId ownerId) {
        AdDraftPo po = mapper.selectOne(new LambdaQueryWrapper<AdDraftPo>()
                .eq(AdDraftPo::getUserId, ownerId.value())
                .eq(AdDraftPo::getIsActive, true)
                .last("LIMIT 1"));
        return Optional.ofNullable(po).map(this::toDomain);
    }

    @Override
    public List<AdDraft> listTemplatesByOwner(UserId ownerId) {
        return mapper.selectList(new LambdaQueryWrapper<AdDraftPo>()
                        .eq(AdDraftPo::getUserId, ownerId.value())
                        .eq(AdDraftPo::getIsTemplate, true)
                        .orderByDesc(AdDraftPo::getUpdatedAt))
                .stream()
                .map(this::toDomain)
                .toList();
    }

    @Override
    public AdDraft insertActiveDraft(UserId ownerId, String name, String payloadJson) {
        return insertRow(ownerId, name, true, false, payloadJson);
    }

    @Override
    public Optional<AdDraft> updateActiveDraftWithOptimisticLock(
            UUID id,
            UserId ownerId,
            int expectedVersion,
            String name,
            String payloadJson
    ) {
        Instant now = Instant.now();
        int updated = mapper.update(null, new LambdaUpdateWrapper<AdDraftPo>()
                .eq(AdDraftPo::getId, id)
                .eq(AdDraftPo::getUserId, ownerId.value())
                .eq(AdDraftPo::getIsActive, true)
                .eq(AdDraftPo::getVersion, expectedVersion)
                .set(AdDraftPo::getName, name)
                .set(AdDraftPo::getPayload, payloadJson)
                .set(AdDraftPo::getVersion, expectedVersion + 1)
                .set(AdDraftPo::getUpdatedAt, now));
        if (updated == 0) {
            return Optional.empty();
        }
        return findActiveByOwner(ownerId);
    }

    @Override
    public AdDraft insertTemplate(UserId ownerId, String name, String payloadJson) {
        return insertRow(ownerId, name, false, true, payloadJson);
    }

    @Override
    public boolean deleteTemplateByIdAndOwner(UUID templateId, UserId ownerId) {
        return mapper.delete(new LambdaQueryWrapper<AdDraftPo>()
                .eq(AdDraftPo::getId, templateId)
                .eq(AdDraftPo::getUserId, ownerId.value())
                .eq(AdDraftPo::getIsTemplate, true)) > 0;
    }

    private AdDraft insertRow(
            UserId ownerId,
            String name,
            boolean active,
            boolean template,
            String payloadJson
    ) {
        Instant now = Instant.now();
        AdDraftPo po = new AdDraftPo();
        po.setId(UUID.randomUUID());
        po.setUserId(ownerId.value());
        po.setName(name);
        po.setIsActive(active);
        po.setIsTemplate(template);
        po.setPayload(payloadJson);
        po.setVersion(1);
        po.setCreatedAt(now);
        po.setUpdatedAt(now);
        mapper.insert(po);
        return toDomain(po);
    }

    private AdDraft toDomain(AdDraftPo po) {
        return new AdDraft(
                po.getId(),
                new UserId(po.getUserId()),
                po.getName(),
                Boolean.TRUE.equals(po.getIsActive()),
                Boolean.TRUE.equals(po.getIsTemplate()),
                po.getPayload(),
                po.getVersion() != null ? po.getVersion() : 1,
                po.getCreatedAt(),
                po.getUpdatedAt()
        );
    }
}
