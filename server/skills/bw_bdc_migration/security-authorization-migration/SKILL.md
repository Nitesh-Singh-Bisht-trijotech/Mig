---
name: security-authorization-migration
description: KB-09 security translation guide for migrating SAP BW Analysis Authorizations (RSECADMIN, 0TCA*, hierarchy/exit auths) and BusinessObjects Universe/WebI row-level security into SAP Datasphere Data Access Controls (DACs) and SAC Roles with identity propagation and dual-persona access testing.
---

# Security & Authorization Migration (KB-09)

## Purpose
Ensure source BW Analysis Authorizations and BusinessObjects Data/Business Security Profiles are accurately redesigned into SAP Datasphere Data Access Controls (DACs) and SAC Roles without accidental data exposure or broken reports.

## Workflow
1. Extract source authorization metadata (`bw/bw-metadata-extraction` + `RSECADMIN` / `AGR_1251` / IDT Security Profiles).
2. Read `references/authorization-mapping-and-testing.md` for translation patterns and mandatory access verification tests.
3. Align target design with `bdc/datasphere-security-governance`.

## References
- `references/authorization-mapping-and-testing.md`

## Output requirements
- Produce a source-to-target Authorization Matrix mapping every authorization-relevant characteristic / Universe Data Security Profile to a Datasphere DAC + Permissions Entity + SAC Role.
- Include explicit positive and negative user-persona test cases.

## Guardrails
- **Never infer equivalent access restrictions solely from matching role names.**
- Never silently drop hierarchy authorizations, `0TCAACTVT`/`0TCAIPROV` checks, or Universe `BOUSER` row filters.
- Require human Security/Compliance sign-off before go-live.
