---
sources:
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/exploring-sap-datasphere/working-with-tables-1
  - https://learning.sap.com/courses/exploring-sap-datasphere/describing-the-role-of-sap-datasphere-in-sap-business-data-cloud
  - https://sap.github.io/csn-interop-specification/
  - https://help.sap.com/docs/SAP_DATASPHERE
applies_to: SAP Datasphere CSN/JSON ($version 1.0 / version.csn 1.0; csnInteropEffective 1.0-1.2)
last_reviewed: 2026-12-17
confidence: verified-against-datasphere-export
---

# SAP Datasphere CSN Object Schemas & Templates

Native SAP Datasphere CSN/JSON exports use `"$version": "1.0"`, `"version": { "csn": "1.0" }`, `"meta": { "creator": "..." }`, and `"definitions"` saved as **`.json`** (`<TECHNICAL_NAME>.json`). *(For cross-stack BDC Data Product / CSN Interop exchanges, `"$version": "2.0"` + `"csnInteropEffective": "1.0"`–`"1.2"` is used; both share the same CDS `definitions` model.)*

> **Critical Datasphere CSN JSON Rules (Verified Against Real Export):**
> 1. **CDS Enum encoding (`{"#": "..."}`):** Enum values are objects `{"#": "VALUE"}` (no `#` inside the string) — e.g. `{"#": "ANALYTICAL_DIMENSION"}`, `{"#": "SUM"}`.
> 2. **Identifier references (`{"=": "..."}`):** Annotations referencing fields, associations, or entities **must** use `{"=": "<name>"}` (or `[{"=": "<name>"}]`) — e.g. `@ObjectModel.representativeKey: {"=": "<KEY>"}`, `@Semantics.amount.currencyCode: {"=": "WAERS"}`, `@ObjectModel.foreignKey.association: {"=": "<ASSOC>"}`, `@DataWarehouse.compoundKeySequence: [{"=": "<COMP>"}, {"=": "<KEY>"}]`.
> 3. **Keys & Technical Names:** Key columns carry `"key": true, "notNull": true`. Object names use `[A-Za-z0-9_]` only (dots `.` appear only in fully-qualified `<SPACE>.<NS>.<OBJECT>` export keys); max **100 chars** (tables/views) or **60 chars** (Analytic Models / Analytical Dataset views); avoid `DWC_`/`SAP_` prefixes.
> 4. **Self-contained vs. per-object files:** Real Datasphere Analytic Model exports bundle `"kind": "context"` entries + referenced Fact/Dimension/Text/Hierarchy/VH entities in `"definitions"` alongside `"businessLayerDefinitions"`. Keep BW provenance in `00_csn_generation_manifest.json` (strip extra keys if strict import rejects them).

## 1. Remote Table CSN (`outputs/remote_tables/RT_<DATASOURCE>.json`)
```json
{
  "definitions": {
    "RT_<DATASOURCE>": {
      "kind": "entity",
      "@EndUserText.label": "<Description>",
      "@ObjectModel.modelingPattern": { "#": "DATA_STRUCTURE" },
      "@ObjectModel.supportedCapabilities": [{ "#": "DATA_STRUCTURE" }],
      "@DataWarehouse.remote.connection": "<CONNECTION_ID>",
      "@DataWarehouse.remote.entity": "<DATASOURCE>",
      "@DataWarehouse.consumption.external": false,
      "elements": {
        "<FIELD>": { "key": true, "notNull": true, "type": "cds.String", "length": 10, "@EndUserText.label": "<Field Label>" }
      }
    }
  },
  "version": { "csn": "1.0" },
  "meta": { "creator": "TrijoTech BW-to-Datasphere Migration Agent" },
  "$version": "1.0"
}
```
*(Record `sourceSystem` and `deltaCapable` in `00_csn_generation_manifest.json` and `RF_<DATASOURCE>.json`.)*

