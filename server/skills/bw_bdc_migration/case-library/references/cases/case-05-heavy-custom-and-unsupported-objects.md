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

# Case 05: Heavy custom code, Open Hub, APD, non-ODP sources (illustrative)

**Starting landscape (assumed)**: BW 7.5 on HANA with extensive ABAP routines, Open Hub destinations feeding downstream systems, APD processes, DB Connect and flat-file sources, mixed modeling on external HANA views.
**Goal**: modernize toward BDC without a large rewrite.

**Why BW bridge is a poor fit (SAP-stated)**: Open Hub destinations, APD, non-ODP sources and mixed modeling have no migration tool support and need manual re-implementation.

**Recommended (conditional)**: Lift to the BW PCE, Shift with DPG for the data needed in BDC, and rebuild selected workloads natively in Datasphere over time (APD to data flows; Open Hub replaced by Datasphere export capabilities).

**Risks**: long coexistence period; custom code review; consumer migration.
**Verify with SAP**: readiness check results; Datasphere equivalents for each export.
