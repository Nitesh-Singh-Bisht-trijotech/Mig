---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: SAP BusinessObjects Web Intelligence (BI 4.2 / 4.3)
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Web Intelligence (WebI) Report & Calculation Context Semantics

> **Provenance**: `engineering-practice`. Verify actual WebI document formulas and Data Provider properties via WebI Rich Client / RESTful SDK (`/raylight/v1`).

## 1. Multiple Data Providers & Merged Dimensions
- A WebI document frequently holds 2–10 **Data Providers (DPs)** querying different Universe contexts, Excel/CSV uploads, or BEx queries into an in-memory **WebI microcube**.
- **Merged Dimensions**: Emulates a **full outer join** across shared dimensions (with `Extend Merged Dimension Values` controlling outer vs inner behavior and `Auto-merge` / `Avoid duplicate row aggregation`).
- **Detail objects linked to merged dimensions**: Used to bring non-merged attributes from DP2 into a table driven by DP1. In Datasphere/SAC, either pre-join in Datasphere (recommended for performance and accuracy) or evaluate SAC Linked Dimensions carefully (note: SAC blending has strict row/aggregation limits).

## 2. Query Filters vs Report Filters vs Prompts
- **Query Filters & Prompts (`@Prompt`)**: Executed at source SQL/BEx time (reduces data volume in microcube).
- **Report/Block/Section Filters**: Applied *after* microcube load inside WebI memory. Note: `NoFilter([Measure])` bypasses report/block filters—this requires explicit constant/unfiltered selection modeling in Datasphere/SAC.

## 3. Calculation Contexts (`In`, `ForEach`, `ForAll`, `Where`)
WebI's calculation engine separates **Input Context** (dimensions evaluated *before* aggregation) from **Output Context** (grain at which the result is displayed):
- `=Sum([Sales]) In ([Region])` — fixes output aggregation at Region grain regardless of table dimensions.
- `=Average([Revenue] ForEach ([Customer]))` — adds `[Customer]` to the input context before averaging across visible table dimensions (analogous to BW Exception Aggregation `AVG` over Customer).
- `=Sum([Sales]) ForAll ([Month])` — removes `[Month]` from the context (subtotal across all months).
- `=([Amount] Where ([Year]="2026"))` — inline restricted measure; maps to Datasphere Analytic Model Restricted Measure.
- **Extended syntax keywords**: `In Block`, `In Section`, `In Break`, `In Report`, `In Body` depend on visual layout nesting—these have **no 1:1 visual-context syntax in SAC** and must be translated into explicit grain-fixed measures or Datasphere window/aggregation SQL.

## 4. Layout, Interactivity, and Distribution Features
- **Sections & Breaks**: Repeat blocks per dimension value (e.g., 1 section per Region with subtotals and page breaks). SAC Tables support single-table hierarchies/grouping, not true repeating multi-widget WebI Sections (requires Story/Page filters, trellis charts, or redesign).
- **Cross-tabs**: Row + column dimensions with multi-header nesting; map to SAC Tables (verify asymmetric column/row combinations).
- **Ranking (`Top/Bottom N`) & Conditional Formatting**: Map to SAC Top N Ranking and Thresholds, checking whether ranking occurs before or after report filters.
- **Drill-down**: Scope of Analysis pre-fetches hierarchy levels; maps to SAC Hierarchy Drill / Linked Analysis.
- **Scheduling, Bursting & Publications**: Dynamic recipient lists, personalized PDF/Excel bursting per user profile. **Major SAC gap**: SAC native publications/scheduling are significantly more constrained than BO BI Platform Publications—verify recipient count, dynamic bursting, and format requirements!

## Verify before relying on this
- Presence of `NoFilter()`, `Previous()`, `RunningSum()`, `RelativeValue()`, `ForceMerge()`, and `In Section`/`In Break` formulas in each WebI document.
- Number of personal/external email recipients in BO Publications (SAC user licensing vs BO bursting).
