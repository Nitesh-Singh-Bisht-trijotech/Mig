---
name: route-selection
description: Chooses and explains candidate BW-to-BDC migration routes: preserve BW and integrate, lift/shift/innovate, native Datasphere modernization, and prerequisite upgrade or conversion (BW Bridge is excluded by project policy). Applies decision rules from verified SAP statements to the customer's landscape and always lists conditions, risks and what to verify. Use after intake, or whenever the user asks 'which migration path', 'lift and shift or convert', or 'what are our options for BW to BDC'.
---

 # Route Selection

 ## Purpose
 Convert landscape facts into candidate routes with explicit conditions. Never a single "the answer".

 ## Workflow
 1. Confirm intake is complete (`migration-intake`). If not, stop and ask.
 2. Read `references/decision-table.md` and apply rules in order; collect all routes that pass.
 3. Read `references/route-comparison.md` to explain trade-offs.
 4. For each candidate, hand off for steps: `lift-bw-private-cloud`, `shift-data-products`, `native-datasphere-rebuild` (plus `abap-sql-transformation-conversion`, `bw-query-to-sac`, `webi-to-sac-migration`, `dependency-graph-wave-planning` as needed). Do **not** route to BW Bridge.
 5. Use `case-library` for similar archetypes.
 6. Produce the plan using `references/plan-template.md`.

 ## References
 - `references/decision-table.md`
 - `references/route-comparison.md`
 - `references/plan-template.md`

 ## Output requirements
 - 1 to 3 candidate routes, ranked, each with: fits because, requires, risks, to verify.
 - A "do not choose if" line per route.
 - End with: validate against current SAP documentation and landscape evidence.

## Guardrails

- **BW Bridge is excluded**: Do NOT recommend SAP BW Bridge as a migration route. For public-cloud modernization, evaluate Native Datasphere Rebuild (`native-datasphere-rebuild`, `bdc/datasphere-architecture-patterns`); for preserving BW, evaluate Lift/Shift/Innovate (`lift-bw-private-cloud`, `shift-data-products`).
- Do not imply every BW system can follow the same route, or that conversion to BW/4HANA is mandatory for BDC.
- Do not state a release, SP level or prerequisite as met unless the customer supplied it. Recommendations are **candidates**, to be validated against current SAP documentation and landscape evidence.
- This skill produces guidance for specialists. It never executes or approves a production migration.
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review` or `provenance: engineering-practice`.
