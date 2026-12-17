---
sources:
  - https://learning.sap.com/courses/upgrading-your-sap-bw-skills-to-sap-bw-4hana/working-with-odp-context-sap-extractors_c442fe8f-ec26-4def-bc41-7fb10dd53bf9
  - https://learning.sap.com/courses/implementing-a-data-warehouse-using-sap-bw-4hana/creating-transformations-and-data-transfer-processes_f772de2b-15ca-41ae-993d-da2e00e748b3
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-integration-options
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: SAP BW 7.5 on HANA, SAP BW/4HANA, SAP Datasphere
last_reviewed: 2026-12-16
confidence: partially-verified
---

# Data Acquisition, HANA Extensions, and Distribution (KB-01)

## 1. DataSources, Extractors, and InfoPackages vs ODP
- **Technical definition**: Source-system interface defining extract structure, delta capability (e.g., `ABR`, `ADD`, `AIE`, `AIM`, `CUBE`, timestamp/generic delta), and selection fields.
- **BW 7.5 reality**: Classic S-API DataSources often load via **InfoPackage -> PSA -> DTP**; **ODP (Operational Data Provisioning)** eliminates PSA by reading from ODQ (`ODQMON`) directly via DTP. Classic S-API/PSA is not supported in BW/4HANA or BW Bridge (SAP Notes 2232584, 2481315, 2421930).
- **Datasphere alternatives**:
  - *SAP ERP / S/4HANA*: Datasphere Replication Flow (using ODP-enabled extractors / CDS views where supported) or SAP-managed BDC Data Products.
  - *Non-SAP / DB / File*: Datasphere Replication Flows, Data Flows, or partner ETL into Local Tables.
- **Unsupported/gaps**: Custom S-API extractors not ODP-released (`ROOSATTR`) cannot be consumed via ODP without SAP Note 2232584 whitelisting or replacement by CDS views / table replication.
- **Validation**: Compare ODQ / PSA record counts, `RECORDMODE` / `ROCANCEL` delta images, and initial-load vs delta-cycle parity.

## 2. HANA Calculation Views (External / Mixed Scenarios)
- **Technical definition**: Native SAP HANA modeling artifacts consumed by BW CompositeProviders/Open ODS Views, or auto-generated *External SAP HANA Views* exported from BW ADSOs/Queries (`RS2HANA_VIEW`).
- **Migration complexity**: Medium–High (proprietary HANA CE functions, scripted calc views, input parameters, analytic privileges, or BW-generated HANA views tied to BW tables).
- **Datasphere alternatives**: Re-implement logic in Datasphere Graphical Views or SQL Views; External BW HANA views must be retired or replaced by Datasphere views/Analytic Models (not lifted 1:1 into Datasphere as `.hdbcalculationview` XML without conversion).
- **Validation**: Compare SQL output grain, null handling, currency conversion, and analytic privilege filters.

## 3. SQLScript and AMDP in BW 7.5 on HANA
- **Technical definition**: ABAP Managed Database Procedures (`AMDP`) executing SQLScript inside BW Transformations (`CL_*` implementing `IF_AMDP_MARKER_HDB`) for HANA pushdown, replacing row-by-row ABAP loops.
- **Migration complexity**: Medium (SQLScript logic is already set-based, making translation to Datasphere SQL Views or Transformation Flow SQL easier than procedural ABAP, EXCEPT when calling ABAP fallback methods or `RS*` BW APIs).
- **Datasphere alternatives**: Datasphere Transformation Flow (SQL script/SQL editor) or SQL View (`View` / `Table Function` patterns supported in Datasphere).
- **Unsupported/gaps**: Dynamic SQL, HANA-only proprietary built-ins not permitted in Datasphere SQL views, and BW-specific `MONITOR` / error-stack handling must be redesigned.

## 4. Open Hub Destinations and APDs (Analysis Process Designer)
- **Open Hub Destination**: Exports BW InfoProvider data to DB tables, flat files, or third-party tools. Not supported in BW Bridge; in Greenfield Datasphere, replace with Datasphere Replication/Export capabilities, BDC Data Products, or object-store sharing.
- **APD (`RSANWB`)**: Legacy visual data-mining/transformation pipeline writing to Direct Update DSOs, files, or CRM attributes; deprecated in BW/4HANA and unsupported in BW Bridge. Redesign as Datasphere Data Flows or Transformation Flows.

## 5. Planning Objects (BW-IP / BPC Embedded)
- **Technical definition**: Aggregation levels, planning functions (FOX), planning sequences, data slices, characteristic relationships on real-time InfoCubes / planning ADSOs.
- **Datasphere/SAC pattern**: Not supported in Datasphere native modeling or BW Bridge; SAP directs planning workloads to **SAP Analytics Cloud (SAC) Planning** as a separate migration workstream.

## Verify before relying on this
- Exact ODP release status of custom Z-extractors in source ECC/S/4HANA (`ROOSATTR` / Note 2232584).
- Current Datasphere Replication Flow / ODP deprecation or CDS migration guidance in SAP Help Portal.
