---
sources:
  - https://community.sap.com/t5/technology-blog-posts-by-sap/sap-datasphere-sap-bw-bridge-demystifying-the-remote-conversion/ba-p/13567584
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
  - https://blogs.sap.com/2021/02/02/sap-bw-4hana-conversion-steps-to-consider/
applies_to: BW 7.x to BW/4HANA and BW bridge
last_reviewed: 2026-11-03
confidence: partially-verified
---

# Classic to BW/4HANA (and bridge) object conversion, as stated by SAP

| Classic object | Successor | Source |
|---|---|---|
| InfoCube | DataStore object (advanced) | SAP Learning (BW bridge paths): example given for conversion |
| Classic DataStore object | DataStore object (advanced) | SAP community blog on remote conversion |
| PSA | DataStore object (advanced), mandatory or optional depending on data flow | SAP community blog on remote conversion |
| InfoPackage | Data transfer process (DTP) | SAP community blog on remote conversion |
| MultiProvider | CompositeProvider | SAP Learning (BW bridge paths) |
| VirtualProvider | Open ODS view | SAP Learning (BW/4HANA objects) |

## Terms (as SAP Learning defines them)
- **Transfer**: moving objects without type conversion (BW/4HANA senders, or BW 7.x data flows already on current objects).
- **Conversion**: moving objects with transformation of obsolete object types into successors.
- **Migration**: overall movement of metadata and sometimes data.

## Rule
The full list of what converts, what is deleted, and what needs manual rework is in the SAP simplification lists (SAP Note 2421930 for BW/4HANA; SAP Note 3154420 for BW bridge). Never produce a "complete list" from this table.

## Verify before relying on this

- SAP Notes 2421930 and 3154420 (simplification lists) for the current object-level behaviour.
