---
sources:
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: SAP BusinessObjects WebI -> Datasphere + SAC
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Examples EX-13 to EX-15: WebI Multi-DP, Merged Dimensions, and Contexts

## EX-13: WebI Report with Multiple Data Providers
- **Source Behavior**: WebI `Budget_vs_Actual_Exec` runs `DP1` (Actuals from SAP BW/ERP Universe) and `DP2` (Department Targets from SQL Server/Excel Universe), displaying side-by-side KPIs and variance `%`.
- **Sample Metadata**: `{"object_id":"BO:WEBI:Budget_vs_Actual_Exec","dps":[{"id":"DP1","src":"ERP"},{"id":"DP2","src":"SQL_Targets"}]}`.
- **Target Design**: Ingest both sources into Datasphere (`Replication Flow` for ERP + `Replication/Data Flow` for SQL/File) -> `V_ACTUAL_BUDGET_UNION` (`UNION ALL` on shared keys `COST_CENTER, FISCPER`) -> Analytic Model `AM_FIN_BUDGET_ACT` -> SAC Story.
- **Transformation Logic**: Prefer Datasphere server-side union over SAC client-side model blending for performance, governance, and multi-period scaling.
- **Limitations**: Confirm master-data key alignment (e.g., 10-char padded `0COSTCENTER` in ERP vs unpadded string in SQL targets!).
- **Validation Tests**: Reconcile Actuals, Target, and Variance `((Act - Bud)/Bud)` per Cost Center (`abs <= 0.01%`).
- **Evidence**: `KB-06` (`confidence: 0.85`, `best_practice`).

## EX-14: WebI Report with Merged Dimensions
- **Source Behavior**: WebI merges `DP1.Customer_ID` + `DP2.Customer_ID` (`Extend Merged Dimension Values = ON`, simulating **Full Outer Join**); includes Detail object `Customer_Tier` linked from `DP2` into a `DP1`-driven table.
- **Sample Metadata**: `{"object_id":"BO:WEBI:Cust_Merge","merged":["Customer_ID"],"extend_merged":true,"details":["Customer_Tier"]}`.
- **Target Design**: Build `V_CUSTOMER_FULL_MERGE` in Datasphere (`FULL OUTER JOIN` between pre-aggregated `DP1` and `DP2` views on `COALESCE(d1.CUST_ID, d2.CUST_ID)`) + associate `DIM_CUSTOMER_TIER` -> Analytic Model -> SAC Story.
- **Transformation Logic**: Pre-aggregating each DP to `Customer_ID` grain before `FULL OUTER JOIN` prevents `N:M` Cartesian multiplication if either DP has multiple rows per Customer!
- **Limitations**: SAC Linked Dimensions have row limits and asymmetric outer-join quirks compared to WebI `Extend Merged Dimensions`—server-side Datasphere join is strongly safer.
- **Validation Tests**: Verify Customers present *only in DP1*, *only in DP2*, and *in both* appear with exact counts and zero measure duplication.
- **Evidence**: `KB-06` (`confidence: 0.85`, `best_practice`).

## EX-15: WebI Report with Complex Calculation Contexts (`In`, `ForEach`, `ForAll`)
- **Source Behavior**: WebI table displays `[Region]`, `[Product_Line]`, and `v_Avg_Store_Rev = Average([Store_Rev] ForEach ([Store_ID]))`, `v_Region_Share = [Store_Rev] / ([Store_Rev] In ([Region]))`, and `v_All_Rev = Sum([Store_Rev]) ForAll ([Product_Line])`.
- **Sample Metadata**: `{"object_id":"BO:WEBI:Retail_Ctx","formulas":["ForEach(Store_ID)","In(Region)","ForAll(Product_Line)"]}`.
- **Target Design**:
  - `v_Avg_Store_Rev`: Analytic Model Exception Aggregation `AVG` over `Store_ID` (from Fact at `Store_ID` grain).
  - `v_Region_Share` & `v_All_Rev`: Compute `SUM(Store_Rev) OVER (PARTITION BY Region)` in Datasphere SQL View (when denominator grain is fixed) OR use SAC Story `All` / `% of Total` / `RESTRICT` formulas if dynamic Story filters must affect the denominator!
- **Transformation Logic**: Carefully distinguish static SQL `OVER (PARTITION BY ...)` (ignores Story UI filters applied post-view!) vs SAC dynamic table/model calculations.
- **Limitations**: `In Section` / `In Break` layout-dependent contexts have no 1:1 SAC formula syntax and require explicit grain redesign.
- **Validation Tests**: Test with **all filters off** AND with **Product_Line filtered to 2 items** to confirm `v_Region_Share` denominator behaves identically to WebI!
- **Evidence**: `KB-06` (`confidence: 0.70`, `requires_redesign`).
