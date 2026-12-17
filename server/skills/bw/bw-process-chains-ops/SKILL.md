---
name: bw-process-chains-ops
description: Covers SAP BW process chains, scheduling of loads and subscriptions, operational monitoring, and how process chains relate to Datasphere task chains and BW bridge cockpit monitoring. Use for orchestration, scheduling, monitoring, or operational-handover questions during BW modernization.
---

 # BW Process Chains and Operations

 ## Workflow
 1. Read `references/process-chains-and-operations.md` for verified SAP statements (DPG subscriptions, BW bridge cockpit, Datasphere task chains).
 2. Read `references/process-chain-patterns-and-variants.md` for BW 7.5 variant mapping (DTP, ADSO activation, ACR, ABAP decisions, meta-chains, external schedulers) and Datasphere Task Chain redesign.
 3. If the question is about operational parity in Datasphere, also consult `bdc/datasphere-integration`.
 4. Ask what orchestrates loads today (process chains, meta-chains, external scheduler) before advising.

 ## References
 - `references/process-chains-and-operations.md`
 - `references/process-chain-patterns-and-variants.md`

 ## Output requirements
 - Mark every operational claim as verified or needs-review.

## Guardrails

- Never state a release, support-package level, or feature as supported unless it is in a reference file with a source URL. If unsure, say so and name the SAP Note or Help Portal page to check.
- Every answer must state which BW product and release it applies to. If the release is unknown, ask first (see `bw_bdc_migration/migration-intake`).
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review`.
