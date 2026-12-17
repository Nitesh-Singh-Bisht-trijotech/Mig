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

# Case 04: Public-cloud strategy, ODP-based staging BW (illustrative)

**Starting landscape (assumed)**: BW 7.5 on HANA, sources are S/4HANA and ECC via ODP; transformations mostly standard; reporting already in SAC; no planning; no Open Hub or APD.
**Goal**: stop operating BW and consolidate on SAP Datasphere (public cloud).

**Candidate routes**: Native Datasphere Rebuild (fits); BW in PCE (not aligned with public-cloud-only strategy). BW Bridge is excluded by migration policy.

**Recommended (conditional)**: Native Datasphere Rebuild (`native-datasphere-rebuild` + `bdc/datasphere-architecture-patterns`), using Replication Flows / Remote Tables from S/4HANA/ECC, Transformation Flows / SQL Views for harmonization, and Analytic Models + SAC for reporting.

**Steps**: inventory dependencies (`dependency-graph-wave-planning`), design Greenfield Datasphere layers (`bdc/datasphere-architecture-patterns`), map objects (`native-datasphere-rebuild`), convert transformations (`abap-sql-transformation-conversion`), and validate (`validation-cutover-rollback`).
**Risks**: Redesign and validation effort; no 1:1 object parity with BW; delta/cutover sequencing while retiring BW.
**Verify with SAP**: S/4HANA/ECC Replication Flow prerequisites and Datasphere tenant sizing; SAP Note 3117800 (confirming BW Bridge limitations if stakeholders ask why BW Bridge is excluded).
