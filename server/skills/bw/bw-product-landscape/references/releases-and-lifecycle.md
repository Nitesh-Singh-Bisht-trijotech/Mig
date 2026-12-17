---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/lifting-sap-bw-to-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/data-product-generator-for-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/positioning-sap-datasphere-and-sap-business-data-cloud_af94de09-fdf8-4e52-ae9a-93806208fe96
applies_to: SAP BW 7.5, SAP BW/4HANA 1.0/2.0/2021/2023
last_reviewed: 2026-11-03
confidence: partially-verified
---

# Releases and lifecycle

## Product matrix
| Product | Database | Main distinction |
|---|---|---|
| SAP BW (NetWeaver 7.x) | Any supported DB or SAP HANA | Classic BW object model (InfoCubes, classic DSOs, MultiProviders, VirtualProviders, etc.) |
| SAP BW powered by SAP HANA | SAP HANA | Still classic BW; HANA is only the database |
| SAP BW/4HANA | SAP HANA only | Redesigned modeling objects and scope; conversion required to get there from classic BW |

## Statements taken from SAP Learning (BDC context)
- BW releases accepted for the BDC private-cloud lift: SAP BW NetWeaver **7.5 SPS 24 or higher**, and SAP BW/4HANA **1.0, 2.0, 2021 or 2023** (as listed in the lesson text).
- The lesson's diagram additionally shows BW/4HANA 1.0 and 2.0 going through an upgrade to 2023, and BW/4HANA 2021 needing SPS 04 or higher. Treat the text list and the diagram together as "needs confirmation for 1.0/2.0".
- A BW system not on SAP HANA must first migrate to BW powered by SAP HANA.
- Mainstream maintenance for BW 7.5 is stated as 2027 on-premise, extended to 2030 once lifted into the BDC private cloud component. BW/4HANA maintenance is stated as planned until 2040. SAP Learning uses the words "planned" and "currently", so these dates can change.
- Data Product Generator (DPG) release floor: BW/4HANA 2023 SP0+, BW/4HANA 2021 SP4+, BW 7.50 SP24+.

## Rules for the agent
- Quote a maintenance date only with its source URL and the word "stated".
- Never infer a release is supported because a neighbouring release is.

## Verify before relying on this

- Current maintenance dates (SAP maintenance strategy documents / Product Availability Matrix).
- BW/4HANA 1.0 and 2.0 handling for the BDC lift (text versus diagram in the lesson).
- Latest SPS levels; the lesson's figure quotes SPS numbers that age quickly.
