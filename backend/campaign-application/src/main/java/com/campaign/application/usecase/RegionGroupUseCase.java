package com.campaign.application.usecase;

import com.campaign.application.port.RegionGroupRepositoryPort;
import com.campaign.domain.exception.DomainException;
import com.campaign.domain.exception.ErrorCode;
import com.campaign.domain.model.RegionGroup;
import com.campaign.domain.model.UserId;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 地区组常用包用例（全栈黄金样本）。
 */
@Service
public class RegionGroupUseCase {

    private final RegionGroupRepositoryPort repository;

    public RegionGroupUseCase(RegionGroupRepositoryPort repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public List<RegionGroup> list(UserId ownerId) {
        return repository.listByOwner(ownerId);
    }

    @Transactional
    public RegionGroup create(UserId ownerId, UpsertCommand cmd) {
        validate(cmd);
        List<String> languages = cmd.languages() == null || cmd.languages().isEmpty()
                ? List.of("不限")
                : cmd.languages();
        return repository.insert(ownerId, cmd.name().trim(), cmd.countries(), languages);
    }

    @Transactional
    public RegionGroup update(UserId ownerId, UUID id, UpsertCommand cmd) {
        validate(cmd);
        List<String> languages = cmd.languages() == null || cmd.languages().isEmpty()
                ? List.of("不限")
                : cmd.languages();
        return repository.updateByOwner(id, ownerId, cmd.name().trim(), cmd.countries(), languages)
                .orElseThrow(() -> new DomainException(ErrorCode.RESOURCE_NOT_FOUND, "未找到对应的地区组常用包"));
    }

    @Transactional
    public void delete(UserId ownerId, UUID id) {
        boolean deleted = repository.deleteByIdAndOwner(id, ownerId);
        if (!deleted) {
            throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, "未找到对应的地区组常用包");
        }
    }

    private void validate(UpsertCommand cmd) {
        if (cmd.name() == null || cmd.name().trim().isEmpty() || cmd.name().trim().length() > 80) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "地区组名称长度须在 1 到 80 个字符之间");
        }
        if (cmd.countries() == null || cmd.countries().isEmpty()) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "至少选择一个投放国家或地区");
        }
    }

    public record UpsertCommand(String name, List<String> countries, List<String> languages) {
    }
}
