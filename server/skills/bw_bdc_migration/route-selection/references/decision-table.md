---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/lifting-sap-bw-to-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/data-product-generator-for-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/positioning-sap-datasphere-and-sap-business-data-cloud_af94de09-fdf8-4e52-ae9a-93806208fe96
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
  - https://learning.sap.com/courses/introducing-sap-business-data-cloud/identifying-integration-possibilities-between-sap-bw-and-sap-business-data-cloud
applies_to: SAP BW 7.x / BW/4HANA to BDC and Datasphere
last_reviewed: 2026-11-03
confidence: partially-verified
---

# Decision table

Apply every row that matches. A route is a candidate only if no "blocker" row applies.

| # | Condition | Effect |
|---|---|---|
| 1 | BW on a non-HANA database | **Blocker for the PCE lift** until migrated to BW powered by SAP HANA; otherwise rebuild selected workloads natively in Datasphere from source systems |
| 2 | BW 7.5 below SPS 24 | Lift requires SPS 24 or higher; update first. DPG floor is also 7.50 SP24 |
| 3 | BW/4HANA 2021 below SP04 | Update to SP04+ (lift figure and DPG floor) |
| 4 | BW/4HANA 1.0 or 2.0 | SAP Learning's lift figure shows an upgrade to 2023; DPG floors list only 2021 SP4+ and 2023 SP0+. Treat as needs-verification and raise upgrade work |
| 5 | Goal: AI/ML on BW data, keep BW as is | Candidate: **Lift + Shift** (DPG) |
| 6 | Goal: cut hosting effort, keep all BW features unchanged | Candidate: **Lift** (BW PCE in BDC) |
| 7 | Strategy is public cloud only (Datasphere + SAC) | Candidate: **Native Datasphere Rebuild** (`native-datasphere-rebuild`, `bdc/datasphere-architecture-patterns`). **BW Bridge is excluded by migration policy** |
| 8 | Uses Open Hub, APD, non-ODP sources, mixed modeling on external HANA views, or heavy planning | Prefer **Lift + Shift**, or **Native Datasphere Rebuild** of selected parts with redesigned integration/logic |
| 9 | Relies on BW queries and front ends (BEx, AfO, BusinessObjects) | Prefer keeping BW (**Lift**) until consumers are migrated, or rebuild queries/WebI into Datasphere Analytic Models + SAC (`bw-query-to-sac`, `webi-to-sac-migration`) |
| 10 | Wants to retire BW over time | Lift, Shift, then Innovate — or phased **Native Datasphere Rebuild** by wave (`dependency-graph-wave-planning`): replace BW use cases with Datasphere and SAP-managed data products; decommission later |
| 11 | Wants BW/4HANA | Optional conversion; can precede, accompany or follow the lift. Run SAP Readiness Check for BW/4HANA first |
| 12 | Greenfield or little BW investment | **Native Datasphere Rebuild** / BDC (Greenfield Datasphere + SAC) |
| 13 | Release, SP, DB or strategy unknown | **No route**: go back to intake |

## Ranking heuristics (engineering practice, not SAP statements)
- Prefer the route with the fewest blocker conditions and the least manual re-implementation.
- Prefer reversible steps first (Lift, Shift) over irreversible ones (decommission).
- Do not select or propose SAP BW Bridge (`bw-bridge` is out of scope for this platform).

## Verify before relying on this

- Every release/SP threshold in rows 2 to 4 against SAP Learning and SAP Notes at the time of planning.
- Row 7: Datasphere tenant feature availability and source connectivity at planning date.