## 2. Dimension CSN (`outputs/dimensions/DIM_<INFOOBJECT>.json`)
```json
{
  "definitions": {
    "DIM_<INFOOBJECT>": {
      "kind": "entity",
      "@EndUserText.label": "<InfoObject Description>",
      "@ObjectModel.modelingPattern": { "#": "ANALYTICAL_DIMENSION" },
      "@ObjectModel.supportedCapabilities": [{ "#": "ANALYTICAL_DIMENSION" }],
      "@ObjectModel.representativeKey": { "=": "<KEY_FIELD>" },
      "@DataWarehouse.consumption.external": false,
      "@cds.persistence.exists": true,
      "elements": {
        "<KEY_FIELD>": {
          "key": true, "notNull": true, "type": "cds.String", "length": 18,
          "@EndUserText.label": "<Label>",
          "@Analytics.dimension": true,
          "@ObjectModel.text.association": { "=": "_Text" }
        },
        "<ATTR_FIELD>": { "type": "cds.String", "length": 40, "@EndUserText.label": "<Attribute Label>", "@Analytics.dimension": true },
        "_Text": {
          "type": "cds.Association",
          "target": "TXT_<INFOOBJECT>",
          "on": [{ "ref": ["<KEY_FIELD>"] }, "=", { "ref": ["_Text", "<KEY_FIELD>"] }]
        }
      }
    }
  },
  "version": { "csn": "1.0" },
  "meta": { "creator": "TrijoTech BW-to-Datasphere Migration Agent" },
  "$version": "1.0"
}
```
*(If compounded in `RSDIOBJCMP`, include `"@DataWarehouse.compoundKeySequence": [{"=": "<COMP_KEY>"}, {"=": "<KEY_FIELD>"}]` and join all compound keys in `on` with `"and"`.)*

## 3. Text CSN (`outputs/texts/TXT_<INFOOBJECT>.json`)
```json
{
  "definitions": {
    "TXT_<INFOOBJECT>": {
      "kind": "entity",
      "@EndUserText.label": "<InfoObject> - Text",
      "@ObjectModel.modelingPattern": { "#": "LANGUAGE_DEPENDENT_TEXT" },
      "@ObjectModel.supportedCapabilities": [{ "#": "LANGUAGE_DEPENDENT_TEXT" }],
      "@DataWarehouse.consumption.external": false,
      "@cds.persistence.exists": true,
      "elements": {
        "Language": { "key": true, "notNull": true, "type": "cds.String", "length": 2, "@Semantics.language": true },
        "<KEY_FIELD>": {
          "key": true, "notNull": true, "type": "cds.String", "length": 18,
          "@ObjectModel.text.element": [{ "=": "TXTMD" }]
        },
        "TXTSH": { "type": "cds.String", "length": 20 },
        "TXTMD": { "type": "cds.String", "length": 40, "@Semantics.text": true },
        "TXTLG": { "type": "cds.String", "length": 60 }
      }
    }
  },
  "version": { "csn": "1.0" },
  "meta": { "creator": "TrijoTech BW-to-Datasphere Migration Agent" },
  "$version": "1.0"
}
```

## 4. Hierarchy CSN (`outputs/hierarchies/HIER_<INFOOBJECT>.json`)
`@Hierarchy.parentChild` is an **array** with `{"=": ...}` column references and optional `nodeType` + `directory` association:
```json
{
  "definitions": {
    "HIER_<INFOOBJECT>": {
      "kind": "entity",
      "@EndUserText.label": "<InfoObject> Hierarchy",
      "@ObjectModel.modelingPattern": { "#": "PARENT_CHILD_HIERARCHY_NODE_PROVIDER" },
      "@ObjectModel.supportedCapabilities": [{ "#": "PARENT_CHILD_HIERARCHY_NODE_PROVIDER" }],
      "@DataWarehouse.consumption.external": false,
      "@Hierarchy.parentChild": [
        {
          "name": "Hierarchy",
          "label": "<InfoObject> Hierarchy",
          "recurse": {
            "parent": [{ "=": "PARENT_ID" }],
            "child": [{ "=": "NODE_ID" }]
          }
        }
      ],
      "elements": {
        "HIENAME": { "key": true, "notNull": true, "type": "cds.String", "length": 40 },
        "NODE_ID": { "key": true, "notNull": true, "type": "cds.String", "length": 50 },
        "PARENT_ID": { "type": "cds.String", "length": 50 },
        "NODENAME": { "type": "cds.String", "length": 60 },
        "NodeType": { "type": "cds.String", "length": 1 },
        "IOBJNM": { "type": "cds.String", "length": 30 }
      }
    }
  },
  "version": { "csn": "1.0" },
  "meta": { "creator": "TrijoTech BW-to-Datasphere Migration Agent" },
  "$version": "1.0"
}
```

