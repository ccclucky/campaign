package com.campaign.domain.model;

/**
 * 支持的跨平台投放渠道枚举。
 */
public enum Platform {
    TIKTOK("tiktok"),
    META("meta");

    private final String code;

    Platform(String code) {
        this.code = code;
    }

    public String code() {
        return code;
    }

    public static Platform fromCode(String raw) {
        for (Platform platform : values()) {
            if (platform.code.equalsIgnoreCase(raw)) {
                return platform;
            }
        }
        throw new IllegalArgumentException("不支持的广告平台: " + raw);
    }
}
