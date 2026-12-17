---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: AI Migration Platform Evaluation & Acceptance Gates (Deliverable 8)
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Validation, Retrieval Evaluation & Acceptance Gates (Deliverable 8)

## 1. Platform AI Quality Evaluation Suite
To validate the AI migration platform itself before trusting generated specifications:
1. **Retrieval Accuracy (Recall@K & Citation Grounding)**:
   - Gold dataset of BW 7.5 / BO questions (e.g., `evals/questions.md` + schema/SQL/Query test cases).
   - Gate: `>= 95%` correct skill/rule retrieval; `0` fabricated SAP table names, APIs, or SAP Notes.
2. **Semantic Interpretation Accuracy (Agent B)**:
   - Benchmark suite of 30+ BW/WebI test fixtures (RKF/CKF, exception agg, `I_STEP=2`, `ForEach`/`In`, chasm traps).
   - Gate: `100%` detection of non-parity features (`non_cumulative`, `cell_definitions`, `I_STEP=2`, `bursting`) and `calc_before_agg` flags.
3. **Conversion Correctness (Agent D)**:
   - Syntax check against HANA SQL parser + semantic diff check on synthetic fixture data.
   - Gate: Generated SQL passes HANA syntax rules, handles `NULL`/`00000000`, and matches expected aggregate fixture outputs.

## 2. Production Migration Wave Acceptance Gates (Human Sign-Off Mandatory)
| Gate | Mandatory Exit Criteria | Approver Role |
|---|---|---|
| **Gate 1 — Intake & Scope Freeze** | Blocking facts verified; Readiness Check / metadata extracted; unused objects excluded | Enterprise Architect + Business Lead |
| **Gate 2 — Target Design Sign-Off** | Schema-validated Query/WebI Blueprints, ADRs, and all `blocker` gaps mitigated | Data Architect + BI Lead |
| **Gate 3 — Data & Semantic Parity** | 100% `validation_spec` tests `passed` (or documented tolerance waiver); 2 clean delta cycles | Data QA Lead + Finance/Domain Controller |
| **Gate 4 — Security & Compliance** | Dual-persona positive/negative DAC tests passed; separation of duties verified | Information Security / Compliance Officer |
| **Gate 5 — Cutover & Decommission** | Parallel-run SLA met (`N` days/cycles); rollback plan rehearsed; legacy consumers cut over | Release Manager + Business Owner |
