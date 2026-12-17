---
name: datasphere-bw-bridge
description: Explains SAP Datasphere, SAP BW bridge: what it is, what it can and cannot do, its dedicated BW bridge space, development tools, source systems, conversion from BW (shell and remote), simplification list, and its positioning relative to BW in the BDC private cloud. Use whenever BW bridge, 'BW bridge space', shell conversion, remote conversion, public-cloud BW replacement, or whether BW bridge is equivalent to BW/4HANA is mentioned.
---

 # SAP Datasphere, SAP BW bridge

 ## Purpose
 Describe BW bridge accurately and prevent the common misstatement that it is a full BW/4HANA system.

 ## Core facts
 - BW bridge provides ABAP-based extraction and staging capabilities inside SAP Datasphere (BW-style modeling up to the CompositeProvider level).
 - It is **not** a complete BW/4HANA system: no BW queries, no OLAP query execution environment, no SAP GUI access, and several BW objects/features are not supported.
 - SAP Learning (2026 positioning lesson): no major feature updates are planned for BW bridge, but it remains technically and commercially available.

 ## Workflow
 1. Read `references/bw-bridge-scope.md` for capabilities and architecture.
 2. Read `references/bw-bridge-limitations.md` for what is unsupported or manual.
 3. Explicitly note that **SAP BW Bridge is excluded as a migration route in this workspace**—this skill is reference-only to explain what BW Bridge is and why Native Datasphere Rebuild or Lift/Shift is chosen instead.

 ## References
 - `references/bw-bridge-scope.md`
 - `references/bw-bridge-limitations.md`

 ## Output requirements
 - State the BW source release, whether objects are supported, and what remains manual.
 - Cite SAP Notes 3117800 (restrictions), 3141688 (conversion paths), 3154420 (simplification list) and tell the user to read the current versions.

## Guardrails

- BDC composition, naming and availability change often. State the date of the source (see `last_reviewed`) and tell the user to confirm against the current SAP Business Data Cloud documentation and their contract.
- Do not describe BDC as a database or a renamed BW. Do not imply every component is mandatory or every workload passes through every component.
- Cite the source URLs from the reference files you used. Flag anything marked `confidence: needs-review`.
