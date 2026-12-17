---
sources:
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: SAP BusinessObjects WebI -> Datasphere + SAC
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Examples EX-16 to EX-18: WebI Prompts, Formatting, and Cross-Tabs/Sections

## EX-16: WebI Report with Prompts
- **Source Behavior**: WebI document uses 3 `@Prompt` filters: Mandatory Single `Company Code`, Optional Multi `Plant`, and Cascading `Cost Center` (filtered by selected Company Code) with `UserResponse()` displayed in report header.
- **Sample Metadata**: `{"object_id":"BO:WEBI:Prompted_Cost","prompts":[{"name":"Company Code","req":true,"multi":false},{"name":"Plant","req":false,"multi":true}]}`.
- **Target Design**: Mandatory `P_COMP_CODE` as Analytic Model Variable (`Set Variables` prompt in SAC); Optional `Plant` and Cascading `Cost Center` implemented via **SAC Story Cascading Input Controls** + Dynamic Text widget showing selected filter values (replacing `UserResponse()`).
- **Transformation Logic**: Verify optional prompt semantics (leaving `Plant` blank in WebI returns ALL plants; ensure SAC filter defaults to `All` when unselected).
- **Limitations**: Cascading behavior inside Datasphere Analytic Model Variable dialog is limited compared to SAC Story Cascading Input Controls.
- **Validation Tests**: Run with blank optional `Plant`, multi-select `Plant`, and verify header Dynamic Text matches `UserResponse()`.
- **Evidence**: `KB-06`, `bdc/sac-consumption` (`confidence: 0.80`, `best_practice`).

## EX-17: WebI Report with Conditional Formatting (Alerters)
- **Source Behavior**: WebI table applies 3 Alerters: (1) `Margin % < 10%` red background, (2) `Actual > Budget` green icon, (3) text replacement (`"Alert"` when `Days_Overdue > 90`).
- **Sample Metadata**: `{"object_id":"BO:WEBI:AR_Aging_Alerts","alerters":3}`.
- **Target Design**: SAC Story **Thresholds** on Margin % (`< 0.10` Critical) and Variance (`Actual - Budget > 0` OK); for dynamic string replacement (`"Alert"`), add a Calculated Dimension or SQL View flag `OVERDUE_STATUS` in Datasphere.
- **Transformation Logic**: Express measure-to-measure comparison (`Actual > Budget`) as a Calculated Measure `BUDGET_VAR = ACTUAL - BUDGET` and attach SAC Threshold to `BUDGET_VAR > 0`.
- **Limitations**: SAC Thresholds format cells/charts cleanly but do not dynamically swap arbitrary cell text strings without a helper dimension/measure.
- **Validation Tests**: Verify edge cases (`Margin % = 10.00%` boundary, `NULL` values, subtotal row formatting).
- **Evidence**: `KB-06`, `bdc/sac-consumption` (`confidence: 0.85`, `best_practice`).

## EX-18: WebI Report with Cross-Tabs and Sections
- **Source Behavior**: WebI report has a **Section** on `[Region]` repeating a header KPI block + cross-tab (`Product_Category` rows x `Fiscal_Quarter` columns with `Gross_Margin` and `YoY %`) + Break subtotals per `Brand`.
- **Sample Metadata**: `{"object_id":"BO:WEBI:Regional_Crosstab","sections":["Region"],"breaks":["Brand"],"crosstab":true}`.
- **Target Design**: SAC Optimized Story `ST_REGIONAL_MARGIN`: replace repeating WebI Section with **SAC Input Control / Page Filter on `Region`** (or **Trellis chart** for visual comparison) + **SAC Table** (`Brand -> Product_Category` hierarchy rows, `Fiscal_Quarter` columns, Show Subtotals on `Brand`).
- **Transformation Logic**: Do NOT try to duplicate 10 separate manually filtered pages per Region—use one governed dynamic Page Filter + Bookmarks (or verify if PDF export per Region requires Story Scripting / separate tabs).
- **Limitations**: SAC lacks native WebI repeating multi-widget Sections (especially when exported to multi-page PDF packet).
- **Validation Tests**: Validate `Brand` break subtotals and `YoY %` column calculations per Region against WebI PDF/CSV.
- **Evidence**: `KB-06` (`confidence: 0.75`, `requires_redesign`).
