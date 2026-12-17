---
sources:
  - https://learning.sap.com/courses/implementing-a-data-warehouse-using-sap-bw-4hana/creating-transformations-and-data-transfer-processes_f772de2b-15ca-41ae-993d-da2e00e748b3
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: SAP BW 7.5 on HANA, SAP BW/4HANA
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# BW Transformation Rules, Routines, and AMDP Semantics (KB-04 Source)

> **Provenance**: `engineering-practice` (building on SAP Learning transformation concepts). Always verify exact ABAP/AMDP runtime behavior in the customer's BW 7.5 system (`RSTRAN` + `RS_B4HANA_LOG_DISPLAY`, SAP Note 2462639).

## 1. Standard Rule Types
- **Direct Assignment**: 1:1 field copy (with optional conversion exit / truncation check).
- **Constant**: Fixed literal value (`'EUR'`, `'001'`).
- **Formula (Formula Builder)**: Row-level BW formula expressions (`CONCATENATE`, `DATE_DIFF`, `FISCPER`, `IF/COND`, `SUBSTRING`). Generally convertible to SQL expressions after checking null/blank and date formatting rules.
- **Read Master Data / Read from DSO (Lookup)**: Standard configured lookup against InfoObject attributes (`P`/`Q` tables) or Active DSO table using key mapping. Converts cleanly to `LEFT OUTER JOIN` in Datasphere views or Transformation Flows (watch for time-dependent lookups using `DATETO >= key_date AND DATEFROM <= key_date`!).
- **No Transformation / Initial**: Target field left initial (`''` or `0`).

## 2. Custom Routine Types and Execution Context
- **Field (Characteristic/Key Figure) Routine**: Executes per record for a single target field (`RESULT`). Often small `CASE` or string/date logic—occasionally contains hidden `SELECT SINGLE` calls (anti-pattern that must be refactored into a `LEFT JOIN`).
- **Start Routine**: Executes once per data package *before* rule mapping on `SOURCE_PACKAGE`. Commonly used for record filtering (`DELETE SOURCE_PACKAGE WHERE ...`), pre-fetching lookup internal tables (`SELECT ... FOR ALL ENTRIES`), or deduplication (`SORT` + `DELETE ADJACENT DUPLICATES`).
- **End Routine**: Executes once per data package *after* rule mapping on `RESULT_PACKAGE`. Commonly enriches derived fields, splits/multiplies rows (`APPEND`), calculates running totals, or filters final records. **Watch out**: `RESULT_PACKAGE` modifications can alter key-grain uniqueness!
- **Expert Routine**: Replaces *all* rule-group mappings (`SOURCE_PACKAGE` -> `RESULT_PACKAGE`) in pure ABAP or AMDP. Highest conversion complexity; requires full logic deconstruction.
- **Customer Exits / ABAP Class Methods**: Calls to `ZCL_*` helper classes, BAdIs, or FM exits inside routines; must be scanned via `RS_B4HANA_LOG_DISPLAY` (Note 2462639).

## 3. AMDP / SQLScript Transformations (BW 7.5 on HANA)
- Implemented via `CL_*` classes with `IF_AMDP_MARKER_HDB` (`METHOD ... BY DATABASE PROCEDURE FOR HDB LANGUAGE SQLSCRIPT`).
- Already set-based SQLScript (`inTab` -> `outTab`), eliminating row-by-row ABAP loops.
- **Migration advantage**: Set-based SQLScript translates much more directly to Datasphere SQL Views / Transformation Flow SQL than procedural ABAP, provided HANA-specific functions or `errorTab` handling are adapted.

## 4. Critical Semantic Nuances to Capture
- **Currency & Unit Conversion**: Rule-level currency translation types (`RSCUR`) using `TCURR`/`TCURF`/`TCURV`/`TCURX` (decimal shift!) and dynamic exchange-rate date (posting date vs translation date).
- **Fiscal Period Logic**: `FISCPER` / `FISCYEAR` / `FISCVARNT` derivation via `T009` / `T009B` (`DATE_TO_PERIOD_CONVERT` FM). Needs explicit calendar/fiscal dimension table in Datasphere!
- **Delta, Duplicate, and Error Handling**:
  - `RECORDMODE` (`' '`, `'N'`, `'X'`, `'D'`, `'R'`) handling in Standard ADSO Change Logs vs DTP **Handle Duplicate Record Keys** (`UPDMODE`) and **Error Stack / DTP Error Handling**.
  - **Aggregation Behavior in Rule**: `SUM` vs `OVERWRITE` (`MOVE`) vs `MIN`/`MAX` when multiple source rows share the same target ADSO key!

## Verify before relying on this
- Whether the transformation uses multiple **Rule Groups** (e.g., splitting 1 source row into N target rows via parallel rule groups).
- Whether Semantic Groups are configured on the DTP (critical when Start/End routines assume all records for a document/key arrive in the same data package!).
