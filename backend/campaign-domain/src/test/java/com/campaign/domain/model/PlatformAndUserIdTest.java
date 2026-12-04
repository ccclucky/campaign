package com.campaign.domain.model;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.api.Test;

class PlatformAndUserIdTest {

    @Test
    void parsesKnownPlatformsCaseInsensitively() {
        assertEquals(Platform.TIKTOK, Platform.fromCode("tiktok"));
        assertEquals(Platform.META, Platform.fromCode("META"));
        assertThrows(IllegalArgumentException.class, () -> Platform.fromCode("snapchat"));
    }

    @Test
    void validatesUserIdUuidFormat() {
        UserId userId = UserId.random();
        assertEquals(userId, UserId.of(userId.toString()));
        assertThrows(IllegalArgumentException.class, () -> UserId.of("not-a-uuid"));
    }
}
