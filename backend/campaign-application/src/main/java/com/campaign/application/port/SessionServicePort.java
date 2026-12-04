package com.campaign.application.port;

import com.campaign.domain.model.UserId;
import java.util.Optional;

/**
 * 会话令牌签发与解析端口（对应 HttpOnly Cookie bac_session）。
 */
public interface SessionServicePort {

    String SESSION_COOKIE_NAME = "bac_session";
    int SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

    String issueToken(UserId userId, String username);

    Optional<UserId> verifyToken(String token);
}
