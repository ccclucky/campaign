package com.campaign.infrastructure.persistence;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.core.conditions.update.LambdaUpdateWrapper;
import com.campaign.application.port.UserRepositoryPort;
import com.campaign.domain.model.AuthUser;
import com.campaign.domain.model.UserId;
import com.campaign.infrastructure.persistence.mapper.UserMapper;
import com.campaign.infrastructure.persistence.po.UserPo;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/**
 * 登录用户仓储适配器。
 */
@Repository
public class UserRepositoryAdapter implements UserRepositoryPort {

    private final UserMapper mapper;

    public UserRepositoryAdapter(UserMapper mapper) {
        this.mapper = mapper;
    }

    @Override
    public Optional<AuthUser> findByUsername(String username) {
        UserPo po = mapper.selectOne(new LambdaQueryWrapper<UserPo>()
                .eq(UserPo::getUsername, username)
                .last("LIMIT 1"));
        return Optional.ofNullable(po).map(this::toDomain);
    }

    @Override
    public Optional<AuthUser> findById(UserId userId) {
        UserPo po = mapper.selectById(userId.value());
        return Optional.ofNullable(po).map(this::toDomain);
    }

    @Override
    public AuthUser insert(String username, String passwordHash, boolean onboardingCompleted, boolean guest) {
        UserPo po = new UserPo();
        po.setId(UUID.randomUUID());
        po.setUsername(username);
        po.setPasswordHash(passwordHash);
        po.setMonthlyQuota(300);
        po.setOnboardingCompleted(onboardingCompleted);
        po.setIsGuest(guest);
        po.setCreatedAt(Instant.now());
        mapper.insert(po);
        return toDomain(po);
    }

    @Override
    public void markOnboardingCompleted(UserId userId) {
        mapper.update(null, new LambdaUpdateWrapper<UserPo>()
                .eq(UserPo::getId, userId.value())
                .set(UserPo::getOnboardingCompleted, true));
    }

    private AuthUser toDomain(UserPo po) {
        return new AuthUser(
                new UserId(po.getId()),
                po.getUsername(),
                po.getPasswordHash(),
                po.getMonthlyQuota() != null ? po.getMonthlyQuota() : 300,
                Boolean.TRUE.equals(po.getOnboardingCompleted()),
                Boolean.TRUE.equals(po.getIsGuest()),
                po.getCreatedAt()
        );
    }
}
