---
name: datasphere-csn-generation
description: Generates per-object SAP Datasphere CSN (Core Schema Notation JSON) files and companion deployment specs organized into typed folders from an uploaded SAP BW metadata archive (ZIP/JSON/CSV/XML). Covers Remote Tables, Dimensions, Texts, Hierarchies, Local Tables, Views (Graphical/SQL), Analytic Models, Replication Flows, Transformation Flows, Task Chains, Data Access Controls, and SAC Stories. Use IMMEDIATELY whenever a user uploads a BW metadata archive or asks to generate Datasphere CSN / target models from BW metadata.
---

# SAP Datasphere CSN Generation from BW Metadata

## Purpose
Turn an uploaded SAP BW metadata export (`uploads/*.zip`, JSON, CSV, or XML) into **per-object SAP Datasphere CSN/JSON (`.json`) files** and companion deployment specifications organized into dedicated folders under `outputs/`.

Do **not** block on chat intake questions when a metadata archive is provided, **and do not generate skeleton, placeholder, or derived target files when required metadata is missing**. First run a strict completeness check against the uploaded metadata. If blocking gaps exist (missing field schemas, missing DataSource segments, missing hierarchy node/directory tables, missing process chains `RSPC`, missing analysis authorizations `RSEC*`, unreadable ABAP routine source, missing query/variable metadata, or unresolved object references), **stop before CSN generation**: publish `outputs/00_gaps_and_review_report.md` plus **read-only ABAP extraction report(s)** in `outputs/abap_extractors/` so the user can fill the gaps and re-upload the supplemented export first. Proceed to generate per-object CSN/JSON files only once the data is complete (or for an explicitly user-approved subset).

## Output Folder Layout (Mandatory)
Every generated object must be saved as its own `.json` file (matching SAP Datasphere Data Builder CSN/JSON import and `datasphere` CLI `--file-path <file>.json`) named after its target Datasphere technical name inside its type folder under `outputs/`:

- `outputs/remote_tables/RT_<OBJECT>.json` — BW DataSources (`RSDS`), ECC/S4 extractors, Open ODS remote sources
- `outputs/dimensions/DIM_<OBJECT>.json` — BW InfoObject Characteristics (`#DIMENSION`) with keys, attributes, and associations
- `outputs/texts/TXT_<OBJECT>.json` — BW InfoObject Texts (`#TEXT`) with `LANGU` key and `@Semantics.text`
- `outputs/hierarchies/HIER_<OBJECT>.json` — BW InfoObject Hierarchies (`@Hierarchy.parentChild` or level-based)
- `outputs/local_tables/LT_<OBJECT>.json` — BW aDSOs (Standard, Write-Optimized, Direct Update), InfoCubes, Classic DSOs (`#FACT` / staging)
- `outputs/views/VW_<OBJECT>.json` — CompositeProviders (`HCPR`), MultiProviders, Open ODS Views, InfoSets (Graphical/SQL Views)
- `outputs/analytic_models/AM_<OBJECT>.json` — BW Queries (CKFs, RKFs, variables, filters, structures, exception aggregation)
- `outputs/replication_flows/RF_<OBJECT>.json` — Source-to-Datasphere Replication Flow specs (delta/initial load)
- `outputs/transformation_flows/TF_<OBJECT>.json` (and `TF_<OBJECT>.sql`) — BW Transformations + DTPs with SQL/SQLScript conversion & classification
- `outputs/task_chains/TC_<OBJECT>.json` — BW Process Chains mapped to Datasphere Task Chains & schedules
- `outputs/data_access_controls/DAC_<OBJECT>.json` — BW Analysis Authorizations mapped to Datasphere Data Access Controls (DAC)
- `outputs/sac_stories/SAC_<OBJECT>.json` — SAC Story blueprints reconstructed from BW Queries / WebI reports
- `outputs/00_lineage_map.json` — **Mandatory pre-generation** object-level & column-level BW→Datasphere lineage graph (`schema_version: "1.1"`), canonical `name_registry`, `topological_tiers`, `cycles`, `unresolved_refs`, `orphan_candidates`, and `duplicate_candidates`
- `outputs/00_csn_generation_manifest.json` — Machine-readable inventory of all generated files, counts, tier counts, lineage reference, cross-reference validation summary, and source-to-target mappings
- `outputs/00_gaps_and_review_report.md` — Blocking/non-blocking data gaps, missing SAP tables/fields, custom ABAP/customer-exit routines requiring human review, lineage findings (cycles/orphans/duplicates), and validation checks
- `outputs/abap_extractors/Z_BW_GAP_EXTRACT_<TOPIC>.abap` (+ `README.md`) — Read-only ABAP extraction reports generated when blocking metadata or lineage gaps exist, so the user can extract missing data and re-upload before CSN generation runs

