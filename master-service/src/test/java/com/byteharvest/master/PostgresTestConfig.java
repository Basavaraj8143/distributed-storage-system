package com.byteharvest.master;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/**
 * A throwaway PostgreSQL for tests that need a database. {@code @ServiceConnection} points the application's
 * datasource at the container, overriding the URL, user and password from application.properties.
 *
 * <p>Use it with {@code @Import(PostgresTestConfig.class)}. Docker must be running. The same image as
 * compose.yaml is used, so tests and the real setup behave the same.</p>
 */
@TestConfiguration(proxyBeanMethods = false)
public class PostgresTestConfig {

    @Bean
    @ServiceConnection
    PostgreSQLContainer<?> postgres() {
        return new PostgreSQLContainer<>(DockerImageName.parse("postgres:16-alpine"));
    }
}
