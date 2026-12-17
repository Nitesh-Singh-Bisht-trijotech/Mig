---
sources:
  - https://learning.sap.com/courses/introducing-sap-business-data-cloud/exploring-the-architecture-of-sap-business-data-cloud
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
applies_to: SAP Analytics Cloud (Optimized Story Experience) with SAP Datasphere
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# SAC Story Design, Capabilities & Limits (KB-05 / KB-06 Target)

> **Provenance**: `engineering-practice` complementing verified statements in `sac-in-bdc.md`. Verify exact Optimized Story Experience capabilities against the customer's current SAC quarterly release (QRC) in SAP Help Portal.

## 1. Connectivity Modes (Live vs Import)
- **Live Data Connection to SAP Datasphere (Recommended Default)**:
  - Zero data replication; honors Datasphere Analytic Model semantics, variables, hierarchies, currency conversions, and **Data Access Controls (DACs)** in real time via SSO.
  - Note: Some SAC-side features (e.g., certain Smart Predict / advanced planning / cross-model blending volumes) behave differently or have restrictions on Live vs Import models—verify per feature!
- **Import Data Connection**: Copies data into SAC HANA storage; used primarily for **SAC Planning**, disconnected snapshots, or multi-source blending exceeding live blending limits. Requires explicit refresh schedules and SAC-side Data Access Control setup.

## 2. Optimized Story Experience Components
- **Tables & Cross-Tabs**: Supports hierarchical rows/columns, Totals/Subtotals, Zero/Null suppression, display attributes, and custom table formulas (`Analytics` / calculated cells—less flexible than full BEx 2-structure Cell Definitions or WebI arbitrary repeating Sections).
- **Visualizations**: Bar/Column, Line/Area, Waterfall, Scatter/Bubble, Heatmap, Treemap, Geo Map, Numeric Point/KPI tiles, Variance charts.
- **Filters & Input Controls**:
  - *Story Filters* (global), *Page Filters* (tab-level), *Widget Filters*, and *Input Controls* (single/multi-select, slider, hierarchy node picker).
  - *Model Variables / Prompts*: Mapped to Datasphere Analytic Model Variables (`Set Variables` prompt dialog or bound to Story controls).
- **Calculated & Restricted Measures**: Can be defined in Story (report-local) OR in Datasphere Analytic Model (reusable enterprise semantic layer—**preferred** for governance and reuse!).
- **Linked Analysis & Drill-Down**: Clicking a mark filters/highlights linked widgets on the page; hierarchy drill (`Expand/Collapse`, `Drill Down/Up`) works natively on Datasphere Dimension Hierarchies.
- **Conditional Formatting (Thresholds)**: Color/icon thresholds (`OK`, `Warning`, `Critical`) defined at measure or chart/table level; validate threshold evaluation grain vs BW Exceptions / WebI Alerters.
- **Bookmarks & Navigation**: Personal and global bookmarks store filter/variable/drill state; Hyperlinks/Page Navigation pass filter context between Stories.

## 3. Scripting, Extensibility & Known Gaps
- **Optimized Design Experience (Unified Story Scripting)**: Supports JavaScript-like APIs (`Table`, `DataSource`, `Selection`, `ScriptVariable`) for dynamic filter cascading, custom button flows, and complex prompt orchestration where standard Story controls fall short.
- **Known Gaps vs Legacy BW / WebI**:
  - Analysis for Office does NOT support Datasphere Analytic Models (SAP Note 3297935).
  - No native 1:1 equivalent for complex WebI **Repeating Sections** or **BO Publications bursting** to hundreds of external email recipients with per-recipient PDF formatting.
  - Complex **BW 2-structure Cell Definitions** and **Customer Exit `I_STEP=2`** derivations often require Datasphere model prep or Story scripting rather than out-of-the-box widgets.

## Verify before relying on this
- Current SAC QRC release notes for Live Datasphere feature matrix (blending limits, threshold rules, PDF/Excel export limits, scheduling/publication limits).
