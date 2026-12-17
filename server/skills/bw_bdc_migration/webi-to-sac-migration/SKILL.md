---
name: webi-to-sac-migration
description: KB-06 migration engine for SAP BusinessObjects Web Intelligence (WebI) and UNV/UNX Universes to SAP Datasphere and SAC Stories: Universe contexts/joins, multiple data providers, merged dimensions, calculation contexts (In, ForEach, ForAll), sections, breaks, ranking, bursting/publications, and WebI-to-SAC Story blueprint.
---

# BusinessObjects WebI & Universe to SAC Migration (KB-06)

## Purpose
Translate BusinessObjects Universes (`UNV`/`UNX`) and Web Intelligence (`WebI`) documents into clean Greenfield SAP Datasphere models and SAC Optimized Stories while isolating calculation-context differences and unsupported WebI features.

## Workflow
1. Inventory source Universe & WebI semantics (`bw/bo-webi-universe-inventory`).
2. Read `references/webi-universe-mapping-matrix.md` to partition logic across Datasphere Views/Analytic Models, SAC Stories, Redesign, or Retained/Alternative Reporting.
3. Read `references/webi-to-sac-blueprint.md` to generate a complete WebI-to-SAC Blueprint and follow Vertical Slice 2 (`Universe -> WebI Report -> Datasphere Model -> SAC Story`).

## References
- `references/webi-universe-mapping-matrix.md`
- `references/webi-to-sac-blueprint.md`

## Output requirements
- Deliver source report inventory, Universe dependency map, data-provider specs, formula/context interpretation, target Datasphere model, SAC Story blueprint, visual mapping, gap assessment, and validation plan.
- For unsupported WebI capabilities (complex bursting, repeating multi-widget sections), recommend explicit alternatives rather than claiming SAC parity.

## Guardrails
- Never assume WebI microcube aggregation (`In`/`ForEach`/`ForAll`) matches SAC table aggregation.
- Never collapse multi-context Universe SQL into a naive single SQL join without verifying chasm/fan-trap grain.
- Preserve all Universe Data Security Profiles and query filters via Datasphere DACs and Analytic Model filters.
