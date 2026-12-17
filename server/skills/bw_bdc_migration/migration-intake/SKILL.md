---
name: migration-intake
description: Collects the landscape facts needed before any BW-to-BDC migration recommendation: BW product and exact release/SPS, database, deployment, object inventory, custom code, sources, consumers, strategy (private vs public cloud), and goals. Use FIRST whenever a user asks about migrating, modernizing, lifting, shifting, or moving SAP BW to Business Data Cloud, Datasphere or BW bridge, and whenever release, database, or landscape details are missing.
---

 # Migration Intake

 ## Purpose
 Stop the agent from recommending a route on incomplete information. SAP's own rules depend on release, SP level, database, and target service.

 ## Workflow
 1. **Check for uploaded metadata archive first**: If the user uploaded a BW metadata `.zip` / JSON / CSV / XML export in `uploads/` and wants to start migration or generate Datasphere CSNs, do **not** block waiting for chat answers—extract available landscape facts from the archive, record missing ones as `unknown`, and hand off immediately to `bdc/datasphere-csn-generation`.
 2. Read `references/intake-questionnaire.md`.
 3. Extract whatever the user has already said; do not re-ask for it.
 4. For route-selection advisory Q&A without an uploaded export, ask only for **blocking** facts that are still missing in one short list (max 5 questions), or give a "what it depends on" answer.
 5. When complete, hand off to `route-selection`.

 ## References
 - `references/intake-questionnaire.md`

 ## Output requirements
 - A short landscape summary table with each fact marked **given / assumed / unknown**.
 - A list of open questions that would change the route.

## Guardrails

- Do not imply every BW system can follow the same route, that BW bridge equals BW/4HANA, or that conversion to BW/4HANA is mandatory for BDC.
- Do not state a release, SP level or prerequisite as met unless the customer supplied it. Recommendations are **candidates**, to be validated against current SAP documentation and landscape evidence.
- This skill produces guidance for specialists. It never executes or approves a production migration.
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review` or `provenance: engineering-practice`.
