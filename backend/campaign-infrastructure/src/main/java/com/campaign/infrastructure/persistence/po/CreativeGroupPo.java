package com.campaign.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.campaign.domain.model.CreativeExtensions;
import com.campaign.infrastructure.typehandler.PgCreativeExtensionsTypeHandler;
import com.campaign.infrastructure.typehandler.PgStringListTypeHandler;
import com.campaign.infrastructure.typehandler.PgUuidTypeHandler;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * 创意组持久化对象，映射 creative_groups 表。
 */
@TableName(value = "creative_groups", autoResultMap = true)
public class CreativeGroupPo {

    @TableId(type = IdType.INPUT)
    @TableField(typeHandler = PgUuidTypeHandler.class)
    private UUID id;

    @TableField(typeHandler = PgUuidTypeHandler.class)
    private UUID userId;

    private String name;

    @TableField(typeHandler = PgStringListTypeHandler.class)
    private List<String> assetIds;

    @TableField(typeHandler = PgStringListTypeHandler.class)
    private List<String> adTexts;

    private String landingPageType;
    private String landingPageUrl;
    private String cta;

    @TableField(typeHandler = PgCreativeExtensionsTypeHandler.class)
    private CreativeExtensions extensions;

    private Instant createdAt;
    private Instant updatedAt;

    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public UUID getUserId() {
        return userId;
    }

    public void setUserId(UUID userId) {
        this.userId = userId;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public List<String> getAssetIds() {
        return assetIds;
    }

    public void setAssetIds(List<String> assetIds) {
        this.assetIds = assetIds;
    }

    public List<String> getAdTexts() {
        return adTexts;
    }

    public void setAdTexts(List<String> adTexts) {
        this.adTexts = adTexts;
    }

    public String getLandingPageType() {
        return landingPageType;
    }

    public void setLandingPageType(String landingPageType) {
        this.landingPageType = landingPageType;
    }

    public String getLandingPageUrl() {
        return landingPageUrl;
    }

    public void setLandingPageUrl(String landingPageUrl) {
        this.landingPageUrl = landingPageUrl;
    }

    public String getCta() {
        return cta;
    }

    public void setCta(String cta) {
        this.cta = cta;
    }

    public CreativeExtensions getExtensions() {
        return extensions;
    }

    public void setExtensions(CreativeExtensions extensions) {
        this.extensions = extensions;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }
}
