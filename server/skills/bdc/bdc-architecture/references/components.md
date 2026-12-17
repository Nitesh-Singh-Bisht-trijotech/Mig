---
sources:
  - https://learning.sap.com/courses/introducing-sap-business-data-cloud/exploring-the-architecture-of-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/positioning-sap-datasphere-and-sap-business-data-cloud_af94de09-fdf8-4e52-ae9a-93806208fe96
  - https://learning.sap.com/courses/exploring-sap-datasphere/describing-the-role-of-sap-datasphere-in-sap-business-data-cloud
  - https://architecture.learning.sap.com/docs/ref-arch/12d55f
applies_to: SAP Business Data Cloud (as described in SAP Learning, 2026)
last_reviewed: 2026-11-03
confidence: verified
---

# BDC components (SAP Learning, architecture lesson and positioning lesson)

| Component | Role as stated by SAP |
|---|---|
| Foundation Services | Capture data from SAP source applications, harmonize with other business data, transform and enrich it into data products |
| SAP Datasphere | Core of BDC for models on top of data products; custom models; analytical roles and data access control; integration of SAP and non-SAP data; activation of data products |
| SAP Databricks | Embedded OEM Databricks for data engineering, AI and machine learning on shared data products |
| SAP BW (BW/4HANA) private cloud edition | Customers running BW can include it in BDC and generate data products from BW data |
| SAP Analytics Cloud | Dashboards (stories) for out-of-the-box scenarios with intelligent applications; ad-hoc analysis; planning |
| SAP BDC cockpit | Find and install intelligent applications and data products; share data products with SAP Databricks; configure the landscape |
| Intelligent applications (insight apps) | SAP-managed, installable apps built from data products, data models and SAC content |

## Other statements
- BDC is described as a fully managed SaaS platform built on SAP Business Technology Platform, combining SAP HANA Cloud, SAP Datasphere, BW/BW/4HANA PCE, SAP Databricks, and SAC. SAP Learning's diagram also lists SAP Snowflake and **BDC Connect**; verify current status of anything beyond the first set.
- **Optional components**: a customer need not use all services (examples given: Datasphere + SAC + SAP Databricks; Datasphere + SAC + BW/4HANA PCE; SAC only). Capacity units can be allocated flexibly across services.
- Technically possible to exclude Datasphere, but SAP Learning says it makes little sense because Datasphere is needed to install and use SAP-delivered intelligent applications and to model across SAP and non-SAP data.
- The Datasphere **object store** is built on SAP HANA Data Lake Files (HDLFS). Data products activated in Datasphere live there; they can be shared with SAP Databricks via delta sharing without re-replication.
- SAP Datasphere remains SAP's enterprise data fabric for public-cloud deployment and is the central modeling component in BDC.

## Verify before relying on this

- Current component list, naming (e.g. SAP Snowflake, BDC Connect) and licensing against sap.com/products/data-cloud and the latest SAP Learning journey 'Introducing SAP Business Data Cloud'.
