---
sources:
  - https://architecture.learning.sap.com/docs/ref-arch/12d55f
  - https://architecture.learning.sap.com/docs/ref-arch/f5b6b597a6/5
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/using-sap-databricks-on-sap-bw-data
  - https://learning.sap.com/courses/introducing-the-open-data-ecosystem-for-sap-business-data-cloud/sharing-data
  - https://learning.sap.com/courses/transforming-sap-bw-with-sap-business-data-cloud/sharing-sap-bw-data-as-custom-data-product
applies_to: SAP Business Data Cloud, SAP Databricks
last_reviewed: 2026-11-03
confidence: verified
---

# SAP Databricks in BDC (SAP Learning and SAP Architecture Center)

- SAP Databricks is a **fully embedded OEM component** of Databricks within BDC, tailored to SAP; it is not the full Enterprise Databricks. It targets customers who do not run (or plan to run) Enterprise Databricks.
- Services named: Delta Lake, Unity Catalog (governance), notebooks, Apache Spark, MLflow.
- Data products visible in the BDC catalog can be shared into the embedded Unity Catalog with a single click; sharing uses the **Delta Sharing** protocol, with zero-copy bidirectional sharing.
- **Brownfield**: customers with an existing Enterprise Databricks can integrate it through **BDC Connect** (one-time setup to provision the service), with zero-copy bidirectional sharing of data products over Delta Sharing.
- Data products must be explicitly shared to Databricks via the BDC catalog. Both SAP data products from Foundation Services and custom data products from the Datasphere object store can be shared.
- Sharing a data product to SAP Databricks requires target system, workspace and a share name (lowercase only), per the SAP Learning exercise. In Databricks the shared product appears as a delta table in Unity Catalog under "Delta Share Received".
- To share results back: create a delta share containing the tables, publish the share as a data product using the SAP Business Data Cloud SDK with descriptive metadata (ORD and CSN files are referenced in SAP Learning), and it then appears in the BDC catalog; it can be installed in Datasphere and used for views and analytic models, and in SAC.
- Unity Catalog uses a three-level hierarchy: catalog, schema, table.

## Verify before relying on this

- SDK names, ORD/CSN requirements and catalog UI steps change between BDC releases.
