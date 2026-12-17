---
sources:
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-integration-options
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
  - https://learning.sap.com/courses/sap-bw-4hana/positioning-sap-datasphere-and-sap-business-data-cloud_af94de09-fdf8-4e52-ae9a-93806208fe96
applies_to: SAP Datasphere (BDC and standalone)
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Layered Warehouse & Functional Domain Patterns (KB-07)

> **Provenance**: `engineering-practice` aligned with SAP Datasphere 4-layer warehouse concepts. Confirm Space governance and capacity units (CUs) for the customer's tenant.

## 1. Greenfield 4-Layer Datasphere Reference Architecture
1. **Inbound / Staging Layer (Raw Space or Inbound Folder)**:
   - Landing zone via **Replication Flows** -> Local Tables (or Local Tables (File) in Object Store for cold/high-volume raw landing) or **Remote Tables** (with/without snapshots) and SAP-managed **BDC Data Products**.
   - Preserves source keys, extraction timestamps, and change-type indicators (`__operation` / `RECORDMODE`).
2. **Harmonization Layer (Core Integration Space)**:
   - **Transformation Flows** (for persisted cleansing, deduplication, CDC/delta merge, history/SCD Type 2, cross-system key mapping) and **SQL/Graphical Views** (lightweight field renaming, type casting, filtering).
   - **Master-Data Harmonization**: Golden Dimension Local Tables/Views (`Semantic Usage: Dimension`, `Text`, `Hierarchy`) with explicit compound/composite business keys (replacing BW global SIDs).
3. **Propagation / Business-Ready Layer (Domain Spaces: Finance, Sales, Supply Chain, HR)**:
   - Reusable Fact and Dimension views/tables implementing conformed business rules, currency/unit normalization, and fiscal calendar joins.
   - **Data Access Controls (DACs)** attached cleanly to business entities or propagated to consumption models.
4. **Semantic & Consumption Layer (Reporting / Analytic Models)**:
   - **Analytic Models** (`Deploy/Expose for Consumption`) defining Facts, Associations to Dimensions/Texts/Hierarchies, Restricted Measures, Calculated Measures, Exception Aggregation, Currency Conversion, and Variables for **SAC Live Connection**.

## 2. Functional Domain Patterns
- **Finance Reporting (GL / P&L / Balance Sheet)**:
  - *P&L*: Additive GL line-item/balance fact + Financial Statement Version (FSV) Parent-Child Hierarchy + sign-flip logic + YTD/QTD restricted measures.
  - *Balance Sheet*: Avoid BW non-cumulative marker dependency by building **Periodic Ending-Balance Snapshot Facts** (Fiscal Period end balances) + Currency translation at closing rate (`M`/`EOM`).
- **Sales Analytics**: Header + Item harmonized Fact (watch 1:N header-measure double-counting—keep header-level KFs separate or allocate cleanly!) + Sold-To/Ship-To **Role-Playing Dimension associations** + Material/Customer hierarchy.
- **Procurement Analytics**: Purchase Order + Goods Receipt + Invoice Receipt (`PO/GR/IR`) harmonized fact or multi-fact Analytic Model / union view tracking Open PO quantity/value and 3-way match variance.
- **Inventory Reporting**: Replace BW `2LIS_03_BX/BF/UM` non-cumulative InfoCube logic with **Daily/Monthly Inventory Snapshot Local Tables** populated via Transformation Flow or SQL running-balance windows over Goods Movements.
- **HR Analytics**: Time-dependent Employee/Org Unit validity (`DATEFROM`/`DATETO`) modeled via Temporal Associations or key-date parameter views + strict PII **Data Access Controls** at Org/Country/Payroll Area grain.

## 3. Cross-Cutting Operational Patterns
- **Historical Data Handling**: Load frozen historical years once into Local Tables (or Local Tables (File) for archival/AI), and run incremental Replication Flows + Transformation Flows only for active open fiscal periods.
- **Incremental Loading**: Use Replication Flow `Initial + Delta` into Local Tables, then Transformation Flow `Delta Capture` / `Upsert` into Harmonized Local Tables.
- **Multi-Source Integration & Data Quality**: Harmonize SAP + non-SAP keys via mapping lookup tables; implement DQ validation SQL views (null keys, orphan foreign keys, unbalanced debits/credits) triggered in Task Chains.

## Verify before relying on this
- Tenant HANA memory vs Object Store (`Local Table (File)`) sizing and BDC Data Product availability for S/4HANA standard domains.
