---
sources:
  - https://learning.sap.com/courses/sap-bw-4hana/data-product-generator-for-sap-business-data-cloud
  - https://community.sap.com/t5/technology-blog-posts-by-sap/sap-datasphere-sap-bw-bridge-demystifying-the-remote-conversion/ba-p/13567584
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
applies_to: All routes
last_reviewed: 2026-11-03
confidence: engineering-practice
---

# Validation plan (engineering practice; SAP-sourced hooks noted)

## 1. Data reconciliation
- Row counts and key-figure totals per period, per company code or other key dimension: source (BW InfoProvider or sender) versus target (data product table, BW bridge remote table, Datasphere local table).
- Delta correctness: run two delta cycles, confirm only new/changed records arrive. For DPG, SAP documents delta execution mode and selections; verify they behave as configured.
- Master data and text completeness; hierarchy checks.
- For remote conversion, SAP lists post-processing validations (RSRV checks and repairs, hierarchy and number-range rebuild) as part of the procedure.

## 2. Report and query parity
- Pick a representative set of queries; compare values, filters, restricted/calculated measures, exception aggregation. SAP states no 1:1 feature parity between BW and Datasphere, so record every deviation.
- Authorization checks: row-level access (data access controls) versus BW analysis authorizations.

## 3. Loading and operations
- Load durations, failures, restart behaviour; scheduling (process chain or task chain).
- Monitoring and alerting handed over.

## 4. Non-functional
- Query/model performance at expected concurrency; capacity unit consumption.
- Security: connections, communication arrangements, credentials stored per enterprise rules.

## 5. Evidence
- Test log with timestamp, tester, result; sign-off by data owner and business owner.
