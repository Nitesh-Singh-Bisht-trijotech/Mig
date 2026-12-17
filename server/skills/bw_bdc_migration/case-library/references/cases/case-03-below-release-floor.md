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

# Case 03: BW/4HANA below the release or support-package floor (illustrative)

**Variants**
- BW/4HANA 2021 SP02: DPG floor is SP04 and the lift figure asks for SPS 04+. Update the support package first.
- BW/4HANA 1.0 or 2.0: lesson text lists them for the lift, but the figure shows an upgrade to 2023 and the DPG floors list only 2021 SP4+ and 2023 SP0+. Treat as an upgrade candidate and verify.

**Recommended (conditional)**: upgrade/update first, then Lift + Shift.
**Steps**: Maintenance Planner and conversion/upgrade prerequisites per SAP; update; run regression; proceed with `lift-bw-private-cloud`.
**Risks**: upgrade effort for custom code; timeline.
**Verify with SAP**: current lift and DPG release matrix; upgrade path 1.0/2.0 to 2023.
