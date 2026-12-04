package com.campaign.application.usecase;

import com.campaign.application.port.TitlePackageRepositoryPort;
import com.campaign.domain.exception.DomainException;
import com.campaign.domain.exception.ErrorCode;
import com.campaign.domain.model.TitlePackage;
import com.campaign.domain.model.UserId;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 标题包用例（1-20 条广告文案集合）。
 */
@Service
public class TitlePackageUseCase {

    private final TitlePackageRepositoryPort repository;

    public TitlePackageUseCase(TitlePackageRepositoryPort repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public List<TitlePackage> list(UserId ownerId) {
        return repository.listByOwner(ownerId);
    }

    @Transactional
    public TitlePackage create(UserId ownerId, UpsertCommand cmd) {
        validate(cmd);
        return repository.insert(ownerId, cmd.name().trim(), cmd.titles());
    }

    @Transactional
    public TitlePackage update(UserId ownerId, UUID id, UpsertCommand cmd) {
        validate(cmd);
        return repository.updateByOwner(id, ownerId, cmd.name().trim(), cmd.titles())
                .orElseThrow(() -> new DomainException(ErrorCode.RESOURCE_NOT_FOUND, "未找到对应的标题包"));
    }

    @Transactional
    public void delete(UserId ownerId, UUID id) {
        if (!repository.deleteByIdAndOwner(id, ownerId)) {
            throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, "未找到对应的标题包");
        }
    }

    private void validate(UpsertCommand cmd) {
        if (cmd.name() == null || cmd.name().trim().isEmpty() || cmd.name().trim().length() > 80) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "标题包名称长度须在 1 到 80 个字符之间");
        }
        if (cmd.titles() == null || cmd.titles().isEmpty() || cmd.titles().size() > 20) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "标题包须包含 1 到 20 条广告文案");
        }
    }

    public record UpsertCommand(String name, List<String> titles) {
    }
}
