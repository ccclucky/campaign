package com.campaign.application.usecase;

import com.campaign.application.port.UserRepositoryPort;
import com.campaign.domain.model.UserId;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 标记登录用户完成新手引导用例。
 */
@Service
public class CompleteOnboardingUseCase {

    private final UserRepositoryPort userRepository;

    public CompleteOnboardingUseCase(UserRepositoryPort userRepository) {
        this.userRepository = userRepository;
    }

    @Transactional
    public void execute(UserId userId) {
        userRepository.markOnboardingCompleted(userId);
    }
}
