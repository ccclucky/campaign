package com.campaign.infrastructure.persistence.po;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import com.campaign.domain.model.TargetingExtensions;
import com.campaign.infrastructure.typehandler.PgStringListTypeHandler;
import com.campaign.infrastructure.typehandler.PgTargetingExtensionsTypeHandler;
import com.campaign.infrastructure.typehandler.PgUuidTypeHandler;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * 定向包持久化对象，映射 targeting_packages 表。
 */
@TableName(value = "targeting_packages", autoResultMap = true)
public class TargetingPackagePo {

    @TableId(type = IdType.INPUT)
    @TableField(typeHandler = PgUuidTypeHandler.class)
    private UUID id;

    @TableField(typeHandler = PgUuidTypeHandler.class)
    private UUID userId;

    private String name;
    private String gender;

    @TableField(typeHandler = PgStringListTypeHandler.class)
    private List<String> ages;

    private String os;
    private String spendingPower;

    @TableField(typeHandler = PgStringListTypeHandler.class)
    private List<String> interests;

    @TableField(typeHandler = PgTargetingExtensionsTypeHandler.class)
    private TargetingExtensions extensions;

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

    public String getGender() {
        return gender;
    }

    public void setGender(String gender) {
        this.gender = gender;
    }

    public List<String> getAges() {
        return ages;
    }

    public void setAges(List<String> ages) {
        this.ages = ages;
    }

    public String getOs() {
        return os;
    }

    public void setOs(String os) {
        this.os = os;
    }

    public String getSpendingPower() {
        return spendingPower;
    }

    public void setSpendingPower(String spendingPower) {
        this.spendingPower = spendingPower;
    }

    public List<String> getInterests() {
        return interests;
    }

    public void setInterests(List<String> interests) {
        this.interests = interests;
    }

    public TargetingExtensions getExtensions() {
        return extensions;
    }

    public void setExtensions(TargetingExtensions extensions) {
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
