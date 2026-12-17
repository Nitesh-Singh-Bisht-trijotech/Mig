---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/lifting-sap-bw-to-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/data-product-generator-for-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/positioning-sap-datasphere-and-sap-business-data-cloud_af94de09-fdf8-4e52-ae9a-93806208fe96
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: Illustrative archetype
last_reviewed: 2026-11-03
confidence: engineering-practice
---

# Case 01: BW 7.5 on HANA, standard flows, AI/ML on BW data (illustrative)

**Starting landscape (assumed)**: SAP BW 7.50 SPS 26 on SAP HANA; ODP-based S/4HANA sources; queries consumed in Analysis for Office and SAC; no plan to convert to BW/4HANA.
**Goal**: expose BW data to machine learning, reduce hosting effort, keep reports as is.

**Candidate routes**: Lift + Shift (fits); BW bridge (poor fit: queries and Analysis for Office reliance); native rebuild (too large for the goal).

**Recommended (conditional)**: Lift to BW 7.5 PCE, then Shift with the data product generator.

**Why it fits (SAP statements)**: SPS 24+ on HANA meets the lift prerequisites; BW 7.50 SP24+ meets the DPG floor; conversion to BW/4HANA is not required; BW keeps running existing use cases.

**Steps**
1. Intake gaps closed (exact SPS, add-ons such as SEM-BCS, volumes).
2. Plan the lift with SAP services or partners (RISE guided services); no conversion.
3. After the lift, open DPG via `RSDPS`; create subscriptions for selected InfoProviders; set Delta mode, projections and filters.
4. In Datasphere, find the local table (file) in the target space; define data products.
5. Share to SAP Databricks via the BDC catalog; build the ML scenario; publish results back if needed.
6. Validate (see `validation-cutover-rollback`).

**Risks**: only supported InfoProviders; object store is not cold storage; capacity-unit sizing; scale-out unavailable.
**Verify with SAP**: DPG release availability and SAP Note 3590400; SPS thresholds; subscription scheduling on 7.5.
