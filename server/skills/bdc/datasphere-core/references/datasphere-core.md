---
sources:
  - https://learning.sap.com/courses/exploring-sap-datasphere/describing-the-role-of-sap-datasphere-in-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/positioning-sap-datasphere-and-sap-business-data-cloud_af94de09-fdf8-4e52-ae9a-93806208fe96
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/exploring-sap-datasphere-1/working-with-connections_d4d6a84e-e5a2-4bc7-aad9-f1c573319f91
applies_to: SAP Datasphere in SAP Business Data Cloud
last_reviewed: 2026-11-03
confidence: partially-verified
---

# Datasphere core

## Verified
- Datasphere was published in 2023 as the successor of SAP Data Warehouse Cloud, with a focus on non-SAP and cloud source integration (SAP Learning).
- In BDC it is the central data-modeling component: models (tables, views, analytic models) are used by intelligent applications; native integration capabilities (data flows, replication flows, remote tables, third-party connections) are used; it activates data products; its object store is built on HDLFS; it manages data governance.
- Datasphere centrally manages analytical roles and data access control (BDC architecture lesson). Data access controls provide row-level security (Data Builder object list).
- **Connections** define access to source systems. Different connection types support different features (remote tables, flows, etc.); the Help Portal has a matrix of features by connection type (SAP Learning, Working with Connections).
- **Spaces** are the logical containers in which objects are modeled and shared. The BW bridge has a dedicated, restricted BW bridge space (see `datasphere-bw-bridge`).
- Recommended layered warehouse approach (SAP Learning): inbound layer, harmonization layer, propagation layer, reporting layer. See `datasphere-modeling`.

## Not yet captured
Space sizing, user and role administration, transport/content management, and catalog details: add from SAP Help.

## Verify before relying on this

- Space, role and tenant administration details in SAP Datasphere Help (Administering SAP Datasphere).
