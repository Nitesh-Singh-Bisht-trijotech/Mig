---
sources:
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/getting-started-building-an-on-premise-data-warehouse-using-sap-bw-4hana/describing-infoproviders_d2a8fc08-15d3-4a64-bf9b-02edf06e0398
  - https://help.sap.com/docs/SAP_DATASPHERE
applies_to: SAP BW 7.x / BW on HANA / BW/4HANA to SAP Datasphere
last_reviewed: 2026-12-17
confidence: engineering-practice
---

# BW-to-CSN Mapping Rules & Generator Guidance

## 1. BW Data Type → SAP CDS Type Mapping
| BW / ABAP Type (`DATATP` / internal) | CDS Type (`elements.<col>.type`) | Notes |
|---|---|---|
| `CHAR`, `CLNT`, `LANG`, `NUMC`, `UNIT`, `CUKY`, `SSTR`, `STRG` | `cds.String` | Preserve `length`; add `@Semantics.currencyCode: true` for `CUKY`, `@Semantics.unitOfMeasure: true` for `UNIT`, `@Semantics.language: true` for `LANG` |
| `DATS` | `cds.Date` | 8-char YYYYMMDD |
| `TIMS` | `cds.Time` | 6-char HHMMSS |
| `DEC`, `CURR`, `QUAN`, `FLTP` | `cds.Decimal` | Preserve `precision` & `scale` (for `FLTP`, `cds.Double`); attach `@Semantics.amount.currencyCode` / `@Semantics.quantity.unitOfMeasure` when referenced |
| `INT1`, `INT2`, `INT4` | `cds.Integer` | 32-bit signed integer |
| `INT8` | `cds.Integer64` | 64-bit integer |
| `TIMESTMP` / `UTCLONG` | `cds.Timestamp` | UTC timestamp |
| `RAW` / `LRAW` / `RAWSTRING` | `cds.LargeBinary` | Flag if used in keys or joins |
| Unknown / missing in extract | **BLOCKING GAP** (do not invent) | Stop CSN generation, list in `00_gaps_and_review_report.md`, and emit read-only ABAP extractor to fetch the field definition. Only fall back to `cds.String` (length 255) + `inferredType: true` if the user explicitly overrides the gate |

## 2. Complete Object Coverage (Including Items Missing from High-Level Diagrams)
| BW Source Object | Target Output Folder | CSN / Spec Type |
|---|---|---|
| DataSource (`RSDS`), ECC/S4 Extractor | `outputs/remote_tables/` & `outputs/replication_flows/` | Remote Table CSN + Replication Flow spec |
| InfoObject Characteristic (`IOBJ` CHA) | `outputs/dimensions/` | Dimension CSN (`#DIMENSION`) + attribute associations |
| InfoObject Texts (when `TXT` enabled) | `outputs/texts/` | Text CSN (`#TEXT`) |
| InfoObject Hierarchy (when `HIER` enabled) | `outputs/hierarchies/` | Hierarchy CSN (`@Hierarchy.parentChild`) |
| ADSO (Standard, Write-Opt, Direct), InfoCube, Classic DSO | `outputs/local_tables/` | Local Table CSN (`#FACT` / `#DIMENSION` / staging) |
| CompositeProvider (`HCPR`), MultiProvider (`MPRO`), Open ODS View (`FBPA`), InfoSet (`ISET`) | `outputs/views/` | View CSN (joins / unions / projections) |
| BW Query (`ELEM` / Query) | `outputs/analytic_models/` & `outputs/sac_stories/` | Analytic Model spec + SAC Story blueprint |
| Transformation (`TRFN`) + DTP (`DTP`) | `outputs/transformation_flows/` | Transformation Flow JSON + `.sql` conversion stub |
| Process Chain (`RSPC`) | `outputs/task_chains/` | Task Chain JSON spec |
| Analysis Authorizations (`RSEC*`) | `outputs/data_access_controls/` | Data Access Control JSON spec |
| Currency / Unit Tables (`TCUR*`, `T006*`) | `outputs/local_tables/` (if referenced) + `00_gaps_and_review_report.md` | Referenced conversion tables |

## 3. Handling Any Uploaded BW Metadata ZIP Format
When `uploads/*.zip` is inspected in the sandbox:
1. Extract cleanly into `work/extracted/` with Python `zipfile`.
2. Discover the archive structure dynamically (never assume fixed filenames):
   - Structured extractor JSONs (e.g., `00_manifest.json`, `01_summary/`, `02_adso/`, `03_infoobjects/`, `04_composite/`, `05_transformations/`, `06_chains/`, `07_queries/`, `08_loading/`, etc.)
   - Flat CSV / TSV / XLSX tables (e.g., `RSDODSO`, `RSDIOBJ`, `RSTS`, `RSZCOMPDIR`, `RSBKDTPT`, Readiness Check exports)
   - XML exports (BW metadata XML / BO WebI/Universe exports)
