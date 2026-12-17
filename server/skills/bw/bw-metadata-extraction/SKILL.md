---
name: bw-metadata-extraction
description: Metadata extraction catalog (KB-02) for SAP BW 7.5 on HANA, BW/4HANA, and BusinessObjects: Readiness Check exports, BW repository table families, released tools/APIs, BW Query and InfoProvider extraction patterns, dependency where-used tables, and canonical JSON output templates with strict release verification rules.
---

# BW and BusinessObjects Metadata Extraction (KB-02)

## Purpose
Guide Agent A (Discovery Agent) on how to extract metadata safely and read-only from SAP BW 7.5 and SAP BusinessObjects without relying on unverified internal table schemas or requesting credentials.

## Workflow
1. Prefer **released SAP extraction tools first**: SAP Readiness Check for BW/4HANA (`RC_COLLECT_ANALYSIS_DATA` / `/SDF/RC_START_CHECK`, SAP Note 3061594), BW/4HANA Pre-Check (`RS_B4HANA_CONVERSION_CONTROL`), and custom-code scan (`RS_B4HANA_LOG_DISPLAY`, SAP Note 2462639).
2. Read `references/bw-repository-and-apis.md` for BW repository table families, released FM/BAPI/ADT interfaces, permissions, and version limits.
3. Read `references/extraction-payloads-and-bo-metadata.md` for canonical ABAP/REST extraction logic patterns and target JSON payload schemas for BW and BusinessObjects (CMS / RESTful BI SDK).

## References
- `references/bw-repository-and-apis.md`
- `references/extraction-payloads-and-bo-metadata.md`

## Output requirements
- State object types covered, prerequisites, read-only authorization requirements, and release applicability.
- Explicitly flag internal `RS*` repository tables as version-sensitive and instruct verification in `SE11`/`DD03L` on the target BW system.

## Guardrails
- Never invent SAP table fields, unreleased function modules, or claim internal `RS*` schemas are identical across BW 7.5 SPs and BW/4HANA.
- Never request SAP passwords, tokens, or execute destructive changes; all extraction is read-only.
- Cite SAP Notes from `SOURCES.md` and mark unverified field details as `needs-review`.
