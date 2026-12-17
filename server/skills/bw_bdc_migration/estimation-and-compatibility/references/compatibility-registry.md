---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/lifting-sap-bw-to-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/data-product-generator-for-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
  - https://community.sap.com/t5/technology-blog-posts-by-sap/sap-datasphere-sap-bw-bridge-demystifying-the-remote-conversion/ba-p/13567584
applies_to: BW 7.5, BW/4HANA, Datasphere, SAC, BDC
last_reviewed: 2026-12-16
confidence: partially-verified
---

# SAP Version & Feature Compatibility Registry (KB-12)

> **Rule**: Never assume a capability is active in every customer tenant or SP level. Verify `last_verified` and confirm in SAP Help Portal / SAP for Me.

| Feature / Capability | Product & Version / SP Floor | Status | SAP Note / Reference | Verification Note |
|---|---|---|---|---|
| **BW 7.5 Lift to BDC (BW PCE) & Data Product Generator (`RSDPS`)** | BW 7.5 **SPS 24+** on **SAP HANA** | `supported` (with floor) | SAP Note 3590400; SAP Learning DPG/Lift | Below SPS 24 or non-HANA DB requires upgrade/DB migration first |
| **BW/4HANA 2021 DPG** | BW/4HANA 2021 **SP04+** | `supported` | SAP Learning DPG | SP02/03 must patch to SP04+ |
| **BW/4HANA 2023 DPG** | BW/4HANA 2023 **SP00+** | `supported` | SAP Learning DPG | Confirm latest SP notes in SAP for Me |
| **BW 7.5 Mainstream Maintenance** | BW 7.5 on-prem vs BDC PCE Lift | `lifecycle` | SAP Learning Lift lesson | On-prem ends 2027; extended to 2030 via BDC Lift (confirm contract!) |
| **Classic DSO / InfoCube / MultiProvider / PSA / S-API** | BW 7.5 (legacy) -> BW/4HANA & BW Bridge | `deprecated` / `unsupported` | SAP Notes 2421930, 3154420 | Must convert/redesign to ADSO/HCPR/ODP or Greenfield Datasphere |
| **BW Queries, Analysis Auths, Open Hub, APD in BW Bridge** | Datasphere BW Bridge | `unsupported` | SAP Note 3117800 | No SAP GUI; reporting moves to Datasphere + SAC |
| **Analysis for Office on Datasphere Analytic Models** | SAC / AfO + Datasphere | `unsupported` | SAP Note 3297935 | Not supported on Analytic Models; transition to SAC / Excel Add-in |
| **Datasphere Replication Flow + Transformation Flow** | SAP Datasphere | `supported` (preferred) | SAP Learning Integration | Preferred over legacy Data Flows |
| **Datasphere Analytic Model Parity with All BEx Features** | SAP Datasphere + SAC | `partial` (`roadmap_verify`) | SAP Learning Modeling / BW Bridge | No 1:1 parity (2-structure cells, non-cumulative marker, `I_STEP=2`) |
| **SAP Readiness Check for BW/4HANA** | BW 7.x / BW 7.5 | `supported` | SAP Note 3061594 | Run before route/complexity commitment |
| **Custom ABAP Interface Check (`RS_B4HANA_LOG_DISPLAY`)** | BW 7.x / BW 7.5 | `supported` | SAP Note 2462639 | Mandatory for ABAP routines/exits |

## Verify before relying on this
- Customer's exact BW 7.5 SPS, HANA DB version, Datasphere release wave, and SAC QRC release.
- Current SAP Datasphere Roadmap Explorer for Analytic Model, DAC, and Replication Flow enhancements since `2026-12-16`.
