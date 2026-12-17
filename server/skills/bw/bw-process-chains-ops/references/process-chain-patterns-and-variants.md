---
sources:
  - https://learning.sap.com/courses/sap-bw-4hana/data-product-generator-for-sap-business-data-cloud
  - https://community.sap.com/t5/technology-blog-posts-by-sap/sap-datasphere-sap-bw-bridge-overview-and-technical-deep-dive/ba-p/13494915
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
applies_to: SAP BW 7.5 on HANA, BW/4HANA, SAP Datasphere
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Process Chain Patterns, Variants, and Datasphere Redesign (KB-01 / KB-07)

> **Provenance**: `engineering-practice` complementing verified SAP statements in `process-chains-and-operations.md`. Verify exact variant configurations (`RSPC` / `RSPCVARIANT`) and external scheduler dependencies (Control-M, Redwood, UC4, SM37) in the source BW system.

## 1. Common BW 7.5 Process Chain Variant Types
| Variant Category | BW 7.5 Role | Datasphere Greenfield Redesign |
|---|---|---|
| **Start Process** (`TRIGGER`) | Immediate, time-based, event-based (`BP_EVENT_RAISE`), or meta-chain trigger | Datasphere Task Chain schedule or external REST/CLI orchestrator (`datasphere-cli`) |
| **Load InfoPackage / Execute DTP** | Source extraction (PSA/ODQ) and staging/target DTP execution | Replication Flow (continuous/scheduled) + Transformation Flow step inside Task Chain |
| **Activate ADSO Data** (`ODS_ACTIVATION`) | Moves Inbound Queue -> Active Data + writes Change Log | Absorbed into Transformation Flow (if target Local Table uses delta/upsert) or explicit SQL/TF step |
| **Master Data / Hierarchy Save & Attribute Change Run** | Updates SID/attribute/hierarchy tables (`ACR`) and invalidates aggregates/cache | Dimension/Text/Hierarchy Local Table refresh; no SID ACR step needed |
| **Delete Overlapping / Selective Deletion** | Drops overlapping full-load requests before/after load | Transformation Flow `TRUNCATE`/partition-replace or SQL/script pre-delete pattern |
| **ABAP Program / Decision Between Multiple Alternatives** | Custom pre-checks, business-day calendars, dynamic filters, email alerts | Must be redesigned: Task Chain branching is simpler than ABAP Decision variants; complex business-calendar gates often move to external orchestrator / Datasphere APIs |
| **Compression / Clean Up Change Log / PSA Delete** | Housekeeping on InfoCube E-fact, ADSO Change Log, PSA | Retention/partitioning policies on Local Tables or delta cleanup logic |
| **Meta-Chains** (`LOCAL_CHAIN`) | Orchestrates sub-chains across modules (e.g., Master Data -> Finance -> Sales) | Nested Task Chains in SAP Datasphere |

## 2. Dependency & Scheduling Semantics
- **AND / OR / XOR Connectors**: BW Process Chains frequently wait for multiple parallel loads via `AND` collectors, or branch on success/failure (`Green`/`Red`/`Always`).
- **Datasphere Task Chains**: Support sequential/parallel steps and scheduling, as well as email notifications on failure, but lack arbitrary ABAP Decision formulas, SAP factory calendar logic, or direct SAP event triggers unless orchestrated externally via Datasphere APIs / BTP Automation / enterprise scheduler.

## 3. Operational & Error-Handling Checklist
- Identify **external schedulers** calling BW process chains (e.g., via `RSPC_API_CHAIN_START`) so cutover updates the enterprise scheduler too.
- Capture **error-handling paths** (alerts to ServiceNow/email, automatic repeat, skip-if-empty) and SLA windows (e.g., EOD finance close vs intraday hourly delta).

## Verify before relying on this
- Current Datasphere Task Chain limits (maximum nested depth, conditional branching, and REST API trigger support) in SAP Help Portal.
- All chains triggered by SAP ECC/S4 events or third-party job schedulers.
