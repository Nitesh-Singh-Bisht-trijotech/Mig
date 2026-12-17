---
sources:
  - https://learning.sap.com/courses/exploring-sap-datasphere/describing-the-role-of-sap-datasphere-in-sap-business-data-cloud
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
applies_to: SAP Datasphere, SAP Analytics Cloud, SAP Cloud Identity Services (IAS)
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Datasphere Data Access Controls, SAC Security & Governance (KB-09)

> **Provenance**: `engineering-practice`. Verify exact Data Access Control (DAC) operator capabilities and Scoped Role permissions in current SAP Datasphere & SAC Help Portal documentation.

## 1. Datasphere Spaces & Scoped Roles
- **Spaces**: Hard isolation boundary for storage, compute, connections, and data objects. Separate **Inbound/Raw**, **Enterprise Harmonization**, and **Domain Consumption** Spaces (e.g., `FIN_REPORTING`, `HR_CONFIDENTIAL`), sharing curated objects across Spaces only via explicit **Share to Space** permissions.
- **Scoped Roles**: Assign functional privileges (`DW Modeler`, `DW Integrator`, `DW Viewer`, `Space Administrator`) per Space rather than granting global tenant-wide `DW Administrator` rights.

## 2. Datasphere Data Access Controls (DACs)
- **Single-Value / Criteria DAC**: Maps user identifier (User ID / Email / SAML Attribute via `SESSION_USER`) in a Permissions Entity (Local or Remote Table) to authorized dimension values (e.g., `Company Code`, `Cost Center`, `Sales Org`).
- **Operator / Hierarchy-Based DAC**: Supports operators (`=`, `BETWEEN`, `*` wildcard, or hierarchy-node expansion via DAC permissions entity—verify exact operator/hierarchy support in current Datasphere release!).
- **Enforcement**: Attach DACs to Views or Analytic Models (`Protected Entity`). Critical rule: verify whether an Analytic Model consumes a DAC-protected View directly or if DAC must be applied at the Analytic Model / Dimension boundary so live SAC queries filter every path cleanly.

## 3. SAC Roles, Folder & Model Security
- **Live Datasphere Connection**: Row-level security is enforced inside Datasphere via the authenticated user's identity (`SSO` / SAML via SAP Cloud Identity Services - IAS). SAC enforces **object-level security** (Folder permissions, Story Read/Edit, Export to CSV/Excel controls, Planning Data Locking).
- **Import Data Models (if used)**: Row-level security must be configured inside SAC Model Data Access Control (by Dimension) because live Datasphere DACs do not dynamically filter an imported SAC copy at query time.

## 4. User Identity Propagation & Sensitive Data
- **Identity Propagation**: Standardize on **SAP Cloud Identity Services (IAS)** with consistent User ID / Email / Custom User Attribute matching across SAC, Datasphere, and source S/4HANA/BW (avoid mismatched `USERID` vs `EMAIL` formats breaking DAC joins!).
- **Sensitive Data Handling (PII/HR/Payroll)**: Isolate HR/Payroll in dedicated restricted Spaces; mask/hash sensitive attributes (SSN, Bank Account, Salary) in Inbound/Harmonization views before exposing general analytics Spaces; restrict raw SQL/Data Preview privileges for report-only consumers.

## 5. Governance, Separation of Duties & Transports
- **Separation of Duties**: Modelers/Developers build in **DEV** Space/Tenant; basis/release admins promote via **Datasphere Content Network / Transport Export-Import** (`DEV -> QA -> PROD`); production Spaces deny ad-hoc model edits.
- **Auditability**: Enable Datasphere Audit Logs (access, permission changes, data preview) and SAC System Usage/Activity Logs; keep source-to-target authorization mapping sign-off records.

## Verify before relying on this
- Exact user-identifier format (`USER_NAME` vs `EMAIL`) returned by `SESSION_USER` in Datasphere with the customer's IdP/IAS configuration.
- Current Datasphere DAC hierarchy-node and multi-attribute OR-condition support in SAP Help Portal.
