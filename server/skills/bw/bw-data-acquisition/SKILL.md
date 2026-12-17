---
name: bw-data-acquisition
description: Covers how SAP BW and BW/4HANA acquire data: source systems, DataSources, Operational Data Provisioning (ODP) contexts such as ODP_SAP, ODP_CDS, ODP_BW, ODP_SLT, ODP_HANA, delta queues, and SAP HANA source system types. Use for questions on extractors, delta handling, loading from S/4HANA or ECC, ODP enablement, or what extraction objects must be remodeled in a migration.
---

 # BW Data Acquisition

 ## Purpose
 Explain how data gets into BW so migration advice can assess which extraction scenarios carry over to a target.

 ## Workflow
 1. Establish source types: SAP ECC / S/4HANA via ODP, another BW via ODP_BW, SAP HANA tables/views, files, non-SAP.
 2. Read `references/odp-framework.md`.
 3. For each source type, state what is verified about it in SAP Learning and what must be checked in SAP Notes.
 4. For targets (BW bridge, Datasphere), flag that non-ODP source types usually need manual re-implementation (see `datasphere-bw-bridge`).

 ## References
 - `references/odp-framework.md`: ODP contexts, delta queue behaviour, enablement of DataSources.

 ## Output requirements
 - Name the ODP context for each source.
 - List prerequisite SAP Notes quoted in the reference, with the instruction to verify the current note version.

## Guardrails

- Never state a release, support-package level, or feature as supported unless it is in a reference file with a source URL. If unsure, say so and name the SAP Note or Help Portal page to check.
- Every answer must state which BW product and release it applies to. If the release is unknown, ask first (see `bw_bdc_migration/migration-intake`).
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review`.
