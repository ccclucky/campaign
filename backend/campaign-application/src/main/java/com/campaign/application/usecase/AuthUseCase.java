package com.campaign.application.usecase;

import com.campaign.application.port.AdDraftRepositoryPort;
import com.campaign.application.port.CreativeGroupRepositoryPort;
import com.campaign.application.port.PasswordHasherPort;
import com.campaign.application.port.RegionGroupRepositoryPort;
import com.campaign.application.port.SessionServicePort;
import com.campaign.application.port.TargetingPackageRepositoryPort;
import com.campaign.application.port.UserRepositoryPort;
import com.campaign.domain.exception.DomainException;
import com.campaign.domain.exception.ErrorCode;
import com.campaign.domain.model.AuthUser;
import com.campaign.domain.model.UserId;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 认证与自动开户用例：支持「存在即校验密码、不存在即自动开户」及「一键体验」访客隔离。
 */
@Service
public class AuthUseCase {

    private final UserRepositoryPort userRepository;
    private final PasswordHasherPort passwordHasher;
    private final SessionServicePort sessionService;
    private final RegionGroupRepositoryPort regionRepo;
    private final TargetingPackageRepositoryPort targetingRepo;
    private final CreativeGroupRepositoryPort creativeRepo;
    private final AdDraftRepositoryPort draftRepo;

    public AuthUseCase(
            UserRepositoryPort userRepository,
            PasswordHasherPort passwordHasher,
            SessionServicePort sessionService,
            RegionGroupRepositoryPort regionRepo,
            TargetingPackageRepositoryPort targetingRepo,
            CreativeGroupRepositoryPort creativeRepo,
            AdDraftRepositoryPort draftRepo
    ) {
        this.userRepository = userRepository;
        this.passwordHasher = passwordHasher;
        this.sessionService = sessionService;
        this.regionRepo = regionRepo;
        this.targetingRepo = targetingRepo;
        this.creativeRepo = creativeRepo;
        this.draftRepo = draftRepo;
    }

    @Transactional
    public LoginResult loginOrRegister(String rawUsername, String rawPassword) {
        String username = rawUsername == null ? "" : rawUsername.trim();
        if (username.length() < 2 || username.length() > 32) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "用户名长度须在 2 到 32 个字符之间");
        }
        if (rawPassword == null || rawPassword.length() < 6) {
            throw new DomainException(ErrorCode.INVALID_ARGUMENT, "密码长度不能少于 6 个字符");
        }

        Optional<AuthUser> existing = userRepository.findByUsername(username);
        if (existing.isPresent()) {
            AuthUser user = existing.get();
            if (!passwordHasher.matches(rawPassword, user.passwordHash())) {
                throw new DomainException(
                        ErrorCode.UNAUTHORIZED,
                        "该用户名已存在，但密码不正确，请重试或点击「一键体验」"
                );
            }
            String token = sessionService.issueToken(user.id(), user.username());
            return new LoginResult(user, false, token);
        }

        String hash = passwordHasher.hash(rawPassword);
        AuthUser created = userRepository.insert(username, hash, false, false);
        String token = sessionService.issueToken(created.id(), created.username());
        return new LoginResult(created, true, token);
    }

    @Transactional
    public GuestLoginResult createGuestSession() {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 6);
        String username = "guest_" + suffix;
        String randomPassword = UUID.randomUUID().toString();
        AuthUser created = userRepository.insert(
                username,
                passwordHasher.hash(randomPassword),
                true,
                true
        );
        DemoSeedSupport.DemoImportSummary summary = DemoSeedSupport.importForGuest(
                created.id(),
                regionRepo,
                targetingRepo,
                creativeRepo,
                draftRepo
        );
        String token = sessionService.issueToken(created.id(), created.username());
        return new GuestLoginResult(created, token, summary);
    }

    @Transactional(readOnly = true)
    public AuthUser getCurrentUser(UserId userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new DomainException(ErrorCode.UNAUTHORIZED, "请先登录后再继续操作"));
    }

    public record LoginResult(AuthUser user, boolean isNewUser, String sessionToken) {
    }

    public record GuestLoginResult(
            AuthUser user,
            String sessionToken,
            DemoSeedSupport.DemoImportSummary demoSummary
    ) {
    }
}
