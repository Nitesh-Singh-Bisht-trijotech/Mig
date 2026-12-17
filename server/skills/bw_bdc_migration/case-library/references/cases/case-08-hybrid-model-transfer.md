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

# Case 08: BW/4HANA on-premise with Datasphere hybrid (illustrative)

**Pattern**: SAP Learning mentions importing BW/4HANA objects such as queries and dependencies into Datasphere via the BW/4HANA Model Transfer (semantic onboarding), creating Datasphere entities from BW semantics without extensive migration effort, and focusing new use cases on data products.
**Use when**: the customer keeps BW/4HANA on-premise but wants selected models in Datasphere.
**Not yet captured**: prerequisites and supported object scope for model transfer. Treat as needs-review.
**Verify with SAP**: model transfer documentation for the customer's BW/4HANA release and Datasphere tenant; whether hybrid is still recommended versus lift.
