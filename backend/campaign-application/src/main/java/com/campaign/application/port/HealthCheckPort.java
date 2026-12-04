package com.campaign.application.port;

/**
 * 数据库探活出站端口，由基础设施层实现。
 */
public interface HealthCheckPort {

    boolean isDatabaseReachable();

    String databaseMode();
}
