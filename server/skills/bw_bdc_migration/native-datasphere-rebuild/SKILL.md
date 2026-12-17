---
name: native-datasphere-rebuild
description: Guides rebuilding selected BW workloads natively in SAP Datasphere: mapping BW objects to Datasphere artifacts (local tables, views, analytic models, replication and transformation flows, task chains), layering, sequencing with BW kept running, and validation of business semantics. Use for 'innovate' scenarios, replacing BW queries or flows, retiring BW gradually, or greenfield Datasphere design on BW knowledge.
---

 # Native Datasphere Rebuild

 ## Workflow
 1. Pick the workloads to rebuild (value, complexity, consumers). Keep BW running during transition.
 2. Read `references/bw-to-datasphere-object-mapping.md` for SAP Learning's high-level mapping table.
 3. Read `references/mapping-catalog-rules.md` for detailed KB-03 candidate mapping rules (source behavior, semantic differences, limitations, confidence, validation tests).
 4. Design layers per `bdc/datasphere-architecture-patterns` and `bdc/datasphere-modeling` (inbound, harmonization, propagation, reporting).
 5. Choose integration per `bdc/datasphere-integration` and convert transformations via `abap-sql-transformation-conversion`.
 6. Plan validation per `validation-cutover-rollback` and a decommission gate.

 ## References
 - `references/bw-to-datasphere-object-mapping.md`
 - `references/mapping-catalog-rules.md`

 ## Output requirements
 - A mapping table for in-scope objects, and a list of features without equivalents.
 - State that SAP says no 1:1 feature parity exists; confirm each query feature in the analytic model.

## Guardrails

- Do not imply every BW system can follow the same route, that BW bridge equals BW/4HANA, or that conversion to BW/4HANA is mandatory for BDC.
- Do not state a release, SP level or prerequisite as met unless the customer supplied it. Recommendations are **candidates**, to be validated against current SAP documentation and landscape evidence.
- This skill produces guidance for specialists. It never executes or approves a production migration.
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review` or `provenance: engineering-practice`.
