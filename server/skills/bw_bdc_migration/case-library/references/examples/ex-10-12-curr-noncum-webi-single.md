---
sources:
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: SAP BW 7.5 + BO WebI -> Datasphere + SAC
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Examples EX-10 to EX-12: Currency, Non-Cumulative KFs, and Single-DP WebI

## EX-10: BW Query with Currency Conversion
- **Source Behavior**: `ZQ_CO_GLOBAL` translates `0AMOUNT` from transaction/local currency (`0CURRENCY`) to user-selected target currency (`0P_CURR`, default `USD`) using BW translation type `Z_M_POST` (rate type `M`, dynamic translation date = `0PSTNG_DATE`).
- **Sample Metadata**: `{"tlogo":"QRY","name":"ZQ_CO_GLOBAL","curr_conv":{"type":"Z_M_POST","rate":"M","date":"0PSTNG_DATE","target_var":"0P_CURR"}}`.
- **Target Design**: Replicate `TCURR`, `TCURF`, `TCURV`, `TCURN`, `TCURX` via Replication Flow into Datasphere Space -> configure **Analytic Model Currency Conversion** on `AMOUNT` using `M` rate and `POSTING_DATE` + Variable `P_TARGET_CURR`.
- **Transformation Logic**: Apply `TCURX` decimal shift correction on inbound raw tables if replicating raw ERP tables (`BSEG`/`ACDOCA`) directly rather than BW-normalized decimals!
- **Limitations**: Missing exchange rate on weekend/holiday dates (BW `TCURR` inverted-date fallback vs Datasphere lookup settings) can cause `NULL` converted rows.
- **Validation Tests**: Reconcile `USD` and `EUR` translated totals including 0-decimal currencies (`JPY`, `KRW`) (`abs <= 0.05` rounding check).
- **Evidence**: `KB-05`, `KB-10` (`confidence: 0.80`, `best_practice`).

## EX-11: BW Query with Non-Cumulative Key Figures
- **Source Behavior**: Inventory InfoCube/ADSO `ZMM_INV_A01` tracks `0TOTALSTCK` via `0RECVALSTCK` (inflow) and `0ISSVALSTCK` (outflow) + Marker + Validity Table (`RSDV`), queried at arbitrary daily/monthly points in time.
- **Sample Metadata**: `{"tlogo":"ADSO","name":"ZMM_INV_A01","non_cumulative":[{"kf":"0TOTALSTCK","in":"0RECVALSTCK","out":"0ISSVALSTCK"}]}`.
- **Target Design**: **Redesign required** (no Datasphere non-cumulative marker engine): build **Daily/Monthly Inventory Snapshot Local Table** `LT_MM_INV_SNAPSHOT` populated by Transformation Flow (or SQL running sum `SUM(INFLOW - OUTFLOW) OVER (PARTITION BY PLANT, MATERIAL ORDER BY CALDAY)`).
- **Transformation Logic**: Seed initial opening balance from `2LIS_03_BX` / current snapshot, then roll forward daily movements (`2LIS_03_BF`), ensuring zero-movement days carry forward closing stock for reporting grains!
- **Limitations**: High storage volume if materialized at daily `(Material, Plant, StorageLoc)` grain for 5+ years—partition by month/year or aggregate historical periods to month-end snapshots.
- **Validation Tests**: Spot-check 20 active & zero-movement SKU-Plant pairs across month-ends and mid-month dates (`0.00` delta vs `RSRT`).
- **Evidence**: `KB-01`, `KB-05` (`confidence: 0.70`, `requires_redesign`).

## EX-12: WebI Report with a Single Data Provider
- **Source Behavior**: WebI `Sales_By_Region.wid` uses 1 Universe DP (`Sales.unx`) selecting `Region`, `Country`, `Fiscal Quarter`, `Gross Sales`, `Discount`, with prompt `Year` and report variable `Net_Sales = [Gross Sales] - [Discount]`.
- **Sample Metadata**: `{"object_id":"BO:WEBI:Sales_By_Region","dp_count":1,"unx":"Sales.unx","vars":["Net_Sales"]}`.
- **Target Design**: Harmonized Sales Fact View `V_SD_SALES` -> Analytic Model `AM_SD_SALES` (with Calculated Measure `Net_Sales` and Variable `P_YEAR`) -> SAC Optimized Story `ST_SD_SALES` (Live connection).
- **Transformation Logic**: Move `Net_Sales` from report-local WebI variable into Analytic Model so all future Stories reuse one governed definition.
- **Limitations**: None (clean Wave 1 candidate); verify Universe `BOUSER` security if any DSP exists.
- **Validation Tests**: Export WebI CSV vs SAC Table CSV for `FY 2025` & `FY 2026` (`0.00` delta).
- **Evidence**: `KB-06`, `KB-11` (`Low` complexity, `confidence: 0.90`).
