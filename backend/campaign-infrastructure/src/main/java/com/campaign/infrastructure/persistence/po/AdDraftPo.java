package com.campaign.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.baomidou.mybatisplus.annotation.Version;
import com.campaign.infrastructure.typehandler.PgRawJsonbTypeHandler;
import com.campaign.infrastructure.typehandler.PgUuidTypeHandler;
import java.time.Instant;
import java.util.UUID;

/**
 * 活跃草稿与广告模板持久化对象，映射 ad_drafts 表（含单飞乐观锁 @Version）。
 */
@TableName(value = "ad_drafts", autoResultMap = true)
public class AdDraftPo {

    @TableId(type = IdType.INPUT)
    @TableField(typeHandler = PgUuidTypeHandler.class)
    private UUID id;

    @TableField(typeHandler = PgUuidTypeHandler.class)
    private UUID userId;

    private String name;
    private Boolean isActive;
    private Boolean isTemplate;

    @TableField(typeHandler = PgRawJsonbTypeHandler.class)
    private String payload;

    @Version
    private Integer version;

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

    public Boolean getIsActive() {
        return isActive;
    }

    public void setIsActive(Boolean isActive) {
        this.isActive = isActive;
    }

    public Boolean getIsTemplate() {
        return isTemplate;
    }

    public void setIsTemplate(Boolean isTemplate) {
        this.isTemplate = isTemplate;
    }

    public String getPayload() {
        return payload;
    }

    public void setPayload(String payload) {
        this.payload = payload;
    }

    public Integer getVersion() {
        return version;
    }

    public void setVersion(Integer version) {
        this.version = version;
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
