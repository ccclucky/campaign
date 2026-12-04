package com.campaign.infrastructure.security;

import com.campaign.application.port.SessionServicePort;
import com.campaign.domain.model.UserId;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/**
 * 基于 HMAC-SHA256 的轻量会话令牌签发与验签器。
 */
@Component
public class HmacSessionService implements SessionServicePort {

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();
    private final byte[] secretBytes;

    public HmacSessionService(
            @Value("${campaign.auth.secret:dev-local-bulk-ad-creator-secret-key-2026}") String secret
    ) {
        this.secretBytes = secret.getBytes(StandardCharsets.UTF_8);
    }

    @Override
    public String issueToken(UserId userId, String username) {
        long exp = Instant.now().getEpochSecond() + SESSION_TTL_SECONDS;
        try {
            String json = OBJECT_MAPPER.writeValueAsString(new TokenPayload(userId.toString(), username, exp));
            String encoded = Base64.getUrlEncoder().withoutPadding()
                    .encodeToString(json.getBytes(StandardCharsets.UTF_8));
            String sig = sign(encoded);
            return encoded + "." + sig;
        } catch (Exception ex) {
            throw new IllegalStateException("签发会话令牌失败", ex);
        }
    }

    @Override
    public Optional<UserId> verifyToken(String token) {
        if (token == null || token.isBlank()) {
            return Optional.empty();
        }
        String[] parts = token.split("\\.", 2);
        if (parts.length != 2) {
            return Optional.empty();
        }
        try {
            String expectedSig = sign(parts[0]);
            if (!MessageDigest.isEqual(
                    parts[1].getBytes(StandardCharsets.UTF_8),
                    expectedSig.getBytes(StandardCharsets.UTF_8)
            )) {
                return Optional.empty();
            }
            byte[] decoded = Base64.getUrlDecoder().decode(parts[0]);
            TokenPayload payload = OBJECT_MAPPER.readValue(decoded, TokenPayload.class);
            if (payload.exp() <= Instant.now().getEpochSecond()) {
                return Optional.empty();
            }
            return Optional.of(UserId.of(payload.sub()));
        } catch (Exception ex) {
            return Optional.empty();
        }
    }

    private String sign(String data) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(secretBytes, "HmacSHA256"));
        byte[] raw = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
    }

    private record TokenPayload(String sub, String username, long exp) {
    }
}
