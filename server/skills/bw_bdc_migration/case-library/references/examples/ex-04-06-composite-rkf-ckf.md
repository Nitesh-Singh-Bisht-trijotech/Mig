---
sources:
  - https://learning.sap.com/courses/upgrading-your-sap-bw-skills-to-sap-bw-4hana/working-with-compositeproviders_ce27d3fa-a3bb-4c25-9f1f-743088d7627c
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
applies_to: SAP BW 7.5 on HANA -> Datasphere + SAC
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Examples EX-04 to EX-06: CompositeProvider Unions, RKFs, and CKFs

## EX-04: CompositeProvider with Unions
- **Source Behavior**: `ZFI_ACT_PLAN_CP01` unions Actuals ADSO `ZFI_ACT_A01` (`0VTYPE='010'`) and Plan ADSO `ZFI_PLN_A01` (`0VTYPE='020'`), mapping shared `0COMP_CODE, 0GL_ACCOUNT, 0FISCPER` and leaving Plan-only `0VERSION` initial in Actuals.
- **Sample Metadata**: `{"tlogo":"HCPR","name":"ZFI_ACT_PLAN_CP01","op":"UNION","part_providers":["ZFI_ACT_A01","ZFI_PLN_A01"],"constants":{"ZFI_ACT_A01":{"0VTYPE":"010"}}}`.
- **Target Design**: SQL/Graphical Union View `V_FI_ACT_PLAN` (`UNION ALL` with explicit literal `'010'` / `'020'` for `VTYPE` and `NULL`/blank `'#'` alignment for `VERSION`) -> Analytic Model `AM_FI_ACT_PLAN`.
- **Transformation Logic**: Standardize data types (`DECIMAL(17,2)`), align column order, and enforce `VTYPE` partition filter pushdown for pruning.
- **Limitations**: Verify BW `0INFOPROV` constant pruning if queries restrict on `0INFOPROV`—add a synthetic `SOURCE_PROVIDER` column in the `UNION ALL`.
- **Validation Tests**: Reconcile Actuals (`VTYPE='010'`) and Plan (`VTYPE='020'`) totals separately against source ADSOs (`exact 0.00`).
- **Evidence**: `KB-03-HCPR` (`confidence: 0.90`, `best_practice`).

## EX-05: BW Query with Restricted Key Figures (RKFs)
- **Source Behavior**: Query `ZQ_FIN_YTD` defines `RKF_ACT_YTD` (`0AMOUNT` restricted to `0VTYPE='010'` and `0FISCPER` in `001..P`) and `RKF_PLN_YTD` (`0VTYPE='020'`, `0VERSION='000'`).
- **Sample Metadata**: `{"tlogo":"QRY","name":"ZQ_FIN_YTD","rkfs":[{"id":"RKF_ACT_YTD","kf":"0AMOUNT","filters":{"0VTYPE":"010","0FISCPER":"<=&P&"}}]}`.
- **Target Design**: Datasphere Analytic Model `AM_FI_ACT_PLAN` **Restricted Measures** `M_ACT_YTD`, `M_PLN_YTD` consumed by SAC Story `ST_FIN_YTD`.
- **Transformation Logic**: Define `M_ACT_YTD` via Analytic Model Restricted Measure (`VTYPE = '010'`); for dynamic `<= &P&` YTD logic, pair with Fiscal Period variable/filter in Analytic Model or calendar YTD flag.
- **Limitations**: Complex BW RKF exclude ranges (`NOT BETWEEN`) or multi-variable expressions require verification in current Analytic Model UI.
- **Validation Tests**: Run `RSRT` vs SAC Story across P03, P06, and P12 for `COMP_CODE` 1000 & 2000 (`0.00` delta).
- **Evidence**: `KB-05`, `KB-03-QRY` (`confidence: 0.85`, `best_practice`).

## EX-06: BW Query with Calculated Key Figures (CKFs)
- **Source Behavior**: Query `ZQ_SD_PROFIT` defines `CKF_UNIT_REV = Net_Val / Qty` (**Calculate Before Aggregation** = `OFF` -> post-agg weighted average) and `CKF_STD_COST = Std_Price * Qty` (**Calculate Before Aggregation** = `ON` -> row-level product then `SUM`).
- **Sample Metadata**: `{"tlogo":"QRY","name":"ZQ_SD_PROFIT","ckfs":[{"id":"CKF_UNIT_REV","calc_before_agg":false},{"id":"CKF_STD_COST","calc_before_agg":true}]}`.
- **Target Design**: Compute `STD_COST = STD_PRICE * QTY` inside Datasphere Fact View `V_SD_PROFIT` (pre-aggregation!), then sum `STD_COST` and define `UNIT_REV = NET_VAL / NULLIF(QTY, 0)` as Analytic Model Calculated Measure (post-aggregation!).
- **Transformation Logic**: Never compute `STD_PRICE * QTY` in Analytic Model Calculated Measure on summed prices and summed quantities—that corrupts totals!
- **Limitations**: Verify BW `NODIM()` / `NOERR()` unit-stripping behavior and division-by-zero (`NULLIF`) handling.
- **Validation Tests**: Compare both CKFs at **Line Grain**, **Material Group Subtotal**, and **Grand Total** in `RSRT` vs SAC (`abs <= 0.01`).
- **Evidence**: `KB-05` (`confidence: 0.90`, `best_practice`).
