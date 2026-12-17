---
sources:
  - https://community.sap.com/t5/technology-blog-posts-by-sap/sap-datasphere-sap-bw-bridge-demystifying-the-remote-conversion/ba-p/13567584
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/lifting-sap-bw-to-sap-business-data-cloud
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: All routes
last_reviewed: 2026-11-03
confidence: engineering-practice
---

# Cutover and rollback (engineering practice)

## Principles
- **Parallel run first**: SAP's remote conversion keeps delta queues cloned so sender and receiver coexist during validation; the lift/shift/innovate approach also keeps BW running while use cases move. Use this to delay irreversible decisions.
- **Reversible before irreversible**: lift and shift are reversible in spirit (BW keeps running); decommissioning is not. Gate decommissioning on documented parity and a retention decision.

## Cutover checklist
1. Freeze scope and change window; backups/snapshots taken per the customer's standard.
2. Final delta/load; reconcile.
3. Switch consumers (SAC stories, connections) in a defined order.
4. Monitor first loads and queries.
5. Business sign-off.

## Rollback
- Define the trigger (what failure rolls back), the decision owner, and the time limit.
- Keep the source BW intact and loadable until the sign-off and retention period have passed.
- Record what is reverted (consumer connections, schedules) and test that revert in a non-production environment.

## Approval gates (mandatory)
Any step touching production requires explicit human approval and an audit record. This skill supports planning only.
