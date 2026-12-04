package com.campaign.infrastructure.persistence;

import com.campaign.application.port.DraftPayloadCodecPort;
import com.campaign.domain.compiler.WorkspaceDraftPayload;
import com.campaign.domain.exception.DomainException;
import com.campaign.domain.exception.ErrorCode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Component;

/**
 * 基于 Jackson 的草稿载荷 JSON 编解码适配器。
 */
@Component
public class DraftPayloadCodecAdapter implements DraftPayloadCodecPort {

    private final ObjectMapper objectMapper;

    public DraftPayloadCodecAdapter(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    @Override
    public WorkspaceDraftPayload decode(String rawJson) {
        try {
            return objectMapper.readValue(rawJson, WorkspaceDraftPayload.class);
        } catch (Exception ex) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "活跃草稿 JSON 结构无法解析: " + ex.getMessage());
        }
    }

    @Override
    public String encode(WorkspaceDraftPayload payload) {
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (Exception ex) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "草稿配置序列化失败");
        }
    }
}
