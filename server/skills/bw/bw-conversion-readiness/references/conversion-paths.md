---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/lifting-sap-bw-to-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/data-product-generator-for-sap-business-data-cloud
  - https://blogs.sap.com/2021/02/02/sap-bw-4hana-conversion-steps-to-consider/
  - https://answers.sap.com/t5/technology-blogs-by-sap/new-version-of-sap-readiness-check-for-sap-bw-4hana-is-now-live/ba-p/13504387
applies_to: SAP BW 7.x to BW/4HANA
last_reviewed: 2026-11-03
confidence: partially-verified
---

# Conversion paths to BW/4HANA

| Path | What it is | Notes (source) |
|---|---|---|
| In-place conversion | Convert the existing system | Readiness Check announcement: BW 7.50 or higher on SAP HANA |
| Remote conversion | Transfer to a new BW/4HANA instance, with data | Readiness Check announcement: BW 7.30 or higher on any DB |
| Shell conversion | New BW/4HANA instance, metadata only, then reload data | Readiness Check announcement: BW 7.0 or higher on any DB |
| Greenfield / carve-out | New implementation | Mentioned by SAP Learning for starting directly on BW/4HANA PCE |

(Release floors are from an SAP Readiness Check announcement and can change; verify in SAP Note 3061594.)

## Relationship to the BDC lift (SAP Learning)
- Conversion to BW/4HANA is **not required** for BDC. Optional, and can happen before the lift, during the move, or at any point after lifting while BW NetWeaver is still supported.
- Options listed from BW 7.5 on-premise toward BW/4HANA PCE: lift 7.5 to 7.5 PCE then convert; in-place convert on-premise then lift; shell/remote conversion directly to BW/4HANA PCE; greenfield or carve-out directly on BW/4HANA PCE.
- Tools named for conversion: system readiness check, pre-check tool for custom code and BEx queries, BW/4HANA conversion cockpit.

## Verify before relying on this

- Release floors per path in SAP Note 3061594 and current conversion guide.
- Whether a given path is offered for the customer's target (on-premise BW/4HANA versus BW/4HANA PCE).