## 5. Local Table / Fact CSN (`outputs/local_tables/LT_<ADSO_OR_CUBE>.json`)
Use `{"#": "ANALYTICAL_FACT"}` for reporting facts (`DATA_STRUCTURE` capability) or `{"#": "DATA_STRUCTURE"}` for staging tables:
```json
{
  "definitions": {
    "LT_<OBJECT>": {
      "kind": "entity",
      "@EndUserText.label": "<Description>",
      "@ObjectModel.modelingPattern": { "#": "ANALYTICAL_FACT" },
      "@ObjectModel.supportedCapabilities": [{ "#": "DATA_STRUCTURE" }],
      "@DataWarehouse.consumption.external": false,
      "@cds.persistence.exists": true,
      "elements": {
        "<KEY_DIM>": {
          "key": true, "notNull": true, "type": "cds.String", "length": 10,
          "@ObjectModel.foreignKey.association": { "=": "_<DIM>" }
        },
        "WAERS": { "type": "cds.String", "length": 5, "@Semantics.currencyCode": true },
        "AMOUNT": {
          "type": "cds.Decimal", "precision": 34, "scale": 4,
          "@AnalyticsDetails.measureType": { "#": "BASE" },
          "@Semantics.amount.currencyCode": { "=": "WAERS" },
          "@Aggregation.default": { "#": "SUM" }
        },
        "_<DIM>": {
          "type": "cds.Association",
          "target": "DIM_<DIM>",
          "on": [{ "ref": ["<KEY_DIM>"] }, "=", { "ref": ["_<DIM>", "<KEY_DIM>"] }]
        }
      }
    }
  },
  "version": { "csn": "1.0" },
  "meta": { "creator": "TrijoTech BW-to-Datasphere Migration Agent" },
  "$version": "1.0"
}
```

## 6. View CSN (`outputs/views/VW_<COMPOSITE_OR_MPRO>.json`)
Use `"query": { "SELECT": ... }` (or `{ "SET": { "op": "union", "args": [...] } }` for `UNION` CompositeProviders / MultiProviders):
```json
{
  "definitions": {
    "VW_<OBJECT>": {
      "kind": "entity",
      "@EndUserText.label": "<Description>",
      "@ObjectModel.modelingPattern": { "#": "ANALYTICAL_FACT" },
      "@ObjectModel.supportedCapabilities": [{ "#": "DATA_STRUCTURE" }],
      "@DataWarehouse.consumption.external": true,
      "query": {
        "SELECT": {
          "from": { "ref": ["LT_<PARTPROVIDER>"], "as": "SRC" },
          "columns": [{ "ref": ["SRC", "<FIELD>"], "as": "<FIELD>" }]
        }
      },
      "elements": {
        "<FIELD>": { "type": "cds.String", "length": 18 }
      }
    }
  },
  "version": { "csn": "1.0" },
  "meta": { "creator": "TrijoTech BW-to-Datasphere Migration Agent" },
  "$version": "1.0"
}
```

