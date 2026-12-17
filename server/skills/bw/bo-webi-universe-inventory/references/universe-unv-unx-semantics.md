---
sources:
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: SAP BusinessObjects BI 4.2 / 4.3 (UNV & UNX)
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Universe (UNV / UNX) Semantics

> **Provenance**: `engineering-practice`. Verify exact Universe parameters (`ANSI92`, `JOIN_BY_SQL`, `MULTIPLE_SQL_STATEMENTS_FOR_EACH_MEASURE`) inside the customer's Information Design Tool (`.blx`/`.dfx`) or Universe Designer (`.unv`) before migrating.

## 1. UNV vs UNX Architecture
- **UNV (Universe Designer, legacy)**: Single binary file combining connection, schema, joins, contexts, and classes/objects; lacks multi-source Data Foundations and modern Business Security Profiles.
- **UNX (Information Design Tool — IDT)**: Modular artifacts: Connections (`.cnx`/`.cns`), **Data Foundation** (`.dfx` — single-source or multi-source tables, joins, aliases, contexts, derived tables, parameters), **Business Layer** (`.blx` — folders, dimensions, measures, attributes/details, LOVs, navigation paths, `@Prompt`/`@Select`/`@Where`), and **Security Profiles** (Data Security Profile + Business Security Profile).

## 2. Data Foundation Traps & Multi-Context SQL Generation
- **Aliases**: Duplicate logical table references to break loops (e.g., Ship-To Country vs Sold-To Country on a shared Country lookup). Must become separate Role-Playing Dimension associations in Datasphere.
- **Contexts**: Named subsets of joins resolving **Chasm Traps** (two 1:N fact tables sharing a dimension) and **Fan Traps** (Header 1:N Detail 1:N Sub-detail). When a WebI query spans two contexts, IDT generates **multiple synchronized SQL statements** joined/stitched in the WebI microcube.
- **Derived Tables**: Inline SQL subqueries inside the Data Foundation; map cleanly to Datasphere SQL Views.
- **Query-generation parameters**: `MULTIPLE_SQL_STATEMENTS_FOR_EACH_MEASURE` and `MULTIPLE_SQL_STATEMENTS_FOR_EACH_CONTEXT` silently split SQL to avoid double-counting. Ignoring these during migration causes severe measure inflation!

## 3. Business Layer Semantics
- **Dimensions vs Attributes (Details) vs Measures**:
  - *Measures* carry BOTH a **SQL aggregation** (`SUM(amt)`, `COUNT(DISTINCT id)`) AND a **Database-delegated / Projection aggregation** (`Sum`, `Min`, `Max`, `Average`, `Delegated`, `None`).
  - *Database-delegated* measures (`@Aggregate_Aware` or smart measures) re-query the DB whenever the drill grain changes (essential for non-additive ratios, distinct counts, averages).
- **Custom Navigation Paths**: Hierarchy drill paths defined in the Business Layer; map to Datasphere Parent-Child/Level Hierarchies or SAC Story linked drill.
- **`@Prompt` / `@Select` / `@Where` / `@Variable('BOUSER')`**: Dynamic prompt injection, object reuse, mandatory universe filters, and user-identity row-level filtering (`BOUSER`).

## 4. Universe Security Profiles
- **Data Security Profile (DSP)**: Injects row-level `WHERE` predicates (e.g., `COMP_CODE IN (...)` by user group) and table/connection overrides.
- **Business Security Profile (BSP)**: Restricts visibility of Business Layer folders/objects (`Create Query` / `Display Data` views).
- Both MUST be cataloged and mapped to Datasphere Data Access Controls (DACs) and SAC model/role permissions.

## Verify before relying on this
- Whether the `.unx` uses a **Multi-Source Data Foundation** (federated via Data Federator) or **Single-Source**, and exact SQL parameters in `.dfx` / `.prm`.
- Whether `@Aggregate_Aware` tables exist (summary vs detail tables) so Datasphere targets the right base grain.
