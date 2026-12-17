---
sources:
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: Vertical Slice 2 (Universe -> WebI Report -> Datasphere Model -> SAC Story)
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# WebI-to-SAC Blueprint & Vertical Slice 2 (KB-06)

## 1. Vertical Slice 2 Architecture & Decision Logic
**Source Path**: `UNX: Sales_Procurement.unx` (2 Contexts: `Orders_Context`, `Deliveries_Context`) -> `WebI: Order_Fill_Rate_Report` (2 Data Providers merged on `Material, Plant, Fiscal_Month`; `v_Avg_Fill = Average([Fill_Rate] ForEach ([Sales_Order]))`; Section by `Plant`; Top 10 `Material` by `Backorder_Amt`; weekly bursting PDF to 120 Plant Managers).
**Target Path**: `Replication Flow (S/4 Tables)` -> `Harmonization Views: V_ORDERS_FACT, V_DELIVERIES_FACT` -> `Unified Fact View: V_ORDER_FILL` -> `Analytic Model: AM_ORDER_FILL` -> `SAC Story: ST_ORDER_FILL_RATE`

### Agent Decision Logic
1. **Chasm Trap Protection**: Do NOT join `Orders` and `Deliveries` directly at raw line grain! Aggregate each fact to shared grain `(MATERIAL, PLANT, FISCAL_MONTH, SALES_ORDER)` first (or keep separate Facts in Analytic Model / Union View).
2. **Merged Dimension**: Replace WebI full-outer merged dimensions (`DP0 + DP1`) with `FULL OUTER JOIN` (or `UNION ALL` + `GROUP BY`) inside `V_ORDER_FILL`, eliminating brittle SAC client-side blending.
3. **WebI Calculation Context**: `Average([Fill_Rate] ForEach ([Sales_Order]))` -> compute `Fill_Rate` per `Sales_Order` in `V_ORDER_FILL` and define Analytic Model Exception Aggregation `AVG` over `Sales_Order`.
4. **Unsupported Features Flagged**:
   - *Repeating Section by Plant*: Redesign using SAC **Story Page Filter / Input Control on Plant** + **Trellis / Linked Table**.
   - *120-recipient personalized PDF bursting*: Flag as **Publication Gap** (`high` severity)—verify SAC Publication/Scheduling entitlements or retain operational PDF distribution tool.

## 2. Sample WebI Blueprint Output (`query_interpretation_doc.schema.json`)
```json
{
  "source_type": "WEBI_DOCUMENT",
  "source_id": "BO:WEBI:Order_Fill_Rate_Report",
  "source_provider": "BO:UNX:Sales_Procurement.unx",
  "dimensions": [
    {"name": "Plant", "role": "section", "time_dependent": false},
    {"name": "Material", "role": "row", "time_dependent": false},
    {"name": "Fiscal_Month", "role": "merged", "time_dependent": false}
  ],
  "measures": [
    {"name": "Ordered_Qty", "kind": "base", "aggregation": "SUM", "target_layer": "analytic_model"},
    {"name": "Delivered_Qty", "kind": "base", "aggregation": "SUM", "target_layer": "analytic_model"},
    {"name": "Avg_Order_Fill_Rate", "kind": "webi_context", "aggregation": "AVG", "exception_agg": "AVG over Sales_Order", "target_layer": "analytic_model"}
  ],
  "target_analytic_model": {"name": "AM_ORDER_FILL", "space": "SP_SCM_REP", "dac": "DAC_PLANT_ACCESS"},
  "target_sac_story": {"experience": "Optimized", "widgets": ["InputControl_Plant", "KPI_FillRate", "Table_Top10_Materials_Backorder"], "ranking": "Top 10 Material by Backorder_Amt"},
  "test_cases": [
    "TC-01: Reconcile Ordered_Qty & Delivered_Qty across both contexts with zero fan-out",
    "TC-02: Compare Avg_Order_Fill_Rate at Plant and Total levels against WebI microcube",
    "TC-03: Verify Plant Manager A sees only authorized Plant rows via DAC_PLANT_ACCESS"
  ],
  "known_gaps": [
    {"feature": "WebI Repeating Section per Plant", "severity": "medium", "mitigation": "Redesign as Input Control + Linked Analysis in SAC"},
    {"feature": "120-user dynamic PDF bursting Publication", "severity": "high", "mitigation": "Verify SAC Scheduling/Publication license or retain operational bursting"}
  ]
}
```
