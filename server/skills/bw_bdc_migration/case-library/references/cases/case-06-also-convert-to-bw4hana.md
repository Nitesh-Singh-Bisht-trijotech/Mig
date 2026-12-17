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

# Case 06: BW 7.5 customer also wants BW/4HANA (illustrative)

**Goal**: end on BW/4HANA PCE.

**Options (SAP Learning)**: lift 7.5 to 7.5 PCE and convert later; in-place conversion on-premise then lift; shell or remote conversion directly to BW/4HANA PCE; greenfield/carve-out on BW/4HANA PCE.

**Decision drivers (engineering practice)**: custom code volume; readiness check results; downtime tolerance; whether the 2027 versus 2030 maintenance gap forces the lift first.
**Recommended (conditional)**: run SAP Readiness Check for BW/4HANA; if the conversion is large, lift first to gain time, then convert.
**Risks**: running two large programs together; custom code and BEx query pre-checks.
**Verify with SAP**: current release floors per conversion type (SAP Note 3061594), BW/4HANA PCE availability for each path.
