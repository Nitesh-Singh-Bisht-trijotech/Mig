---
sources:
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
  - https://community.sap.com/t5/technology-blog-posts-by-sap/sap-datasphere-sap-bw-bridge-demystifying-the-remote-conversion/ba-p/13567584
  - https://community.sap.com/t5/technology-blog-posts-by-sap/sap-datasphere-sap-bw-bridge-overview-and-technical-deep-dive/ba-p/13494915
  - https://learning.sap.com/courses/sap-bw-4hana/positioning-sap-datasphere-and-sap-business-data-cloud_af94de09-fdf8-4e52-ae9a-93806208fe96
applies_to: SAP Datasphere, SAP BW bridge
last_reviewed: 2026-11-03
confidence: partially-verified
---

# BW bridge scope

## What it is
- Feature of SAP Datasphere offering ABAP-based data extraction and staging (BW/4HANA-style persistence with partitioning, monitoring and error handling) within Datasphere.
- The ABAP tenant where BW-style modeling happens is integrated through its own **BW bridge space**. Objects (e.g. aDSOs, InfoObjects) are exposed as **remote tables** in that space and shared to other spaces for further modeling.
- Modeling: Eclipse-based SAP BW Modeling Tools and ABAP Development Tools; administration through the BW bridge cockpit (Fiori/UI5). No SAP GUI for customers or partners.
- Software component, package and transport request are required to create or transfer objects (SAP Note 3130759).
- Intended primarily for **ODP-based** SAP sources (ODP_SAP, ODP_CDS, ODP_BW, ODP_SLT); non-ODP sources need manual re-implementation in Datasphere.
- In the BW bridge space you cannot create tables, graphical views, SQL views, ER models or data flows in the Data Builder; the space mainly exposes shared remote tables. Remote tables from BW bridge spaces can also feed a transformation flow when shared to another space (SAP community, 2024).

## Positioning in 2026 (SAP Learning)
- For a **public cloud** strategy without a BW 7.5/BW/4HANA PCE, BW bridge allows a tool-supported conversion that replaces the BW system, if the BW investment fits the BW bridge scope.
- Customers with existing BW investments who want to keep semantic definitions are pointed to the data product generator with BDC instead. SAP describes the choice as a data compliance and product strategy decision, and says leaving objects in BW avoids transition projects.

## Verify before relying on this

- BW bridge roadmap and 'no major feature updates' statement against the current SAP Datasphere roadmap.
- BW bridge space limitations (the technical overview blog is from 2022): confirm in SAP Help.
