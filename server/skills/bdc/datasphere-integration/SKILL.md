---
name: datasphere-integration
description: Covers how data gets into SAP Datasphere: connections, remote tables (federation, snapshot, real-time replication), replication flows, transformation flows, data flows (legacy), task chains, Data Provisioning Agent, Cloud Connector, and the Datasphere object store. Use for any question about loading, replicating or federating data in Datasphere, replacing BW data flows, or choosing between remote tables and flows.
---

 # SAP Datasphere Integration

 ## Purpose
 Pick and explain the right integration mechanism per source and scenario, with verified behaviours.

 ## Workflow
 1. Establish the source type, required latency, and whether transformation is needed.
 2. Read `references/integration-options.md`.
 3. Check connection-type support in the Help Portal matrix before promising a feature.
 4. For BW-specific integration, hand off to `datasphere-bw-bridge` or `bdc-data-products`.

 ## References
 - `references/integration-options.md`

 ## Output requirements
 - State the mechanism, the connectivity component (DP Agent, Cloud Connector, embedded Data Intelligence connectors), and the verification step.

## Guardrails

- BDC composition, naming and availability change often. State the date of the source (see `last_reviewed`) and tell the user to confirm against the current SAP Business Data Cloud documentation and their contract.
- Do not describe BDC as a database or a renamed BW. Do not imply every component is mandatory or every workload passes through every component.
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review`.
