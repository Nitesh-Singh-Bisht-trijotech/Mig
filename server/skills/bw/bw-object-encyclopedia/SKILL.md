---
name: bw-object-encyclopedia
description: Comprehensive SAP BW 7.5 on HANA and BW/4HANA object encyclopedia (KB-01) covering InfoObjects, ADSOs (standard, write-optimized, direct update), classic DSOs, InfoCubes, CompositeProviders, MultiProviders, Open ODS Views, InfoSets, DataSources, HANA calculation views, AMDP/SQLScript, Open Hub, and APD with runtime, storage, delta, and Datasphere alternatives.
---

# SAP BW Object Encyclopedia (KB-01)

## Purpose
Provide structured technical, semantic, storage, delta, and migration profiles for every SAP BW 7.5 on HANA and BW/4HANA object type so downstream agents do not assume 1:1 parity with SAP Datasphere.

## Workflow
1. Identify the exact source object type and BW product/SP (`bw/bw-product-landscape`).
2. Read `references/infoproviders-and-infoobjects.md` for InfoObjects, DSOs/ADSOs, InfoCubes, CompositeProviders, MultiProviders, Open ODS Views, and InfoSets.
3. Read `references/acquisition-and-hana-extensions.md` for DataSources, extractors, ODP vs PSA, HANA calculation views, SQLScript/AMDP, Open Hub, and APD.
4. For conversion and target mapping rules, hand off to `bw_bdc_migration/native-datasphere-rebuild` or `bw_bdc_migration/lift-bw-private-cloud`.

## References
- `references/infoproviders-and-infoobjects.md`
- `references/acquisition-and-hana-extensions.md`

## Output requirements
- State technical definition, business purpose, storage/table architecture, delta semantics, migration complexity, candidate Datasphere patterns, unsupported features, and validation checks.
- Clearly distinguish documented SAP behavior from engineering practice.

## Guardrails
- Never fabricate SAP internal table names or claim 1:1 Datasphere parity.
- Always state which BW release/SP applies (`7.5 on HANA` vs `BW/4HANA` vs `classic any-DB`).
- Cite source URLs and SAP Notes from references; flag `confidence: engineering-practice` or `needs-review`.
