---
name: bo-webi-universe-inventory
description: Source semantic guide for SAP BusinessObjects BI (Web Intelligence documents, UNV and UNX Universes, IDT Data Foundations and Business Layers, joins, contexts, merged dimensions, calculation contexts In/ForEach/ForAll, prompts, sections, breaks, ranking, bursting, and security) prior to SAP Datasphere and SAC migration.
---

# BusinessObjects WebI and Universe Inventory (KB-06 Source)

## Purpose
Capture the exact semantic, SQL-generation, and calculation-engine behavior of legacy SAP BusinessObjects Universes (`UNV`/`UNX`) and Web Intelligence (`WebI`) documents before designing Datasphere models and SAC Stories.

## Workflow
1. Identify the connectivity type for each WebI document: **Relational Universe (`UNX`/`UNV`)**, **BICS direct to BW Query**, or **Direct SAP HANA view**. (BICS WebI reports must also consult `bw/bw-analytics-consumption`.)
2. Read `references/universe-unv-unx-semantics.md` for Data Foundations, Business Layers, joins, aliases, contexts (fan/chasm traps), projection aggregation, and security profiles.
3. Read `references/webi-report-and-context-semantics.md` for multi-data-provider merging, calculation contexts (`In`, `ForEach`, `ForAll`, `Where`), sections, breaks, ranking, conditional formatting, drill, and publications.
4. For target migration design and gap handling, hand off to `bw_bdc_migration/webi-to-sac-migration`.

## References
- `references/universe-unv-unx-semantics.md`
- `references/webi-report-and-context-semantics.md`

## Output requirements
- Inventory data providers, Universe contexts, merged dimensions, custom report variables, calculation contexts, scheduling/bursting dependencies, and security profiles.
- Flag any non-trivial WebI calculation context (`In`/`ForEach`/`ForAll`) or multi-provider outer merge as requiring explicit grain verification in Datasphere/SAC.

## Guardrails
- Never assume WebI calculation-context behavior and SAC measure aggregation are identical.
- Never silently drop Universe row-level security profiles or WebI query filters.
- Clearly separate documented BusinessObjects behavior (`engineering-practice` where verified against standard BI 4.x semantics) from customer-specific settings to verify in IDT/WebI.
