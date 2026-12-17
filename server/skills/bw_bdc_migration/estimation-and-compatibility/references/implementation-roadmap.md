---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: AI-Assisted SAP Migration Platform (Deliverable 9)
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Phased Implementation Roadmap (Deliverable 9)

## Phase 1 — Foundation KB & Discovery (Weeks 1–4)
- Stand up 7 separated stores (`kb-architecture-and-schemas`) + JSON Schema validation CI.
- Build **Agent A (Discovery)** ingesting Readiness Check exports (`Note 3061594`), `RS*` metadata extracts, and BI 4.x RESTful SDK WebI/UNX JSONs into Store 3 & Store 4 (Dependency Graph).
- **Exit Gate**: Verified lineage graph, orphan detection, and 12-factor complexity scoring across 100% of scoped objects.

## Phase 2 — Vertical Slice 1: BW Query -> Datasphere -> SAC (Weeks 5–8)
- Build **Agent B (Semantic Interpretation)** + **Agent C (Design)** + **Agent E (Report Conversion)** for `CompositeProvider -> BW Query -> Analytic Model -> SAC Story`.
- Deliver machine-readable Query Interpretation Documents (`query_interpretation_doc.schema.json`) and pilot 3–5 Low/Medium queries end-to-end.
- **Exit Gate**: `>= 95%` retrieval accuracy, zero fabricated SAP symbols, 100% `validation_spec` pass on pilot queries.

## Phase 3 — Vertical Slice 2: BO Universe / WebI -> Datasphere -> SAC (Weeks 9–12)
- Extend Agent B/C/E for UNV/UNX contexts, chasm-trap separation, merged dimensions, WebI `In`/`ForEach`/`ForAll` contexts, and Publication gap flags.
- **Exit Gate**: End-to-end WebI pilot parity + documented mitigation for sections/bursting gaps.

## Phase 4 — Transformation Conversion, Security & Validation Automation (Weeks 13–18)
- Enable **Agent D (Code Generation)** for classified formulas, lookups, Start/End SQL CTEs, and AMDP refactoring with mandatory syntax/semantic tests.
- Enable **Agent F (Validation)** automated SQL reconciliation + dual-persona DAC access tests (`KB-09`, `KB-10`).
- **Exit Gate**: Automated reconciliation suite operational across all Wave 1–2 workloads.

## Phase 5 — Enterprise Governance & Production Wave Execution (Weeks 19+)
- Enable **Agent G (Governance)** approval workflows, confidence tracking, wave cutover checklists, and continuous KB version-registry refresh (`KB-12`).
- Execute production migration waves with human sign-off at every Gate (1–5).
