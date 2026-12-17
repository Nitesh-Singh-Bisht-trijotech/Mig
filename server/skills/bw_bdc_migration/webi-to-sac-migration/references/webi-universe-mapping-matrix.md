---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
applies_to: SAP BusinessObjects BI 4.x (UNV/UNX & WebI) -> SAP Datasphere + SAC
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# WebI & Universe Feature Mapping Matrix (KB-06)

> **Provenance**: `engineering-practice`. Verify current SAC QRC capabilities (blending, thresholds, scheduling) before confirming gap mitigations.

| WebI / Universe Feature | Target Placement | Design Pattern & Semantic Differences |
|---|---|---|
| **UNV / UNX Data Foundation Tables & Joins** | Datasphere Views | Rebuild relational schema cleanly across Inbound -> Harmonization SQL/Graphical Views |
| **Universe Aliases (Role-Playing Tables)** | Datasphere Dimensions | Create dedicated Dimension Associations (e.g., `Order_Date`, `Ship_Date`, `Sold_To`, `Ship_To`) |
| **Universe Contexts (Chasm/Fan Traps)** | Datasphere Multi-Fact / Separate Views | Never flatten chasm traps into 1 wide join! Separate into Fact Views per grain and combine via Analytic Model / Union View |
| **Universe `@Prompt` / Query Filters** | Analytic Model Variables / Views | Mandatory filters -> View `WHERE` or Fixed Filter; interactive `@Prompt` -> Analytic Model Variable |
| **Multiple Data Providers + Merged Dimensions** | Datasphere Harmonization View (preferred) | Pre-join/union in Datasphere Views to replicate full-outer merge reliably; avoid SAC Live Blending when row counts or complex outer merges exceed SAC limits |
| **`In ([Dim])` / `ForAll ([Dim])` Contexts** | Datasphere SQL (`OVER (PARTITION BY ...)`) or SAC | Window `SUM(...) OVER (PARTITION BY ...)` or Analytic Model Exception Aggregation; test drilldown invariance! |
| **`ForEach ([Dim])` Context** | Analytic Model Exception Aggregation | Map `Average([Rev] ForEach ([Cust]))` to Analytic Model Exception Aggregation `AVG` over `Customer` |
| **Inline `Where (...)` Formulas** | Analytic Model Restricted Measure | Deterministic Restricted Measure in Analytic Model |
| **`NoFilter([Measure])`** | Datasphere / Analytic Model Constant Selection | Cannot be done with a simple Story filter alone; precompute unfiltered denominator in View or Constant Selection |
| **Running Sums (`RunningSum`, `Previous`)** | Datasphere SQL Window Function | Use `SUM(...) OVER (ORDER BY ...)` / `LAG(...)` in Datasphere SQL View rather than SAC table-only workarounds |
| **Cross-Tabs & Charts** | SAC Story Tables & Charts | Map dimensions/measures cleanly; check asymmetric cross-tab headers |
| **Sections & Breaks** | **SAC Redesign** | No repeating multi-block WebI Sections: replace with SAC Page/Story Filters, Trellis charts, or grouped Table rows |
| **Ranking (Top/Bottom N)** | SAC Story Ranking | Validate whether WebI ranking includes "Others" or resets per Section/Break |
| **Conditional Formatting (Alerters)** | SAC Story Thresholds | Validate static vs measure-comparison thresholds |
| **Drill-Down (Scope of Analysis)** | SAC Hierarchy Drill / Linked Analysis | Model Navigation Paths as Datasphere Hierarchies or Linked Analysis |
| **Scheduling, Bursting & Publications** | **Gap / Redesign** | High-volume personalized PDF/Excel bursting lacks 1:1 SAC parity: evaluate SAC Scheduling limits, BTP/APIs, or retained operational reporting |
| **Universe Data Security Profile** | Datasphere DAC | Translate row-level `WHERE` predicates & `@Variable('BOUSER')` to Datasphere DACs |

## Verify before relying on this
- Exact SAC Live Blending row limits, Excel/PDF export limits, and scheduling recipient caps in the customer's SAC tenant.
