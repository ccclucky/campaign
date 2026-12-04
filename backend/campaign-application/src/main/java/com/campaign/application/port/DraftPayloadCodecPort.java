package com.campaign.application.port;

import com.campaign.domain.compiler.WorkspaceDraftPayload;

/**
 * 草稿 JSON 与强类型 WorkspaceDraftPayload 编解码端口（隔离 Jackson 依赖）。
 */
public interface DraftPayloadCodecPort {

    WorkspaceDraftPayload decode(String rawJson);

    String encode(WorkspaceDraftPayload payload);
}
