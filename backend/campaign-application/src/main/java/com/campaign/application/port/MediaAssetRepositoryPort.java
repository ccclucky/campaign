package com.campaign.application.port;

import com.campaign.domain.model.MediaAsset;
import com.campaign.domain.model.UserId;
import java.util.List;
import java.util.Optional;

/**
 * 媒体素材仓储端口（系统预置素材 + 登录用户自传素材）。
 */
public interface MediaAssetRepositoryPort {

    List<MediaAsset> listVisibleByOwner(UserId ownerId);

    Optional<MediaAsset> findById(String assetId);

    MediaAsset insert(MediaAsset asset);

    boolean deleteByIdAndOwner(String assetId, UserId ownerId);
}
