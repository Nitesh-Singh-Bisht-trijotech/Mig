---
name: sac-consumption
description: Covers SAP Analytics Cloud (SAC) as the consumption layer in BDC and with Datasphere and BW: stories, dashboards, planning, using Datasphere analytic models, and the impact of moving BW reporting to SAC. Use when asked how business users consume BDC data, how BW queries relate to SAC stories, or where planning moves.
---

 # SAC Consumption

 ## Workflow
 1. Read `references/sac-in-bdc.md` for verified SAP statements on SAC's role in BDC, Analytic Model consumption, and Analysis for Office limits (SAP Note 3297935).
 2. Read `references/sac-story-design-and-capabilities.md` for Optimized Story Experience capabilities, Live vs Import Datasphere connectivity, calculated/restricted measures, hierarchies, variables, linked analysis, thresholds, scripting, and feature gaps vs BW/WebI.
 3. If BW queries are involved, consult `bw/bw-analytics-consumption` and `bw_bdc_migration/bw-query-to-sac`; if WebI reports are involved, consult `bw_bdc_migration/webi-to-sac-migration`.
 4. Flag planning content as a separate migration workstream.

 ## References
 - `references/sac-in-bdc.md`
 - `references/sac-story-design-and-capabilities.md`

 ## Output requirements
 - Separate what SAP states from what must be verified for the customer's SAC and BW versions.

## Guardrails

- BDC composition, naming and availability change often. State the date of the source (see `last_reviewed`) and tell the user to confirm against the current SAP Business Data Cloud documentation and their contract.
- Do not describe BDC as a database or a renamed BW. Do not imply every component is mandatory or every workload passes through every component.
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review`.
