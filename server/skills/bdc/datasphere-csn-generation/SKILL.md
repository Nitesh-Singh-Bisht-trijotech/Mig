---
name: datasphere-csn-generation
description: Generates per-object SAP Datasphere CSN (Core Schema Notation JSON) files and companion deployment specs organized into typed folders from an uploaded SAP BW metadata archive (ZIP/JSON/CSV/XML). Covers Remote Tables, Dimensions, Texts, Hierarchies, Local Tables, Views (Graphical/SQL), Analytic Models, Replication Flows, Transformation Flows, Task Chains, Data Access Controls, and SAC Stories. Use IMMEDIATELY whenever a user uploads a BW metadata archive or asks to generate Datasphere CSN / target models from BW metadata.
---

# SAP Datasphere CSN Generation from BW Metadata

## Purpose
Turn an uploaded SAP BW metadata export (`uploads/*.zip`, JSON, CSV, or XML) into **per-object SAP Datasphere CSN/JSON (`.json`) files** and companion deployment specifications organized into dedicated folders under `outputs/`.

Do **not** block CSN generation waiting for chat intake answers when a metadata archive is provided. Infer structure directly from the uploaded metadata, generate all target CSNs and companion specs, and log any missing metadata or manual review items in `outputs/00_gaps_and_review_report.md`.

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
- `outputs/00_csn_generation_manifest.json` — Machine-readable inventory of all generated files, counts, and source-to-target mappings
- `outputs/00_gaps_and_review_report.md` — Missing fields, custom ABAP/customer-exit routines requiring human review, and validation checks

## Workflow
1. Read `references/csn-object-schemas.md` for the exact Datasphere CSN/JSON templates (`$version: "1.0"`, `version.csn: "1.0"`, `definitions`, `businessLayerDefinitions` for Analytic Models, `{"#": ...}` enums, `{"=": ...}` refs, and companion JSON specs).
2. Read `references/bw-to-csn-mapping-rules.md` for Datasphere technical-name limits/sanitization, BW-to-CDS type mapping, object-to-folder routing, missing-diagram objects (Open ODS, InfoSets, Process Chains, Authorizations, Currency/Unit tables), and Python generator patterns.
3. Unpack once into `work/extracted/` (if not already present) and run **one consolidated inspection script** to cache `work/archive_index.json` (object counts, provider/query/lineage map, warnings/exits summary); reuse `work/archive_index.json` on follow-up turns instead of running dozens of small `bash` probes.
4. Write a clean Python script (`work/generate_csn.py`) that parses all discovered BW objects and emits every per-object `.json` file into its typed `outputs/<folder>/` directory, then validates every generated JSON file (`json.loads`).
5. Summarize exact counts from `outputs/00_csn_generation_manifest.json` and highlight gaps from `outputs/00_gaps_and_review_report.md`.

## References
- `references/csn-object-schemas.md`
- `references/bw-to-csn-mapping-rules.md`
- `references/lineage-and-impact-analysis.md` (Datasphere Impact & Lineage Analysis + unified BW → Datasphere object/column lineage)

## Guardrails
- **Never use SAP BW Bridge** (`bw-bridge` is excluded). Target Greenfield SAP Datasphere + SAC (or BDC Data Products where requested).
- **Never simulate file creation** in chat; always write real files into `outputs/<folder>/` via Python/tools and verify them on disk.
- **Technical honesty**: CSN entities (`remote_tables`, `dimensions`, `texts`, `hierarchies`, `local_tables`, `views`) use standard Datasphere CSN `definitions`; Analytic Models (`AM_<QUERY>.json`) combine `definitions` (`ANALYTICAL_CUBE`) + `businessLayerDefinitions`; Replication Flows, Transformation Flows, Task Chains, DACs, and SAC Stories use Datasphere repository / companion deployment specs and must be labeled accordingly.
- **Preserve semantics**: Never silently drop currency/unit references (`WAERS`/`MEINS`), exception aggregation, customer-exit variables, ABAP start/end/expert routines, or analysis authorizations—flag them in the object metadata and `00_gaps_and_review_report.md`.
