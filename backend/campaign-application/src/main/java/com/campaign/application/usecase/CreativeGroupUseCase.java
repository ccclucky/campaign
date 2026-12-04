package com.campaign.application.usecase;

import com.campaign.application.port.CreativeGroupRepositoryPort;
import com.campaign.domain.exception.DomainException;
import com.campaign.domain.exception.ErrorCode;
import com.campaign.domain.model.CreativeExtensions;
import com.campaign.domain.model.CreativeGroup;
import com.campaign.domain.model.UserId;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 创意组常用包用例。
 */
@Service
public class CreativeGroupUseCase {

    private final CreativeGroupRepositoryPort repository;

    public CreativeGroupUseCase(CreativeGroupRepositoryPort repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public List<CreativeGroup> list(UserId ownerId) {
        return repository.listByOwner(ownerId);
    }

    @Transactional
    public CreativeGroup create(UserId ownerId, UpsertCommand cmd) {
        validate(cmd);
        return repository.insert(
                ownerId,
                cmd.name().trim(),
                cmd.assetIds(),
                cmd.adTexts(),
                defaultString(cmd.landingPageType(), "web"),
                cmd.landingPageUrl().trim(),
                defaultString(cmd.cta(), "查看详情"),
                cmd.extensions() == null ? CreativeExtensions.empty() : cmd.extensions()
        );
    }

    @Transactional
    public CreativeGroup update(UserId ownerId, UUID id, UpsertCommand cmd) {
        validate(cmd);
        return repository.updateByOwner(
                id,
                ownerId,
                new CreativeGroupRepositoryPort.WriteCommand(
                        cmd.name().trim(),
                        cmd.assetIds(),
                        cmd.adTexts(),
                        defaultString(cmd.landingPageType(), "web"),
                        cmd.landingPageUrl().trim(),
                        defaultString(cmd.cta(), "查看详情"),
                        cmd.extensions() == null ? CreativeExtensions.empty() : cmd.extensions()
                )
        ).orElseThrow(() -> new DomainException(ErrorCode.RESOURCE_NOT_FOUND, "未找到对应的创意组"));
    }

    @Transactional
    public void delete(UserId ownerId, UUID id) {
        if (!repository.deleteByIdAndOwner(id, ownerId)) {
            throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, "未找到对应的创意组");
        }
    }

    private void validate(UpsertCommand cmd) {
        if (cmd.name() == null || cmd.name().trim().isEmpty() || cmd.name().trim().length() > 80) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "创意组名称长度须在 1 到 80 个字符之间");
        }
        if (cmd.assetIds() == null || cmd.assetIds().isEmpty() || cmd.assetIds().size() > 50) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "创意组须关联 1 到 50 个素材");
        }
        if (cmd.adTexts() == null || cmd.adTexts().isEmpty() || cmd.adTexts().size() > 5) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "创意组须包含 1 到 5 条广告文案");
        }
        if (cmd.landingPageUrl() == null || cmd.landingPageUrl().trim().isEmpty()) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "目标页 URL 不能为空");
        }
    }

    private String defaultString(String raw, String fallback) {
        return raw == null || raw.isBlank() ? fallback : raw;
    }

    public record UpsertCommand(
            String name,
            List<String> assetIds,
            List<String> adTexts,
            String landingPageType,
            String landingPageUrl,
            String cta,
            CreativeExtensions extensions
    ) {
    }
}
