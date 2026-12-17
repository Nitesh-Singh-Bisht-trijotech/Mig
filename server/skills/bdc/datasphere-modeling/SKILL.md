---
name: datasphere-modeling
description: Describes SAP Datasphere data modeling: Data Builder artifact types (local and remote tables, graphical and SQL views, entity-relationship models, analytic models, intelligent lookups, data access controls), semantic usage (fact, dimension, text, hierarchy), and the four-layer warehouse pattern. Use when mapping BW objects (InfoObjects, aDSOs, CompositeProviders, queries) to Datasphere, designing views or analytic models, or planning native Datasphere modernization.
---

 # SAP Datasphere Modeling

 ## Purpose
 Give correct artifact types and modeling guidance so BW-to-Datasphere mappings are grounded.

 ## Workflow
 1. Read `references/modeling-concepts.md`.
 2. For BW-object equivalents, read `bw_bdc_migration/native-datasphere-rebuild/references/bw-to-datasphere-object-mapping.md`.
 3. Check semantic usage for every entity (fact, dimension, text, hierarchy).

 ## References
 - `references/modeling-concepts.md`

 ## Output requirements
 - Name the artifact type, its semantic usage, and the layer it belongs to.
 - Note that SAP states there is no 1:1 BW-to-Datasphere feature parity.

## Guardrails

- BDC composition, naming and availability change often. State the date of the source (see `last_reviewed`) and tell the user to confirm against the current SAP Business Data Cloud documentation and their contract.
- Do not describe BDC as a database or a renamed BW. Do not imply every component is mandatory or every workload passes through every component.
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review`.
