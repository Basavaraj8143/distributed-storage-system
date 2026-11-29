# Observability plan: Prometheus and Grafana

**Status:** planned, not started. Optional, for learning. It is not needed for ByteHarvest to work, and nothing here is implemented yet.

## Why

Today the master shows only a snapshot of its state: `/system/health`, `/nodes/status`, the in-memory event log (lost on restart) and the master log file. It cannot answer questions that need history:

- A node failed at 10:02. How long did it take for every chunk to be fully replicated again?
- Are uploads and downloads getting slower?
- How many corrupt chunks have been detected?
- How many nodes were ACTIVE, STALE or FAILED over the last hour?

Prometheus records numbers over time, and Grafana draws them. Storage systems such as HDFS and Ceph are monitored the same way.

## How it works

```mermaid
flowchart LR
    M[Master /actuator/prometheus] -- scraped every 5 s --> P[Prometheus :9090]
    P -- queried by --> G[Grafana :3000]
    B[Browser] --> G
```

Prometheus **pulls**: the master only has to expose its current numbers on one URL. Both tools are ordinary server programs run in Docker and used through a browser. Nothing leaves the machine.

## Scope (kept small)

**In scope**

- Spring Boot Actuator and the Micrometer Prometheus registry in `master-service`.
- Free metrics: JVM, CPU, memory, database pool, and request count and latency per endpoint (so `/upload` and `/download` timings need no code).
- One new class that registers gauges for what only ByteHarvest knows:
  - number of nodes that are ACTIVE, STALE and FAILED
  - number of under-replicated chunks
- `compose.monitoring.yaml` with Prometheus and Grafana, plus a `prometheus.yml` scrape config.
- One Grafana dashboard: node states, under-replicated chunks, upload and download latency.
- A short doc with the run steps.

**Out of scope**

- ELK or other log stacks, distributed tracing (Jaeger, OpenTelemetry) and alerting rules.
- Changes to `UploadService`, `DownloadService` or `ChunkRepairService`. Counters for corrupt chunks repaired would need a small edit to the repair service and are left for later.
- Metrics for the storage nodes (the same setup can be copied later).
- Deployment. Like the Kafka feed, it would be local only and off by default, and `compose.prod.yaml` stays unchanged.

## Phases

| Phase | Work | Rough time |
| --- | --- | --- |
| 1 | Actuator and Prometheus endpoint, expose only `health` and `prometheus`, security rule, check the output by hand | 30 to 45 min |
| 2 | Gauge class for node states and under-replicated chunks | 45 to 60 min |
| 3 | `compose.monitoring.yaml`, scrape config, Grafana data source and dashboard | 45 to 60 min |

About 2 to 3 hours in total, most of it spent learning Grafana's editor and fixing scrape errors.

## Things to decide or watch

- **Security.** The master's endpoints need a login. Either Prometheus sends the Basic credentials in `prometheus.yml`, or only `/actuator/prometheus` is opened to the internal Docker network. Keep the exposure list explicit: `management.endpoints.web.exposure.include=health,prometheus`. Do not expose every actuator endpoint.
- **Cost of the under-replicated gauge.** It reads chunk metadata, so on a large database it should be computed cheaply or cached. Fine at the current scale.
- **Persistence.** Prometheus history is lost on restart unless a volume is mounted. Acceptable for a local demo.

## Demo it enables

Open the Chaos Simulator and take a node offline. The graphs show the node count drop from ACTIVE to STALE to FAILED, the under-replicated chunk count rise, and then fall back to zero as repair finishes.

## Acceptance criteria

- [ ] The project still runs with no monitoring tools, and `compose.prod.yaml` is unchanged.
- [ ] `/actuator/prometheus` is not reachable without credentials from outside.
- [ ] Prometheus shows the master as an up target.
- [ ] The dashboard shows node states and under-replicated chunks, and reacts when a node is taken offline.
- [ ] The setup is documented, including how to start and stop it.
