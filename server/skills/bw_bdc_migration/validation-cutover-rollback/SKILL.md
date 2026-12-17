---
name: validation-cutover-rollback
description: Produces validation, cutover and rollback plans for BW-to-BDC migrations: data reconciliation, report parity, performance checks, approval gates, cutover sequencing, and recovery. Use for test plans, go-live checklists, reconciliation of BW data to data products or Datasphere, decommission criteria, or any 'how do we validate' question in a BW modernization.
---

 # Validation, Cutover and Rollback

 ## Workflow
 1. Read `references/validation-plan.md` and `references/cutover-and-rollback.md`.
 2. Read `references/reconciliation-specs-and-tests.md` for automated reconciliation categories, tolerances, and SQL diff templates (`validation_spec.schema.json`).
 3. Read `references/eval-dataset-and-gates.md` for AI evaluation metrics and the 5 mandatory human-approved migration wave gates.
 4. Tailor to the chosen route (lift, shift, BW bridge, native).
 5. Make each gate explicit with an owner, evidence, and approval.

 ## References
 - `references/validation-plan.md`
 - `references/cutover-and-rollback.md`
 - `references/reconciliation-specs-and-tests.md`
 - `references/eval-dataset-and-gates.md`

 ## Output requirements
 - Checks with measurable pass criteria; no check without evidence to record.
 - Mark all content as engineering practice unless a SAP source is cited.
 - Never imply the AI approves go-live. A named human approves.

## Guardrails

- Do not imply every BW system can follow the same route, that BW bridge equals BW/4HANA, or that conversion to BW/4HANA is mandatory for BDC.
- Do not state a release, SP level or prerequisite as met unless the customer supplied it. Recommendations are **candidates**, to be validated against current SAP documentation and landscape evidence.
- This skill produces guidance for specialists. It never executes or approves a production migration.
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review` or `provenance: engineering-practice`.
