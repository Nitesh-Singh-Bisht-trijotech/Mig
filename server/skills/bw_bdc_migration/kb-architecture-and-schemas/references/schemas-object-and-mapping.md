---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
applies_to: AI Migration Platform Knowledge Model (KB-01 to KB-12)
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Taxonomy & Machine-Readable JSON Schemas (Part 1)

## 1. Knowledge Taxonomy (KB-01 to KB-12 -> Skills Map)
| Domain | Focus | Primary Skill(s) |
|---|---|---|
| KB-01 | BW Object Encyclopedia | `bw/bw-object-encyclopedia`, `bw/bw-data-modeling` |
| KB-02 | BW/BO Metadata Extraction | `bw/bw-metadata-extraction` |
| KB-03 | BW-to-Datasphere Mapping | `bw_bdc_migration/native-datasphere-rebuild` |
| KB-04 | Transformation/ABAP/SQL Conversion | `bw/bw-transformations-loads`, `bw_bdc_migration/abap-sql-transformation-conversion` |
| KB-05 | BW Query to SAC Story | `bw/bw-analytics-consumption`, `bw_bdc_migration/bw-query-to-sac` |
| KB-06 | BO WebI/Universe to SAC | `bw/bo-webi-universe-inventory`, `bw_bdc_migration/webi-to-sac-migration` |
| KB-07 | Greenfield Datasphere Patterns | `bdc/datasphere-architecture-patterns` |
| KB-08 | Dependency Graph & Wave Planning | `bw_bdc_migration/dependency-graph-wave-planning` |
| KB-09 | Security & Governance | `bdc/datasphere-security-governance`, `bw_bdc_migration/security-authorization-migration` |
| KB-10 | Reconciliation & Testing | `bw_bdc_migration/validation-cutover-rollback` |
| KB-11 / 12 | Complexity & Compatibility Registry | `bw_bdc_migration/estimation-and-compatibility` |

## 2. JSON Schema — Source Object Metadata (`source_object.schema.json`)
```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://trijotech.ai/schemas/source_object.schema.json",
  "type": "object",
  "required": ["object_id", "platform", "object_type", "technical_name", "release_context", "extracted_at"],
  "properties": {
    "object_id": {"type": "string", "pattern": "^(BW|BO):[A-Z0-9_]+:.+$"},
    "platform": {"type": "string", "enum": ["SAP_BW_75_HANA", "SAP_BW_7X_ANYDB", "SAP_BW4HANA", "SAP_BO_BI"]},
    "object_type": {"type": "string", "enum": ["IOBJ", "ADSO", "DSO", "CUBE", "HCPR", "MPRO", "ODSV", "ISET", "RSDS", "TRFN", "DTP", "RSPC", "QRY", "HIER", "AUTH", "UNV", "UNX", "WEBI"]},
    "technical_name": {"type": "string"},
    "description": {"type": "string"},
    "release_context": {"type": "object", "required": ["release", "sp_level"], "properties": {"release": {"type": "string"}, "sp_level": {"type": "string"}, "database": {"type": "string"}}},
    "semantics": {"type": "object"},
    "usage_metrics": {"type": "object", "properties": {"executions_90d": {"type": "integer"}, "distinct_users_90d": {"type": "integer"}, "row_count": {"type": "integer"}}},
    "extracted_at": {"type": "string", "format": "date-time"}
  }
}
```

## 3. JSON Schema — Migration Rule (`migration_rule.schema.json`)
```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://trijotech.ai/schemas/migration_rule.schema.json",
  "type": "object",
  "required": ["id", "domain", "source_object_type", "target_object_type", "conversion_class", "confidence", "human_review_required", "source_references"],
  "properties": {
    "id": {"type": "string", "pattern": "^KB-[0-9]{2}-[A-Z0-9-]+$"},
    "domain": {"type": "string"},
    "source_object_type": {"type": "string"},
    "target_object_type": {"type": "string"},
    "description": {"type": "string"},
    "business_semantics": {"type": "string"},
    "technical_behavior": {"type": "string"},
    "mapping_alternatives": {"type": "array", "items": {"type": "string"}},
    "recommended_pattern": {"type": "string"},
    "conversion_class": {"type": "string", "enum": ["auto_convertible", "config_convertible", "sql_with_review", "requires_redesign", "manual_implementation"]},
    "constraints": {"type": "array", "items": {"type": "string"}},
    "conversion_rules": {"type": "array", "items": {"type": "string"}},
    "validation_rules": {"type": "array", "items": {"type": "string"}},
    "confidence": {"type": "number", "minimum": 0, "maximum": 1},
    "evidence_type": {"type": "string", "enum": ["sap_documented", "best_practice", "expert_inference", "unverified"]},
    "human_review_required": {"type": "boolean"},
    "version_compatibility": {"type": "object", "properties": {"min_bw_sp": {"type": "string"}, "datasphere_feature": {"type": "string"}, "last_verified": {"type": "string", "format": "date"}}},
    "source_references": {"type": "array", "items": {"type": "object", "required": ["title", "url_or_note", "retrieval_date"], "properties": {"title": {"type": "string"}, "url_or_note": {"type": "string"}, "publisher": {"type": "string"}, "retrieval_date": {"type": "string", "format": "date"}}}}
  }
}
```

## 4. JSON Schema — Version Compatibility (`compatibility_record.schema.json`)
```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://trijotech.ai/schemas/compatibility_record.schema.json",
  "type": "object",
  "required": ["feature_id", "product", "feature_name", "support_status", "last_verified"],
  "properties": {
    "feature_id": {"type": "string"},
    "product": {"type": "string", "enum": ["BW_75", "BW4HANA", "DATASPHERE", "SAC", "BO_BI"]},
    "min_version_or_sp": {"type": "string"},
    "feature_name": {"type": "string"},
    "support_status": {"type": "string", "enum": ["supported", "partial", "deprecated", "unsupported", "roadmap_verify"]},
    "sap_note_or_url": {"type": "string"},
    "notes": {"type": "string"},
    "last_verified": {"type": "string", "format": "date"}
  }
}
```
