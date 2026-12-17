---
sources:
  - https://learning.sap.com/courses/upgrading-your-sap-bw-skills-to-sap-bw-4hana/working-with-odp-context-sap-extractors_c442fe8f-ec26-4def-bc41-7fb10dd53bf9
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
applies_to: SAP BW/4HANA (SAP Learning course content), SAP BW 7.5 with ODP
last_reviewed: 2026-11-03
confidence: partially-verified
---

# Operational Data Provisioning (ODP)

## What SAP Learning states
- BW/4HANA can extract from SAP Business Suite or S/4HANA using ODP. The interface objects are the SAP-delivered or customer-generated DataSources (extractors).
- ODP contexts listed in SAP training material: **ODP_SAP** (SAP extractors), **ODP_CDS** (ABAP CDS views), **ODP_BW**, **ODP_HANA**, **ODP_SLT**.
- ODP delta queues (monitored with ODQMON) replace the classic qRFC outbound delta queue (RSA7). A delta-enabled DTP can read directly from the operational delta queue (ODQ), which replaces InfoPackage and PSA-based loading for these sources.
- Delta data can be retained in the ODQ for a definable period and requested again.
- To use a source DataSource in the ODP context it must be released: report `BS_ANLY_DS_RELEASE_ODP` for SAP-delivered DataSources, report `RODPS_OS_EXPOSE` for customer-developed ones. Related SAP Notes named in the lesson: 2232584, 2481315 (and 1521883, 1931427 for NetWeaver release levels).

## Why it matters for BDC migration
- SAP BW bridge is primarily intended for ODP-based source systems. Non-ODP source system types (flat file, DB Connect, UD Connect, HANA_* source systems) need manual re-implementation in Datasphere; no tool support (per SAP Learning on BW bridge).
- Delta queue cloning during a remote conversion keeps delta DataSources consistent between sender and receiver (see `bw-bdc-migration` references).

## Verify before relying on this

- Each ODP context's supported source releases and prerequisites in the SAP Notes above.
- Whether the ODP context needed is available on the target (BW bridge, Datasphere connection type) at your planned date.