3. **Run `work/build_lineage.py` BEFORE `work/generate_csn.py` (Mandatory):**
   - Parse **all** object-level edges and column/field-lineage edges from `work/extracted/` (never only index samples/histograms).
   - Build a single **canonical target-name registry** (`name_registry`: `source_id -> target_name`) once per BW object per SAP Datasphere's *Rules for Technical Names* (`[A-Za-z0-9_]` only — no `.`, `-`, or `/`; no reserved `DWC_`/`SAP_` prefixes; max **100** chars for tables/views/E-R models and **60** chars for Analytic Models and Analytical Dataset views) using prefix + sanitized BW name (`re.sub(r"[^A-Za-z0-9_]+", "_", obj_name).strip("_")`, truncating/hash-suffixing if exceeding 60/100 chars) and enforce collision uniqueness across the entire graph **before** emitting any CSN reference.
   - Compute **6 topological build tiers** (with intra-tier ordering for `VW_*`→`VW_*` and `ADSO`→`ADSO` dependencies):
     - `tier_0_acquisition`: `RT_*` (Remote Tables) + `RF_*` (Replication Flows)
     - `tier_1_master_data`: `DIM_*`, `TXT_*`, `HIER_*` (shared foundation master data first)
     - `tier_2_persistence`: `LT_*` (Local Tables) + `TF_*` (Transformation Flow JSON/SQL)
     - `tier_3_views`: `VW_*` (CompositeProviders, MultiProviders, Open ODS, InfoSets)
     - `tier_4_analytic_models`: `AM_*` (BW Queries)
     - `tier_5_consumption_ops_sec`: `SAC_*`, `TC_*`, `DAC_*`
   - Break `LOOKS_UP`/self-load cycles only for sort order while flagging `cycle_detected: true` (`needs_review`); flag `orphan_candidates` (do not auto-skip without user sign-off) and `duplicate_candidates` (do not auto-merge).
   - Write `work/lineage_graph.json` and `outputs/00_lineage_map.json` (`schema_version: "1.1"`). If blocking unresolved references appear (including missing SAP-delivered `0*` InfoObjects), stop CSN generation, update `outputs/00_gaps_and_review_report.md`, and emit read-only ABAP gap extractor(s) (e.g. `outputs/abap_extractors/Z_BW_GAP_EXTRACT_IOBJ.abap`).
4. Write a single reusable generator script `work/generate_csn.py` that:
   - Reads `outputs/00_lineage_map.json` and `work/lineage_graph.json` as its **single source of truth** for generation order, target names, `from.ref`, association targets, and column-level mappings (`rule_kind`).
   - Emits files strictly in **topological tier order (`tier_0_acquisition` → `tier_5_consumption_ops_sec`)** into their target folders (`outputs/remote_tables/`, `outputs/dimensions/`, `outputs/texts/`, `outputs/hierarchies/`, `outputs/local_tables/`, `outputs/views/`, `outputs/analytic_models/`, `outputs/replication_flows/`, `outputs/transformation_flows/`, `outputs/task_chains/`, `outputs/data_access_controls/`, `outputs/sac_stories/`), saving each as `<TECH_NAME>.json` (matching Datasphere Data Builder CSN/JSON import & `datasphere` CLI).
   - Validates **every** generated `.json` file with `json.loads` **and** runs a **post-generation cross-reference check** covering:
     - `definitions.*.elements.*.target` (associations)
     - `definitions.*.query.SELECT.from` (upstream sources)
     - `businessLayerDefinitions.*.sourceModel` keys (`factSources` / `dimensionSources`)
     - `RF_*.targetEntity`, `TF_*.source`/`target`, `TC_*.steps`, `DAC_*` target refs, and `SAC_*.analyticModel`
     Every reference must resolve to a generated object or an explicitly approved exception.
   - Writes `outputs/00_csn_generation_manifest.json` (linked to `outputs/00_lineage_map.json`, total objects parsed, files written per folder and tier, cross-reference check results, skipped/incomplete objects) and `outputs/00_gaps_and_review_report.md` (missing field schemas, custom ABAP/AMDP routines, customer-exit variables, cycles, orphans, duplicates, non-1:1 query features, currency/unit checks).

## 4. Technical Rules
- **No BW Bridge:** Never emit BW Bridge objects or `bw_bridge` spaces.
- **No invented schemas or skeleton files:** If an uploaded ZIP lacks required metadata—field-level column definitions for an ADSO/DataSource, unknown data types, hierarchy node tables (`RSHIEDIR`/`RSTHIERNODE`), process chains (`RSPC`), analysis authorizations (`RSEC*`), query/variable metadata (`RSZGLOBV`), or ABAP routine source—**do NOT emit skeleton CSNs, placeholder hierarchies, fallback `cds.String` (length 255) schemas, or derived task chains**. Instead, stop CSN generation, document every missing table/field/object in `outputs/00_gaps_and_review_report.md`, and generate **read-only ABAP extraction code** (`outputs/abap_extractors/Z_BW_GAP_EXTRACT_<TOPIC>.abap`, guided by `bw/bw-metadata-extraction`) so the user can fill the gaps and re-upload before generation runs. Only emit partial/scoped objects if the user explicitly overrides the gate after reviewing the gaps.
