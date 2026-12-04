package com.campaign.domain.model;

import java.util.Objects;
import java.util.UUID;

/**
 * 强类型登录用户标识值对象，用于全链路多租户数据隔离。
 */
public record UserId(UUID value) {

    public UserId {
        Objects.requireNonNull(value, "userId 不能为空");
    }

    public static UserId of(String raw) {
        return new UserId(UUID.fromString(Objects.requireNonNull(raw, "userId 字符串不能为空")));
    }

    public static UserId random() {
        return new UserId(UUID.randomUUID());
    }

    @Override
    public String toString() {
        return value.toString();
    }
}
