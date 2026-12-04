package com.campaign.infrastructure.typehandler;

import com.campaign.domain.model.CreativeExtensions;

/**
 * 创意组扩展字段强类型 JSONB TypeHandler。
 */
public class PgCreativeExtensionsTypeHandler extends PgJsonbTypeHandler<CreativeExtensions> {

    public PgCreativeExtensionsTypeHandler() {
        super(CreativeExtensions.class);
    }
}
