package com.campaign.web.controller;

import com.campaign.application.usecase.CompleteOnboardingUseCase;
import com.campaign.domain.model.UserId;
import com.campaign.web.security.CurrentUser;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 新手引导完成状态接口。
 */
@RestController
@RequestMapping("/api/onboarding")
public class OnboardingController {

    private final CompleteOnboardingUseCase completeOnboardingUseCase;

    public OnboardingController(CompleteOnboardingUseCase completeOnboardingUseCase) {
        this.completeOnboardingUseCase = completeOnboardingUseCase;
    }

    @PostMapping
    public OkResponse complete(@CurrentUser UserId userId) {
        completeOnboardingUseCase.execute(userId);
        return new OkResponse(true);
    }

    public record OkResponse(boolean ok) {
    }
}
