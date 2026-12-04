package com.campaign.domain.exception;

import java.util.Objects;

/**
 * 领域与业务规则异常基类。
 */
public class DomainException extends RuntimeException {

    private final ErrorCode errorCode;

    public DomainException(ErrorCode errorCode) {
        super(Objects.requireNonNull(errorCode, "errorCode 不能为空").defaultMessage());
        this.errorCode = errorCode;
    }

    public DomainException(ErrorCode errorCode, String message) {
        super(message);
        this.errorCode = Objects.requireNonNull(errorCode, "errorCode 不能为空");
    }

    public ErrorCode errorCode() {
        return errorCode;
    }
}
