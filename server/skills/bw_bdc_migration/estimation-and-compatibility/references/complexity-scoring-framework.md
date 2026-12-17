---
sources:
  - https://answers.sap.com/t5/technology-blogs-by-sap/new-version-of-sap-readiness-check-for-sap-bw-4hana-is-now-live/ba-p/13504387
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: BW 7.5 + BusinessObjects -> Datasphere & SAC Estimation (KB-11)
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Migration Complexity Scoring Framework (KB-11)

> **Rule**: Do NOT invent arbitrary effort hours (e.g., "every ADSO takes 4 hours"). Compute transparent structural **Complexity Tiers** (`Low`, `Medium`, `High`, `Very High`), then calibrate effort locally using a 2–3 object pilot wave!

## 1. Twelve-Factor Weighted Scoring Rubric (0–100 Scale)
| # | Factor | Low (0-1 pt) | Medium (2 pts) | High (3-4 pts) | Very High (5 pts) | Weight |
|---|---|---|---|---|---|---|
| 1 | **Source Object Count** | 1–5 active objects | 6–15 | 16–40 | >40 in subgraph | x1.5 |
| 2 | **Dependency Depth** | <=2 hops | 3–4 hops | 5–7 hops | >=8 hops / cyclic | x1.5 |
| 3 | **Transformation Complexity** | Direct / Constant | Formulas / Read MD | Start/End SQL/ABAP | Expert / multi-rule-group | x2.5 |
| 4 | **Custom ABAP / Exit Usage** | None | Simple field exits | `ZCL_*` / BAdI / `I_STEP=2` | Heavy undocumented ABAP / RFC | x3.0 |
| 5 | **Query Formula Complexity** | Base KFs + simple RKF | Post-agg CKFs | Exception agg / Hier calc | 2-structure Cells / Non-cum | x2.5 |
| 6 | **WebI Calculation Contexts** | None | Simple `Where` | `In` / `ForAll` / `ForEach` | Nested `In Section` + `NoFilter` | x2.0 |
| 7 | **Data Providers & Contexts** | 1 DP / 1 Context | 2 DPs inner/union | 2–4 DPs merged outer | 5+ DPs / multi-context chasm | x2.0 |
| 8 | **Security Complexity** | Public / Role-only | Flat value DAC (`COMP_CODE`) | Multi-dim + Hier DAC | Colon `:` / Exit auth / BO DSP | x2.0 |
| 9 | **Data Volume & Partitioning** | <10M rows | 10M–100M rows | 100M–1B rows | >1B rows / full reloads | x1.5 |
| 10 | **Business Criticality** | Departmental / Ad-hoc | Operational daily | Executive / Board KPI | Statutory Close / Regulatory | x1.5 |
| 11 | **Testing & Reconciliation Effort** | Count + Sum only | Multi-currency + Hier | Exception agg + Auth tests | End-to-end close parallel run | x1.5 |
| 12 | **Target Feature Gaps** | Zero gaps | Minor UI redesign | Scripting / Snapshot table | Bursting / Planning / AfO block | x2.5 |

## 2. Classification Thresholds (Normalized Score 0–100)
- **Low (0–24)**: Direct Greenfield patterns (`auto_convertible` / `config_convertible`); strong Wave 1 pilot candidates.
- **Medium (25–49)**: Moderate SQL view/TF work, standard RKF/CKF/exception agg, flat DACs.
- **High (50–74)**: ABAP refactoring, `I_STEP=2` redesign, multi-provider WebI merges, hierarchy/exit security.
- **Very High (75–100)**: Non-cumulative inventory, 2-structure cell matrices, Expert routines, high-volume bursting, or Planning—requires formal ADR + Architect review.
