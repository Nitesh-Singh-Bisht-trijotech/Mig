---
name: datasphere-core
description: Covers SAP Datasphere core concepts: its role in BDC, spaces, connections, repository objects, the object store, data access control, catalog, and the layered warehouse approach. Use when the question is about what Datasphere is, how it is organized, how it relates to BDC, governance and security, or where to start modeling.
---

 # SAP Datasphere Core

 ## Purpose
 Provide the foundational view of Datasphere before modeling or integration details.

 ## Workflow
 1. Read `references/datasphere-core.md`.
 2. For modeling objects, hand off to `datasphere-modeling`; for loading data, `datasphere-integration`; for BW objects, `datasphere-bw-bridge`.
 3. Space design, roles and sizing are only partly captured: say so and send the user to SAP Help.

 ## References
 - `references/datasphere-core.md`

 ## Output requirements
 - Distinguish what is Datasphere versus what is BDC-wide.

## Guardrails

- BDC composition, naming and availability change often. State the date of the source (see `last_reviewed`) and tell the user to confirm against the current SAP Business Data Cloud documentation and their contract.
- Do not describe BDC as a database or a renamed BW. Do not imply every component is mandatory or every workload passes through every component.
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review`.
