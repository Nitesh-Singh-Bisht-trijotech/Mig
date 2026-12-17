---
sources:
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
applies_to: BW 7.5 Analysis Auths & BO Security -> Datasphere DACs + SAC Roles
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Authorization Translation & Access Testing (KB-09)

## 1. BW Analysis Authorizations -> Datasphere DACs
| BW Construct | Target Redesign | Critical Semantic Traps |
|---|---|---|
| **PFCG Roles (`S_RS_COMP`, `S_RS_AUTH`)** | SAC Folder/Story Roles + Datasphere Scoped Roles | Matching role names do NOT prove matching data restrictions! Inspect actual auth object values |
| **Flat Value Auth (`0COMP_CODE = 1000, 2000`)** | Datasphere DAC (Criteria / Permissions Table) | Populate DAC permissions table keyed by normalized IAS `SESSION_USER` + authorized `COMP_CODE` |
| **Colon `:` (Aggregated Access)** | Explicit Aggregation vs Detail View Separation | BW `:` allows viewing *aggregated* totals without single-value drilldown; Datasphere DACs filter rows *before* aggregation—if `:` behavior is mandatory, expose a separate aggregated summary View without DAC on detail or redesign! |
| **Asterisk `*` (Full Access)** | Operator DAC (`*` / All) or Permissions Table Expansion | Verify whether current Datasphere DAC supports wildcard `*` or requires explicit all-values / bypass flag |
| **Hierarchy Node Authorization** | Hierarchy-enabled DAC or Flattened Node-to-Leaf Permissions Table | If hierarchy DAC is constrained in tenant release, flatten authorized hierarchy nodes into leaf permission rows via nightly Task Chain |
| **Customer-Exit Auth Variables (`I_STEP=0`)** | Dynamic Permissions Table Replication | Replicate S/4 / HR org assignment tables (`PA0001`, etc.) to drive DAC permissions dynamically instead of ABAP exit code |

## 2. BusinessObjects Security -> Datasphere & SAC
- **Universe Data Security Profile (`@Variable('BOUSER')` row filters)**: Translate SQL `WHERE` restrictions into Datasphere DACs bound to IAS `SESSION_USER`.
- **Universe Business Security Profile (Hidden Folders/Objects)** & **WebI Folder Rights**: Translate into SAC Folder/Story permissions and Space-scoped consumption Views (exposing only authorized columns).

## 3. Mandatory Access Verification Matrix
- **Test A (Restricted User — Positive)**: User A sees only `Company 1000` totals matching BW `RSRT` / WebI as User A.
- **Test B (Restricted User — Negative)**: User A explicitly filters for `Company 2000` -> returns **0 rows / Not Authorized**, never `2000` data.
- **Test C (Multi-Role Union)**: User C with two roles (`1000` and `2000`) sees exact union (`1000 + 2000`), no missing or duplicate rows from DAC joins!
- **Test D (Colon `:` / Aggregation Check)**: Confirm no unintended leakage when drilling into protected characteristics.

## Verify before relying on this
- Exact Datasphere tenant DAC support for wildcards (`*`), hierarchy nodes, and multi-column AND/OR evaluation.
- Whether `SESSION_USER` matches BW `UNAME` or IAS Email across all permissions tables.
