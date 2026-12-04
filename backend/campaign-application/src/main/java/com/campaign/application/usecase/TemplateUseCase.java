package com.campaign.application.usecase;

import com.campaign.application.port.AdDraftRepositoryPort;
import com.campaign.domain.exception.DomainException;
import com.campaign.domain.exception.ErrorCode;
import com.campaign.domain.model.AdDraft;
import com.campaign.domain.model.UserId;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 广告模板管理用例。
 */
@Service
public class TemplateUseCase {

    private final AdDraftRepositoryPort draftRepository;

    public TemplateUseCase(AdDraftRepositoryPort draftRepository) {
        this.draftRepository = draftRepository;
    }

    @Transactional(readOnly = true)
    public List<AdDraft> list(UserId ownerId) {
        return draftRepository.listTemplatesByOwner(ownerId);
    }

    @Transactional
    public AdDraft create(UserId ownerId, String name, String payloadJson) {
        if (name == null || name.trim().isEmpty() || name.trim().length() > 80) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "模板名称长度须在 1 到 80 个字符之间");
        }
        if (payloadJson == null || payloadJson.isBlank()) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "模板配置内容不能为空");
        }
        return draftRepository.insertTemplate(ownerId, name.trim(), payloadJson);
    }

    @Transactional
    public void delete(UserId ownerId, UUID id) {
        if (!draftRepository.deleteTemplateByIdAndOwner(id, ownerId)) {
            throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, "未找到对应的广告模板");
        }
    }
}
