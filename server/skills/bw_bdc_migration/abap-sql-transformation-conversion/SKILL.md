---
name: abap-sql-transformation-conversion
description: KB-04 conversion engine for SAP BW 7.5 Transformations, formulas, lookups, Start/End/Expert/Field routines, ABAP classes, customer exits, AMDP, SQLScript, currency/unit conversions, fiscal-period logic, delta, duplicates, and error handling into SAP Datasphere Transformation Flows and SQL Views with 5-tier classification and SQL templates.
---

# BW Transformation & ABAP Logic Conversion (KB-04)

## Purpose
Enable Agent B (Semantic Interpretation) and Agent D (Code Generation) to classify BW transformation logic rigorously and emit verified SQL/Transformation Flow specifications without claiming unvalidated executable equivalence.

## Workflow
1. Inventory source transformation rules (`bw/bw-transformations-loads/references/routines-amdp-and-logic.md`).
2. Read `references/conversion-classification-and-rules.md` to assign one of the 5 conversion classifications to every rule/routine.
3. Read `references/sql-conversion-templates.md` for reusable SQL / Transformation Flow patterns and validation checks.

## References
- `references/conversion-classification-and-rules.md`
- `references/sql-conversion-templates.md`

## Output requirements
- Classify every transformation component (`auto_convertible`, `config_convertible`, `sql_with_review`, `requires_redesign`, `manual_implementation`).
- Clearly separate **illustrative pseudocode/templates** from **deployable Datasphere SQL** and list syntax, semantic, and runtime validation checks.

## Guardrails
- Never claim executable equivalence without syntax, semantic, and runtime validation against source BW data.
- Never silently drop Start Routine deletes, DTP filters, `SUM` vs `OVERWRITE` rule aggregation, or `TCURX` decimal shifting.
- Require human review (`human_review_required: true`) for all ABAP routines, `Expert` routines, customer exits, and complex delta/error-stack logic.
