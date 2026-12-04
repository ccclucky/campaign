package com.campaign.application.port;

import com.campaign.domain.model.AuthUser;
import com.campaign.domain.model.UserId;
import java.util.Optional;

/**
 * 登录用户仓储端口。
 */
public interface UserRepositoryPort {

    Optional<AuthUser> findByUsername(String username);

    Optional<AuthUser> findById(UserId userId);

    AuthUser insert(String username, String passwordHash, boolean onboardingCompleted, boolean guest);

    void markOnboardingCompleted(UserId userId);
}
