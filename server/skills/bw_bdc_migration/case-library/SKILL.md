---
name: case-library
description: A library of illustrative BW-to-BDC migration cases (archetypes, not real customers) with starting landscape, constraints, candidate routes, recommended route, steps, risks, validation and what to verify with SAP. Use when the user wants an example, a comparable scenario, a worked migration, or when you need a pattern to check a recommendation against.
---

 # Migration Case Library

 ## Purpose
 Give the agent worked archetypes grounded in verified SAP rules. These are **illustrative**: they are built from SAP statements, not from real projects, and must not be quoted as customer evidence.

 ## Workflow
 1. For **route-selection landscape archetypes**, read `references/cases/index.md` and open the matching `case-01`..`case-09` file.
 2. For **technical object/query/WebI/SQL/reconciliation patterns (EX-01 to EX-30)**, read `references/examples/index.md` and open the matching `examples/ex-*` reference file.
 3. Adapt, do not copy blindly. State what differs for the customer and verify constraints against `route-selection` or `estimation-and-compatibility`.

 ## References
 - `references/cases/index.md` (9 landscape route archetypes `case-01`..`case-09`)
 - `references/examples/index.md` (30 detailed technical migration examples `EX-01`..`EX-30`)

 ## Output requirements
 - Label the example as an illustrative archetype.
 - Always end with the case's "Verify with SAP" list adapted to the customer.

## Guardrails

- Do not imply every BW system can follow the same route, that BW bridge equals BW/4HANA, or that conversion to BW/4HANA is mandatory for BDC.
- Do not state a release, SP level or prerequisite as met unless the customer supplied it. Recommendations are **candidates**, to be validated against current SAP documentation and landscape evidence.
- This skill produces guidance for specialists. It never executes or approves a production migration.
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review` or `provenance: engineering-practice`.
