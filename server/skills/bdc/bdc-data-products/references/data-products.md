---
sources:
  - https://learning.sap.com/courses/introducing-sap-business-data-cloud/exploring-the-architecture-of-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/data-product-generator-for-sap-business-data-cloud
  - https://learning.sap.com/courses/introducing-sap-business-data-cloud/identifying-integration-possibilities-between-sap-bw-and-sap-business-data-cloud
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/using-sap-databricks-on-sap-bw-data
  - https://learning.sap.com/courses/transforming-sap-bw-with-sap-business-data-cloud/sharing-sap-bw-data-as-custom-data-product
applies_to: SAP Business Data Cloud
last_reviewed: 2026-11-03
confidence: partially-verified
---

# Data products in BDC

- **SAP-managed data products**: created in Foundation Services from SAP source application data (harmonized, transformed, enriched); they underpin intelligent applications.
- **Custom data products**: customer-created. BW can generate **BW-based custom data products** from InfoProviders (e.g. CompositeProviders, DataStore objects) via the Data Product Generator (see `shift-data-products`).
- Data products are activated in SAP Datasphere and stored in the Datasphere **object store**. They can be consumed in Datasphere (views, analytic models), SAC and shared to SAP Databricks via delta sharing, without further replication.
- Data products must be explicitly shared to SAP Databricks via the BDC catalog; SAP data products from Foundation Services and custom data products from the Datasphere object store can both be shared.
- The object store is **not** a cold-store alternative; its purpose is exposure and consumption of data products (SAP Learning, DPG lesson).
- Customers can create views combining BW-based data products (legacy scenarios) with SAP-managed data products (innovation scenarios).
- SAP Databricks can publish derived data back as data products visible in the BDC catalog (see `sap-databricks`).

## Verify before relying on this

- Catalog and marketplace behaviour and terminology; they evolve between BDC releases.
