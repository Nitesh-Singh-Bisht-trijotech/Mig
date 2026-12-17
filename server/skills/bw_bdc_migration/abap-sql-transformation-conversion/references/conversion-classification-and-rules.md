---
sources:
  - https://learning.sap.com/courses/implementing-a-data-warehouse-using-sap-bw-4hana/creating-transformations-and-data-transfer-processes_f772de2b-15ca-41ae-993d-da2e00e748b3
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: SAP BW 7.5 on HANA Transformations to SAP Datasphere
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Transformation Conversion Classification Matrix (KB-04)

## 1. Five-Tier Classification Framework
| Class | Meaning | Human Review |
|---|---|---|
| `auto_convertible` | Deterministic 1:1 field/expression mapping with identical SQL semantics | Sampling spot-check |
| `config_convertible` | Standard Datasphere config (joins, filters, TF projections, currency setup) | Configuration check |
| `sql_with_review` | Set-based SQL generation from AMDP/formulas/simple routines | Mandatory SQL & data review |
| `requires_redesign` | Procedural ABAP, multi-row splits, stateful package logic, error stacks | Architect redesign + sign-off |
| `manual_implementation` | External RFC/BAdI calls, complex custom classes, dynamic ABAP | Manual engineering build |

## 2. Rule & Logic Classification Catalog
| Source Construct | Classification | Target Datasphere Pattern & Semantic Traps |
|---|---|---|
| **Direct Assignment** | `auto_convertible` | Column projection; watch `ALPHA` leading-zero padding and string truncation! |
| **Constant** | `auto_convertible` | Calculated column literal (`'EUR'`) |
| **BW Formulas** (`IF`, `CONCAT`, `SUBSTRING`, math) | `sql_with_review` | HANA SQL `CASE`, `CONCAT`, `SUBSTRING`; check BW initial date `'00000000'` vs SQL `NULL` and division-by-zero |
| **Read Master Data / Read DSO** | `config_convertible` | `LEFT OUTER JOIN` on key; add `DATEFROM <= ref_date AND DATETO >= ref_date` if time-dependent! |
| **Field Routine (Pure expression)** | `sql_with_review` | SQL `CASE` / string expression in Transformation Flow or SQL View |
| **Field Routine (with `SELECT SINGLE`)** | `requires_redesign` | Refactor N+1 row lookup into set-based `LEFT OUTER JOIN` + deduplicated lookup view |
| **Start Routine (Filter + Dedup)** | `sql_with_review` | SQL `WHERE` clause + `ROW_NUMBER() OVER (PARTITION BY ... ORDER BY ...)` |
| **Start Routine (`FOR ALL ENTRIES` + global table)** | `requires_redesign` | Pre-join lookup tables in SQL CTEs before main mapping |
| **End Routine (Enrichment / Row-Split / Aggregation)** | `requires_redesign` | Multi-stage CTE or `UNION ALL` / `CROSS JOIN` unnest; check target ADSO `OVERWRITE` vs `SUM` aggregation! |
| **Expert Routine** | `manual_implementation` | Full logic extraction and rebuild in Transformation Flow SQL / SQL Views |
| **AMDP / SQLScript** | `sql_with_review` | Translate HANA SQLScript CTEs into Datasphere Transformation Flow SQL / SQL View; remove `errorTab` / ABAP calls |
| **Customer Exit / `ZCL_*` / FM** | `manual_implementation` | Inspect via `RS_B4HANA_LOG_DISPLAY` (Note 2462639); rebuild logic natively or via SAP/BTP service |
| **Currency Conversion (`RSCUR`)** | `config_convertible` | Analytic Model Currency Conversion (reporting) OR SQL join to replicated `TCURR`/`TCURF`/`TCURV`/`TCURX` (persisted) |
| **Unit Conversion (`RSUOM`)** | `config_convertible` | Analytic Model Unit Conversion or SQL join to `T006` / `MARM` (material-specific UoM) |
| **Fiscal Period (`DATE_TO_PERIOD_CONVERT`)** | `config_convertible` | Join to Fiscal Calendar Dimension (`T009`/`T009B` or Datasphere generated Time Dimension) |
| **Delta / Duplicate / Error Handling** | `requires_redesign` | Explicit CDC (`RECORDMODE` mapping), `GROUP BY` / `ROW_NUMBER` dedup, and DQ quarantine error table/view |

## Verify before relying on this
- Whether the BW transformation relies on **Rule Groups** or **Semantic Groups** (DTP grouping), which alter row multiplicity and package state.
