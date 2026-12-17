---
name: datasphere-architecture-patterns
description: Greenfield SAP Datasphere architecture patterns (KB-07) covering layered data warehousing (Inbound/Raw, Harmonization, Propagation/Business-Ready, Semantic/Consumption), functional domain models (Finance, Sales, Procurement, Inventory, HR), incremental loading, master-data harmonization, and trade-offs across Remote Tables, Replication Flows, Local Tables, Transformation Flows, SQL/Graphical Views, and Analytic Models.
---

# Greenfield SAP Datasphere Architecture Patterns (KB-07)

## Purpose
Guide Agent C (Migration Design Agent) to design clean, maintainable, Greenfield SAP Datasphere architectures rather than mechanically cloning legacy BW 7.5 layers (no BW Bridge unless explicitly justified).

## Workflow
1. Read `references/layered-warehouse-patterns.md` for the 4-layer Datasphere design, functional domain templates (Finance, Sales, Procurement, Inventory, HR), historical data, incremental loading, and master-data harmonization.
2. Read `references/ingestion-and-modeling-tradeoffs.md` to decide between Remote Tables, Replication Flows, Local Tables, Transformation Flows, SQL Views, Graphical Views, and Analytic Models based on cost, latency, volume, pushdown, security, and maintenance.
3. Cross-check core modeling rules in `bdc/datasphere-modeling` and `bdc/datasphere-integration`.

## References
- `references/layered-warehouse-patterns.md`
- `references/ingestion-and-modeling-tradeoffs.md`

## Output requirements
- Specify Space strategy, layer placement, persistence vs virtualization choice, incremental/CDC pattern, and consumption Analytic Model design.
- Highlight cost (HANA memory/compute/storage), latency, lineage, and maintenance trade-offs.

## Guardrails
- Target a Greenfield Datasphere design; do not assume BW Bridge, BW PCE, or BW/4HANA unless explicitly approved.
- Never claim a Datasphere feature is available in every tenant/release without checking `last_reviewed` and SAP Help Portal.
- Cite source URLs from references and flag `engineering-practice` vs verified SAP statements.
