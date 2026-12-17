---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/lifting-sap-bw-to-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/data-product-generator-for-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/positioning-sap-datasphere-and-sap-business-data-cloud_af94de09-fdf8-4e52-ae9a-93806208fe96
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: Illustrative archetype
last_reviewed: 2026-11-03
confidence: engineering-practice
---

# Case 07: Retire BW gradually (illustrative)

**Pattern**: Lift, Shift, Innovate.
1. **Lift** BW (or BW/4HANA) to the BDC private cloud edition.
2. **Shift**: generate custom data products from BW; combine with SAP-managed data products in Datasphere.
3. **Innovate**: replace BW use cases using SAP-managed data products and intelligent applications (queries to views/analytic models and SAC stories; transformations to transformation flows; standard DataSources to SAP-managed data products); move heavily customized models to Datasphere before end of maintenance; replace BW-based custom data products with SAP data products; decommission BW later.

**Gates**: parity validation per workload; decommission only after sign-off and retention decision.
**Risks**: no 1:1 feature parity; timeline versus maintenance dates.
**Verify with SAP**: availability of SAP-managed data products for the customer's sources.
