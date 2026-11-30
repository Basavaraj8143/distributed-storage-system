# PostgreSQL Migration Plan

**Status:** planned, not started. Revised on 2026-11-30: the plan no longer migrates existing SQLite data (see "What changed in this revision").

## Objective

Replace SQLite with PostgreSQL as the metadata database for `master-service`, keeping the existing HTTP API and the storage-node data unchanged.

## Why

- SQLite is a single file with one writer at a time. That is fine for one master on a laptop, but it is the first thing questioned in a distributed system design.
- PostgreSQL is a client-server database with concurrent connections and is the usual production choice for Spring Boot services.
- The master already reads its datasource from `SPRING_DATASOURCE_URL`, so the code change is small. Most of the work is compose, tests and CI.

## What changed in this revision

The first version of this plan assumed real metadata had to be preserved. ByteHarvest is a learning project that only holds test uploads, so the plan now **starts with an empty PostgreSQL database**:

- Removed: inspecting and backing up the SQLite database, the one-time import, the row-count comparison and the cutover and rollback steps.
- Kept: driver and configuration, schema creation, verifying every workflow, CI and documentation.
- The old `metadata.db` is kept until the migration is accepted, then deleted. Files uploaded before the switch will not exist in the new database (their chunks remain on the nodes as orphans until the planned orphan cleanup exists).

If real data ever needs to move, the earlier approach still applies: export from SQLite and import files, then chunks, then replicas, keeping file ids, chunk ids, checksums and replica URLs, and resetting sequences afterwards.

## Current state

- `master-service` uses Spring Data JPA repositories and three metadata entities (`FileMetadataEntity`, `ChunkMetadataEntity`, `ChunkReplicaEntity`).
- `application.properties` uses `jdbc:sqlite:metadata.db` (overridable with `SPRING_DATASOURCE_URL`), the SQLite dialect and `spring.jpa.hibernate.ddl-auto=update`.
- `pom.xml` contains the SQLite JDBC driver and `hibernate-community-dialects`.
- Several `@SpringBootTest` tests (`MasterServiceApplicationTests`, `OpenApiDocsTest`) start the full app against the SQLite default.
- `compose.yaml` and `compose.prod.yaml` give the master a SQLite file on a Docker volume.

## Target state

- PostgreSQL is the only runtime database. The URL, user and password come from environment variables, with no password default in source control.
- `compose.yaml` and `compose.prod.yaml` run a `postgres` service with a volume, and the master waits for it.
- CI and the tests run against PostgreSQL (see the open decision below).
- Optional second step: Flyway migrations and `ddl-auto=validate` instead of `ddl-auto=update`.

## Open decision: the test database

| Option | Good | Bad |
| --- | --- | --- |
| Testcontainers (real PostgreSQL) | Tests match production behaviour | Needs Docker running locally and in CI; slower |
| H2 in PostgreSQL mode | Fast and simple, no Docker | Not the real database, so some differences can hide |
| CI service container plus local Postgres | Real database, simple tests | Every developer needs a local Postgres |

Decide this before phase 2. Default if undecided: Testcontainers.

## Implementation phases

### Phase 1: PostgreSQL in the application and Compose

1. `pom.xml`: add the PostgreSQL driver. Remove the SQLite driver and `hibernate-community-dialects` once nothing uses them.
2. `application.properties`: datasource URL, username and password from `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME` and `SPRING_DATASOURCE_PASSWORD`. Remove the SQLite driver class and dialect lines (Hibernate detects PostgreSQL itself). Keep `ddl-auto=update` for this phase.
3. `compose.yaml` and `compose.prod.yaml`: add a `postgres` service (official image, a named volume, a health check) and make the master depend on it being healthy. Pass the credentials from `.env`.
4. `.env.example`: a placeholder for the database password. Never commit a real one.
5. Review the entities for SQLite-specific column settings.

**Exit criteria:** with an empty database, the master starts, creates its tables, and upload, download, delete, heartbeat and repair all work.

### Phase 2: Tests and CI

1. Move the `@SpringBootTest` tests to the chosen test database.
2. Update `.github/workflows/ci.yml` (a PostgreSQL service container, or Docker for Testcontainers).
3. Run `mvn test` locally and confirm CI is green.

**Exit criteria:** all master tests pass locally and in CI with PostgreSQL.

### Phase 3: Verify behaviour

1. Run the cluster in Docker with PostgreSQL and exercise upload, download, delete, node failure and repair, and corrupt-copy repair.
2. Restart the master and confirm that files uploaded before the restart still download.
3. Check that the transaction boundaries in `UploadService` and `FileManagementService` behave the same (an upload still rolls back all metadata on failure).

**Exit criteria:** the Chaos Simulator demo works end to end, and metadata survives a master restart.

### Phase 4: Documentation and cleanup

1. Update the README, `master-service/readme.md`, `docs/rebuild/running-locally.md` and the deployment guides (database settings, the new container, memory).
2. Remove the SQLite configuration and any leftover references. Delete the old `metadata.db` once everything works.
3. Update the README's design table, the HDFS comparison row ("Master with SQLite") and `docs/rebuild/flows.md` wherever SQLite is mentioned.

### Phase 5 (optional): Flyway

1. Add Flyway and an initial migration that matches the entities, including primary keys, foreign keys, the unique indexes and the other indexes.
2. Switch to `spring.jpa.hibernate.ddl-auto=validate`. Do not combine Flyway with `update`.
3. Document how to add a migration.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| The master starts before PostgreSQL is ready | A health check on the `postgres` service and `depends_on` with `condition: service_healthy` |
| More memory on a small server | PostgreSQL adds roughly 150 to 250 MB. Re-check the budget in `compose.prod.yaml` (about 3.2 GB today) and the AWS and Oracle guides |
| Tests behave differently from production | Prefer real PostgreSQL (Testcontainers or a CI service) over H2 |
| Credentials leak into the repository | Environment variables only, placeholders in `.env.example` |
| Hibernate `update` hides schema problems | Optional phase 5 with Flyway and `validate` |
| Old test uploads are lost | Accepted: they were test data. Their chunks stay on the nodes as orphans until orphan cleanup exists |

## Acceptance checklist

- [ ] The master connects to PostgreSQL using externalized configuration.
- [ ] An empty database is initialised automatically on first start.
- [ ] Upload, download, delete, heartbeat, repair and integrity repair work on PostgreSQL.
- [ ] Metadata survives a master restart.
- [ ] `compose.yaml` and `compose.prod.yaml` start PostgreSQL with a volume and a health check.
- [ ] The master tests pass against PostgreSQL locally and in CI.
- [ ] No SQLite driver, dialect or setup instructions remain.
- [ ] README and setup and deployment docs describe PostgreSQL.
- [ ] (Optional) Flyway manages the schema and Hibernate validates it.

## Likely files to change

- `master-service/pom.xml`
- `master-service/src/main/resources/application.properties`
- `master-service/src/main/java/com/byteharvest/master/entity/` (only if SQLite-specific settings exist)
- `master-service/src/test/` (the `@SpringBootTest` classes)
- `compose.yaml`, `compose.prod.yaml`, `.env.example`
- `.github/workflows/ci.yml`
- `README.md`, `master-service/readme.md`
- `docs/rebuild/running-locally.md`, `docs/rebuild/flows.md`, `docs/deployment/`

## Estimate

About 3 to 5 hours for phases 1 to 4, most of it on tests, CI and compose. Phase 5 (Flyway) adds roughly 1 to 2 hours.
