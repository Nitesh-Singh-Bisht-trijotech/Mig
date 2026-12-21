---
name: dependency-graph-wave-planning
description: KB-08 graph-based dependency discovery, impact analysis, object clustering, duplicate logic detection, common semantic model identification, critical-path analysis, orphan/unused object detection, and business-usage-driven migration wave planning across BW 7.5 and BusinessObjects estates.
---

# Dependency Graph & Migration Wave Planning (KB-08)

## Purpose
Enable Agents A, C, and G to analyze end-to-end lineage graphs across SAP BW and BusinessObjects, identify reusable Datasphere semantic models, eliminate dead weight (orphans/unused objects), and sequence migration waves by business value and dependency order.

## Workflow
1. Ingest extracted object and edge inventories (`bw/bw-metadata-extraction`).
2. Read `references/graph-model-and-algorithms.md` for canonical edge types and concrete graph algorithms (lineage traversal, impact analysis, weakly connected component clustering, duplicate detection, critical path, orphan pruning, wave scheduling).
3. Pair complexity scores (`bw_bdc_migration/estimation-and-compatibility`) with graph dependencies before proposing wave sequences.

## References
- `references/graph-model-and-algorithms.md`
- Cross-system target bridge: `bdc/datasphere-csn-generation/references/lineage-and-impact-analysis.md` (Datasphere Impact & Lineage Analysis + BW → Datasphere object/column lineage schema)

## Output requirements
- Prioritize **business usage and downstream consumer impact** over raw object counts.
- Clearly separate **active in-scope subgraphs**, **shared enterprise hubs** (InfoObjects/Dimensions/GL/Customer), and **unused/orphan candidates** (for retirement rather than migration).

## Guardrails
- Never delete or skip an apparent "orphan" without checking non-standard consumers (ABAP `SELECT`s, external RFC/OHD pulls, BEx queries triggered by background broadcasting, or seasonal year-end reports).
- Validate graph completeness across multi-system links (e.g., BW Query -> BO BICS WebI -> Publication).
