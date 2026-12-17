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

# Case 02: BW 7.5 on a non-HANA database (illustrative)

**Starting landscape (assumed)**: SAP BW 7.5 on any-DB (non-HANA), mixed ODP and flat-file sources.
**Goal**: reach BDC and data products within two years.

**Key rule (SAP Learning)**: a BW system not on SAP HANA must first migrate to BW powered by SAP HANA before it can be lifted to the BDC private cloud edition.

**Candidate routes**
- A. Database migration to HANA, then Lift + Shift. Fits if BW features must be retained.
- B. Native Datasphere Rebuild for selected workloads directly from source systems, BW retired later (BW Bridge is excluded by policy).

**Recommended (conditional)**: A if existing BW queries/custom code must be retained; B if modernizing selectively into Greenfield Datasphere + SAC.
**Steps (A)**: plan DB migration to HANA; update to SPS 24+; then follow case 01.
**Risks**: DB migration is a separate project with its own downtime and testing; flat-file and custom ABAP logic require redesign in Route B.
**Verify with SAP**: DB migration route and tools for the customer's DB; lift floors; source connectivity for Route B.
