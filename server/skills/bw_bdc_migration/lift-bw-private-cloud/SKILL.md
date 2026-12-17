---
name: lift-bw-private-cloud
description: Explains the 'Lift' step: moving an existing SAP BW 7.5 or SAP BW/4HANA on-premise system to the SAP BW private cloud edition inside SAP Business Data Cloud: prerequisites, release and database requirements, the paths with optional BW/4HANA conversion, benefits and limits. Use for lift, RISE guided services for BW, BW 7.5 PCE, BW/4HANA PCE, or 'move BW to the private cloud'.
---

 # Lift: BW to the BDC Private Cloud Edition

 ## Workflow
 1. Confirm intake facts; check blockers in `route-selection/references/decision-table.md`.
 2. Read `references/lift-prerequisites-and-paths.md`.
 3. Present the applicable path(s), prerequisites and the SAP-led delivery model.
 4. Flag that lifting is a prerequisite for the data product generator (`shift-data-products`).

 ## References
 - `references/lift-prerequisites-and-paths.md`

 ## Output requirements
 - Show prerequisites with the customer's value next to each (met / not met / unknown).
 - State that technical execution is delivered with SAP services or partners following SAP RISE guided services (per SAP Learning), and that the agent's output is planning guidance.

## Guardrails

- Do not imply every BW system can follow the same route, that BW bridge equals BW/4HANA, or that conversion to BW/4HANA is mandatory for BDC.
- Do not state a release, SP level or prerequisite as met unless the customer supplied it. Recommendations are **candidates**, to be validated against current SAP documentation and landscape evidence.
- This skill produces guidance for specialists. It never executes or approves a production migration.
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review` or `provenance: engineering-practice`.
