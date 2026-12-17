---
name: estimation-and-compatibility
description: KB-11 transparent migration complexity scoring framework (12-factor Low/Medium/High/Very High classification), KB-12 SAP version and feature compatibility registry (BW 7.5 SPS, Datasphere, SAC, APIs, deprecated interfaces), and Deliverable 9 phased implementation roadmap.
---

# Migration Complexity, Compatibility & Roadmap (KB-11, KB-12, Deliverable 9)

## Purpose
Score migration complexity transparently without inventing arbitrary effort benchmarks, enforce version-aware SAP feature checks, and provide a phased build roadmap for the AI migration platform.

## Workflow
1. Read `references/complexity-scoring-framework.md` to classify workloads into `Low`, `Medium`, `High`, or `Very High` using the 12-factor rubric.
2. Read `references/compatibility-registry.md` to verify BW 7.5 SP floors, Datasphere/SAC constraints, and deprecated interfaces before recommending any pattern.
3. Read `references/implementation-roadmap.md` when planning platform delivery phases from starter KB to production multi-agent orchestration.

## References
- `references/complexity-scoring-framework.md`
- `references/compatibility-registry.md`
- `references/implementation-roadmap.md`

## Output requirements
- State complexity score breakdown, risk drivers, and unverified version checks explicitly.
- Calibrate any effort ranges against the customer's actual pilot/historical project baselines rather than invented industry constants.

## Guardrails
- Never invent man-day/hour benchmarks as universal SAP facts.
- Never assume a Datasphere or SAC feature exists in the customer's tenant/release without checking `last_verified` and SAP Help Portal.
- Cite SAP Notes from `SOURCES.md` and flag `needs-review` items clearly.
