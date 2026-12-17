---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/lifting-sap-bw-to-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/data-product-generator-for-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
applies_to: All BW-to-BDC routes
last_reviewed: 2026-11-03
confidence: partially-verified
---

# Intake questionnaire

## Blocking facts (route cannot be chosen without them)
| Fact | Why it matters (source) |
|---|---|
| BW product family (BW 7.x, BW powered by HANA, BW/4HANA) | Different routes and conversion needs (SAP Learning) |
| Exact release and support package (e.g. 7.50 SP__, BW/4HANA 2021 SP__) | Lift floor 7.5 SPS 24; DPG floors: 7.50 SP24, 2021 SP4, 2023 SP0 (SAP Learning) |
| Database (HANA or any-DB) | Non-HANA must move to BW on HANA before the PCE lift (SAP Learning); otherwise target Native Datasphere directly from source systems |
| Strategic target: BW in BDC private cloud, Datasphere (public cloud), or both | Decides lift/shift (PCE) versus Native Datasphere modernization (BW Bridge is excluded) |
| Primary goal: expose data to AI/ML, reduce hosting, retire BW, convert to BW/4HANA | Different routes serve different goals |

## Landscape facts that change risk and effort
- Count of data flows, InfoProviders, queries; BW object inventory by type.
- Custom ABAP/AMDP in transformations; custom code volume.
- Source types: ODP-based SAP sources versus non-ODP (flat files, DB Connect, UD Connect, HANA source systems); non-SAP sources.
- Use of Open Hub destinations, APD analysis processes, mixed modeling on external HANA views, and custom exits (high-complexity redesign items for Native Datasphere).
- Front ends: BEx, Analysis for Office, BusinessObjects, SAC, third-party; planning content.
- Add-ons in use (e.g. SEM-BCS is mentioned for BW 7.5 in the PCE context).
- S/4HANA RISE/PCE context, existing Datasphere or Databricks, existing SAP BTP.
- Constraints: downtime windows, data volumes, compliance/data residency, budget/capacity units, timeline vs BW 7.5 maintenance.

## Question style
- Ask closed questions with options.
- Never ask for credentials, system access, or secrets.
