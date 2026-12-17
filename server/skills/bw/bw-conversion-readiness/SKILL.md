---
name: bw-conversion-readiness
description: Covers conversion of classic SAP BW to SAP BW/4HANA: in-place, remote, shell conversion and greenfield, the SAP Readiness Check for SAP BW/4HANA, simplification list, transfer cockpit and pre-checks. Use for any question about converting BW 7.x to BW/4HANA, readiness checks, what blocks a conversion, or sequencing a conversion with a BDC lift.
---

 # BW Conversion Readiness

 ## Purpose
 Provide a verified view of BW/4HANA conversion paths and the SAP tools that assess readiness. Conversion is optional for BDC, so always check whether it is actually needed.

 ## Workflow
 1. Confirm source release, database, and whether conversion is truly in scope (BDC does not require it).
 2. Read `references/conversion-paths.md` for path options and their prerequisites.
 3. Read `references/readiness-and-tools.md` for tools and notes.
 4. Recommend running SAP's readiness check before any commitment.

 ## References
 - `references/conversion-paths.md`
 - `references/readiness-and-tools.md`

 ## Output requirements
 - List prerequisites, tools, and the SAP Notes to verify.
 - State that the conversion project needs SAP tooling and specialist support.

## Guardrails

- Never state a release, support-package level, or feature as supported unless it is in a reference file with a source URL. If unsure, say so and name the SAP Note or Help Portal page to check.
- Every answer must state which BW product and release it applies to. If the release is unknown, ask first (see `bw_bdc_migration/migration-intake`).
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review`.
