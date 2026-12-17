---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
applies_to: Vertical Slice 1 (CompositeProvider -> BW Query -> Datasphere Analytic Model -> SAC Story)
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Query Interpretation Document & Vertical Slice 1 (KB-05)

## 1. Vertical Slice 1 Architecture & Decision Logic
**Source Path**: `ADSO: ZSD_BILL_A01` -> `CompositeProvider: ZSD_BILL_CP01` -> `BW Query: ZQ_SD_MARGIN_YTD`
**Target Path**: `Local Table: LT_BILLING` -> `Harmonization View: V_SD_BILLING` -> `Analytic Model: AM_SD_MARGIN` -> `SAC Story: ST_SD_MARGIN_YTD`

### Agent Decision Logic
1. **Provider**: `ZSD_BILL_CP01` joins Billing (`ZSD_BILL_A01`) with Cost (`ZCO_COST_A01`) via Left Outer Join -> rebuild as Datasphere Graphical/SQL View `V_SD_BILLING` preserving grain `(BILL_DOC, BILL_ITEM)`.
2. **Pre- vs Post-Aggregation Check**: `Unit_Cost * Qty` calculated *before* aggregation inside `V_SD_BILLING`; `Margin_Pct = (Net_Revenue - Total_Cost) / NULLIF(Net_Revenue, 0)` placed in `AM_SD_MARGIN` so it aggregates accurately at any SAC drilldown level!
3. **Customer Exit Variable**: BW `ZV_YTD_FISCPER` (`I_STEP=2` deriving `001..P` from user input `0P_FPER`) has no direct ABAP exit in Datasphere -> redesign via Fiscal Period Parameter + Calendar comparison table or SAC Story Scripting setting `YTD` range filter.
4. **Known Gap**: Analysis for Office users consuming `ZQ_SD_MARGIN_YTD` cannot connect to `AM_SD_MARGIN` (SAP Note 3297935) -> migrate users to SAC Story or SAC Add-in for Excel (verify Excel add-in support).

## 2. Sample Query Interpretation Document (`query_interpretation_doc.schema.json`)
```json
{
  "source_type": "BW_QUERY",
  "source_id": "BW:QRY:ZQ_SD_MARGIN_YTD",
  "source_provider": "BW:HCPR:ZSD_BILL_CP01",
  "dimensions": [
    {"name": "0COMP_CODE", "role": "row", "time_dependent": false},
    {"name": "0MATERIAL", "role": "free_char", "time_dependent": false},
    {"name": "0CUSTOMER__0CUST_GROUP", "role": "free_char", "time_dependent": true}
  ],
  "measures": [
    {"name": "Net Revenue", "kind": "restricted", "aggregation": "SUM", "target_layer": "analytic_model"},
    {"name": "Margin %", "kind": "calculated", "aggregation": "FORMULA", "calc_before_agg": false, "target_layer": "analytic_model"},
    {"name": "Avg Order Value", "kind": "calculated", "aggregation": "AVG", "exception_agg": "AVG over 0DOC_NUMBER", "target_layer": "analytic_model"}
  ],
  "variables": [
    {"name": "0P_FPER", "type": "user_entry_single", "target": "AM_Variable_FiscPer"},
    {"name": "ZV_YTD_FISCPER", "type": "customer_exit_istep2", "target": "Redesign: SAC Script / Calendar YTD Flag"}
  ],
  "hierarchies": [{"dimension": "0MATERIAL", "hierarchy": "ZMAT_PROD_HIER", "key_date_mode": "query_key_date"}],
  "target_analytic_model": {"name": "AM_SD_MARGIN", "space": "SP_SALES_REP", "live_connection": "DSP_LIVE_SAC"},
  "target_sac_story": {"experience": "Optimized", "widgets": ["KPI_Margin", "Table_Margin_By_MatGroup", "Waterfall_Variance"], "thresholds": ["Margin_Pct < 15% Critical"]},
  "test_cases": [
    "TC-01: Reconcile Net Revenue & COGS totals for Company 1000, FY 2026 P01-P06 (0.00 tolerance)",
    "TC-02: Verify Margin % at Company level vs Material Group drilldown (post-aggregation parity)",
    "TC-03: Verify Avg Order Value exception aggregation over 0DOC_NUMBER matches RSRT"
  ],
  "known_gaps": [
    {"feature": "I_STEP=2 Customer Exit ZV_YTD_FISCPER", "severity": "medium", "mitigation": "Calendar flag + SAC Story script"},
    {"feature": "Analysis for Office direct consumption", "severity": "high", "mitigation": "Transition to SAC Story / SAC Excel Add-in (Note 3297935)"}
  ]
}
```
