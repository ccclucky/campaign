package com.campaign.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.campaign.infrastructure.typehandler.PgStringListTypeHandler;
import com.campaign.infrastructure.typehandler.PgUuidTypeHandler;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * 标题包持久化对象，映射 ad_title_packages 表。
 */
@TableName(value = "ad_title_packages", autoResultMap = true)
public class TitlePackagePo {

    @TableId(type = IdType.INPUT)
    @TableField(typeHandler = PgUuidTypeHandler.class)
    private UUID id;

    @TableField(typeHandler = PgUuidTypeHandler.class)
    private UUID userId;

    private String name;

    @TableField(typeHandler = PgStringListTypeHandler.class)
    private List<String> titles;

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

    public List<String> getTitles() {
        return titles;
    }

    public void setTitles(List<String> titles) {
        this.titles = titles;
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
