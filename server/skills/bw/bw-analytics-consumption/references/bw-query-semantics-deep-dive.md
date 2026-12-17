---
sources:
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
applies_to: SAP BW 7.5 on HANA, BW/4HANA, SAP Datasphere, SAP Analytics Cloud
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# BW Query Semantics Deep Dive (KB-05 Source)

> **Provenance**: `engineering-practice` detailing BEx / BW Query Designer (`RSRT`) semantics so migration agents preserve full calculation behavior rather than visual layout alone. Verify exact Analytic Model / SAC coverage against current SAP Help Portal before finalizing design.

## 1. Query Layout vs Semantic Components
- **Rows, Columns, Free Characteristics**: Define initial drilldown (`Rows`/`Columns`) and available navigation attributes/dimensions (`Free Characteristics`). Free characteristics are NOT passive—they change OLAP aggregation grain when drilled in!
- **Key Figures (Base Measures)**: Inherit aggregation (`SUM`, `MIN`, `MAX`, `NO2`) and unit/currency behavior from InfoObject metadata.
- **Restricted Key Figures (RKFs)**: Base key figure + characteristic filter(s) (fixed values, variables, hierarchy nodes, exclude conditions). Map to Datasphere Analytic Model **Restricted Measures** (or SAC Restricted Measures if story-local).
- **Calculated Key Figures (CKFs) & Local Formulas**: Expressions combining KFs/RKFs (`+`, `-`, `*`, `/`, `NODIM`, `NOERR`, `%A`, `%CT`, `SUMCT`, `SUMGT`).
  - **Critical setting**: **Calculate Before Aggregation vs Calculate After Aggregation** (e.g., `Price * Qty` MUST calculate before aggregation; `Margin % = Profit / Revenue` MUST calculate after aggregation!). Also check **Formula Collision** and **Calculate Result As** (`Summation`, `Average`, `Maximum`, `Counter`).

## 2. Advanced Analytical Semantics (High Migration Risk)
- **Exception Aggregation**: `AVG`, `COUNT`, `CN0` (count != 0), `MIN`, `MAX`, `FIRST`, `LAST`, `STD` over a **Reference Characteristic** (e.g., Average Inventory per Day, Headcount LAST per Month, Distinct Customers `CNT` over `0CUSTOMER`). Must verify whether Datasphere Analytic Model Exception Aggregation supports the exact operator + reference characteristic combination.
- **Non-Cumulative Key Figures (Inventory / Headcount)**: InfoCubes/ADSOs with Inflow/Outflow key figures + Marker + Validity Table (`RSDV`). **No direct 1:1 non-cumulative marker engine in Datasphere**—requires snapshot fact table or running-sum/calendar-join SQL redesign!
- **Two Structures & Cell Definitions (`CELLS`)**: Queries with both a Key Figure structure and a Characteristic structure create an explicit cell matrix where individual cells override row/column formulas (e.g., Actuals vs Budget variance cells, P&L subtotal overrides). Cell definitions have **no direct 1:1 equivalent** in Datasphere Analytic Models and frequently require SAC Story table formulas or model redesign.
- **Variables & Customer Exits (`I_STEP = 0, 1, 2, 3`)**:
  - *User Entry / Default / Selection Option / Interval*: Map to Analytic Model variables or SAC Story prompts.
  - *Replacement Path* (from another query, attribute, or variable): Often requires Datasphere View/SQL pre-calculation or chained variable redesign.
  - *Customer Exit (`EXIT_SAPLRRS0_001` / `RSROA_VARIABLES_EXIT_BADI`)*: `I_STEP=1` (pre-popup defaults), `I_STEP=2` (derive hidden filter values like YTD from entered Fiscal Period), `I_STEP=3` (cross-variable validation). `I_STEP=2` dynamic derivations must be redesigned into Datasphere SQL/calendar views or SAC scripting/variables!
  - *Authorization Variables*: Map to Datasphere Data Access Controls (DACs), NOT manual user prompts!

## 3. Filters, Hierarchies, Conditions, Exceptions, Attributes
- **Characteristic Restrictions (Fixed Filter)** vs **Default Values**: Fixed filters cannot be removed by users during navigation; Default values act as initial filters users can clear (map to Story/Page default filters!).
- **Hierarchies**: Active hierarchy + Version + Key Date (time-dependent) + Node filter + Expand-to-level + Suppress unassigned nodes (`REST_H`).
- **Time-Dependent Master Data & Attributes**: Key date (`Query Key Date`) governs which attribute/text/hierarchy slice is read.
- **Display vs Navigational Attributes**: Navigational attributes (`0MATERIAL__0MATL_GROUP`) act as full dimensions for filtering, drilldown, and authorization; Display attributes only appear alongside their parent characteristic.
- **Conditions (Top N / Threshold Filter)** & **Exceptions (Traffic-Light Alerts)** & **Zero Suppression**: Map to SAC Top N Ranking, SAC Thresholds/Conditional Formatting, and SAC Zero/Null suppression settings—verify whether Conditions apply *before* or *after* result totals (`SUMGT`).

## Verify before relying on this
- Exact list of `RSRT` properties (e.g., `Formula Collision`, `Calculate Result As`, `Constant Selection`, `Local Calculations`) used in each high-priority BW Query.
- Current Datasphere Analytic Model & SAC feature matrix in SAP Help Portal.
