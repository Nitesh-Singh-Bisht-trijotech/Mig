ata # SAP BW to BDC Migration Agent: Skills Library

Knowledge skills for a LangChain Deep Agents supervisor with three specialist subagents. Every skill follows the Agent Skills layout: `SKILL.md` (entry point, loaded when relevant) plus `references/*.md` (read on demand).

**Last reviewed:** 2026-11-03. Content is grounded in SAP Learning, SAP Architecture Center and SAP-authored community posts. See `SOURCES.md`.

## Layout

```text
skills/
├── bw/                               -> BW & BO Source Specialist Agent
│   ├── bw-product-landscape/
│   ├── bw-object-encyclopedia/       (KB-01)
│   ├── bw-metadata-extraction/       (KB-02)
│   ├── bw-data-acquisition/
│   ├── bw-data-modeling/
│   ├── bw-transformations-loads/     (includes routines, AMDP, delta semantics)
│   ├── bw-process-chains-ops/        (includes variants & task chain mapping)
│   ├── bw-analytics-consumption/     (includes deep BW Query semantics)
│   ├── bw-conversion-readiness/
│   └── bo-webi-universe-inventory/   (KB-06 BO UNV/UNX & WebI source semantics)
├── bdc/                              -> BDC / Datasphere / SAC Specialist Agent
│   ├── bdc-architecture/
│   ├── datasphere-core/
│   ├── datasphere-modeling/
│   ├── datasphere-architecture-patterns/ (KB-07 Greenfield layered patterns)
│   ├── datasphere-integration/
│   ├── datasphere-csn-generation/    (BW metadata ZIP -> per-object CSN folders)
│   ├── datasphere-bw-bridge/         (reference-only; excluded as migration route)
│   ├── datasphere-security-governance/   (KB-09 DACs, Spaces, IAS/SSO)
│   ├── bdc-data-products/
│   ├── sac-consumption/              (includes Optimized Story & live/import specs)
│   └── sap-databricks/
└── bw_bdc_migration/                 -> Migration Specialist Agent
    ├── kb-architecture-and-schemas/  (Deliverables 1-3, 5-6: JSON Schemas & RAG)
    ├── migration-intake/
    ├── route-selection/
    ├── lift-bw-private-cloud/
    ├── shift-data-products/
    ├── native-datasphere-rebuild/    (KB-03 detailed mapping rule catalog)
    ├── abap-sql-transformation-conversion/ (KB-04 5-tier classifier & SQL templates)
    ├── bw-query-to-sac/              (KB-05 Query Interpretation & Vertical Slice 1)
    ├── webi-to-sac-migration/        (KB-06 WebI-to-SAC Blueprint & Vertical Slice 2)
    ├── dependency-graph-wave-planning/     (KB-08 lineage graph & wave algorithms)
    ├── security-authorization-migration/   (KB-09 0TCA*/BO-to-DAC mapping & tests)
    ├── validation-cutover-rollback/  (KB-10 reconciliation specs & eval gates)
    ├── estimation-and-compatibility/ (KB-11 complexity, KB-12 compatibility, roadmap)
    └── case-library/                 (9 route cases + 30 technical examples EX-01..EX-30)
```

## Reference-file metadata

Every `references/*.md` starts with:

| Field | Meaning |
|---|---|
| `sources` | URLs the facts come from |
| `applies_to` | Product and release scope |
| `last_reviewed` | Date reviewed against the sources |
| `confidence` | `verified`, `partially-verified`, `needs-review`, or `engineering-practice` |

Most reference files end with **"Verify before relying on this"**: items the agent must tell the user to confirm.

## Wiring into Deep Agents

Custom subagents do not inherit the supervisor's skills; pass each subagent its own `skills` path. Paths are POSIX and relative to the backend root.

```bash
pip install deepagents langchain-anthropic
```

```python
from deepagents import create_deep_agent
from deepagents.backends import FilesystemBackend

SUPERVISOR_PROMPT = "Follow AGENTS.md. Delegate to specialists. Cite sources. State assumptions and open questions."

subagents = [
    {
        "name": "bw-specialist",
        "description": "SAP BW, BW powered by HANA and BW/4HANA architecture, objects, extraction, conversion readiness.",
        "system_prompt": "You are an SAP BW specialist. Use your skills; cite source URLs; mark uncertainty.",
        "skills": ["/skills/bw/"],
    },
    {
        "name": "bdc-specialist",
        "description": "SAP Business Data Cloud, Datasphere, BW bridge, data products, SAP Databricks, SAC.",
        "system_prompt": "You are an SAP BDC specialist. Use your skills; cite source URLs; mark uncertainty.",
        "skills": ["/skills/bdc/"],
    },
    {
        "name": "bw-bdc-migration-specialist",
        "description": "Migration route selection, prerequisites, step-by-step plans, validation and cutover. Consults the BW and BDC specialists.",
        "system_prompt": "You are the BW-to-BDC migration specialist. Run intake first. Never recommend a route without release, SP, database and strategy.",
        "skills": ["/skills/bw_bdc_migration/"],
    },
]

agent = create_deep_agent(
    model="anthropic:claude-sonnet-4-5",   # use any tool-calling model; set the API key in your environment
    system_prompt=SUPERVISOR_PROMPT,
    backend=FilesystemBackend(root_dir=".", virtual_mode=True),  # run from the project folder that contains skills/
    subagents=subagents,
    memory=["./AGENTS.md"],                # optional supervisor instructions file
)

result = agent.invoke({"messages": [{"role": "user", "content": "We run BW 7.5 SPS 26 on HANA. How do we expose data to Databricks?"}]})
print(result["messages"][-1].content)
```

Check the `create_deep_agent` reference for your installed version, since parameter names can change between releases. If you do not have an `AGENTS.md` yet, remove the `memory` line.

## Maintenance

- Re-review facts before each release of the agent; BDC, BW bridge and DPG details change quickly.
- Never add a fact without a source URL. Mark anything unverified `needs-review`.
- Replace SAP Learning links with SAP Help Portal links where possible (the Help Portal could not be read automatically during authoring).
- Run `evals/questions.md` after each content change.
