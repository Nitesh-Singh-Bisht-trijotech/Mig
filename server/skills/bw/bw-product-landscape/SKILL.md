---
name: bw-product-landscape
description: Explains the differences between classic SAP BW (7.x), SAP BW powered by SAP HANA, and SAP BW/4HANA, including releases and maintenance timelines. Use whenever a question mentions BW 7.3/7.4/7.5, BW on HANA, BW/4HANA 1.0/2.0/2021/2023, 'which BW do I have', BW release or support-package levels, or BW maintenance end dates, even if the user does not name the product family.
---

 # BW Product Landscape

 ## Purpose
 Give a correct, version-aware picture of the three BW product categories so that migration advice starts from the right source system.

 ## Core distinctions (verified)
 - **Classic SAP BW (NetWeaver BW 7.x)**: traditional BW architecture; can run on non-HANA databases (any-DB) or on SAP HANA.
 - **SAP BW powered by SAP HANA**: classic BW running on the HANA database. Using HANA as the database does **not** make it BW/4HANA.
 - **SAP BW/4HANA**: a redesigned, HANA-only BW product with a simplified object model (e.g. DataStore object (advanced), CompositeProvider, Open ODS view). Released versions referenced in SAP Learning for BDC: 1.0, 2.0, 2021, 2023.
 - A classic-BW system must be on SAP HANA before it can be lifted to the BDC private cloud edition; conversion to BW/4HANA is **not** required for BDC.

 ## Workflow
 1. Identify product family, exact release, support package level, and database. If any is missing, ask before advising.
 2. Read `references/releases-and-lifecycle.md` for release facts and maintenance statements.
 3. For object-level differences, hand off to `bw-data-modeling`; for conversion questions, hand off to `bw-conversion-readiness`.

 ## References
 - `references/releases-and-lifecycle.md`: product matrix, release/SPS thresholds quoted by SAP Learning, maintenance statements.

 ## Output requirements
 - State the product family and release the answer applies to.
 - Separate "SAP states" (cited) from "inference".

## Guardrails

- Never state a release, support-package level, or feature as supported unless it is in a reference file with a source URL. If unsure, say so and name the SAP Note or Help Portal page to check.
- Every answer must state which BW product and release it applies to. If the release is unknown, ask first (see `bw_bdc_migration/migration-intake`).
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review`.
