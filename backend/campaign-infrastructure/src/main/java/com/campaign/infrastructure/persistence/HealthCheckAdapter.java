package com.campaign.infrastructure.persistence;

import com.campaign.application.port.HealthCheckPort;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * 数据库探活适配器：执行 SELECT 1 验证 Druid + PostgreSQL/PGlite 连通性。
 */
@Component
public class HealthCheckAdapter implements HealthCheckPort {

    private final JdbcTemplate jdbcTemplate;
    private final String databaseMode;

    public HealthCheckAdapter(
            JdbcTemplate jdbcTemplate,
            @Value("${campaign.database.mode:pglite-local}") String databaseMode
    ) {
        this.jdbcTemplate = jdbcTemplate;
        this.databaseMode = databaseMode;
    }

    @Override
    public boolean isDatabaseReachable() {
        try {
            Integer result = jdbcTemplate.queryForObject("SELECT 1", Integer.class);
            return result != null && result == 1;
        } catch (RuntimeException ex) {
            return false;
        }
    }

    @Override
    public String databaseMode() {
        return databaseMode;
    }
}
