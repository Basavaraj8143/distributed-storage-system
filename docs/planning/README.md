# Planning Documents

These documents capture the project’s original plans, analysis, and proposals. Some milestones have since been implemented or changed; consult the root [README](../../README.md), source code, and deployment files for current behavior.

- [Basic plan](basic-plan.md): Original project plan and milestones.
- [Stage 3 plan](stage-3-plan.md): Heartbeats and replica repair.
- [Stage 4 plan](stage-4-plan.md): Integrity checks and checksums.
- [Persistent metadata plan](persistent-metadata-plan.md): Metadata persistence proposal.
- [PostgreSQL migration plan](postgresql-migration-plan.md): Proposed metadata database migration.
- [Docker deployment plan](docker-deployment-plan.md): Containerization and Compose proposal.
- [Five-node expansion plan](five-node-expansion-plan.md): Expansion from three storage nodes to five.
- [Rack-aware placement plan](rack-aware-placement-plan.md): Proposed rack-aware replica placement.
- [Kafka integration plan](kafka-integration-plan.md): Optional asynchronous repair queue proposal. (The current optional Kafka feed is different and smaller: see [Kafka feed](../rebuild/kafka-events.md).)
- [Observability plan](observability-plan.md): Prometheus and Grafana metrics and dashboard (planned, not started).
