---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-integration-options
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
applies_to: SAP BW/BW/4HANA to SAP Datasphere
last_reviewed: 2026-11-03
confidence: partially-verified
---

# BW to Datasphere mapping (SAP Learning, innovate lesson and BW bridge lesson)

| BW artifact | Datasphere artifact |
|---|---|
| BW Query | SAP Analytics Cloud story (consumption) on analytic models |
| CompositeProvider / MultiProvider | Analytic model and/or view |
| InfoObject, aDSO, InfoCube, DSO | Local tables (including local tables (file) in the object store) |
| Transformation, DTP | Transformation flow |
| DataSource, replication | Remote table or replication flow |
| Standard DataSources from SAP sources | SAP-managed data products (innovation step) |
| Open Hub destination | Datasphere native export / data transport capabilities (no tool) |
| APD analysis process | Data flow |
| Planning | SAP Analytics Cloud planning |

## High-level replacement approaches stated by SAP Learning
Replace CompositeProviders/queries with views and analytic models; re-route provisioning to S/4HANA RISE/PCE and Foundation Services; replace standard DataSources with SAP-managed data products; translate transformations into transformation flows; repoint local tables to S/4HANA data; load non-SAP data via replication flows into local tables (file).

## Cautions
- Many query features exist in the analytic model, others are roadmap items; there is no 1:1 parity.
- Reuse of BW-based custom data products by SAP-managed ones is the "innovate" direction, with eventual decommissioning of BW.

## Verify before relying on this

- Feature coverage of analytic models for each BW query feature in use.
