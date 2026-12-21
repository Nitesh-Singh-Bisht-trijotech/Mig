---
sources:
  - https://help.sap.com/docs/SAP_DATASPHERE
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: SAP Datasphere + SAP BW 7.x / BW on HANA / BW/4HANA Cross-System Lineage
last_reviewed: 2026-12-21
confidence: engineering-practice
---

# SAP Datasphere & Cross-System BW-to-Datasphere Lineage

## Purpose
Bridge **source SAP BW / BusinessObjects lineage** (`bw_bdc_migration/dependency-graph-wave-planning`) with **target SAP Datasphere lineage** (CSN entities, flows, Analytic Models, SAC Stories, and Datasphere Impact & Lineage Analysis). Use this reference when designing or documenting:
- End-to-end **BW → Datasphere object-level and column-level lineage** (`outputs/00_lineage_map.json`)
- **Datasphere-internal lineage** parsed from CSN JSON exports
- **Impact & Lineage Analysis** governance rules and limitations

---

## 1. SAP Datasphere Native Lineage & Impact Analysis

Inside SAP Datasphere, **Impact & Lineage Analysis** traces upstream sources and downstream consumers of repository objects within (and across shared) spaces:

- **Typical Datasphere lineage chain**:
  `Connection / Remote Table (RT_*) -> Replication Flow (RF_*) / Transformation Flow (TF_*) -> Local Table (LT_*) -> Graphical View / SQL View (VW_*) -> Analytic Model (AM_*) -> SAC Story / Consumption (SAC_*)`
- **Cross-cutting dependencies**:
  - **Shared Dimensions / Texts / Hierarchies**: `DIM_*`, `TXT_*`, `HIER_*` attached via CSN associations
  - **Data Access Controls**: `DAC_*` applied to Views / Analytic Models
  - **Task Chains**: `TC_*` orchestrating Replication Flows, Transformation Flows, and View Persistence runs
  - **Cross-space sharing**: Objects exposed from a central/foundation space (e.g. master data, currency `TCUR*`, fiscal calendar) and consumed in business/LOB spaces

### Practical Limitations to Flag
- **Opaque custom logic**: Complex SQLScript, procedural scripts, or external ETL outside Datasphere flows may break automated column-level tracing and require explicit manual lineage annotations.
- **Deep nesting**: Cascading SQL views beyond ~5–6 levels degrade both lineage readability and query performance; introduce persisted Local Tables (`LT_*`) or clean Graphical View layers at domain boundaries.
- **Cross-system boundary**: Datasphere does **not** automatically trace backward into legacy SAP BW transformations, ABAP start/end/expert routines, or classic Process Chains unless you maintain an external migration lineage map during cutover.

---

## 2. Unified BW → Datasphere Source-to-Target Lineage Bridge

Pair the canonical BW chain (from `bw_bdc_migration/dependency-graph-wave-planning`) directly with the generated Datasphere CSN folders (`bdc/datasphere-csn-generation`):

| Layer | SAP BW Source Object | Target Datasphere Object / Folder | Primary Lineage Relationship |
|---|---|---|---|
| Acquisition | Source System + DataSource (`RSDS`) | `outputs/remote_tables/RT_*.json` + `outputs/replication_flows/RF_*.json` | `EXTRACTS_FROM` / `REPLICATES_TO` |
| Master Data | InfoObject Characteristic (`IOBJ` CHA) | `outputs/dimensions/DIM_*.json` | `MAPS_TO` (`#DIMENSION`) |
| Texts / Hierarchies | InfoObject Text / Hierarchy | `outputs/texts/TXT_*.json` / `outputs/hierarchies/HIER_*.json` | `ANNOTATES` / `ASSOCIATES_TO` |
| Transformation | Transformation (`TRFN`) + DTP (`DTP`) | `outputs/transformation_flows/TF_*.json` + `TF_*.sql` | `TRANSFORMS_TO` (flag ABAP/AMDP tier) |
| Persistence / Core | aDSO (`ADSO`), InfoCube (`CUBE`), DSO (`ODSO`) | `outputs/local_tables/LT_*.json` | `PERSISTS_IN` (`#FACT` / staging) |
| Virtual / Harmonization | CompositeProvider (`HCPR`), MultiProvider (`MPRO`), Open ODS (`FBPA`), InfoSet (`ISET`) | `outputs/views/VW_*.json` | `JOINS` / `UNIONS` / `PROJECTS` |
| Semantic / Consumption | BW Query (`ELEM`) / CKF / RKF / Variables | `outputs/analytic_models/AM_*.json` | `EXPOSES_MODEL` |
| Presentation | BEx / AfO / WebI Report | `outputs/sac_stories/SAC_*.json` | `CONSUMES` |
| Orchestration | Process Chain (`RSPC`) | `outputs/task_chains/TC_*.json` | `TRIGGERS` |
| Security | Analysis Authorization (`RSEC*`) | `outputs/data_access_controls/DAC_*.json` | `AUTHORIZES` |

