---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/lifting-sap-bw-to-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/data-product-generator-for-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/positioning-sap-datasphere-and-sap-business-data-cloud_af94de09-fdf8-4e52-ae9a-93806208fe96
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
applies_to: SAP BW 7.5, BW/4HANA, Datasphere
last_reviewed: 2026-11-03
confidence: partially-verified
---

# Route comparison

| Route | Main objective | Requires | Main limits |
|---|---|---|---|
| Preserve BW + integrate | Keep BW workloads, expose data | BW in BDC PCE (lift) and DPG release floors | Only supported InfoProviders; BW remains operated |
| Lift | Move BW/BW/4HANA as-is to the BDC private cloud component | BW 7.5 SPS 24+ or BW/4HANA (see releases), HANA DB | Scale up/down possible, scale-out not possible (SAP Learning); managed environment |
| Shift | Create data products from BW data | Lift done; DPG | Object store is for data product exposure, not cold storage |
| Innovate | Replace BW use cases with SAP-managed data products and Datasphere | Shift/hybrid in place | Not 1:1 feature parity; consumer migration |
| Native Datasphere | Rebuild selected workloads natively in Datasphere + SAC | Datasphere modeling skills, source connectivity | Redesign and validation effort |

> **Policy note:** SAP BW Bridge is excluded from candidate migration routes in this workspace (no major feature updates planned per SAP Learning, no query execution, and Greenfield Datasphere is preferred for public-cloud modernization).

## Statements to include when relevant
- After lifting, BW 7.5 mainstream maintenance is stated as extended to 2030 instead of 2027; BW/4HANA planned until 2040.
- BW services in BDC fall under the same cloud contract as BDC, not under RISE (SAP Learning).

## Verify before relying on this

- Commercial and maintenance statements against current SAP contract terms.
