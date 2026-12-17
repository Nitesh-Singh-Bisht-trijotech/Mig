---
sources:
  - https://learning.sap.com/courses/getting-started-building-an-on-premise-data-warehouse-using-sap-bw-4hana/describing-infoproviders_d2a8fc08-15d3-4a64-bf9b-02edf06e0398
  - https://learning.sap.com/courses/upgrading-your-sap-bw-skills-to-sap-bw-4hana/working-with-compositeproviders_ce27d3fa-a3bb-4c25-9f1f-743088d7627c
  - https://learning.sap.com/courses/upgrading-your-sap-bw-skills-to-sap-bw-4hana/working-with-the-open-ods-view_a46b5d49-d3cc-4c67-9daf-5ac8d7627c
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: SAP BW 7.5 on HANA, SAP BW/4HANA
last_reviewed: 2026-12-16
confidence: partially-verified
---

# InfoProviders and InfoObjects Encyclopedia

## 1. InfoObjects (Characteristics, Key Figures, Units, Currencies)
- **Technical definition & business purpose**: Reusable metadata building blocks defining master data (attributes, texts, hierarchies), transactional key figures (amounts, quantities, counters), and reference units/currencies.
- **Storage & runtime**: Characteristics store SIDs, master data tables (time-independent/time-dependent attributes), text tables, and hierarchy tables; Key Figures define data type, aggregation (`SUM`/`MIN`/`MAX`), exception aggregation, and unit/currency link.
- **Migration complexity**: Medium–High (especially compounded keys, time-dependent attributes/hierarchies, and shared global SIDs).
- **Datasphere alternatives**: Dimension views/Local Tables + Text entity + Hierarchy entity + Associations; no global SID engine—joins rely on business keys (composite keys for compounding).
- **Validation**: Distinct key counts, attribute completeness, time-slice (`DATETO`/`DATEFROM`) overlap checks, hierarchy parent-child integrity.

## 2. Standard, Write-Optimized, and Direct Update ADSOs
- **Technical definition**: Primary persistent InfoProvider in BW 7.5 on HANA and BW/4HANA; replaces classic DSOs and InfoCubes.
- **Storage & delta behavior**:
  - *Standard ADSO*: Inbound queue, Active Data table, and Change Log (generates after-image/before-image deltas for downstream DTPs; supports request activation and rollback).
  - *Write-Optimized / Staging ADSO*: Inbound table only (append-only, fast load, optional unique-record check; no change log).
  - *Direct Update ADSO*: Active Data table only (written via APIs/planning, no request management/change log).
  - *Data Mart ADSO*: Additive/cube-like behavior with Inbound + Active Data (union at query runtime, compression moves inbound to active).
- **Migration complexity**: Low (Staging/Direct) to High (Standard ADSO with complex change-log delta consumers or Non-Cumulative settings).
- **Datasphere alternatives**: Local Tables (or Local Tables File for object store) + Transformation Flows (for delta/UPSERT/history) + Inbound/Harmonization SQL or Graphical Views.
- **Unsupported/gaps**: No native BW request-ID rollback or automatic Change Log delta generation unless explicitly modeled via CDC/timestamps/hash diff.
- **Validation**: Active table row counts, key-figure sums by period/company code, two-cycle delta verification.

## 3. Classic DSOs and InfoCubes (BW 7.5 legacy objects)
- **Classic DSO (Standard, Write-Optimized, Direct Update)**: Predecessor to ADSO; classic 3-table (New/Active/Change Log) or single-table architecture; excluded from BW/4HANA and BW Bridge (SAP Note 2421930 / 3154420).
- **InfoCube**: Star-schema persistence (F-fact, E-fact compressed, dimension tables, SID links). Must be remodeled in Greenfield Datasphere as Fact Local Table/View + Dimension associations; compression semantics disappear.
- **Validation**: Reconcile against uncompressed + compressed totals (`F + E` fact sums).

## 4. CompositeProviders and MultiProviders
- **CompositeProvider**: Virtual modeling layer combining InfoProviders and HANA views via `UNION` and `INNER`/`LEFT OUTER JOIN`; supports field assignments, navigation attributes, and temporal joins. Recommended query layer in BW 7.5 on HANA / BW/4HANA.
- **MultiProvider**: Classic union-only virtual layer (excluded from BW/4HANA / BW Bridge; replaced by CompositeProvider).
- **Datasphere alternatives**: Graphical View or SQL View (handling UNION ALL + JOINs + pruning filters) feeding an Analytic Model.
- **Semantic caution**: MultiProvider pruning logic (`RRKMULTIPROVHINT` / constant pruning) and temporal joins must be translated explicitly into SQL `WHERE` / join predicates.

## 5. Open ODS Views and InfoSets
- **Open ODS View**: Virtual schema-on-read layer over external HANA tables/views, BW DataSources, or DB Connect without persistent BW tables; semantic roles Fact/Master Data/Text. Maps cleanly to Datasphere Remote Table + View (or Local Table if persisted).
- **InfoSet**: Classic BW join of InfoProviders/InfoObjects (often temporal joins); deprecated in BW/4HANA. Redesign as Datasphere SQL/Graphical Join View and validate join cardinality (1:N vs N:M fan-out).

## Verify before relying on this
- Exact ADSO modeling flags (e.g., Inventory/Non-Cumulative, Planning, Unique Data Records) in the source BW 7.5 repository.
- SAP Help Portal for current Datasphere Transformation Flow CDC and Analytic Model join limits.
