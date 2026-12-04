package com.campaign.domain.exception;

/**
 * 集中式业务错误码枚举，与 RFC 9457 全局异常响应一一对应。
 */
public enum ErrorCode {
    INVALID_ARGUMENT(400, "请求参数不合法"),
    UNAUTHORIZED(401, "未登录或会话已失效"),
    FORBIDDEN_RESOURCE(403, "无权访问该资源"),
    RESOURCE_NOT_FOUND(404, "目标资源不存在"),
    DRAFT_VERSION_CONFLICT(409, "活跃草稿版本冲突，请刷新后重试"),
    IDEMPOTENCY_KEY_CONFLICT(409, "重复的提交请求"),
    AD_GROUP_LIMIT_EXCEEDED(422, "编译生成广告组数量超过熔断上限"),
    QUOTA_EXCEEDED(422, "超出当前自然月度配额上限"),
    CHANNEL_VALIDATION_FAILED(422, "渠道兼容性校验未通过"),
    INTERNAL_ERROR(500, "系统内部异常");

    private final int httpStatus;
    private final String defaultMessage;

    ErrorCode(int httpStatus, String defaultMessage) {
        this.httpStatus = httpStatus;
        this.defaultMessage = defaultMessage;
    }

    public int httpStatus() {
        return httpStatus;
    }

    public String defaultMessage() {
        return defaultMessage;
    }
}
