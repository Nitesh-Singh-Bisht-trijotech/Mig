---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
  - https://answers.sap.com/t5/technology-blogs-by-sap/new-version-of-sap-readiness-check-for-sap-bw-4hana-is-now-live/ba-p/13504387
applies_to: SAP BW 7.5 + BusinessObjects End-to-End Lineage
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Dependency Graph Model & Wave Sequencing Algorithms (KB-08)

## 1. Canonical End-to-End Lineage Chains
- **BW Chain**: `Source System -> DataSource (RSDS) -> [InfoPackage/PSA] -> TRFN/DTP -> ADSO/DSO/Cube -> CompositeProvider/MultiProvider -> BW Query -> [BEx / AfO / BICS WebI / SAC]`
- **BO Chain**: `Source DB/View -> UNV/UNX Data Foundation -> UNV/UNX Context/Business Layer -> WebI Data Provider -> WebI Report / Publication`
- **Cross-Cutting Nodes**: `InfoObject` (Master/Text/Hier), `Process Chain` (`TRIGGERS`), `Analysis Auth / Universe Security` (`AUTHORIZES`).

## 2. Core Graph Algorithms
1. **Dependency Discovery & Backward Slicing (Report-Up)**:
   - Starting from active high-value consumers (BW Queries / WebI Reports with `executions_90d > 0` or flagged year-end statutory), run **reverse BFS** over `FEEDS`, `READS`, `JOINS`, `UNIONS`, `LOOKS_UP` edges to compute the exact minimal ancestor closure.
2. **Impact Analysis (Source-Down)**:
   - Starting from a DataSource, ADSO, or Universe table, run **forward BFS** to enumerate every downstream query, WebI document, publication, and Process Chain impacted by a change or cutover.
3. **Orphan & Unused-Object Detection (Decommission First!)**:
   - *Unused Leaf*: Query/WebI with 0 executions over 12–18 months (verify annual/audit reports before archiving!).
   - *Orphan Provider*: ADSO/Cube/Universe with out-degree = 0 to active consumers and no Open Hub/export/lookup consumers (`LOOKS_UP` in-degree = 0). Do NOT migrate unused objects!
4. **Object Clustering & Common Semantic Model Identification**:
   - Compute **Weakly Connected Components (WCC)** after temporarily masking ultra-high-degree shared master-data hubs (`0COMP_CODE`, `0CALDAY`, `0MATERIAL`, `0GL_ACCOUNT`).
   - High-betweenness CompositeProviders/Universes feeding ≥3 active reports become **Priority Reusable Analytic Models**; shared hubs become **Wave 0 Foundation Dimensions**.
5. **Duplicate Logic Detection**:
   - Fingerprint normalized SQL/formula ASTs and source-table signatures across Universes, Derived Tables, CompositeProviders, and Transformations (Jaccard similarity on source tables + measure expressions) to consolidate duplicate reports/models into one governed Datasphere Analytic Model.
6. **Critical Path & Migration Wave Planning**:
   - Score each subgraph cluster by: `(Business Criticality * Usage Weight) / (Technical Complexity + Blocker Count)`.
   - **Wave 0 (Foundation)**: Spaces, IAS/SSO, Core Dimensions/Hierarchies (`0COMP_CODE`, Fiscal Calendar, GL/Material), Currency (`TCUR*`).
   - **Wave 1 (Quick-Win High Value)**: Clean ADSO -> CompositeProvider -> Query/WebI slices with low ABAP/context gaps.
   - **Wave 2+ (Complex Core)**: Heavy ABAP transformations, multi-context Universes, non-cumulative inventory, and complex security.
   - Within each wave, compute topological sort + **longest weighted path** (`Critical Path`) across Process Chain & data dependencies to sequence build and parallel testing.
