---
sources:
  - https://answers.sap.com/t5/technology-blogs-by-sap/new-version-of-sap-readiness-check-for-sap-bw-4hana-is-now-live/ba-p/13504387
  - https://community.sap.com/t5/technology-blog-posts-by-sap/sap-datasphere-sap-bw-bridge-demystifying-the-remote-conversion/ba-p/13567584
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
applies_to: SAP BW 7.5 on HANA (verify SP in SE11/SAP for Me)
last_reviewed: 2026-12-16
confidence: partially-verified
---

# BW Metadata Extraction Catalog (KB-02)

## 1. Released Readiness & Pre-Check Interfaces (Preferred First)
| Method | Objects Covered | Prerequisites / Permissions | Notes & Evidence |
|---|---|---|---|
| **SAP Readiness Check for BW/4HANA** | InfoProviders, object counts, custom code, add-ons, HANA sizing, simplification items | SAP Note 3061594; ST-PI / Readiness Check transport; `S_DEVELOP`/`S_RS_*` display | Produces structured ZIP/JSON/Excel inventory safely without custom table scraping |
| **BW/4HANA Conversion Pre-Check** (`RS_B4HANA_CONVERSION_CONTROL` / `RS_B4HANA_LOG_DISPLAY`) | Compatibility of classic objects, transformations, custom ABAP interfaces | SAP Notes 2421930, 2462639; display/execute `SA38` | Detects incompatible objects and ABAP API usage |
| **BW Modeling Tools / ADT Metadata APIs** | ADSOs, CompositeProviders, Open ODS Views, BW Queries (7.5+) | Eclipse BW-MT / ADT services (`SICF` `/sap/bw/modeling`); Note 1944835 | Structured XML/EMF definitions for HANA-era BW objects |
| **ODP / ODQ Monitor (`ODQMON`)** | Active ODP queues, subscribers, delta status | SAP Notes 2232584, 2481315; `S_ROOSOURCE` / ODQ display | Confirms which DataSources are ODP-ready vs legacy PSA |

## 2. BW Repository Table Families (Internal — Verify Exact Columns in `SE11` / `DD03L`)
> **Critical Rule**: SAP internal `RS*` tables are NOT guaranteed stable across BW 7.x releases and BW/4HANA. Always inspect `DD03L` in the customer's exact BW 7.5 SP before running extraction queries, and filter `OBJVERS = 'A'` (Active) where applicable.

| Domain | Well-Known Table Families (Verify in SE11) | Purpose |
|---|---|---|
| **TLOGO & Where-Used** | `TADIR`, `RSOTLOGO*`, `RSOOBJXREF` | Object directory, TLOGO object types, cross-reference/where-used dependencies |
| **InfoObjects** | `RSDIOBJ`, `RSDCHABAS`, `RSDKYF`, `RSDBCHATR` | InfoObject catalog, characteristic/key figure properties, compounding, attributes |
| **ADSO / DSO / Cube** | `RSOADSO`, `RSOADSOT`, `RSDODSO`, `RSDCUBE` | ADSO modeling properties, classic DSO/InfoCube metadata |
| **CompositeProvider / Multi** | `RSOHCPR`, `RSDICMULTI` | CompositeProvider XML/metadata (`HCPR`), MultiProvider component mapping |
| **Transformations & DTPs** | `RSTRAN`, `RSTRANRULE`, `RSTRANFIELD`, `RSBKDTP` | Transformation source/target, rule types, routine IDs, DTP extraction/filter settings |
| **Process Chains** | `RSPCCHAIN`, `RSPCCHAINATTR`, `RSPCVARIANT`, `RSPCLOGCHAIN` | Chain topology, variant types, predecessor/successor links, runtime history |
| **BW Queries (BEx)** | `RSRREPDIR`, `RSZCOMPDIR`, `RSZELTDIR`, `RSZELTXREF`, `RSZCALC`, `RSZRANGE`, `RSZGLOBV` | Query directory, query elements, component cross-refs, formulas, selections, variables |
| **DataSources** | `RSDS`, `RSDSSEG`, `ROOSOURCE`, `ROOSATTR` | BW DataSource definitions, ECC/S4 extractor delta types, ODP exposure |
| **Hierarchies** | `RSHIEDIR`, `RSHIERNODE` (and `/BIC/H*` generated tables) | Hierarchy directory, versions, interval/node metadata |
| **Authorizations** | `RSECHIE*`, `RSECVAL*`, `RSECUSERAUTH`, `AGR_1251` | Analysis authorization definitions, user assignments, PFCG `S_RS_AUTH` |

## 3. Required Extraction Permissions (Read-Only)
- SAP dialog/system extract user with **read-only** authorizations only: `S_TABU_NAM` / `S_TABU_DIS` (scoped to `RS*`/`TADIR`), `S_RS_ADMWB`, `S_RS_COMP` (display `03`), `S_RS_AUTH` (display), `S_RFC` (for BAPI/ADT read calls). Never grant `S_DEVELOP` change or transport rights (`S_TRANSPRT`).

## 4. Known Limitations
- Complex CompositeProvider joins, ADSO partition settings, and BW Query cell definitions are often stored in compressed/XML blobs (`XML_UI` / `XSTRING`) inside repository tables—use **ADT/BW-MT APIs** or **SAP-delivered read APIs** (`CL_RSO_ADSO`, `CL_RSO_HCPR`, `CL_RSZ_QRY*`—verify class existence in `SE24`) rather than parsing raw binary blobs manually.
- ABAP routine source code resides in generated `GP*` / `CL_*` ABAP includes (`REPOSRC`) linked from `RSTRANRULE` routine IDs; requires separate ABAP AST/code scan (`RS_B4HANA_LOG_DISPLAY` or custom read-only `READ REPORT` parser).

## Verify before relying on this
- Exact column names and active-version flags (`OBJVERS = 'A'`) in `SE11` on the customer's BW 7.5 support package.
- Whether `CL_RSO_*` / `BAPI_*` interfaces are released or internal in the target SP (SAP Note 2462639).
