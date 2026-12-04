package com.campaign.web.controller;

import com.campaign.application.usecase.GetSystemHealthUseCase;
import com.campaign.application.usecase.GetSystemHealthUseCase.HealthSnapshot;
import java.time.Instant;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 系统健康检查接口，对应 OpenAPI GET /api/health。
 */
@RestController
@RequestMapping("/api/health")
public class HealthController {

    private final GetSystemHealthUseCase getSystemHealthUseCase;

    public HealthController(GetSystemHealthUseCase getSystemHealthUseCase) {
        this.getSystemHealthUseCase = getSystemHealthUseCase;
    }

    @GetMapping
    public HealthResponse getSystemHealth() {
        HealthSnapshot snapshot = getSystemHealthUseCase.execute();
        return new HealthResponse(
                snapshot.status(),
                snapshot.service(),
                snapshot.database(),
                snapshot.databaseMode(),
                snapshot.timestamp()
        );
    }

    public record HealthResponse(
            String status,
            String service,
            String database,
            String databaseMode,
            Instant timestamp
    ) {
    }
}
