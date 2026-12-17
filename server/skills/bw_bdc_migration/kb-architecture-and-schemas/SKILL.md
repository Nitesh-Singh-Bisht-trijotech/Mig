---
name: kb-architecture-and-schemas
description: Machine-readable AI migration knowledge base architecture (Deliverables 1-3, 5-6): taxonomy (KB-01 to KB-12), 7 separated knowledge/metadata stores, Draft 2020-12 JSON Schemas for objects, mapping rules, dependencies, compatibility, query interpretation and validation specs, hybrid retrieval pipeline, and multi-agent (Agents A-G) interface contracts.
---

# Knowledge Base Architecture, Taxonomy & Schemas

## Purpose
Define the machine-readable data model, governance boundaries, hybrid retrieval logic, and multi-agent interfaces powering the SAP BW 7.5 / BusinessObjects to SAP Datasphere & SAC migration platform.

## Workflow
1. Read `references/schemas-object-and-mapping.md` for JSON Schemas (`source_object`, `migration_rule`, `compatibility_record`) and the KB-01..KB-12 taxonomy.
2. Read `references/schemas-dependency-validation-query.md` for JSON Schemas (`dependency_graph`, `query_interpretation_doc`, `validation_spec`).
3. Read `references/agent-retrieval-and-pipeline.md` for the 7 separated stores, documentation ingestion pipeline, hybrid retrieval algorithm, evidence scoring, and Agent A–G contracts.

## References
- `references/schemas-object-and-mapping.md`
- `references/schemas-dependency-validation-query.md`
- `references/agent-retrieval-and-pipeline.md`

## Output requirements
- Validate all generated migration specs against the JSON Schemas before persisting or presenting to users.
- Keep generic SAP technical knowledge strictly separated from confidential customer metadata and project decisions.

## Guardrails
- Never mix customer metadata into generic SAP rule stores.
- Always record `confidence`, `evidence_type` (`sap_documented`, `best_practice`, `expert_inference`, `unverified`), `version_compatibility`, and `human_review_required`.
- Never rely on vector similarity alone for mapping or conversion decisions; require deterministic rule + version + graph checks.
