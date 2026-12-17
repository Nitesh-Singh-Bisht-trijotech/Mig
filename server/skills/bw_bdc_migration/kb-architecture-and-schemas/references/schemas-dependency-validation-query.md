---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
applies_to: AI Migration Platform Knowledge Model (KB-05, KB-06, KB-08, KB-10)
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Machine-Readable JSON Schemas (Part 2)

## 1. JSON Schema — Dependency Graph (`dependency_graph.schema.json`)
```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://trijotech.ai/schemas/dependency_graph.schema.json",
  "type": "object",
  "required": ["graph_id", "nodes", "edges"],
  "properties": {
    "graph_id": {"type": "string"},
    "nodes": {"type": "array", "items": {"type": "object", "required": ["id", "object_type", "technical_name"], "properties": {"id": {"type": "string"}, "object_type": {"type": "string"}, "technical_name": {"type": "string"}, "wave": {"type": "integer"}, "complexity": {"type": "string", "enum": ["Low", "Medium", "High", "Very High"]}}}},
    "edges": {"type": "array", "items": {"type": "object", "required": ["source_id", "target_id", "edge_type"], "properties": {"source_id": {"type": "string"}, "target_id": {"type": "string"}, "edge_type": {"type": "string", "enum": ["FEEDS", "READS", "JOINS", "UNIONS", "LOOKS_UP", "FILTERS_WITH", "AUTHORIZES", "TRIGGERS", "CONSUMES", "MERGES"]}, "via_object": {"type": "string"}, "is_critical_path": {"type": "boolean"}}}}
  }
}
```

## 2. JSON Schema — Query / WebI Interpretation Document (`query_interpretation_doc.schema.json`)
```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://trijotech.ai/schemas/query_interpretation_doc.schema.json",
  "type": "object",
  "required": ["source_type", "source_id", "source_provider", "dimensions", "measures", "target_analytic_model", "target_sac_story", "test_cases", "known_gaps"],
  "properties": {
    "source_type": {"type": "string", "enum": ["BW_QUERY", "WEBI_DOCUMENT"]},
    "source_id": {"type": "string"},
    "source_provider": {"type": "string"},
    "dimensions": {"type": "array", "items": {"type": "object", "required": ["name", "role"], "properties": {"name": {"type": "string"}, "role": {"type": "string", "enum": ["row", "column", "free_char", "section", "merged"]}, "time_dependent": {"type": "boolean"}}}},
    "measures": {"type": "array", "items": {"type": "object", "required": ["name", "kind", "aggregation"], "properties": {"name": {"type": "string"}, "kind": {"type": "string", "enum": ["base", "restricted", "calculated", "non_cumulative", "webi_context"]}, "aggregation": {"type": "string"}, "exception_agg": {"type": "string"}, "calc_before_agg": {"type": "boolean"}, "target_layer": {"type": "string", "enum": ["datasphere_view", "analytic_model", "sac_story", "redesign_required"]}}}},
    "formulas": {"type": "array", "items": {"type": "object"}},
    "variables": {"type": "array", "items": {"type": "object"}},
    "filters": {"type": "array", "items": {"type": "object"}},
    "hierarchies": {"type": "array", "items": {"type": "object"}},
    "aggregation_behavior": {"type": "object"},
    "target_analytic_model": {"type": "object"},
    "target_sac_story": {"type": "object"},
    "test_cases": {"type": "array", "items": {"type": "string"}},
    "known_gaps": {"type": "array", "items": {"type": "object", "required": ["feature", "severity", "mitigation"], "properties": {"feature": {"type": "string"}, "severity": {"type": "string", "enum": ["low", "medium", "high", "blocker"]}, "mitigation": {"type": "string"}}}}
  }
}
```

## 3. JSON Schema — Validation & Reconciliation Spec (`validation_spec.schema.json`)
```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://trijotech.ai/schemas/validation_spec.schema.json",
  "type": "object",
  "required": ["test_id", "category", "source_query_or_table", "target_entity", "metric", "tolerance", "status"],
  "properties": {
    "test_id": {"type": "string"},
    "category": {"type": "string", "enum": ["row_count", "measure_sum", "distinct_count", "null_blank", "currency_total", "fiscal_period", "hierarchy_agg", "exception_agg", "rkf_ckf", "webi_formula", "filter_variable", "auth_parity", "performance"]},
    "source_query_or_table": {"type": "string"},
    "target_entity": {"type": "string"},
    "slice_dimensions": {"type": "array", "items": {"type": "string"}},
    "metric": {"type": "string"},
    "expected_rule": {"type": "string"},
    "tolerance": {"type": "object", "required": ["type", "value"], "properties": {"type": {"type": "string", "enum": ["exact", "abs", "pct"]}, "value": {"type": "number"}}},
    "status": {"type": "string", "enum": ["pending", "passed", "failed", "waived_with_approval"]},
    "evidence_ref": {"type": "string"}
  }
}
```
