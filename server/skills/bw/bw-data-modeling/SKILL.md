---
name: bw-data-modeling
description: Describes SAP BW and BW/4HANA modeling objects and how they map between classic and BW/4HANA: InfoObjects, DataStore objects (advanced) of type staging/standard/data mart, InfoCubes, classic DSOs, CompositeProviders, MultiProviders, Open ODS views, VirtualProviders, and the layered architecture. Use when the user asks what an object is, how it converts, or which BW objects must be redesigned for BW/4HANA, BW bridge or Datasphere.
---

 # BW Data Modeling

 ## Purpose
 Provide an accurate object-level view of BW so that conversion and remodeling assessments are grounded.

 ## Workflow
 1. Determine whether the objects are classic (7.x) or BW/4HANA objects.
 2. Read `references/bw4hana-object-types.md` for BW/4HANA objects; `references/classic-to-bw4hana-mapping.md` for conversion mappings.
 3. When asked about the Datasphere equivalent, hand off to `bw_bdc_migration/native-datasphere-rebuild`.

 ## References
 - `references/bw4hana-object-types.md`: DataStore object (advanced) types, CompositeProvider, Open ODS view, layering.
 - `references/classic-to-bw4hana-mapping.md`: object conversion behaviours stated by SAP.

 ## Output requirements
 - Always say whether an object exists in classic BW, BW/4HANA, or both.
 - Do not claim any mapping is automatic unless the reference says the conversion tool performs it; otherwise say "check the simplification list".

## Guardrails

- Never state a release, support-package level, or feature as supported unless it is in a reference file with a source URL. If unsure, say so and name the SAP Note or Help Portal page to check.
- Every answer must state which BW product and release it applies to. If the release is unknown, ask first (see `bw_bdc_migration/migration-intake`).
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review`.
