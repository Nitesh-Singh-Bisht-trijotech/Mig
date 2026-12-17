---
sources:
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: SAP BW 7.5 Queries -> SAP Datasphere Analytic Model + SAC Story
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# BW Query Feature Placement Matrix (KB-05)

> **Provenance**: `engineering-practice` aligned with SAP's statement that Analytic Models cover many query features while others remain gaps or roadmap items (verify current Datasphere/SAC release notes).

| BW Query Feature | Target Layer | Recommended Implementation & Behavioral Differences |
|---|---|---|
| **Rows, Columns, Free Characteristics** | SAC Story + Analytic Model | All modeled Dimensions/Attributes available in Analytic Model; initial layout placed in SAC Table Rows/Columns, free chars exposed via Designer Panel / Explorer |
| **Key Figures (Base)** | Analytic Model | Fact Measures (`SUM`/`MIN`/`MAX`) with semantic unit/currency association |
| **Restricted Key Figures (RKF)** | Analytic Model (preferred) | Analytic Model **Restricted Measures** (reusable across Stories); verify complex exclude/interval filters |
| **Calculated Key Figures (CKF)** | Analytic Model or SAC | Calculated Measures in Analytic Model; check **Before vs After Aggregation**! Pre-agg (`Price*Qty`) MUST be computed in Fact View/TF before `SUM`; post-agg (`Profit/Rev`) in Analytic Model |
| **Exception Aggregation** (`AVG`, `CNT`, `FIRST`, `LAST`) | Analytic Model | Analytic Model Exception Aggregation over a Dimension; verify exact operator + multi-dimension reference char support |
| **Non-Cumulative Key Figures** (Stock/Headcount) | **Redesign in Datasphere** | No native marker engine: build Periodic Snapshot Fact Local Table or SQL running-balance view over Inflows/Outflows |
| **Two Structures & Cell Definitions** | **Redesign / SAC** | No 1:1 Analytic Model cell matrix: split into explicit Restricted/Calculated Measures or SAC Table calculation cells (manual intervention) |
| **Variables (User Entry / Selection)** | Analytic Model + SAC | Analytic Model Variables exposed as SAC Story Prompts; check multi-value/interval/exclude patterns |
| **Variables (Customer Exit `I_STEP=1/2/3`)** | **Redesign** | `I_STEP=1` defaults -> SAC dynamic/scripted defaults; `I_STEP=2` derived YTD/rolling ranges -> Datasphere Calendar View flags or SAC Unified Story scripting |
| **Filters (Fixed vs Default)** | Analytic Model / SAC | Fixed query restrictions -> Datasphere View `WHERE` or Analytic Model Fixed Filter; Default values -> SAC Story/Page removable filters |
| **Hierarchies (Parent-Child / Level)** | Datasphere Hierarchy + SAC | Model Hierarchy Entity associated to Dimension; verify time-dependent key-date selection, intervals, and unassigned node (`REST_H`) display |
| **Time-Dependent Master Data** | Datasphere View + Analytic Model | Temporal Association / Key-Date Parameter in Datasphere View; confirm SAC prompt passes key date |
| **Display & Navigational Attributes** | Datasphere Dimension + Analytic Model | Expose both as Dimension Attributes/Associations; verify attribute-only drilldown vs master-data join performance |
| **Currency & Unit Conversion** | Analytic Model | Native Datasphere Currency Conversion on Measures (replicated `TCUR*` tables); verify fixed vs variable target currency & rate date |
| **Conditions (Top N)** & **Exceptions (Alerts)** | SAC Story | SAC Top N Ranking & Thresholds; test whether Top N evaluates before/after subtotals (`SUMGT` parity gap!) |
| **Zero Suppression** | SAC Story | SAC Table Suppress Zeros (`Rows`/`Columns`); verify `0` vs `NULL` behavior |
| **Authorization Restrictions** | Datasphere DAC | Replace `$`-authorization variables with Datasphere Data Access Controls (see `security-authorization-migration`) |

## Verify before relying on this
- Exact Analytic Model support for compound keys, multi-level exception aggregation, and time-dependent hierarchy key dates in current SAP Datasphere Help Portal.
