package com.campaign.infrastructure.storage;

import com.campaign.application.port.MediaStoragePort;
import com.campaign.domain.model.UserId;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.Optional;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * 本地持久化媒体存储适配器（默认落盘至 .data/uploads/<userId>/）。
 */
@Component
public class LocalMediaStorageAdapter implements MediaStoragePort {

    private static final Map<String, String> EXT_TO_MIME = Map.of(
            ".jpg", "image/jpeg",
            ".png", "image/png",
            ".webp", "image/webp",
            ".svg", "image/svg+xml",
            ".mp4", "video/mp4",
            ".webm", "video/webm"
    );

    private final Path rootDir;

    public LocalMediaStorageAdapter(
            @Value("${campaign.media.local-dir:../.data/uploads}") String localDir
    ) {
        this.rootDir = Path.of(localDir).toAbsolutePath().normalize();
    }

    @Override
    public void save(UserId ownerId, String assetId, String extension, byte[] bytes) {
        try {
            Path userDir = rootDir.resolve(sanitize(ownerId.toString()));
            Files.createDirectories(userDir);
            Path target = userDir.resolve(sanitize(assetId) + extension);
            Files.write(target, bytes);
        } catch (IOException ex) {
            throw new IllegalStateException("本地媒体文件写入失败", ex);
        }
    }

    @Override
    public Optional<StoredMediaFile> load(UserId ownerId, String assetId) {
        Path userDir = rootDir.resolve(sanitize(ownerId.toString()));
        if (!Files.exists(userDir)) {
            return Optional.empty();
        }
        String safeId = sanitize(assetId);
        for (Map.Entry<String, String> entry : EXT_TO_MIME.entrySet()) {
            Path candidate = userDir.resolve(safeId + entry.getKey());
            if (Files.exists(candidate)) {
                try {
                    return Optional.of(new StoredMediaFile(Files.readAllBytes(candidate), entry.getValue()));
                } catch (IOException ex) {
                    throw new IllegalStateException("本地媒体文件读取失败", ex);
                }
            }
        }
        return Optional.empty();
    }

    @Override
    public void delete(UserId ownerId, String assetId) {
        Path userDir = rootDir.resolve(sanitize(ownerId.toString()));
        if (!Files.exists(userDir)) {
            return;
        }
        String safeId = sanitize(assetId);
        for (String ext : EXT_TO_MIME.keySet()) {
            Path candidate = userDir.resolve(safeId + ext);
            try {
                Files.deleteIfExists(candidate);
            } catch (IOException ex) {
                throw new IllegalStateException("本地媒体文件删除失败", ex);
            }
        }
    }

    private String sanitize(String raw) {
        return raw.replaceAll("[^a-zA-Z0-9_-]", "");
    }
}
