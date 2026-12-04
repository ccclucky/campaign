package com.campaign.web.controller;

import com.campaign.application.port.MediaStoragePort.StoredMediaFile;
import com.campaign.application.usecase.MediaAssetUseCase;
import com.campaign.application.usecase.MediaAssetUseCase.UploadCommand;
import com.campaign.domain.exception.DomainException;
import com.campaign.domain.exception.ErrorCode;
import com.campaign.domain.model.MediaAsset;
import com.campaign.domain.model.UserId;
import com.campaign.web.security.CurrentUser;
import java.io.IOException;
import java.time.Instant;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * 媒体素材列表、上传、二进制读取与删除 REST 控制器。
 */
@RestController
@RequestMapping("/api/media")
public class MediaAssetController {

    private final MediaAssetUseCase mediaAssetUseCase;

    public MediaAssetController(MediaAssetUseCase mediaAssetUseCase) {
        this.mediaAssetUseCase = mediaAssetUseCase;
    }

    @GetMapping
    public List<MediaAssetDto> list(@CurrentUser UserId userId) {
        return mediaAssetUseCase.listVisible(userId).stream()
                .map(MediaAssetController::toDto)
                .toList();
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<MediaAssetDto> upload(
            @CurrentUser UserId userId,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "name", required = false) String customName,
            @RequestParam(value = "aspectRatio", required = false) String aspectRatio,
            @RequestParam(value = "durationSec", required = false) Integer durationSec
    ) {
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "读取上传文件失败");
        }
        String contentType = file.getContentType() == null
                ? MediaType.APPLICATION_OCTET_STREAM_VALUE
                : file.getContentType();
        MediaAsset created = mediaAssetUseCase.upload(
                userId,
                new UploadCommand(
                        file.getOriginalFilename(),
                        contentType,
                        bytes,
                        customName,
                        aspectRatio,
                        durationSec
                )
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(toDto(created));
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@CurrentUser UserId userId, @PathVariable String id) {
        mediaAssetUseCase.delete(userId, id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/file/{id}")
    public ResponseEntity<byte[]> getFile(@CurrentUser UserId userId, @PathVariable String id) {
        StoredMediaFile stored = mediaAssetUseCase.loadFile(userId, id);
        MediaType mediaType = MediaType.parseMediaType(stored.contentType());
        return ResponseEntity.ok()
                .contentType(mediaType)
                .cacheControl(CacheControl.noStore())
                .header("X-Content-Type-Options", "nosniff")
                .body(stored.bytes());
    }

    public static MediaAssetDto toDto(MediaAsset model) {
        return new MediaAssetDto(
                model.id(),
                model.userId() == null,
                model.name(),
                model.type(),
                model.fileUrl(),
                model.coverUrl(),
                model.aspectRatio(),
                model.durationSec(),
                model.createdAt()
        );
    }

    public record MediaAssetDto(
            String id,
            boolean isPreset,
            String name,
            String type,
            String fileUrl,
            String coverUrl,
            String aspectRatio,
            Integer durationSec,
            Instant createdAt
    ) {
    }
}
