package com.campaign.application.port;

import com.campaign.domain.model.UserId;
import java.util.Optional;

/**
 * 可插拔媒体二进制存储端口（本地持久化实现，预留对象存储扩展）。
 */
public interface MediaStoragePort {

    void save(UserId ownerId, String assetId, String extension, byte[] bytes);

    Optional<StoredMediaFile> load(UserId ownerId, String assetId);

    void delete(UserId ownerId, String assetId);

    record StoredMediaFile(byte[] bytes, String contentType) {
    }
}
