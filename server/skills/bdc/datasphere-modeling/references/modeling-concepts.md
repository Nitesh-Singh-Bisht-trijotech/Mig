---
sources:
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: SAP Datasphere
last_reviewed: 2026-11-03
confidence: verified
---

# Datasphere modeling concepts (SAP Learning)

## Data Builder artifacts
Table (local persistence, remote virtual access), graphical view, SQL view, entity relationship model, analytic model, data flow, replication flow, transformation flow, intelligent lookup, task chain, data access control.

## Semantic usage
Relational dataset, Fact, Dimension (standard), Dimension (fiscal time), Text, Hierarchy, Hierarchy with directory. "Analytical dataset" is deprecated; use Fact.

## Typical flow
Acquire data (federation, replication, transformation) -> build views on local and remote tables and intelligent lookups -> analytic model as the top-level semantic model for SAC and other analytic clients.

## Four-layer approach described by SAP Learning
| Layer | Purpose |
|---|---|
| Inbound | Entry layer; near 1:1 from source |
| Harmonization | Reusable views; standard naming and semantics (e.g. RBUKRS from ECC and 0COMP_CODE from BW unified by projections); data access controls |
| Propagation | Joins/unions, aggregation, dynamic filters, master data with texts and hierarchies; basis for persisted views and marts |
| Reporting | Analytic models; master data joins/associations, exception aggregation, restricted and calculated columns |

## BW-to-Datasphere pointers stated in the BDC "innovate" lesson
CompositeProviders and queries -> views and analytic models; InfoObject/aDSO/InfoCube/DSO -> local tables; transformation and DTP -> transformation flows; DataSource/replication -> remote tables or replication flows; BW query -> SAC story.
