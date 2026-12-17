---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/lifting-sap-bw-to-sap-business-data-cloud
  - https://learning.sap.com/courses/introducing-sap-business-data-cloud/identifying-integration-possibilities-between-sap-bw-and-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/data-product-generator-for-sap-business-data-cloud
applies_to: SAP BW 7.5, BW/4HANA to BW private cloud edition in BDC
last_reviewed: 2026-11-03
confidence: verified
---

# Lift prerequisites and paths (SAP Learning)

## What lift means
Moving the existing BW or BW/4HANA on-premise deployment to the private cloud component of BDC (SAP-managed, as is). Existing objects and loading mechanisms continue.

## Prerequisites
- **BW version**: SAP BW NetWeaver 7.5 SPS 24 or higher; BW/4HANA 1.0, 2.0, 2021 or 2023 (lesson text). Lesson figure: BW/4HANA 1.0 and 2.0 upgrade to 2023; 2021 needs SPS 04+; update to the latest SPS (figure quotes SPS 31 for BW 7.5 and SPS 11 for BW/4HANA 2023 at time of writing).
- **Database**: must be SAP HANA. Non-HANA BW must first migrate to BW powered by SAP HANA.
- **Not required**: conversion to BW/4HANA.

## Paths toward BW/4HANA PCE (optional)
1. Lift BW 7.5 to BW 7.5 PCE, convert to BW/4HANA later.
2. In-place conversion on-premise first, then lift BW/4HANA to BW/4HANA PCE.
3. Shell or remote conversion directly to BW/4HANA PCE.
4. Greenfield or carve-out directly on BW/4HANA PCE.
Conversion tooling: readiness check, pre-check for custom code and BEx queries, BW/4HANA conversion cockpit; use SAP expert support.

## Benefits and facts stated
- BW 7.5 mainstream maintenance extended to 2030 (instead of 2027); BW/4HANA planned to 2040.
- SAP-managed environment; reduced hardware maintenance and TCO.
- Gradual shift of use cases to Datasphere; added BDC value (data products, intelligent applications, object store, SAP Databricks).
- BW services fall under the BDC cloud contract, not RISE. Capacity units allow resizing; scale up and down are possible, scale-out is not.
- SEM-BCS is available as an add-on in BW 7.5; S/4HANA Group Reporting can be used with BW/4HANA.
- Delivery: SAP Services or partners following SAP RISE guided services.

## Output rule
Show this as options with conditions. Do not present the lift as one fixed procedure.

## Verify before relying on this

- SPS thresholds and latest SPS numbers.
- Handling of BW/4HANA 1.0/2.0 (upgrade to 2023 or not).
- Contract/commercial points with the customer's SAP account team.
