---
name: bw-transformations-loads
description: Explains BW transformations, data transfer processes (DTPs), routines and custom ABAP/AMDP logic, and how loads are executed and scheduled. Use when assessing custom logic during migration, what happens to transformations in a conversion or in Datasphere, or how loading works in BW/BW/4HANA.
---

 # BW Transformations and Loads

 ## Purpose
 Capture how BW moves and transforms data so that custom logic can be inventoried and mapped during migration.

 ## Workflow
 1. Read `references/transformations-and-dtps.md` for verified SAP transformation/DTP fundamentals.
 2. Read `references/routines-amdp-and-logic.md` for routine types (Start, End, Expert, Field), AMDP/SQLScript, currency/unit/fiscal-period rules, delta/duplicate handling, and DTP Semantic Groups.
 3. Ask for the number and type of custom routines (ABAP routines, AMDP, formulas) because they drive remediation effort.
 4. For targets, hand off: BW bridge keeps BW-style transformations and DTPs (with scope limits); native Datasphere uses transformation flows (`bw_bdc_migration/abap-sql-transformation-conversion`).

 ## References
 - `references/transformations-and-dtps.md`
 - `references/routines-amdp-and-logic.md`

 ## Output requirements
 - Distinguish standard mapping rules from custom code; custom code needs a code-scan and manual review.

## Guardrails

- Never state a release, support-package level, or feature as supported unless it is in a reference file with a source URL. If unsure, say so and name the SAP Note or Help Portal page to check.
- Every answer must state which BW product and release it applies to. If the release is unknown, ask first (see `bw_bdc_migration/migration-intake`).
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review`.
