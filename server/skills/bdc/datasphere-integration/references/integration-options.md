---
sources:
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-integration-options
  - https://learning.sap.com/courses/exploring-sap-datasphere-1/working-with-data-flows_a14b2498-37a6-42e9-aba7-cfd778200f02
  - https://learning.sap.com/courses/exploring-sap-datasphere/working-with-tables-1
  - https://learning.sap.com/courses/exploring-sap-datasphere-1/working-with-connections_d4d6a84e-e5a2-4bc7-aad9-f1c573319f91
applies_to: SAP Datasphere
last_reviewed: 2026-11-03
confidence: verified
---

# Datasphere integration options (SAP Learning)

## Remote tables
- Virtual access to source data (federation) by default; data is not replicated until you start replication.
- Options: direct remote access; snapshot or scheduled replication; real-time replication of changes (for supported connection types).
- "Validate Remote Tables" identifies structure updates in the source before they break dependent objects.
- Connectivity for remote tables is mainly SAP HANA Smart Data Integration (SDI) via the **Data Provisioning Agent (DP Agent)**, or SAP HANA Smart Data Access (SDA) via Cloud Connector. For replication via remote tables, SDI/DP Agent is recommended (filters, partitioning, pause); replication flows are the preferred option for general replication.

## Flows
- **Replication flow**: copy multiple objects from one source to one target when complex projections are not needed; ELT.
- **Transformation flow**: transform already-loaded data; output to a local table (delta-aware target).
- **Data flow**: graphical ETL into a local table. SAP Learning states this is a **legacy tool**; SAP recommends replication flow plus transformation flow for new development.
- Replication and data flows run on SAP's embedded Data Intelligence functionality, separate from the DP Agent architecture used for remote tables.
- Data flows run as one-time batch events; they can be scheduled or included in task chains, and accept input parameters.

## Other
- **Task chains** group tasks and run manually or on schedule.
- **Open SQL schema** gives a SQL endpoint with database users.
- Metadata import wizards (for example BW/4HANA model transfer) create Data Builder and Business Builder entities.

## Verify before relying on this

- Which connection types support each feature (Help Portal 'connection types overview').
- Current status of the data flow's legacy label and any migration tooling for it.
