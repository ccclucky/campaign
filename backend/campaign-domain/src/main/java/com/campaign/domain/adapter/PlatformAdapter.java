package com.campaign.domain.adapter;

import com.campaign.domain.compiler.CompileResult.CompiledAdGroup;
import com.campaign.domain.compiler.WorkspaceDraftPayload.ChannelBinding;
import java.util.List;
import java.util.Map;

/**
 * 渠道适配器抽象契约与强类型校验模型（纯 Java 17，零框架依赖）。
 */
public interface PlatformAdapter {

    String platform();

    String displayName();

    AdapterValidationResult validate(
            CompiledAdGroup adGroup,
            ChannelBinding binding,
            Map<String, AdapterMediaAssetInfo> assetsById
    );

    PlatformTransformedPayload transform(
            CompiledAdGroup adGroup,
            ChannelBinding binding
    );

    static String deriveStatus(List<ValidationMessage> messages) {
        boolean hasError = messages.stream().anyMatch(m -> "error".equals(m.level()));
        if (hasError) {
            return "error";
        }
        boolean hasWarning = messages.stream().anyMatch(m -> "warning".equals(m.level()));
        return hasWarning ? "warning" : "pass";
    }

    record ValidationMessage(String level, String code, String message) {
    }

    record AdapterValidationResult(
            String platform,
            String status,
            List<ValidationMessage> messages
    ) {
    }

    record AdapterMediaAssetInfo(
            String id,
            String name,
            String type,
            String aspectRatio,
            Integer durationSec
    ) {
    }

    record PlatformTransformedPayload(
            String platform,
            String adAccountId,
            String identityId,
            String pixelId,
            String placementMode,
            String adGroupName,
            int adCount
    ) {
    }
}
