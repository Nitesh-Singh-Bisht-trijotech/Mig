---
sources:
  - https://learning.sap.com/courses/implementing-a-data-warehouse-using-sap-bw-4hana/creating-transformations-and-data-transfer-processes_f772de2b-15ca-41ae-993d-da2e00e748b3
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: SAP BW/4HANA; BW bridge; Datasphere
last_reviewed: 2026-11-03
confidence: partially-verified
---

# Transformations and DTPs

## What SAP Learning states
- A **transformation** defines the logic that derives target field values from source fields; rules include direct assignment and further rule types.
- A **data transfer process (DTP)** is the BW/4HANA object that defines how and which data is transferred between persistent objects, according to a transformation and filters. At least one DTP is needed per flow; several can exist. DTPs support standard transfer, real-time data acquisition, and direct access.
- DTP settings include extraction mode (full/delta), package size, serial/background processing, and filters.

## Migration-relevant statements
- A custom-code scan tool (based on report `RS_B4HANA_LOG_DISPLAY`) is provided to detect custom code in transformations that needs adaptation for the BW bridge. See SAP Note 2462639 (interfaces and customer-specific ABAP development).
- In the BDC "innovate" step, SAP Learning lists translating BW transformations into **transformation flows** in SAP Datasphere as a high-level approach.
- DTP/Transformation to Transformation Flow appears in SAP's BW-to-BDC artifact mapping figure.

## Not covered here
- Detailed routine types (start/end/expert routines), AMDP specifics, error handling: **not yet captured from official sources**; do not invent. Read SAP Help for the exact release.

## Verify before relying on this

- Routine and AMDP behaviour per release in SAP Help Portal (BW/4HANA and BW 7.5 documentation).
