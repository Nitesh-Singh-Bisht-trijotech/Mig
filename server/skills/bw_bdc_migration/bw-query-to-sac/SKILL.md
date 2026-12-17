---
name: bw-query-to-sac
description: KB-05 migration engine for BW Query to SAP Datasphere Analytic Model and SAP Analytics Cloud (SAC) Story: feature placement matrix (RKF, CKF, exception aggregation, non-cumulative KFs, 2-structure cell definitions, customer-exit variables, hierarchies, conditions, exceptions, time-dependent MD), Query Interpretation Document spec, and worked vertical slice.
---

# BW Query to Datasphere & SAC Story Migration (KB-05)

## Purpose
Reconstruct full BW Query reporting semantics—not merely visual tables—across SAP Datasphere Analytic Models and SAP Analytics Cloud (SAC) Optimized Stories, flagging every non-parity gap explicitly.

## Workflow
1. Extract source query semantics (`bw/bw-analytics-consumption/references/bw-query-semantics-deep-dive.md`).
2. Read `references/query-feature-mapping-matrix.md` to decide for every query construct whether it belongs in Datasphere View, Datasphere Analytic Model, SAC Story, or requires Redesign.
3. Read `references/query-interpretation-blueprint.md` to generate a machine-readable **Query Interpretation Document** (`query_interpretation_doc.schema.json`) and walk through the vertical slice (`CompositeProvider -> BW Query -> Analytic Model -> SAC Story`).

## References
- `references/query-feature-mapping-matrix.md`
- `references/query-interpretation-blueprint.md`

## Output requirements
- Produce a structured Query Interpretation Document covering dimensions, measures, formulas, variables, filters, hierarchies, aggregation behavior, target Analytic Model, target SAC Story design, test cases, and known gaps.
- Explicitly state where SAP notes no 1:1 parity and require human validation for high-risk semantics (`I_STEP=2` exits, non-cumulative KFs, 2-structure cells).

## Guardrails
- Never claim 1:1 BW Query parity in Datasphere/SAC.
- Never ignore `Calculate Before vs After Aggregation`, exception aggregation reference characteristics, or currency decimal rules (`TCURX`).
- Note that Analysis for Office does NOT support Datasphere Analytic Models (SAP Note 3297935).
