---
name: bw-analytics-consumption
description: Covers how BW data is consumed: BW queries, analysis authorizations, SAP Analytics Cloud connectivity to BW, and what changes when reporting moves to Datasphere analytic models or SAP Analytics Cloud. Use when scoping report migration, query features, planning scenarios, or front-end impact.
---

 # BW Analytics Consumption

 ## Purpose
 Identify the reporting layer that must be tested or rebuilt, because consumers often determine migration scope.

 ## Workflow
 1. Inventory consumers: BW queries, BEx, Analysis for Office, BusinessObjects clients, SAP Analytics Cloud, third-party clients, planning.
 2. Read `references/queries-and-consumers.md` for verified SAP statements on BW Bridge, Analytic Models, and Analysis for Office (Note 3297935).
 3. Read `references/bw-query-semantics-deep-dive.md` to capture full BW Query semantics (RKFs, CKFs, exception aggregation, non-cumulative KFs, 2-structure/cell definitions, customer-exit variables, hierarchies, conditions, exceptions, time-dependent master data).
 4. For target migration design and Query Interpretation Documents, hand off to `bw_bdc_migration/bw-query-to-sac`, `bdc/datasphere-modeling`, and `bdc/sac-consumption`.

 ## References
 - `references/queries-and-consumers.md`
 - `references/bw-query-semantics-deep-dive.md`

 ## Output requirements
 - Do not promise query-feature parity. Say that SAP states there is no 1:1 feature parity between BW and Datasphere.

## Guardrails

- Never state a release, support-package level, or feature as supported unless it is in a reference file with a source URL. If unsure, say so and name the SAP Note or Help Portal page to check.
- Every answer must state which BW product and release it applies to. If the release is unknown, ask first (see `bw_bdc_migration/migration-intake`).
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review`.
