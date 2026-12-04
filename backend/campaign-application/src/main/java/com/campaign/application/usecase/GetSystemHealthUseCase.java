package com.campaign.application.usecase;

import com.campaign.application.port.HealthCheckPort;
import java.time.Instant;
import org.springframework.stereotype.Service;

/**
 * 系统健康检查用例。
 */
@Service
public class GetSystemHealthUseCase {

    private final HealthCheckPort healthCheckPort;

    public GetSystemHealthUseCase(HealthCheckPort healthCheckPort) {
        this.healthCheckPort = healthCheckPort;
    }

    public HealthSnapshot execute() {
        boolean dbUp = healthCheckPort.isDatabaseReachable();
        return new HealthSnapshot(
                dbUp ? "UP" : "DOWN",
                "campaign-api",
                dbUp ? "UP" : "DOWN",
                healthCheckPort.databaseMode(),
                Instant.now()
        );
    }

    public record HealthSnapshot(
            String status,
            String service,
            String database,
            String databaseMode,
            Instant timestamp
    ) {
    }
}
