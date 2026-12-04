package com.campaign.web.controller;

import com.campaign.application.port.SessionServicePort;
import com.campaign.application.usecase.AuthUseCase;
import com.campaign.application.usecase.AuthUseCase.GuestLoginResult;
import com.campaign.application.usecase.AuthUseCase.LoginResult;
import com.campaign.application.usecase.DemoSeedSupport.DemoImportSummary;
import com.campaign.domain.model.AuthUser;
import com.campaign.domain.model.UserId;
import com.campaign.web.security.CurrentUser;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.time.Instant;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 登录、自动开户与访客一键体验接口。
 */
@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthUseCase authUseCase;

    public AuthController(AuthUseCase authUseCase) {
        this.authUseCase = authUseCase;
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletResponse response
    ) {
        LoginResult result = authUseCase.loginOrRegister(request.username(), request.password());
        writeSessionCookie(response, result.sessionToken(), SessionServicePort.SESSION_TTL_SECONDS);
        HttpStatus status = result.isNewUser() ? HttpStatus.CREATED : HttpStatus.OK;
        return ResponseEntity.status(status)
                .body(new LoginResponse(toUserDto(result.user()), result.isNewUser()));
    }

    @PostMapping("/guest")
    public ResponseEntity<GuestResponse> guest(HttpServletResponse response) {
        GuestLoginResult result = authUseCase.createGuestSession();
        writeSessionCookie(response, result.sessionToken(), SessionServicePort.SESSION_TTL_SECONDS);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(new GuestResponse(toUserDto(result.user()), true, true, result.demoSummary()));
    }

    @GetMapping("/me")
    public MeResponse me(@CurrentUser UserId userId) {
        return new MeResponse(toUserDto(authUseCase.getCurrentUser(userId)));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletResponse response) {
        writeSessionCookie(response, "", 0);
        return ResponseEntity.noContent().build();
    }

    private void writeSessionCookie(HttpServletResponse response, String token, long maxAgeSeconds) {
        ResponseCookie cookie = ResponseCookie.from(SessionServicePort.SESSION_COOKIE_NAME, token)
                .httpOnly(true)
                .sameSite("Lax")
                .path("/")
                .maxAge(maxAgeSeconds)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }

    public static AuthUserDto toUserDto(AuthUser user) {
        return new AuthUserDto(
                user.id().toString(),
                user.username(),
                user.monthlyQuota(),
                user.onboardingCompleted(),
                user.guest(),
                user.createdAt()
        );
    }

    public record LoginRequest(@NotBlank String username, @NotBlank String password) {
    }

    public record AuthUserDto(
            String id,
            String username,
            int monthlyQuota,
            boolean onboardingCompleted,
            boolean isGuest,
            Instant createdAt
    ) {
    }

    public record LoginResponse(AuthUserDto user, boolean isNewUser) {
    }

    public record GuestResponse(
            AuthUserDto user,
            boolean isNewUser,
            boolean demoImported,
            DemoImportSummary demoSummary
    ) {
    }

    public record MeResponse(AuthUserDto user) {
    }
}
