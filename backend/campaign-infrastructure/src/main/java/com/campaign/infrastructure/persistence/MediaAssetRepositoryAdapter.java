package com.campaign.infrastructure.persistence;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.campaign.application.port.MediaAssetRepositoryPort;
import com.campaign.domain.model.MediaAsset;
import com.campaign.domain.model.UserId;
import com.campaign.infrastructure.persistence.mapper.MediaAssetMapper;
import com.campaign.infrastructure.persistence.po.MediaAssetPo;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Repository;

/**
 * 媒体素材仓储适配器（支持全局预置素材 + 登录用户自传素材）。
 */
@Repository
public class MediaAssetRepositoryAdapter implements MediaAssetRepositoryPort {

    private final MediaAssetMapper mapper;

    public MediaAssetRepositoryAdapter(MediaAssetMapper mapper) {
        this.mapper = mapper;
    }

    @Override
    public List<MediaAsset> listVisibleByOwner(UserId ownerId) {
        return mapper.selectList(new LambdaQueryWrapper<MediaAssetPo>()
                        .isNull(MediaAssetPo::getUserId)
                        .or()
                        .eq(MediaAssetPo::getUserId, ownerId.value())
                        .orderByDesc(MediaAssetPo::getCreatedAt))
                .stream()
                .map(this::toDomain)
                .toList();
    }

    @Override
    public Optional<MediaAsset> findById(String assetId) {
        return Optional.ofNullable(mapper.selectById(assetId)).map(this::toDomain);
    }

    @Override
    public MediaAsset insert(MediaAsset asset) {
        MediaAssetPo po = new MediaAssetPo();
        po.setId(asset.id());
        po.setUserId(asset.userId() != null ? asset.userId().value() : null);
        po.setName(asset.name());
        po.setType(asset.type());
        po.setFileUrl(asset.fileUrl());
        po.setCoverUrl(asset.coverUrl());
        po.setAspectRatio(asset.aspectRatio());
        po.setDurationSec(asset.durationSec());
        po.setCreatedAt(asset.createdAt());
        mapper.insert(po);
        return toDomain(po);
    }

    @Override
    public boolean deleteByIdAndOwner(String assetId, UserId ownerId) {
        return mapper.delete(new LambdaQueryWrapper<MediaAssetPo>()
                .eq(MediaAssetPo::getId, assetId)
                .eq(MediaAssetPo::getUserId, ownerId.value())) > 0;
    }

    private MediaAsset toDomain(MediaAssetPo po) {
        return new MediaAsset(
                po.getId(),
                po.getUserId() != null ? new UserId(po.getUserId()) : null,
                po.getName(),
                po.getType(),
                po.getFileUrl(),
                po.getCoverUrl(),
                po.getAspectRatio(),
                po.getDurationSec(),
                po.getCreatedAt()
        );
    }
}
