---
sources:
  - https://learning.sap.com/courses/sap-bw-4hana/data-product-generator-for-sap-business-data-cloud
  - https://community.sap.com/t5/technology-blog-posts-by-sap/sap-datasphere-sap-bw-bridge-demystifying-the-remote-conversion/ba-p/13567584
applies_to: All BW/BO -> Datasphere & SAC Migration Waves (KB-10)
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Automated Reconciliation & Testing Specifications (KB-10)

> **Provenance**: `engineering-practice`. Every test must record `source_value`, `target_value`, `delta`, `tolerance`, `execution_timestamp`, and `status`.

## 1. Test Category Matrix & Default Tolerances
| Category | Source Reference | Target Reference | Default Tolerance | Critical Edge Cases |
|---|---|---|---|---|
| **Record Counts** | ADSO Active Table / Cube / DP Row Count | Datasphere Local Table / Fact View | `exact (0)` | Deleted delta records (`RECORDMODE='D'`), duplicate key collapses |
| **Aggregated Measures** | `RSRT` / SQL over InfoProvider | Analytic Model / Datasphere View | `exact (0.00)` (or `0.01` rounding if explicit) | Header-to-item 1:N fan-out, `OVERWRITE` vs `SUM` rules |
| **Distinct Counts** | `COUNT(DISTINCT key)` / `CNT` exception agg | Analytic Model Exception Agg / SQL `COUNT(DISTINCT)` | `exact (0)` | Null/blank keys counted vs ignored (`CN0`) |
| **Null & Blank Handling** | BW initial (`''`, `'00000000'`, `#` unassigned) | SQL `NULL` / `''` / `'#'` | `exact (0)` | BW treats initial string `''` as `#` Unassigned in queries; SQL `GROUP BY` treats `NULL` vs `''` differently! |
| **Currency Totals** | `RSRT` in Doc & Group Currency | Analytic Model Currency Conv | `abs <= 0.01` per doc / `0.05` agg (if FX rounding differs) | `TCURX` decimal shift (JPY/KRW/HUF 0-decimal currencies *100 trap!) |
| **Fiscal-Period Reporting** | `0FISCPER` / `0FISCYEAR` | Datasphere Fiscal Calendar join | `exact (0.00)` | Special periods `013`–`016` (year-end closing postings!) |
| **Hierarchical Aggregation** | BEx Hierarchy Nodes + `REST_H` | Datasphere Hierarchy + SAC Table | `exact (0.00)` | Sign-flip (`+/-`) nodes, duplicate link nodes, time-dependent key date |
| **Exception Aggregation** | `AVG`, `FIRST`, `LAST`, `MIN`, `MAX` over Ref Char | Analytic Model Exception Agg | `abs <= 0.01` | Drilldown invariance when Ref Char is NOT in SAC Table rows |
| **RKF / CKF / WebI Formulas** | Query `RSRT` / WebI CSV export | SAC Story Table CSV export | `abs <= 0.01%` | Calculate Before vs After Aggregation; WebI `In`/`ForEach`/`ForAll` |
| **Filter & Variable Behavior** | Prompted Query / WebI Run | SAC Story Prompted Run | `exact` | `I_STEP=2` derived ranges, optional blank prompt = ALL vs NONE |
| **Authorization Parity** | Restricted User A/B `RSRT` / WebI | Restricted User A/B SAC Live | `exact (0)` + `0` unauthorized rows | Colon `:` aggregated auth, hierarchy node auth, `SESSION_USER` case match |
| **Dashboard & Performance** | Baseline P95 response time | SAC Story P95 load + drill time | `< target SLA` (e.g., <= 5s) | Concurrency test under peak month-end close load |

## 2. Illustrative SQL Reconciliation Pattern (`validation_spec.schema.json`)
```sql
-- Compare BW Export Staging Table vs Datasphere Target Fact View by Company & Fiscal Period
WITH src AS (
  SELECT COMP_CODE, FISCPER, COUNT(*) AS row_cnt, SUM(AMT_LC) AS sum_amt, COUNT(DISTINCT DOC_NO) AS dist_docs
  FROM STG_BW_EXPORT_ZFI_GL
  GROUP BY COMP_CODE, FISCPER
),
tgt AS (
  SELECT COMP_CODE, FISCPER, COUNT(*) AS row_cnt, SUM(AMT_LC) AS sum_amt, COUNT(DISTINCT DOC_NO) AS dist_docs
  FROM V_FIN_GL_HARMONIZED
  GROUP BY COMP_CODE, FISCPER
)
SELECT
  COALESCE(s.COMP_CODE, t.COMP_CODE) AS COMP_CODE,
  COALESCE(s.FISCPER, t.FISCPER) AS FISCPER,
  COALESCE(s.row_cnt, 0) - COALESCE(t.row_cnt, 0) AS row_diff,
  COALESCE(s.sum_amt, 0) - COALESCE(t.sum_amt, 0) AS amt_diff,
  COALESCE(s.dist_docs, 0) - COALESCE(t.dist_docs, 0) AS doc_diff
FROM src s
FULL OUTER JOIN tgt t
  ON s.COMP_CODE = t.COMP_CODE AND s.FISCPER = t.FISCPER
WHERE COALESCE(s.row_cnt, 0) <> COALESCE(t.row_cnt, 0)
   OR ABS(COALESCE(s.sum_amt, 0) - COALESCE(t.sum_amt, 0)) > 0.01
   OR COALESCE(s.dist_docs, 0) <> COALESCE(t.dist_docs, 0);
```
