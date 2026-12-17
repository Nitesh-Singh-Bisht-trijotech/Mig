---
sources:
  - https://learning.sap.com/courses/getting-started-building-an-on-premise-data-warehouse-using-sap-bw-4hana/describing-infoproviders_d2a8fc08-15d3-4a64-bf9b-02edf06e0398
  - https://learning.sap.com/courses/upgrading-your-sap-bw-skills-to-sap-bw-4hana/working-with-the-open-ods-view_a46b5d49-d3cc-4c67-9daf-5ac8d57aedc0
  - https://learning.sap.com/courses/upgrading-your-sap-bw-skills-to-sap-bw-4hana/working-with-compositeproviders_ce27d3fa-a3bb-4c25-9f1f-743088d7627c
applies_to: SAP BW/4HANA
last_reviewed: 2026-11-03
confidence: verified
---

# BW/4HANA modeling objects (as described by SAP Learning)

## DataStore object (advanced), aDSO
- Main InfoProvider for persisting loaded transactional data.
- Three types discussed: **Staging** (temporary holding while data is in flow, and a retained copy for future flows), **Standard** (permanent store of integrated, harmonized data, usually loaded from a staging aDSO), **Data Mart** (permanent store, typically aggregated/calculated for a specific business case).

## CompositeProvider
- Virtual combination of providers with union and/or join. Source provider types listed include: standard DataStore object with change log, staging DataStore object with reporting enabled, data mart DataStore object, InfoObject, CompositeProvider, Open ODS view, BAdI provider (union only), SAP HANA calculation view.
- Best practice stated: build the BW Query on a CompositeProvider that sits on top of the aDSO, not directly on the aDSO.

## Open ODS view
- Introduced with BW/4HANA; replaces the classic VirtualProvider. It describes structure and semantics of external data (attributes, texts, transactional data) **without its own storage**.
- Fields can be associated with InfoObjects, so InfoObject authorizations and navigational attributes can apply.
- Transportable (transport objects FBPA/FBPD).

## InfoObject
- Characteristics and key figures; a query can be built directly on a characteristic InfoObject to report master data.

## Layered architecture
- SAP Learning describes a layered scalable architecture: open ODS / staging layer, flexible EDW core (standard/data mart), virtualization layer (CompositeProvider) for information access. Layers exist to avoid re-extracting from sources.