Use the existing edge taxonomy from `bw_bdc_migration/kb-architecture-and-schemas/references/schemas-dependency-validation-query.md` (`FEEDS`, `READS`, `JOINS`, `UNIONS`, `LOOKS_UP`, `FILTERS_WITH`, `AUTHORIZES`, `TRIGGERS`, `CONSUMES`, `MERGES`) and add `MIGRATES_TO` for BW-to-Datasphere bridge edges.

---

## 3. Object-Level & Column-Level Lineage Output Schema (`outputs/00_lineage_map.json`)

`outputs/00_lineage_map.json` is a **mandatory pre-generation artifact** built by `work/build_lineage.py` (after the Completeness Gate and before `work/generate_csn.py`). It serves as the single source of truth for canonical target names, topological build order, cross-object references, and column-level mappings:

```json
{
  "schema_version": "1.1",
  "generated_from": "work/archive_index.json",
  "name_registry": {
    "BW:RSDS:0FI_GL_14": "RT_0FI_GL_14",
    "BW:IOBJ:0COMP_CODE": "DIM_0COMP_CODE",
    "BW:ADSO:ZFIGL_O1": "LT_ZFIGL_O1",
    "BW:HCPR:HCPR_FIN": "VW_HCPR_FIN",
    "BW:ELEM:FIN_PL": "AM_FIN_PL"
  },
  "topological_tiers": {
    "tier_0_acquisition": ["RT_0FI_GL_14", "RF_0FI_GL_14"],
    "tier_1_master_data": ["DIM_0COMP_CODE", "TXT_0COMP_CODE", "HIER_0GL_ACCOUNT"],
    "tier_2_persistence": ["LT_ZFIGL_O1", "TF_ZFIGL_O1"],
    "tier_3_views": ["VW_HCPR_FIN"],
    "tier_4_analytic_models": ["AM_FIN_PL"],
    "tier_5_consumption_ops_sec": ["SAC_FIN_PL", "TC_FIN_DAILY", "DAC_FIN_AUTH"]
  },
  "cycles": [
    {
      "members": ["ADSO:ZFIGL_O1", "TRFN:ZTRFN_SELF"],
      "broken_edge": {"source": "ADSO:ZFIGL_O1", "target": "TRFN:ZTRFN_SELF", "edge_type": "LOOKS_UP"},
      "cycle_detected": true,
      "needs_review": true
    }
  ],
  "unresolved_refs": [
    {
      "referenced_by": "BW:ADSO:ZFIGL_O1",
      "missing_object": "BW:IOBJ:0FISCVARNT",
      "edge_type": "READS",
      "severity": "BLOCKING",
      "abap_extractor": "outputs/abap_extractors/Z_BW_GAP_EXTRACT_IOBJ.abap"
    }
  ],
  "orphan_candidates": [],
  "duplicate_candidates": [],
  "object_lineage": [
    {
      "source_system": "BWD",
      "source_type": "ADSO",
      "source_name": "ZFIGL_O1",
      "target_type": "LOCAL_TABLE",
      "target_name": "LT_ZFIGL_O1",
      "target_file": "outputs/local_tables/LT_ZFIGL_O1.json",
      "upstream_sources": ["RT_0FI_GL_14"],
      "transformations": ["TF_ZFIGL_O1"],
      "downstream_targets": ["VW_HCPR_FIN", "AM_FIN_PL"],
      "confidence": "extracted",
      "flags": ["_incompleteFields: false", "abap_routine_review: false"]
    }
  ],
  "column_lineage": [
    {
      "target_object": "LT_ZFIGL_O1",
      "target_column": "AMOUNT_LC",
      "target_type": "cds.Decimal(17,2)",
      "source_object": "0FI_GL_14",
      "source_column": "DMBTR",
      "via_transformation": "TF_ZFIGL_O1",
      "rule_kind": "direct_map",
      "rule_summary": "Direct field mapping; currency ref WAERS -> CURRENCY_KEY",
      "needs_review": false
    }
  ],
  "gaps": [
    {
      "object": "TF_ZFIGL_EXPERT",
      "reason": "ABAP expert routine; column-level lineage cannot be statically proven without code review",
      "severity": "high"
    }
  ]
}
```

