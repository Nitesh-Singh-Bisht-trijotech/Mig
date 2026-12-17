---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-integration-options
applies_to: SAP BW 7.5 on HANA / BW/4HANA to Greenfield SAP Datasphere
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# BW-to-Datasphere Mapping Rule Catalog (KB-03)

> **Rule**: Candidate mappings are NOT 1:1 equivalents. Validate semantic equivalence before locking target design.

| Rule ID | BW Source | Target Candidates | Use Case & Semantic Differences | Limitations & Prerequisites | Validation & Confidence |
|---|---|---|---|---|---|
| `KB-03-IOBJ` | **InfoObject** (Char/KF/Text/Hier) | Dimension View / Local Table + Text + Hierarchy Entities | Replaces global SIDs with explicit business-key & compound-key associations; Time-Dependent attributes require `DATEFROM`/`DATETO` temporal modeling | No global cross-model SID reuse; check compounding & alpha/conversion exits (`ALPHA`, `MATN1`) | Distinct key count, time-slice overlap check, text language completeness (`0.85`, `best_practice`) |
| `KB-03-ADSO-STD` | **Standard ADSO** (Inbound + Active + Change Log) | Local Table + Transformation Flow (CDC/Upsert) + Harmonization View | Preserves active-image persistence; Change Log delta consumers must be redesigned via Replication/Transformation Flow delta capture or timestamps | No BW request-ID rollback; DTP `SUM`/`OVERWRITE` key-rule semantics must be coded in TF | Active row count, measure sum by period/company code, 2-cycle delta test (`0.80`, `best_practice`) |
| `KB-03-ADSO-WO` | **Write-Optimized ADSO** | Inbound Local Table (or Local Table File for archive) | Append-only staging; maps cleanly to raw Local Table fed by Replication Flow | Unique-record check (`UPDMODE`) must become SQL dedup/PK constraint | Row count & duplicate-key check (`0.90`, `best_practice`) |
| `KB-03-CUBE` | **InfoCube / Data Mart ADSO** | Fact Local Table / Fact View + Dimension Associations | Star schema collapses F+E fact + dimension SID tables into flat Fact + business-key Dimension associations | Compression & non-cumulative markers are NOT auto-migrated | Reconcile `F + E` totals per dimension (`0.80`, `best_practice`) |
| `KB-03-HCPR` | **CompositeProvider** (Join/Union) | Graphical View / SQL View + Analytic Model | Unions & Left/Inner Joins map to Views; reporting semantics (measures/variables/hierarchies) move to Analytic Model | MultiProvider/HCPR constant pruning & temporal joins require explicit SQL predicates | Row grain & join fan-out check (`0.85`, `sap_documented` concept / `best_practice`) |
| `KB-03-TRFN` | **BW Transformation** | Transformation Flow / SQL View | Direct/formula/lookup rules push down to HANA SQL; Start/End/Expert ABAP routines require refactoring | No ABAP runtime in Datasphere (`kb_bdc_migration/abap-sql-transformation-conversion`) | Record-by-record & aggregate diff (`0.70`, `best_practice`) |
| `KB-03-DTP` | **DTP** (Full/Delta/Filter) | Replication Flow + Transformation Flow Load | Replication Flow extracts ODP/source deltas; TF applies filter/delta merge into Local Tables | Semantic Groups & DTP Error Stack have no 1:1 equivalent | Two consecutive delta cycles parity (`0.80`, `best_practice`) |
| `KB-03-RSPC` | **Process Chain** | Datasphere Task Chain (+ external API if needed) | Sequential/parallel load orchestration & scheduling | ABAP Decision variants, SAP event triggers, factory calendars require redesign | End-to-end SLA & failure recovery test (`0.75`, `best_practice`) |
| `KB-03-QRY` | **BW Query** | Analytic Model + SAC Story | Splits OLAP semantics (Analytic Model) from visualization (SAC); see `bw-query-to-sac` | No 1:1 parity (2-structure cells, non-cumulatives, `I_STEP=2` exits) | Cell-level `RSRT` vs SAC Story parity (`0.70`, `sap_documented` no-parity) |
| `KB-03-HIER` | **BW Hierarchy** | Datasphere Hierarchy Entity (Parent-Child / Level) | Supports drilldown & node filters; verify intervals, sign-flip (+/-), and time-dependency | Complex linked/interval nodes & `REST_H` unassigned node rules need verification | Leaf-to-node rollup totals (`0.75`, `best_practice`) |
| `KB-03-AUTH` | **Analysis Authorization** (`0TCA*`) | Datasphere Data Access Controls (DAC) + SAC Roles | Translates value/hierarchy restrictions to DAC permissions entities via `SESSION_USER` | Never match by role name alone; verify hierarchy/wildcard DAC support | Dual-user positive & negative access tests (`0.70`, `best_practice`) |

## Verify before relying on this
- Exact Datasphere tenant feature availability for hierarchy intervals, temporal joins, and Transformation Flow CDC modes.
