---
sources:
  - https://answers.sap.com/t5/technology-blogs-by-sap/new-version-of-sap-readiness-check-for-sap-bw-4hana-is-now-live/ba-p/13504387
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
applies_to: SAP BW 7.5 on HANA, SAP BusinessObjects BI 4.2 / 4.3
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Extraction Logic Patterns and Canonical JSON Payloads (KB-02)

> **Provenance**: `engineering-practice`. Illustrative read-only extraction templates and canonical JSON output formats for Agent A (Discovery Agent). Verify exact ABAP table fields in `SE11` and exact BI Platform REST endpoints in the customer's SAP BI 4.x RESTful Web Services SDK Guide before running in a live landscape.

## 1. Sample ABAP Read-Only Metadata Export Pattern (Illustrative Pseudocode)
```abap
" Read-only discovery pattern (verify exact columns in SE11 for BW 7.5 SPxx)
" Always filter OBJVERS = 'A' (Active) and exclude $TMP unless explicitly in scope.
SELECT compid, infocube, author, last_changed_at
  FROM rsrrepdir
  INTO TABLE @DATA(lt_queries)
  WHERE objvers = 'A'.

" Where-used graph edges via RSOOBJXREF (verify field names in SE11)
SELECT tlogo_dep, objnm_dep, tlogo_used, objnm_used
  FROM rsoobjxref
  INTO TABLE @DATA(lt_xref)
  WHERE objvers = 'A'.
```
For custom transformation ABAP code, combine `RSTRAN` / `RSTRANRULE` metadata with `RS_B4HANA_LOG_DISPLAY` (SAP Note 2462639) rather than regex-guessing generated `GP*` program names.

## 2. Sample Canonical JSON Output — BW Object & Dependency Extract
```json
{
  "extraction_meta": {
    "source_system": "BWP_750_SP26",
    "extractor": "bw_metadata_catalog_v1",
    "extracted_at": "2026-12-16T00:00:00Z",
    "objvers": "A"
  },
  "object": {
    "object_id": "BW:ADSO:ZFI_GL_A01",
    "tlogo": "ADSO",
    "technical_name": "ZFI_GL_A01",
    "description": "GL Line Items Standard ADSO",
    "infoarea": "ZFI_GL",
    "properties": {
      "adso_type": "STANDARD",
      "activate_data": true,
      "write_change_log": true,
      "unique_data_records": false,
      "planning_enabled": false
    },
    "key_fields": ["0COMP_CODE", "0FISCPER", "0AC_DOC_NO", "0ITEM_NUM"],
    "data_fields": ["0GL_ACCOUNT", "0DEB_CRE_LC", "0LOC_CURRCY"]
  },
  "dependencies": [
    {"source": "BW:RSDS:0FI_GL_14_ERP", "target": "BW:ADSO:ZFI_GL_A01", "via": "TRFN:0TRFN_GL_01", "relation": "FEEDS"},
    {"source": "BW:ADSO:ZFI_GL_A01", "target": "BW:HCPR:ZFI_GL_CP01", "via": "HCPR_UNION", "relation": "FEEDS"}
  ]
}
```

## 3. SAP BusinessObjects (BI 4.x) Metadata Extraction Methods
| Target | Supported SAP BI Platform Interfaces (Verify BI 4.2/4.3 SP) | Objects Covered | Permissions |
|---|---|---|---|
| **CMS Repository & Auditing** | BI Platform Java/REST SDK (`biprws/v1/infostore` / CMS `SI_*` queries) | Folders, WebI documents (`CI_INFOOBJECTS`), schedules, recurring instances, Universe links (`SI_UNIVERSE`) | Read-only BI Administrator / Auditor group |
| **WebI Document Spec** | WebI RESTful Web Services SDK (`biprws/raylight/v1/documents/{id}/dataproviders`, `/reports`) | Data providers, query filters, prompts, merged dimensions, variables/formulas, report blocks, charts, sections, ranking, conditional formatting | View + View SQL / Design read rights |
| **Universe UNX / UNV** | Information Design Tool (IDT) Semantic Layer Java SDK (`slsdk`) for `.unx`; Designer COM/SDK for legacy `.unv` | Connections, Data Foundation tables/joins/contexts, Business Layer folders, Dimensions/Measures/Details, `@Prompt`s, security profiles | Universe Designer / IDT read access |

## 4. Sample Canonical JSON Output — WebI Document Extract
```json
{
  "object_id": "BO:WEBI:48291",
  "document_name": "Monthly_Margin_Analysis",
  "folder_path": "/Public Folders/Finance/Profitability",
  "data_providers": [
    {
      "dp_id": "DP0",
      "universe_id": "BO:UNX:Sales_Profitability.unx",
      "universe_context": "Billing_Actuals",
      "objects_selected": ["Company Code", "Fiscal Period", "Net Revenue", "COGS"],
      "query_filters": ["Fiscal Year = @Prompt('Enter Fiscal Year')"]
    }
  ],
  "merged_dimensions": [{"name": "Company Code", "members": ["DP0.Company Code", "DP1.Company Code"]}],
  "variables": [
    {"name": "v_Margin_Pct", "qualification": "Measure", "formula": "=([Net Revenue]-[COGS])/[Net Revenue] In ([Company Code])"}
  ]
}
```

## Verify before relying on this
- Exact BI 4.x RESTful URL paths (`raylight/v1`, `biprws/v1`) and Semantic Layer SDK availability on the customer's BI server.
- Confirm whether customer WebI documents connect to Universes (UNV/UNX), direct BEx (BICS), or HANA views, because BICS WebI documents follow BW Query semantics rather than Universe SQL semantics.
