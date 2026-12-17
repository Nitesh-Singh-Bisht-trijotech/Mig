---
name: bdc-architecture
description: Explains the architecture of SAP Business Data Cloud (BDC): Foundation Services, SAP Datasphere, SAP Databricks, SAP BW private cloud edition, SAP Analytics Cloud, BDC cockpit, intelligent applications (insight apps), data products, object store and BDC Connect, and which parts are optional. Use for any question on what BDC is, how components relate, or which BDC components a customer needs, even if the user only says 'Business Data Cloud', 'BDC' or 'the new SAP data platform'.
---

 # SAP Business Data Cloud Architecture

 ## Purpose
 Give an accurate component-level picture of BDC as the broader SAP-managed data and analytics offering.

 ## Workflow
 1. Read `references/components.md`.
 2. Identify which components the customer already has or plans to use; BDC components are chosen per customer.
 3. For a specific component, hand off: `datasphere-core`, `sap-databricks`, `sac-consumption`, `bdc-data-products`.

 ## References
 - `references/components.md`: component roles, optionality, object store, catalog, commercial notes quoted by SAP Learning.

 ## Output requirements
 - List components with one-line roles and note which ones the customer may skip.
 - Keep the picture conceptual; do not draw a mandatory linear pipeline.

## Guardrails

- BDC composition, naming and availability change often. State the date of the source (see `last_reviewed`) and tell the user to confirm against the current SAP Business Data Cloud documentation and their contract.
- Do not describe BDC as a database or a renamed BW. Do not imply every component is mandatory or every workload passes through every component.
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review`.
