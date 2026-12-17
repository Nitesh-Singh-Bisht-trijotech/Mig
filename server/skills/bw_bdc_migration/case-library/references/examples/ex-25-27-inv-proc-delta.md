---
sources:
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-integration-options
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: Greenfield Datasphere + SAC Supply Chain & Delta Engineering
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Examples EX-25 to EX-27: Inventory Movement, Procurement, and Delta Load Conversion

## EX-25: Inventory Movement Reporting
- **Source Behavior**: Classic BW Logistics Inventory pattern (`2LIS_03_BX` stock init + `2LIS_03_BF` material movements + `2LIS_03_UM` revaluations) feeding non-cumulative InfoCube/ADSO `ZMM_INV` with `0TOTALSTCK` & `0VALSTCKVAL`.
- **Sample Metadata**: `{"domain":"Inventory","extractors":["2LIS_03_BX","2LIS_03_BF","2LIS_03_UM"],"non_cum":true}`.
- **Target Design**: Replicate `MARD`/`MBEW`/`MATDOC` (or `2LIS_03_*` ODP / BDC Supply Chain Data Product) -> Transformation Flow building **Daily/Monthly Inventory Balance Snapshot Local Table** `LT_MM_STOCK_SNAP` + Movements Fact `LT_MM_MOVEMENTS` -> Analytic Model (`LAST` over `CALDAY` for Stock; `SUM` for Movements) -> SAC Inventory Story.
- **Transformation Logic**: Replace BW validity-table marker compression with explicit snapshot accumulation (`Opening + Receipts - Issues`) and zero-fill closed-day balances at monthly grain.
- **Limitations**: High storage at daily `(Material, Plant, Batch, SLoc)` grain; retain daily snapshots for rolling 90 days and month-end snapshots for 5+ years.
- **Validation Tests**: Reconcile `MB5B`/`MB52` & BW `ZMM_INV` stock qty and stock value across 15 Plants & 50 Materials at past month-ends (`0.00` delta).
- **Evidence**: `KB-01`, `KB-07` (`confidence: 0.70`, `requires_redesign`).

## EX-26: Procurement Reporting (PO / GR / IR)
- **Source Behavior**: BW `2LIS_02_ITM` + `2LIS_02_SCL` + `2LIS_06_INV` staged into 3 ADSOs and joined in CompositeProvider `ZMM_PUR_CP01` with End Routine computing `Open_PO_Qty = Ordered - Delivered` and `Invoice_Price_Variance`.
- **Sample Metadata**: `{"domain":"Procurement","keys":["EBELN","EBELP"],"metrics":["PO_AMT","GR_AMT","IR_AMT","OPEN_PO_QTY"]}`.
- **Target Design**: Replication Flow (`EKKO`, `EKPO`, `EKBE` or ODP extractors) -> Harmonized PO-Item Fact `LT_MM_PO_ITEM` (aggregating `EKBE` Goods Receipts `VGABE='1'` & Invoices `VGABE='2'` separately to `(EBELN, EBELP)` grain BEFORE joining `EKPO`!) -> Analytic Model `AM_MM_PROCUREMENT` -> SAC Story.
- **Transformation Logic**: Aggregating `EKBE` history by `(EBELN, EBELP, VGABE)` before joining `EKPO` eliminates PO-value duplication when 1 PO item has 10 partial goods receipts!
- **Limitations**: Deleted PO items (`LOEKZ='L'`) and return indicators (`SHKZG='H'`) must invert sign identically to BW extractor logic.
- **Validation Tests**: Reconcile `PO_AMT`, `GR_AMT`, `IR_AMT`, and `OPEN_PO_QTY` against `ME2N`/BW Query (`0.00` delta).
- **Evidence**: `KB-07`, `KB-04` (`confidence: 0.85`, `best_practice`).

## EX-27: Delta Load Conversion (DTP + Change Log -> Datasphere CDC)
- **Source Behavior**: BW Standard ADSO `ZCO_OM_A01` receives ODP delta via DTP (`ABR` after/before images), activates to Active Table, and feeds downstream ADSO `ZCO_OM_A02` via Change Log delta DTP (`RECORDMODE` `N`, ` `, `X`, `D`).
- **Sample Metadata**: `{"source_dtp":"DTP_CO_01","delta_mode":"ODP_ABR","changelog":true,"downstream":"ZCO_OM_A02"}`.
- **Target Design**: Replication Flow (ODP `Initial + Delta` into Inbound `LT_RAW_CO` with `__operation` CDC flag) -> Transformation Flow (`Delta Capture` enabled on `LT_RAW_CO` -> `UPSERT/DELETE` into Harmonized `LT_CO_OM`) -> downstream Views/TFs consume `LT_CO_OM` delta cleanly.
- **Transformation Logic**: Map `RECORDMODE IN ('D','R')` / `__operation = 'D'` to target `DELETE`; apply `UPSERT` on full semantic primary key; ensure additive `ADD` extractors are aggregated or converted to after-image before `UPSERT`!
- **Limitations**: Additive delta (`ADD`) sources CANNOT use naive `UPSERT` (overwrite) without summing prior state—verify extractor delta type (`ROOSOURCE-DELTA`) first!
- **Validation Tests**: Insert + Modify + Delete test records in source QA -> run 2 delta cycles -> verify target row counts, deleted keys gone, and modified sums exact (`0.00`).
- **Evidence**: `KB-03-DTP`, `KB-04` (`confidence: 0.80`, `best_practice`).