## Workflow
1. Read `references/csn-object-schemas.md`, `references/bw-to-csn-mapping-rules.md`, and `references/lineage-and-impact-analysis.md` (and `bw_bdc_migration/dependency-graph-wave-planning` for graph algorithms).
2. Unpack once into `work/extracted/` (if not already present) and run **one consolidated inspection script** to cache `work/archive_index.json` (object counts, provider/query/lineage summary, warnings/exits summary, and completeness-gate checks); reuse `work/archive_index.json` on follow-up turns instead of running dozens of small `bash` probes.
3. **Completeness Gate (Mandatory before lineage/generation):** If blocking metadata gaps are detected (including missing `0*` or unresolved InfoObjects), do **not** run `work/build_lineage.py` or `work/generate_csn.py`. Instead, write `outputs/00_gaps_and_review_report.md` and read-only ABAP extraction report(s) under `outputs/abap_extractors/` (following `bw/bw-metadata-extraction` guardrails: verify `RS*` columns in `SE11`/`DD03L`, `OBJVERS = 'A'`, read-only only, no credentials/transports), and instruct the user to fill the remaining data gaps and re-upload first.
4. **Full End-to-End Lineage Graph (Mandatory before CSN generation):** Write and run `work/build_lineage.py` to parse **all** object edges and field/column-lineage edges from `work/extracted/` (not just index samples), emitting `work/lineage_graph.json` and `outputs/00_lineage_map.json` with a single canonical collision-free `name_registry`, backward/forward BFS closures, cycle flags (break `LOOKS_UP`/self-load cycles only for ordering, record `cycle_detected: true`), `orphan_candidates` (flag only; do not auto-skip without sign-off), `duplicate_candidates` (flag only; do not auto-merge), and **topological build tiers** (Tier 0 → Tier 5). **Lineage Integrity Check:** if unresolved blocking references appear (including missing `0*` InfoObjects), stop before `work/generate_csn.py`, update `outputs/00_gaps_and_review_report.md`, and emit targeted ABAP extractor(s) (e.g. `Z_BW_GAP_EXTRACT_IOBJ.abap`).
5. **Lineage-Driven CSN Generation:** Once the Completeness Gate and Lineage Integrity Check pass (or the user explicitly approves a scoped subset), write and run `work/generate_csn.py` consuming `outputs/00_lineage_map.json` and `work/lineage_graph.json` as the single source of truth. Emit every per-object `.json` file into its typed `outputs/<folder>/` directory strictly in **topological tier order (Tier 0 `RT_*`/`RF_*` → Tier 1 `DIM_*`/`TXT_*`/`HIER_*` → Tier 2 `LT_*`/`TF_*` → Tier 3 `VW_*` → Tier 4 `AM_*` → Tier 5 `SAC_*`/`TC_*`/`DAC_*`)**.
6. **Validation:** Validate every generated JSON with `json.loads`, run a **cross-reference integrity check** (every `from.ref`, association `target`, `sourceModel` key, `targetEntity`, `TF_*` source/target, and `SAC_*` `analyticModel` resolves cleanly to a generated object or approved exception), and write `outputs/00_csn_generation_manifest.json` linking back to `outputs/00_lineage_map.json`.
7. Summarize exact counts from `outputs/00_csn_generation_manifest.json`, key lineage findings (tiers, cycles, orphans, duplicates), and any accepted exceptions or human-review items from `outputs/00_gaps_and_review_report.md`.

## References
- `references/csn-object-schemas.md`
- `references/bw-to-csn-mapping-rules.md`
- `references/lineage-and-impact-analysis.md` (Datasphere Impact & Lineage Analysis + unified BW → Datasphere object/column lineage)

## Guardrails
- **Never use SAP BW Bridge** (`bw-bridge` is excluded). Target Greenfield SAP Datasphere + SAC (or BDC Data Products where requested).
- **Never generate CSNs directly by isolated object type** before resolving `outputs/00_lineage_map.json` via `work/build_lineage.py` and passing both the Completeness Gate and Lineage Integrity Check.
- **Never simulate file creation** in chat; always write real files into `outputs/<folder>/` via Python/tools and verify them on disk.
- **Technical honesty**: CSN entities (`remote_tables`, `dimensions`, `texts`, `hierarchies`, `local_tables`, `views`) use standard Datasphere CSN `definitions`; Analytic Models (`AM_<QUERY>.json`) combine `definitions` (`ANALYTICAL_CUBE`) + `businessLayerDefinitions`; Replication Flows, Transformation Flows, Task Chains, DACs, and SAC Stories use Datasphere repository / companion deployment specs and must be labeled accordingly.
- **Preserve semantics**: Never silently drop currency/unit references (`WAERS`/`MEINS`), exception aggregation, customer-exit variables, ABAP start/end/expert routines, or analysis authorizations—flag them in the object metadata and `00_gaps_and_review_report.md`.
