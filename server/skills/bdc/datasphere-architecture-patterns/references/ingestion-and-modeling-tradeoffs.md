---
sources:
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-integration-options
  - https://learning.sap.com/courses/exploring-sap-datasphere-1/working-with-data-flows_a14b2498-37a6-42e9-aba7-cfd778200f02
  - https://learning.sap.com/courses/exploring-sap-datasphere/working-with-tables-1
applies_to: SAP Datasphere
last_reviewed: 2026-12-16
confidence: partially-verified
---

# Datasphere Ingestion & Modeling Artifact Trade-Offs (KB-07)

## 1. Ingestion Artifact Decision Matrix
| Artifact | Best Used For | Latency & Pushdown | Cost / Volume / Maintenance |
|---|---|---|---|
| **Remote Table (Virtual)** | Low-volume lookups, real-time operational queries, fast prototyping without data duplication | Real-time federation; pushes SQL to source when possible (network/source load risk) | Zero Datasphere storage; poor performance for large joins or heavy SAC concurrency |
| **Remote Table (with Snapshot)** | Periodic full refresh of small/medium tables where delta is unavailable | Scheduled batch; reads run locally in Datasphere HANA | Consumes HANA memory; full-reload cost scales poorly on large fact tables |
| **Replication Flow** | **Recommended default** for high-volume initial + continuous/scheduled delta from SAP (ODP/CDS/SLT/ABAP) & cloud/DB sources | Near-real-time or scheduled delta; minimal source impact | Efficient delta ingestion into Local Tables or Local Tables (File); low runtime overhead |
| **Data Flow** | **Legacy** batch ETL or complex multi-source Python/scripted extracts where Replication Flow is unsupported | Batch scheduled; Python/engine overhead | SAP Learning notes Data Flows are legacy compared to Replication Flow + Transformation Flow |

## 2. Persistence & Transformation Artifact Decision Matrix
| Artifact | Best Used For | Key Advantage | Caution / Limit |
|---|---|---|---|
| **Local Table (Standard)** | Persisted facts, dimensions, texts, hierarchies queried interactively by Analytic Models | Fast in-memory HANA columnar execution + partitioning + delta merge | Consumes HANA storage/memory CUs; archive cold years where appropriate |
| **Local Table (File)** | Object-store persistence for high-volume staging, cold history, or AI/ML/Databricks sharing | Lower storage cost than HANA in-memory | Not designed as a drop-in low-latency OLAP replacement for hot SAC dashboards (check BDC guidelines) |
| **Transformation Flow** | **Recommended** persisted SQL/ETL transformations (joins, filters, unions, projections, SQL script, delta capture, upsert) | Native HANA SQL pushdown, delta tracking, Task Chain orchestration | Persists output to a Local Table (adds storage); validate delta key uniqueness |
| **SQL View** | Complex relational logic (`CTE`, window functions, recursive/non-equi joins, complex `CASE`) without duplicating data | Zero extra storage; full expressive SQL power | Check HANA query plan & pushdown; heavy multi-join SQL views under live SAC dashboards may need materialization (Persistence / TF) |
| **Graphical View** | Transparent joins, unions, projections, calculated columns, and lineage for business analysts | Visual lineage, easy maintenance, automatic view persistence option | Less expressive than SQL Views for windowing/complex CTEs |
| **Analytic Model** | **Mandatory semantic consumption layer** for SAC Live reporting (Fact + Dimensions + Measures + Hierarchies + Variables) | Multi-fact/association star semantics, Restricted/Calculated Measures, Exception Aggregation, Currency Conversion | Only exposes Facts/Dimensions properly modeled; check current SAP Help for supported variable/aggregation features |

## 3. Governance, Pushdown, Security & Lineage Rules
- **Pushdown**: Prefer Transformation Flows and SQL/Graphical Views over Data Flows so execution pushes down into SAP HANA rather than moving rows through an external ETL container.
- **Security**: Apply Data Access Controls (DACs) at the **Harmonized/Fact View** or **Analytic Model** boundary and test inheritance through every downstream view.
- **Lineage**: Use Datasphere Impact & Lineage Analysis; avoid deeply nested (>5–6 levels) cascading SQL views without intermediate persisted Local Tables for high-concurrency SAC stories.

## Verify before relying on this
- Current SAP Datasphere limits on Analytic Model multi-fact support, SQL View functions, and Local Table (File) consumption paths in SAP Help Portal.
