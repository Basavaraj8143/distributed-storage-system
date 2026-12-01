# PostgreSQL Migration Record

**Status:** completed. The master uses PostgreSQL for runtime metadata.

## Current implementation

- `master-service` uses Spring Data JPA with the PostgreSQL JDBC driver.
- `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME`, and `SPRING_DATASOURCE_PASSWORD` configure the master. The defaults are `jdbc:postgresql://localhost:5432/byteharvest` and `byteharvest`; the password has no source-controlled default.
- `compose.yaml` and `compose.prod.yaml` run PostgreSQL 16 with a health check and persistent `postgres-data` volume. The master waits for PostgreSQL to become healthy.
- Compose reads `POSTGRES_PASSWORD` from `.env` and passes it to both PostgreSQL and the master.
- Master integration tests use Testcontainers with PostgreSQL 16.
- Hibernate manages schema updates with `spring.jpa.hibernate.ddl-auto=update`.

## Running and retaining data

For the full local stack, copy `.env.example` to `.env`, set `POSTGRES_PASSWORD`, `APP_PASSWORD`, and `NODE_TOKEN`, then run `docker compose up --build`. PostgreSQL metadata remains in the `postgres-data` volume when containers are stopped or recreated. `docker compose down -v` deletes this database volume along with other Compose volumes.

When running the master from an IDE, start PostgreSQL separately (for example, `docker compose up -d postgres`) and set `SPRING_DATASOURCE_PASSWORD` to the same password.

The PostgreSQL database is not automatically populated from data in a previous database installation. Any metadata that must be retained across a database change needs a deliberate export/import; chunk files on storage nodes alone are not sufficient to restore the file metadata.

## Follow-up

Flyway migrations and switching Hibernate to `ddl-auto=validate` remain optional future work. Until then, Hibernate's `update` mode creates and updates the schema at startup.