## 7. Analytic Model CSN (`outputs/analytic_models/AM_<QUERY>.json`)
Datasphere Analytic Models contain **both** a `"definitions["AM_<QUERY>"]"` entity (`ANALYTICAL_CUBE`, `ANALYTICAL_PROVIDER`, `query.SELECT` with `"mixin"` + `"xpr"` formulas, `"params"`) **and** `"businessLayerDefinitions["AM_<QUERY>"]"` (`sourceModel`, `attributes`, `measures`, `variables`):
```json
{
  "definitions": {
    "AM_<QUERY>": {
      "kind": "entity",
      "@EndUserText.label": "<Query Description>",
      "@ObjectModel.modelingPattern": { "#": "ANALYTICAL_CUBE" },
      "@ObjectModel.supportedCapabilities": [{ "#": "ANALYTICAL_PROVIDER" }],
      "@DataWarehouse.editorType": { "#": "DWCQueryModelEditor" },
      "@DataWarehouse.hanaCatalog.viewType": { "#": "CALCULATION_VIEW" },
      "elements": {
        "<DIM_FIELD>": { "@EndUserText.label": "<Dim Label>", "@ObjectModel.foreignKey.association": { "=": "<DIM_ASSOC>" } },
        "<DIM_ASSOC>": { "type": "cds.Association", "target": "DIM_<INFOOBJECT>", "on": [{ "ref": ["<DIM_FIELD>"] }, "=", { "ref": ["<DIM_ASSOC>", "<KEY>"] }] },
        "<BASE_KF>": { "@EndUserText.label": "<Measure>", "@AnalyticsDetails.measureType": { "#": "BASE" } },
        "<CALC_KF>": { "@EndUserText.label": "<Calc Measure>", "@AnalyticsDetails.measureType": { "#": "CALCULATION" }, "@Aggregation.default": { "#": "FORMULA" } }
      },
      "query": {
        "SELECT": {
          "from": { "ref": [{ "id": "VW_<INFOPROVIDER>" }], "as": "FACT" },
          "columns": [
            { "ref": ["FACT", "<DIM_FIELD>"], "as": "<DIM_FIELD>" },
            { "ref": ["<DIM_ASSOC>"] },
            { "ref": ["FACT", "<BASE_KF>"], "as": "<BASE_KF>" },
            { "xpr": [{ "ref": ["$projection", "<BASE_KF>"] }, "/", { "val": 1 }], "as": "<CALC_KF>" }
          ],
          "mixin": {
            "<DIM_ASSOC>": { "type": "cds.Association", "target": "DIM_<INFOOBJECT>", "on": [{ "ref": ["$projection", "<DIM_FIELD>"] }, "=", { "ref": ["<DIM_ASSOC>", "<KEY>"] }] }
          }
        }
      },
      "params": {
        "<VAR>": { "@EndUserText.label": "<Variable Label>", "@AnalyticsDetails.query.variableSequence": 1 }
      }
    }
  },
  "version": { "csn": "1.0" },
  "meta": { "creator": "TrijoTech BW-to-Datasphere Migration Agent" },
  "businessLayerDefinitions": {
    "AM_<QUERY>": {
      "identifier": { "key": "AM_<QUERY>" },
      "text": "<Query Description>",
      "sourceModel": {
        "factSources": { "VW_<INFOPROVIDER>": { "text": "<Fact>", "dataEntity": { "key": "VW_<INFOPROVIDER>" } } },
        "dimensionSources": { "<DIM_ASSOC>": { "text": "<Dim>", "dataEntity": { "key": "DIM_<INFOOBJECT>" } } }
      },
      "attributes": { "<DIM_FIELD>": { "attributeType": "AnalyticModelAttributeType.FactSourceAttribute", "usedForDimensionSourceKey": "<DIM_ASSOC>" } },
      "measures": {
        "<BASE_KF>": { "key": "<BASE_KF>", "text": "<Measure>", "measureType": "AnalyticModelMeasureType.FactSourceMeasure", "sourceKey": "VW_<INFOPROVIDER>" },
        "<CALC_KF>": { "text": "<Calc Measure>", "measureType": "AnalyticModelMeasureType.CalculatedMeasure", "formulaRaw": "<BASE_KF>/1", "formula": "[0]/1", "elements": { "0": { "operandType": "AnalyticModelCalculatedMeasureOperandType.Element", "key": "<BASE_KF>" } } }
      },
      "version": "1.6.1",
      "variables": { "<VAR>": { "parameterType": "AnalyticModelParameterType.Input", "text": "<Variable Label>", "order": 1 } },
      "supportedCapabilities": {}
    }
  },
  "$version": "1.0"
}
```
*(When exporting/importing standalone Analytic Models in Datasphere, also bundle referenced `DIM_*` / `VW_*` definitions inside `"definitions"` or ensure those entities already exist in the target space.)*

## 8. Companion Non-CSN Deployment Specs
These artifacts use Datasphere repository / SAC migration specs (reconcile exact tenant payloads with `datasphere objects <type> read` before automated CLI creation):
- `outputs/replication_flows/RF_<DATASOURCE>.json` (`datasphere objects replication-flows`): `{ "name": "RF_<DATASOURCE>", "sourceConnection": "<CONNECTION_ID>", "sourceSystem": "...", "sourceObject": "...", "loadType": "INITIAL_AND_DELTA", "targetEntity": "LT_<TARGET>" }`
- `outputs/transformation_flows/TF_<TRFN>.json` + `TF_<TRFN>.sql` (`datasphere objects transformation-flows`): `{ "name": "TF_<TRFN>", "source": "...", "target": "...", "classification": "AUTO|CONFIG|SQL_REVIEW|REDESIGN|MANUAL", "hasStartRoutine": false, "hasEndRoutine": false, "hasExpertRoutine": false, "fieldMappings": [...], "sqlFile": "TF_<TRFN>.sql" }`
- `outputs/task_chains/TC_<CHAIN>.json` (`datasphere objects task-chains`): `{ "name": "TC_<CHAIN>", "steps": [...], "dependencies": [...], "schedule": "..." }`
- `outputs/data_access_controls/DAC_<AUTH>.json` (`datasphere objects data-access-controls`): `{ "name": "DAC_<AUTH>", "sourceAuthorization": "...", "securedDimensions": [...], "filterRules": [...] }`
- `outputs/sac_stories/SAC_<QUERY_OR_WEBI>.json` (SAC Story blueprint): `{ "name": "SAC_<NAME>", "analyticModel": "AM_<QUERY>", "pages": [...], "filters": [...], "featureGaps": [...] }`
