package com.campaign.application.port;

/**
 * 密码哈希与校验端口。
 */
public interface PasswordHasherPort {

    String hash(String rawPassword);

    boolean matches(String rawPassword, String storedHash);
}
