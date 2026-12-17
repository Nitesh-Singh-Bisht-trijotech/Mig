---
sources:
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: SAP Datasphere SQL Views & Transformation Flows (HANA SQL)
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# SQL Conversion Templates & Validation Rules (KB-04)

> **Disclaimer**: The templates below are **illustrative SQL conversion patterns** (`engineering-practice`), NOT directly deployable tenant payloads without adapting exact column names, schema qualifiers, and Datasphere SQL View / Transformation Flow syntax restrictions.

## Template 1 — Start Routine Filter + Deduplication + Lookup (`sql_with_review`)
*Source pattern*: Start routine deletes `STORN = 'X'`, sorts by `DOC_NO, ITEM_NO, CHG_TS DESC`, keeps latest, and reads Master Data `0COMP_CODE` currency.
```sql
-- Illustrative Datasphere SQL View / TF SQL Pattern
WITH filtered_dedup AS (
  SELECT *,
         ROW_NUMBER() OVER (
           PARTITION BY DOC_NO, ITEM_NO
           ORDER BY CHG_TS DESC, RECORD_SEQ DESC
         ) AS rn
  FROM INBOUND_SALES_ITEMS
  WHERE COALESCE(STORN, '') <> 'X'
    AND RECORDMODE <> 'D'
)
SELECT
  s.DOC_NO,
  s.ITEM_NO,
  s.COMP_CODE,
  COALESCE(c.LOCAL_CURR, 'USD') AS LOCAL_CURR,
  s.NET_VAL_DOC
FROM filtered_dedup s
LEFT OUTER JOIN DIM_COMPANY_CODE c
  ON s.COMP_CODE = c.COMP_CODE
WHERE s.rn = 1;
```
*Validation*: Verify `COUNT(*)` equals BW active table post-activation, and check tie-breaking when two records share identical `CHG_TS`.

## Template 2 — End Routine Aggregation vs Overwrite (`requires_redesign`)
*Source pattern*: Standard ADSO with key `(COMP_CODE, FISCPER, ACCOUNT)` where Amount uses `SUM` and Status uses `OVERWRITE` (`MOVE`), populated from line items.
```sql
-- Emulate BW Rule-Type SUM vs OVERWRITE at Target Key Grain
SELECT
  COMP_CODE,
  FISCPER,
  ACCOUNT,
  SUM(AMOUNT_LC) AS AMOUNT_LC,
  -- Emulate last-record OVERWRITE deterministically via LAST_VALUE / MAX on sequence
  SUBSTRING(MAX(CONCAT(LPAD(CAST(LOAD_SEQ AS NVARCHAR(20)), 20, '0'), STATUS)), 21) AS LAST_STATUS
FROM STAGED_GL_LINES
GROUP BY COMP_CODE, FISCPER, ACCOUNT;
```

## Template 3 — Time-Dependent Master Data Lookup (`config_convertible` / `sql_with_review`)
```sql
SELECT
  f.POSTING_DATE,
  f.EMPLOYEE_ID,
  e.COST_CENTER
FROM FACT_TIME_ENTRIES f
LEFT OUTER JOIN DIM_EMPLOYEE_TD e
  ON f.EMPLOYEE_ID = e.EMPLOYEE_ID
 AND f.POSTING_DATE BETWEEN e.DATEFROM AND e.DATETO;
```
*Validation*: Assert each fact row matches **at most 1** time-slice (`MAX(match_count) <= 1`) so overlapping `DATEFROM`/`DATETO` ranges never silently duplicate fact measures!

## Template 4 — BW Initial Date & Fiscal Period Safety
- BW stores empty dates as `'00000000'` or `'0001-01-01'`. Normalize before `DATE` casting: `CASE WHEN NULLIF(TRIM(BUDAT), '') IS NULL OR BUDAT = '00000000' THEN NULL ELSE TO_DATE(BUDAT, 'YYYYMMDD') END`.
- Replace `DATE_TO_PERIOD_CONVERT` with an inner/left join on a replicated `T009B` / Fiscal Calendar table keyed by `(FISCVARNT, CAL_DATE)`.

## Verify before relying on this
- Exact Datasphere SQL View allowed functions vs Transformation Flow SQL Script node capabilities in the customer's Datasphere version.
