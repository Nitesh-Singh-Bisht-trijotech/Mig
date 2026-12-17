---
sources:
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
  - https://community.sap.com/t5/technology-blog-posts-by-sap/sap-datasphere-sap-bw-bridge-overview-and-technical-deep-dive/ba-p/13494915
applies_to: SAP Datasphere, SAP BW bridge
last_reviewed: 2026-11-03
confidence: partially-verified
---

# BW bridge limitations and manual areas

| Area | Statement (SAP Learning unless noted) |
|---|---|
| BW Queries | Not supported in BW bridge; can be transferred so they can be imported to Datasphere to generate artifacts; some query features unsupported in Datasphere |
| Open Hub Destinations | Not supported; use Datasphere export/transport capabilities; no migration tool |
| APD analysis processes | No migration tool; modernize with data flows |
| Non-ODP source systems | Flat file, DB Connect, UD Connect, HANA_* need manual re-implementation |
| Mixed modeling on external SAP HANA views | No tool support; XS Classic versus XSA/HANA Cloud difference |
| Planning | Move to SAP Analytics Cloud; add-ons not supported in BW bridge (technical overview, 2022) |
| Front-end access | No direct front-end access to BW bridge space; reporting goes through Datasphere |
| Feature parity | SAP states there is no 1:1 parity between BW and Datasphere |
| Analysis for Office | Datasphere analytic models not supported (SAP Note 3297935) |

Always cross-check the current restrictions note (SAP Note 3117800) and the simplification list (SAP Note 3154420).

## Verify before relying on this

- Every row against SAP Note 3117800 and the current Datasphere BW bridge Help.
