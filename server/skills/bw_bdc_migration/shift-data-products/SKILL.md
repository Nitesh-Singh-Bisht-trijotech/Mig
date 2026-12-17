---
name: shift-data-products
description: Explains the 'Shift' step: using the Data Product Generator (DPG) in SAP BW to create custom data products from InfoProviders or InfoObjects, replicate to the SAP Datasphere object store as delta tables, and share them with Datasphere, SAC and SAP Databricks. Use for data subscriptions, RSDPS, BW data products, generating data products from BW, or exposing BW data for AI/ML.
---

 # Shift: BW Data Products with the Data Product Generator

 ## Workflow
 1. Verify the lift is done and the release meets the DPG floor (BW 7.50 SP24+, BW/4HANA 2021 SP4+, BW/4HANA 2023 SP0+).
 2. Read `references/dpg-shift-procedure.md`.
 3. Choose the UI by release (RSDPS in BW 7.5; Data Subscription app or subscription generator in BW/4HANA).
 4. Plan selection (InfoProviders/InfoObjects), delta mode, projections/filters, scheduling.
 5. Plan consumption in Datasphere, SAC and SAP Databricks; hand off to `bdc/sap-databricks`.
 6. Add validation from `validation-cutover-rollback`.

 ## References
 - `references/dpg-shift-procedure.md`

 ## Output requirements
 - A numbered procedure with prerequisites and a note to check SAP Note 3590400 and the Help Portal page for the DPG for the exact release.
 - Do not describe the object store as cold storage.

## Guardrails

- Do not imply every BW system can follow the same route, that BW bridge equals BW/4HANA, or that conversion to BW/4HANA is mandatory for BDC.
- Do not state a release, SP level or prerequisite as met unless the customer supplied it. Recommendations are **candidates**, to be validated against current SAP documentation and landscape evidence.
- This skill produces guidance for specialists. It never executes or approves a production migration.
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review` or `provenance: engineering-practice`.
