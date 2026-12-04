package com.campaign.infrastructure.config;

import com.alibaba.druid.pool.DruidDataSource;
import io.zonky.test.db.postgres.embedded.EmbeddedPostgres;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import javax.sql.DataSource;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.context.annotation.Profile;

/**
 * 本地零配置内嵌 PostgreSQL 配置（仅在 local Profile 生效）。
 * 启动后端时自动拉起内嵌 PostgreSQL 并持久化到本地目录，Flyway 自动完成建表与主数据初始化，
 * 无需额外启动数据库进程或 Docker；生产环境切换 prod Profile 即无缝直连标准 PostgreSQL。
 */
@Configuration
@Profile("local")
public class LocalEmbeddedPostgresConfig {

    @Bean(destroyMethod = "close")
    public EmbeddedPostgres embeddedPostgres(
            @Value("${campaign.database.local-data-dir:../.data/pg-local}") String dataDirPath
    ) throws IOException {
        Path dataDir = Path.of(dataDirPath).toAbsolutePath().normalize();
        Files.createDirectories(dataDir);
        return EmbeddedPostgres.builder()
                .setDataDirectory(dataDir)
                .setCleanDataDirectory(false)
                .setPort(0)
                .start();
    }

    @Bean
    @Primary
    public DataSource localDruidDataSource(EmbeddedPostgres embeddedPostgres) {
        DruidDataSource dataSource = new DruidDataSource();
        dataSource.setDriverClassName("org.postgresql.Driver");
        dataSource.setUrl(embeddedPostgres.getJdbcUrl("postgres", "postgres"));
        dataSource.setUsername("postgres");
        dataSource.setPassword("postgres");
        dataSource.setInitialSize(2);
        dataSource.setMinIdle(2);
        dataSource.setMaxActive(10);
        dataSource.setMaxWait(10000);
        dataSource.setValidationQuery("SELECT 1");
        dataSource.setTestWhileIdle(true);
        dataSource.setTestOnBorrow(false);
        dataSource.setTestOnReturn(false);
        return dataSource;
    }
}
