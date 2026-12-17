---
sources:
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: Greenfield Datasphere + SAC Domain Architectures
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Examples EX-22 to EX-24: Finance P&L, Balance Sheet, and Sales Dashboards

## EX-22: Finance P&L Dashboard
- **Source Behavior**: BW Query `ZQ_FIN_PNL` on `0FIGL_V10`/ADSO `ZFI_GL_A01` with Financial Statement Version (FSV) hierarchy, debit/credit sign flip on Revenue nodes, YTD vs PYTD, Actual vs Budget, and Group Currency (`USD`) conversion.
- **Sample Metadata**: `{"domain":"Finance_PnL","fsv_hier":"Z_FSV_PL","currencies":["LC","GC"],"measures":["ACT_YTD","PY_YTD","BUD_YTD"]}`.
- **Target Design**: Replication Flow (`ACDOCA` / `FAGLFLEXT` or BDC Finance Data Product) -> Harmonization Fact `LT_FI_GL_BAL` + `H_GL_FSV` Hierarchy (with sign-inversion attribute or signed amount view) -> Analytic Model `AM_FIN_PNL` (Restricted Measures `ACT`, `BUD` + Currency Conv) -> SAC Executive P&L Story.
- **Transformation Logic**: Apply FSV +/- sign rules cleanly in Datasphere SQL/Analytic Model; validate special periods `013..016` inclusion in `YTD`.
- **Limitations**: Asymmetric P&L rows (mixing KPI % rows like `Gross Margin %` inside GL hierarchy rows) require SAC Table calculated rows/structures or separate KPI blocks.
- **Validation Tests**: Reconcile Net Revenue, Gross Margin, EBITDA, and Net Income for closed & open periods against SAP ECC/S4 `F.01` & BW `ZQ_FIN_PNL` (`0.00` delta).
- **Evidence**: `KB-07`, `KB-05`, `KB-10` (`confidence: 0.80`, `best_practice`).

## EX-23: Balance Sheet Reporting
- **Source Behavior**: BW `0FIGL_C10` / VirtualProvider computes **Cumulative Balance** (`0BALANCE`) from `0FISCPER = 000` carry-forward + period movements (`0DEBIT - 0CREDIT`), evaluated at selected closing period using FSV Balance Sheet hierarchy.
- **Sample Metadata**: `{"domain":"Finance_BS","carry_forward_period":"000","closing_fx":"M_EOM"}`.
- **Target Design**: Materialize **Periodic Ending-Balance Snapshot Fact** `LT_FI_BS_SNAPSHOT` via Transformation Flow (`SUM(MOVEMENT) OVER (PARTITION BY BUKRS, RACCT, GJAHR ORDER BY FISCPER)` including period `000` carry-forward!) -> Analytic Model `AM_FIN_BS` (`LAST` exception agg over `FISCPER`, closing-rate currency conversion) -> SAC Story.
- **Transformation Logic**: Never sum monthly Balance Sheet ending balances across multiple periods (`SUM` across Q1 months triples Assets!)—use **Exception Aggregation `LAST` over `FISCPER`**!
- **Limitations**: Retracting/restating closed historical fiscal years requires full-year snapshot recomputation in Transformation Flow.
- **Validation Tests**: Check Assets == Liabilities + Equity (`balance = 0.00`) for every Company Code and Period P01..P12; test `LAST` agg at Quarter & Year rollup!
- **Evidence**: `KB-07`, `KB-05` (`confidence: 0.75`, `requires_redesign`).

## EX-24: Sales Performance Dashboard
- **Source Behavior**: CompositeProvider joins Sales Order (`ZSD_ORD_A01`), Billing (`ZSD_BIL_A01`), and Customer Master (`0CUSTOMER` w/ Sales Area `0CUST_SALES` hierarchy), feeding BW Query + WebI Exec Dashboard (Top 10 Customers, YoY Growth %, Ship-To vs Sold-To Country).
- **Sample Metadata**: `{"domain":"Sales","sources":["2LIS_11_VAITM","2LIS_13_VDITM","0CUST_SALES"],"role_playing":["Sold_To","Ship_To"]}`.
- **Target Design**: Domain Space `SP_SALES` -> Conformed `DIM_CUSTOMER` (associated twice as `Sold_To` and `Ship_To` role-playing associations!) + `V_SD_BILLING_FACT` -> Analytic Model `AM_SD_PERF` (YoY variance measures + Currency Conv) -> SAC Sales Story with Geo Map & Linked Analysis.
- **Transformation Logic**: Keep Order Backlog and Billing Revenue in separate grain-safe Fact Views or `UNION ALL` with explicit doc-type discriminator to avoid 1:N order-to-partial-invoice inflation.
- **Limitations**: Time-dependent `0CUST_SALES` Sales Rep assignments require key-date/transaction-date temporal join if historical attribution must not shift retroactively.
- **Validation Tests**: Reconcile Gross Billing, Net Revenue, Order Backlog, and Sold-To vs Ship-To Country splits (`0.00` delta).
- **Evidence**: `KB-07`, `KB-06` (`confidence: 0.85`, `best_practice`).
