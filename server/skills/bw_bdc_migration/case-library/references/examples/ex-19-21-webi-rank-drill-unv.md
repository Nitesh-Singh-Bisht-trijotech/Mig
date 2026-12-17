---
sources:
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: SAP BusinessObjects WebI & Universes -> Datasphere + SAC
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Examples EX-19 to EX-21: WebI Ranking, Drill, and Multi-Context Universe

## EX-19: WebI Report with Ranking
- **Source Behavior**: WebI block ranks Top 10 Customers by `Net Revenue` within each `Sales_Org` break, displays an `"Others"` aggregated row, and calculates `% of Top 10` vs `% of All Customers` (`NoFilter()`).
- **Sample Metadata**: `{"object_id":"BO:WEBI:Top10_Cust","ranking":{"top":10,"by":"Net_Revenue","scope":"Sales_Org","others":true,"nofilter":true}}`.
- **Target Design**: SAC Table **Top N Ranking** (`Top 10`, `Include Others` if supported in table/chart, verify per-dimension reset behavior) + Datasphere View precomputing `SALES_ORG_ALL_REV = SUM(Net_Rev) OVER (PARTITION BY Sales_Org)` for the `NoFilter()` denominator!
- **Transformation Logic**: Client-side ranking in SAC recalculates totals after ranking unless an unfiltered Datasphere window column or Constant Selection measure supplies `% of All Customers`.
- **Limitations**: Resetting Top N *per Break* alongside `"Others"` row in a single SAC table requires testing in target SAC QRC release (may need SQL `RANK() OVER (PARTITION BY Sales_Org ORDER BY ...)` in Datasphere View!).
- **Validation Tests**: Verify exact Top 10 customer order (including tie-breaking), `"Others"` sum, and `Top 10 + Others == Total Sales_Org Revenue`.
- **Evidence**: `KB-06`, `KB-10` (`confidence: 0.75`, `requires_redesign`).

## EX-20: WebI Report with Drill Navigation
- **Source Behavior**: WebI uses Universe Navigation Path `Country -> State -> City -> Store` (`Scope of Analysis = 3 levels`) with interactive in-table drill-down and drill-filter breadcrumb bar.
- **Sample Metadata**: `{"object_id":"BO:WEBI:Geo_Drill","nav_path":["Country","State","City","Store"],"scope_levels":3}`.
- **Target Design**: Build Datasphere **Level-Based Hierarchy** `H_GEO_LOC` (`Country -> State -> City -> Store`) on `DIM_STORE` -> Analytic Model -> SAC Table/Chart with **Hierarchy Drill** + **Linked Analysis** (`Filter on Select` across companion KPIs).
- **Transformation Logic**: Ensure clean 1:N parent-child integrity in `DIM_STORE` (no Store mapped to two States!).
- **Limitations**: WebI "Drill Across" to an unrelated hierarchy dimension not in Scope of Analysis maps to SAC **Explorer / Designer Panel** or Linked Analysis rather than inline breadcrumb drill.
- **Validation Tests**: Drill from `Country` -> `State` -> `City` -> `Store` and back up; confirm sums match at every level (`0.00` delta).
- **Evidence**: `KB-06`, `bdc/sac-consumption` (`confidence: 0.85`, `best_practice`).

## EX-21: Universe with Multiple Contexts (Chasm & Fan Traps)
- **Source Behavior**: `Supply_Chain.unx` joins `DIM_VENDOR` & `DIM_MATERIAL` to 3 fact tables (`FACT_PO`, `FACT_GR`, `FACT_INVOICE`) separated into 3 Universe **Contexts** (`Ctx_PO`, `Ctx_GR`, `Ctx_INV`) because `MULTIPLE_SQL_STATEMENTS_FOR_EACH_CONTEXT = YES`.
- **Sample Metadata**: `{"object_id":"BO:UNX:Supply_Chain","contexts":["Ctx_PO","Ctx_GR","Ctx_INV"],"multi_sql":true}`.
- **Target Design**: Build 3 separate Fact Views (`V_SCM_PO`, `V_SCM_GR`, `V_SCM_INV`) sharing conformed `DIM_VENDOR` & `DIM_MATERIAL` -> combine via **Multi-Fact Analytic Model** (if supported for shared dimensions) OR **Union View (`UNION ALL` on conformed grain + separate measure columns `PO_AMT`, `GR_AMT`, `INV_AMT`)** -> Analytic Model `AM_SCM_3WAY`.
- **Transformation Logic**: NEVER join `FACT_PO`, `FACT_GR`, and `FACT_INVOICE` directly on `(VENDOR, MATERIAL)` in one SQL view—that recreates the exact chasm trap IDT Contexts were built to prevent!
- **Limitations**: Confirm Multi-Fact Analytic Model capabilities vs `UNION ALL` View in current Datasphere release.
- **Validation Tests**: Query `PO_AMT`, `GR_AMT`, and `INV_AMT` together by `Vendor` and `Material`; assert each measure equals its single-fact sum (`0.00` inflation).
- **Evidence**: `bw/bo-webi-universe-inventory`, `KB-06` (`confidence: 0.85`, `best_practice`).
