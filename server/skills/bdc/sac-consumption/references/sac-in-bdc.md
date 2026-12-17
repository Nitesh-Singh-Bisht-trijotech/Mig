---
sources:
  - https://learning.sap.com/courses/introducing-sap-business-data-cloud/exploring-the-architecture-of-sap-business-data-cloud
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/using-sap-databricks-on-sap-bw-data
applies_to: SAP Analytics Cloud with BDC and Datasphere
last_reviewed: 2026-11-03
confidence: needs-review
---

# SAC in BDC

- SAC stories deliver the dashboards for out-of-the-box intelligent application scenarios; SAC also offers ad-hoc analysis, AI-driven chat/suggestions and planning functions.
- Datasphere analytic models are the intended top-level objects consumed by SAC and other analytic clients (SAP Learning, modeling concepts).
- SAP Datasphere analytic models are not supported in Analysis for Office (SAP Note 3297935).
- In SAP's BW-to-BDC mapping figure, a BW query corresponds to an SAC story, and a CompositeProvider corresponds to an analytic model and/or view.
- With BW bridge, reporting must be rebuilt in SAC directly on Datasphere; planning applications move to SAC.
- An SAP Databricks data product consumed in Datasphere can be modeled into an analytic model and used as an SAC story source (SAP Learning BW/Databricks exercise).

## Not yet captured
SAC live and import connections to BW and to Datasphere, licensing and feature limits: add from SAC Help.

## Verify before relying on this

- All SAC connectivity specifics (SAP Analytics Cloud Help).
