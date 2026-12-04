package com.campaign.application.usecase;

import com.campaign.application.port.MediaAssetRepositoryPort;
import com.campaign.application.port.MediaStoragePort;
import com.campaign.domain.exception.DomainException;
import com.campaign.domain.exception.ErrorCode;
import com.campaign.domain.model.MediaAsset;
import com.campaign.domain.model.UserId;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 媒体素材列表、本地上传、读取与删除用例。
 */
@Service
public class MediaAssetUseCase {

    private static final long MAX_MEDIA_BYTES = 20L * 1024 * 1024;
    private static final Set<String> ALLOWED_RATIOS = Set.of("9:16", "1:1", "16:9", "4:5");
    private static final Map<String, String> ALLOWED_MIMES = Map.of(
            "image/jpeg", ".jpg",
            "image/png", ".png",
            "image/webp", ".webp",
            "image/svg+xml", ".svg",
            "video/mp4", ".mp4",
            "video/webm", ".webm"
    );

    private final MediaAssetRepositoryPort assetRepository;
    private final MediaStoragePort mediaStorage;

    public MediaAssetUseCase(
            MediaAssetRepositoryPort assetRepository,
            MediaStoragePort mediaStorage
    ) {
        this.assetRepository = assetRepository;
        this.mediaStorage = mediaStorage;
    }

    @Transactional(readOnly = true)
    public List<MediaAsset> listVisible(UserId ownerId) {
        return assetRepository.listVisibleByOwner(ownerId);
    }

    @Transactional
    public MediaAsset upload(UserId ownerId, UploadCommand cmd) {
        String ext = ALLOWED_MIMES.get(cmd.contentType());
        if (ext == null) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "不支持的媒体文件格式: " + cmd.contentType());
        }
        if (cmd.bytes() == null || cmd.bytes().length == 0) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "上传文件不能为空");
        }
        if (cmd.bytes().length > MAX_MEDIA_BYTES) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "单个素材文件大小不能超过 20MB");
        }

        String mediaType = cmd.contentType().startsWith("video/") ? "video" : "image";
        String assetId = "asset_u_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        String name = resolveName(cmd.customName(), cmd.originalFilename());
        String ratio = ALLOWED_RATIOS.contains(cmd.aspectRatio())
                ? cmd.aspectRatio()
                : ("video".equals(mediaType) ? "9:16" : "1:1");
        Integer duration = "video".equals(mediaType)
                ? (cmd.durationSec() != null && cmd.durationSec() > 0 ? cmd.durationSec() : 15)
                : null;

        mediaStorage.save(ownerId, assetId, ext, cmd.bytes());
        String fileUrl = "/api/media/file/" + assetId;
        String coverUrl = "image".equals(mediaType) ? fileUrl : "/assets/covers/video-916-unbox.svg";

        MediaAsset asset = new MediaAsset(
                assetId, ownerId, name, mediaType, fileUrl, coverUrl, ratio, duration, Instant.now()
        );
        return assetRepository.insert(asset);
    }

    @Transactional(readOnly = true)
    public MediaStoragePort.StoredMediaFile loadFile(UserId ownerId, String assetId) {
        MediaAsset asset = assetRepository.findById(assetId)
                .orElseThrow(() -> new DomainException(ErrorCode.RESOURCE_NOT_FOUND, "媒体文件不存在"));
        if (asset.userId() == null || !asset.userId().equals(ownerId)) {
            throw new DomainException(ErrorCode.FORBIDDEN_RESOURCE, "无权限访问该媒体文件");
        }
        return mediaStorage.load(ownerId, assetId)
                .orElseThrow(() -> new DomainException(ErrorCode.RESOURCE_NOT_FOUND, "本地媒体文件未找到"));
    }

    @Transactional
    public void delete(UserId ownerId, String assetId) {
        MediaAsset asset = assetRepository.findById(assetId)
                .orElseThrow(() -> new DomainException(ErrorCode.RESOURCE_NOT_FOUND, "素材不存在"));
        if (asset.userId() == null) {
            throw new DomainException(ErrorCode.FORBIDDEN_RESOURCE, "系统预置素材不可删除");
        }
        if (!asset.userId().equals(ownerId)) {
            throw new DomainException(ErrorCode.FORBIDDEN_RESOURCE, "无权限删除其他用户的素材");
        }
        mediaStorage.delete(ownerId, assetId);
        assetRepository.deleteByIdAndOwner(assetId, ownerId);
    }

    private String resolveName(String customName, String originalFilename) {
        if (customName != null && !customName.trim().isEmpty()) {
            String trimmed = customName.trim();
            return trimmed.length() > 80 ? trimmed.substring(0, 80) : trimmed;
        }
        if (originalFilename != null && !originalFilename.isBlank()) {
            String stripped = originalFilename.replaceFirst("\\.[^.]+$", "");
            if (!stripped.isBlank()) {
                return stripped.length() > 80 ? stripped.substring(0, 80) : stripped;
            }
        }
        return "未命名素材";
    }

    public record UploadCommand(
            String originalFilename,
            String contentType,
            byte[] bytes,
            String customName,
            String aspectRatio,
            Integer durationSec
    ) {
    }
}
