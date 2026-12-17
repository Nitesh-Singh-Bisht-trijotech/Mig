---
sources:
  - https://answers.sap.com/t5/technology-blogs-by-sap/new-version-of-sap-readiness-check-for-sap-bw-4hana-is-now-live/ba-p/13504387
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
  - https://community.sap.com/t5/technology-blog-posts-by-sap/sap-datasphere-sap-bw-bridge-demystifying-the-remote-conversion/ba-p/13567584
  - https://blogs.sap.com/2021/02/02/sap-bw-4hana-conversion-steps-to-consider/
applies_to: SAP BW/4HANA conversion and BW bridge transfer
last_reviewed: 2026-11-03
confidence: partially-verified
---

# Readiness checks and tools

## SAP Readiness Check for SAP BW/4HANA (SAP announcement)
- Covers: compatibility of BW objects (BW 7.30 or higher), readiness of connected source systems, compatibility of installed add-ons, compatibility of custom code.
- Links to simplification items; the overall list is SAP Note **2421930** (Simplification List for SAP BW/4HANA). Guidance on running the check: SAP Note **3061594**.
- Report `RC_BW_COLLECT_ANALYSIS_DATA` can target SAP Datasphere, BW bridge (SAP Learning).

## Conversion tooling named in SAP sources
- Transfer/conversion cockpit; transaction `RSB4HCONV` (execute scope transfer); `STC01` task lists (e.g. `SAP_BW4_TRANSFER_CLOUD_SHELL`); remote conversion cockpit `CNV_MBT_PCT` (remote conversion to BW bridge; shell conversion is controlled by task list `STC02`).
- Code scan tool for custom code: report `RS_B4HANA_LOG_DISPLAY`.
- SAP BW Note Analyzer: applies required SAP Notes. SAP Learning advises starting on the latest support package: a remote approach on an old SP can require hundreds of notes (400+ stated for BW 7.30 SP10).

## Process steps for BW/4HANA conversions (SAP blog outline)
System requirements, Maintenance Planner, pre-checks, custom code check, (system provisioning for remote/shell), the conversion itself, post-conversion tasks, go-live.

## Verify before relying on this

- Tool names and report names against the current SAP Notes before putting them in a runbook.
