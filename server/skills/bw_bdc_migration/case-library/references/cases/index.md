---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/lifting-sap-bw-to-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/data-product-generator-for-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/positioning-sap-datasphere-and-sap-business-data-cloud_af94de09-fdf8-4e52-ae9a-93806208fe96
applies_to: Illustrative
last_reviewed: 2026-11-03
confidence: engineering-practice
---

# Case index (illustrative archetypes)

| # | Archetype | Likely route |
|---|---|---|
| 01 | BW 7.5 on HANA, standard flows, wants AI/ML on BW data | Lift + Shift |
| 02 | BW 7.5 on a non-HANA database | DB migration, then Lift + Shift (or Native Datasphere) |
| 03 | BW/4HANA below the release or SP floor | Update/upgrade, then Lift + Shift |
| 04 | Public-cloud strategy, ODP-based staging BW | Native Datasphere Rebuild (BW Bridge excluded) |
| 05 | Heavy custom code, Open Hub, APD, non-ODP sources | Keep in BW PCE; selective native rebuild |
| 06 | Wants BW/4HANA as well | Conversion sequencing with the lift |
| 07 | Retire BW gradually | Lift, Shift, Innovate, decommission gate |
| 08 | BW/4HANA on-premise hybrid with Datasphere | Model transfer / hybrid (verify) |
| 09 | Incomplete information | Intake only, no route |
