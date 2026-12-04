package com.campaign.infrastructure.typehandler;

import com.campaign.domain.model.TargetingExtensions;

/**
 * 定向包扩展字段强类型 JSONB TypeHandler。
 */
public class PgTargetingExtensionsTypeHandler extends PgJsonbTypeHandler<TargetingExtensions> {

    public PgTargetingExtensionsTypeHandler() {
        super(TargetingExtensions.class);
    }
}