### Approved Lineage Rules
- **`name_registry`**: Sanitize and resolve collisions once per BW object before emitting any CSN reference (`[A-Za-z0-9_]`, max 100 chars for tables/views, max 60 chars for Analytic Models).
- **`topological_tiers`**: Order all CSN generation and post-gen validation strictly from `tier_0_acquisition` through `tier_5_consumption_ops_sec` (with intra-tier ordering for `VW_*`→`VW_*` and `ADSO`→`ADSO` flows).
- **`cycles`**: Break `LOOKS_UP` or self-load cycles only for topological ordering and mark `cycle_detected: true` (`needs_review: true`).
- **`unresolved_refs`**: Unresolved references—including missing SAP-delivered `0*` InfoObjects—are `BLOCKING` and must emit targeted read-only ABAP extractor(s) (e.g., `outputs/abap_extractors/Z_BW_GAP_EXTRACT_IOBJ.abap`) rather than dangling `DIM_*` targets.
- **`orphan_candidates`**: Flag objects with zero active downstream consumers and no `LOOKS_UP`/export usage; never auto-skip without explicit user sign-off.
- **`duplicate_candidates`**: Flag consolidation candidates only; never auto-merge.

### Column-Level `rule_kind` Values
- `direct_map` — 1:1 rename or pass-through
- `constant` — hard-coded value assignment
- `formula` — deterministic expression / CKF / SQL expression
- `lookup` — master-data attribute or DSO/aDSO lookup (`LOOKS_UP` edge)
- `abap_routine_unparsed` — start/end/expert/field routine requiring manual review (`needs_review: true`)
- `inferred` — target field/type inferred due to missing source metadata (`needs_review: true`)
- `unmapped` — source column dropped or target column has no source yet (`needs_review: true`)

---

## 4. Extracting Lineage Directly from Datasphere CSN JSON Exports

When inspecting exported or generated Datasphere CSN JSON files (`outputs/**/*.json` or customer exports), extract internal lineage statically in Python without guessing undocumented APIs:

1. **Entities & Views (`definitions.<obj>`)**:
   - Read `query.SELECT.from` to collect direct upstream sources (handles `ref`, nested `join` trees with `args`, and `union` branches).
   - Inspect `elements.<col>` for:
     - `type` / `length` / `precision` / `scale`
     - `Association` entries (`target` -> dimension/text/hierarchy dependency)
     - Expression refs (`{"=": ...}` -> column-level dependencies inside calculated columns)
     - Semantics annotations (`@Semantics.amount.currencyCode`, `@Semantics.quantity.unitOfMeasure`, `@Semantics.text`)
2. **Analytic Models (`AM_*.json`)**:
   - Read `businessLayerDefinitions` and underlying `ANALYTICAL_CUBE` source references to link measures, restricted/calculated measures, variables, and dimension associations back to Views/Local Tables.
3. **Companion Specs (`RF_*`, `TF_*`, `TC_*`, `DAC_*`, `SAC_*`)**:
   - Extract explicit source/target object references (flow source/target datasets, task chain step dependencies, DAC target entity references, SAC Story model references).
4. **Honesty Check**:
   - Mark any edge recovered only by name heuristic (e.g., matching prefixes without explicit `from`/`target` metadata) as `"confidence": "inferred"`, never `"extracted"`.
   - Separate verified CSN references from ABAP/routine mappings that still need human verification.

---

## 5. Modeling Practices That Preserve Clean Lineage
- Use **Graphical Views** for joins, unions, projections, and standard calculated columns so business users can inspect visual lineage directly in Datasphere.
- Reserve **SQL Views** for logic Graphical Views cannot express (window functions, recursive CTEs, complex unions), and keep column names/aliases explicit and documented.
- Model shared master data (`0COMP_CODE`, `0GL_ACCOUNT`, `0MATERIAL`, `0CALDAY`, `TCUR*`) once in a foundation layer/space as Wave 0 dimensions so fact-to-dimension lineage stays clean and reusable.
- Avoid hidden duplicate logic: check `dependency-graph-wave-planning` duplicate fingerprinting before creating separate Views/Analytic Models for similar queries.
- Never silently drop ABAP/routine provenance — record `source_transformation_id`, `rule_kind`, and `needs_review: true` in both `00_lineage_map.json` and `00_gaps_and_review_report.md`.

---

## Verify Before Relying on This
- Confirm current **SAP Datasphere Impact & Lineage Analysis** UI capabilities, **Catalog** integration, and supported export/API/CLI options in the SAP Help Portal (`https://help.sap.com/docs/SAP_DATASPHERE`) for your exact tenant release.
- Verify **SAP Business Data Cloud (BDC) Catalog** cross-component lineage coverage (Datasphere ↔ Data Products ↔ SAP Databricks ↔ SAC) against current SAP Help documentation — do not assume full automated column-level lineage across every BDC component without tenant verification.
- Confirm whether customer **SQLScript / AMDP / ABAP routine** internals require manual sign-off or third-party lineage scanners (e.g., Purview/Collibra/Alation) for regulatory/audit compliance.
