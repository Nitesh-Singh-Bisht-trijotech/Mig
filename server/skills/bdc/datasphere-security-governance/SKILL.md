---
name: datasphere-security-governance
description: Security, governance, and compliance architecture (KB-09) for SAP Datasphere and SAP Analytics Cloud: Space governance, scoped roles, Data Access Controls (DACs), sensitive data handling, SAC roles and model security, user identity propagation (IAS/SSO), separation of duties, auditability, and transport lifecycle governance.
---

# Datasphere and SAC Security & Governance (KB-09)

## Purpose
Provide target security design patterns for SAP Datasphere and SAP Analytics Cloud so Agent C (Design) and Agent G (Governance) enforce least-privilege access, accurate row-level security, and auditability.

## Workflow
1. Read `references/data-access-controls-and-sac-security.md`.
2. When migrating authorizations from BW Analysis Authorizations (`RSECADMIN`) or BO Universe security profiles, pair with `bw_bdc_migration/security-authorization-migration`.
3. Never infer equivalent data access restrictions solely from matching role names between BW/BO and Datasphere/SAC.

## References
- `references/data-access-controls-and-sac-security.md`

## Output requirements
- Specify Space isolation, Scoped Roles, Data Access Controls (table/operator-based), SAC roles/folder permissions, identity propagation method, and transport governance.
- Require explicit source-vs-target access verification tests across sample user personas.

## Guardrails
- Never silently remove source filters or row-level security restrictions.
- Never request customer passwords, SAML secrets, or service-account credentials.
- Distinguish verified Datasphere/SAC concepts from tenant-specific configuration (`verify in SAP Help Portal`).
