---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: Multi-Agent AI Migration Platform Architecture (Deliverables 1, 5, 6)
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Knowledge Stores, Acquisition Pipeline & Agent Retrieval (Deliverables 1, 5, 6)

## 1. Seven Separated Stores (Never Mix Generic KB with Customer Data)
1. **Store 1 — Technical Knowledge**: `bw/`, `bdc/` skills & references (versioned Git + vector/BM25 index).
2. **Store 2 — Migration Mapping Rules**: `bw_bdc_migration/` rules (`migration_rule.schema.json`), version-tagged & peer-reviewed.
3. **Store 3 — Source-System Object Metadata**: Tenant-isolated JSON extracts (`source_object.schema.json`) in `uploads/` / project DB.
4. **Store 4 — Dependency Relationships**: Directed labeled property graph (`dependency_graph.schema.json`).
5. **Store 5 — Generated Artifacts**: Target designs, SQL specs, Query Interpretation Docs, SAC blueprints in `outputs/`.
6. **Store 6 — Validation Evidence**: Reconciliation outputs, test logs, tolerance waivers (`validation_spec.schema.json`).
7. **Store 7 — Project Decisions**: Architecture Decision Records (ADRs), human approvals, wave sign-offs.

## 2. Knowledge Acquisition Pipeline
1. **Acquire**: Fetch authoritative sources in priority order (SAP Help Portal -> Business Accelerator Hub -> Authorized SAP Notes -> SAP Community -> SAP Learning -> Official SAP GitHub -> Lessons Learned).
2. **Normalize & Cite**: Attach `source_title`, `url_or_note`, `publisher`, `retrieval_date`, `product_version`, `confidence`, `evidence_type`. If inaccessible, mark `unavailable` and emit a research task.
3. **Index (Hybrid)**:
   - *Keyword/Exact Index*: SAP technical names (`RSRREPDIR`, `2LIS_03_BX`, `0TCA*`, Note IDs).
   - *Semantic Vector Index*: Conceptual patterns (e.g., non-cumulative stock, WebI chasm traps).
   - *Graph Index*: Upstream/downstream object lineage.
   - *Version & Rule Filter*: Deterministic filter on `release`, `sp_level`, `database`, `support_status`.

## 3. Hybrid Retrieval Protocol (7-Step Reasoning)
1. Identify `source_object` and `release_context`.
2. Run **exact keyword + version-filtered rule lookup** first (never vector similarity alone!).
3. Traverse **dependency graph** (upstream providers + downstream queries/reports/auths).
4. Retrieve supporting SAP documentation citations.
5. Evaluate Greenfield Datasphere/SAC alternatives + rank by semantics, latency, cost, and gaps.
6. Emit recommendation with `confidence` score (`0.0–1.0`), `evidence_type`, and traceability IDs.
7. Flag missing facts or `human_review_required: true` for high-risk conversions (ABAP, `I_STEP=2`, non-cumulative KFs, auths).

## 4. Multi-Agent Interface Contracts (Agents A–G)
- **Agent A (Discovery)**: Reads source exports -> emits `source_object[]` + `dependency_graph`.
- **Agent B (Semantic Interpretation)**: Parses transformations, BEx queries, WebI/Universe -> emits `query_interpretation_doc` + classified routine inventory.
- **Agent C (Migration Design)**: Evaluates KB-03/KB-07 rules -> emits Greenfield Datasphere Space/Layer/Model design + ADRs.
- **Agent D (Code Generation)**: Emits labeled SQL/Transformation Flow specs + syntax/semantic disclaimers (distinguish pseudocode vs deployable).
- **Agent E (Report Conversion)**: Emits SAC Story blueprints, variable/widget maps, and gap mitigations.
- **Agent F (Validation)**: Generates & executes `validation_spec[]` parity tests (counts, sums, hierarchy, auth).
- **Agent G (Governance)**: Computes confidence, enforces human-approval gates, tracks open issues, blocks cutover on unresolved `blocker` gaps.
