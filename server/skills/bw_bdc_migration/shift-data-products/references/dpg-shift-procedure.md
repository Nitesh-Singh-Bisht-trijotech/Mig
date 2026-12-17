---
sources:
  - https://learning.sap.com/courses/sap-bw-4hana/data-product-generator-for-sap-business-data-cloud
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/lifting-sap-bw-to-sap-business-data-cloud
  - https://learning.sap.com/courses/introducing-sap-business-data-cloud/identifying-integration-possibilities-between-sap-bw-and-sap-business-data-cloud
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/using-sap-databricks-on-sap-bw-data
  - https://learning.sap.com/courses/transforming-sap-bw-with-sap-business-data-cloud/sharing-sap-bw-data-as-custom-data-product
applies_to: SAP BW 7.5 SP24+, BW/4HANA 2021 SP4+, 2023 SP0+ in BDC
last_reviewed: 2026-11-03
confidence: verified
---

# Shift procedure (SAP Learning, summarized)

## Concept
The data product generator creates **subscriptions** on BW data. The result is a **delta table in the SAP Datasphere object store**, visible as a **local table (file)** in the target space; a data product that consumes this table can then be defined in Datasphere. From there it can be consumed without further replication in SAC or SAP Databricks.

## Access points
- SAP BW 7.5: SAP GUI transaction `RSDPS`.
- SAP BW/4HANA: BW cockpit "Data Subscription" app; or the subscription generator in BW Modeling Tools.
- Related: SAP Note 3590400; SAP Help Portal page "Data Product Generator for SAP Business Data Cloud".

## Steps
1. Confirm prerequisites (lift done, release floor, Datasphere target space, object store).
2. Create a subscription for chosen InfoProviders or InfoObjects.
3. Set subscription settings: projection (exclude columns), execution mode (Delta ignores BW requests already replicated), selection filters (exclude rows).
4. Schedule; in BW/4HANA a subscription can run in a process chain.
5. In Datasphere find the local table (file) in the target space; use the Data Builder to build entities on top; define the data product.
6. Share with SAP Databricks via the BDC catalog if needed (see `bdc/sap-databricks`); combine BW-based and SAP-managed data products in views.

## Facts to state
- You can continue running existing BW data flows, InfoProviders and queries alongside.
- The object store enables consumption and exposure of BW data products; it is **not** a cold-store alternative.
- Benefit: BW data becomes available to ML/AI use cases through the open ecosystem.

## Verify before relying on this

- DPG UI names, transaction codes and release availability in SAP Note 3590400 and the Help Portal.
- Process-chain scheduling for BW 7.5 subscriptions (stated for BW/4HANA).
