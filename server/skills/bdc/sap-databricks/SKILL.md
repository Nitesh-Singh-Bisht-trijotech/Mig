---
name: sap-databricks
description: Covers SAP Databricks inside SAP Business Data Cloud: embedded OEM Databricks, Delta Sharing of data products, Unity Catalog, sharing BW-based data products with Databricks, publishing results back as data products, and BDC Connect for existing enterprise Databricks. Use for AI/ML on SAP or BW data, Delta Sharing questions, or how Databricks fits BDC.
---

 # SAP Databricks in BDC

 ## Purpose
 Explain how SAP and BW data reach Databricks and how results come back, without implying data replication.

 ## Workflow
 1. Read `references/databricks-in-bdc.md`.
 2. For BW data, also read `bw_bdc_migration/shift-data-products`.
 3. Clarify greenfield (embedded SAP Databricks) versus brownfield (existing enterprise Databricks via BDC Connect).

 ## References
 - `references/databricks-in-bdc.md`

 ## Output requirements
 - State the sharing mechanism (Delta Sharing via the BDC catalog) and the prerequisites (data product exists in the object store).

## Guardrails

- BDC composition, naming and availability change often. State the date of the source (see `last_reviewed`) and tell the user to confirm against the current SAP Business Data Cloud documentation and their contract.
- Do not describe BDC as a database or a renamed BW. Do not imply every component is mandatory or every workload passes through every component.
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review`.
