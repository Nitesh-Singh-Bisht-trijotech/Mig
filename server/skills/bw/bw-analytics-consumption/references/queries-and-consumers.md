---
sources:
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
  - https://learning.sap.com/courses/upgrading-your-sap-bw-skills-to-sap-bw-4hana/working-with-compositeproviders_ce27d3fa-a3bb-4c25-9f1f-743088d7627c
  - https://learning.sap.com/courses/getting-started-building-an-on-premise-data-warehouse-using-sap-bw-4hana/describing-infoproviders_d2a8fc08-15d3-4a64-bf9b-02edf06e0398
applies_to: SAP BW/4HANA, BW bridge, Datasphere
last_reviewed: 2026-11-03
confidence: partially-verified
---

# Queries and consumers

## Verified statements
- Best practice: queries sit on a CompositeProvider above the aDSO layer.
- **BW bridge does not support BW Queries** or related concepts (e.g. analysis authorizations, data flows based on a query provider). Existing queries can be transferred to BW bridge (shell or remote) so they can later be imported into Datasphere to generate Datasphere artifacts; a Fiori app in the BW bridge cockpit lists the transferable queries.
- Some query features are not supported in Datasphere and add effort. SAP Learning states there is **no 1:1 feature parity** between BW and Datasphere, and that many query features exist in the Datasphere analytic model while others are roadmap items.
- With BW bridge, reporting must be built on SAP Datasphere (no direct front-end access to the BW bridge space); the recommended consumption tool, including planning, is SAP Analytics Cloud. Planning applications need to be moved to SAC.
- SAP Datasphere analytic models are not supported in Analysis for Office (SAP Note 3297935).
- The legacy front-end estate noted by SAP Learning: BEx tools, BusinessObjects clients (Crystal Reports, Lumira, Web Intelligence), Analysis for Office, and third-party clients.

## Rules
- When a customer uses BW queries heavily, treat reporting as a migration workstream with its own validation plan.

## Verify before relying on this

- Current analytic-model feature coverage versus the customer's query features (SAP Datasphere roadmap and Help).
