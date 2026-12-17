---
sources:
  - https://learning.sap.com/courses/getting-started-building-an-on-premise-data-warehouse-using-sap-bw-4hana/describing-infoproviders_d2a8fc08-15d3-4a64-bf9b-02edf06e0398
  - https://learning.sap.com/courses/upgrading-your-sap-bw-skills-to-sap-bw-4hana/working-with-compositeproviders_ce27d3fa-a3bb-4c25-9f1f-743088d7627c
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: SAP BW 7.5 on HANA -> Greenfield SAP Datasphere
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Examples EX-01 to EX-03: ADSOs and CompositeProvider Joins

## EX-01: Simple ADSO Migration
- **Source Behavior**: Standard ADSO `ZSD_ORD_A01` fed by ODP DataSource `2LIS_11_VAITM` via direct-mapping Transformation and delta DTP; active table keyed by `(VBELN, POSNR)` with Change Log enabled.
- **Sample Metadata**: `{"tlogo":"ADSO","name":"ZSD_ORD_A01","type":"STANDARD","keys":["0DOC_NUMBER","0S_ORD_ITEM"],"rules":"22 direct, 1 constant"}`.
- **Target Design**: Replication Flow (`2LIS_11_VAITM` -> `LT_RAW_VBAK_VBAP`) -> Transformation Flow (`UPSERT` on `VBELN, POSNR`) -> Harmonized Local Table `LT_SD_ORDER_ITEMS` -> Fact View `V_SD_ORDERS`.
- **Transformation Logic**: Direct projections + `CASE WHEN RECORDMODE='D' THEN DELETE` CDC merge; zero ABAP routines.
- **Limitations**: No BW request-ID rollback; rely on Replication Flow delta recovery or target snapshot before cutover.
- **Validation Tests**: `COUNT(*)` and `SUM(NETWR)` per `VKORG, ERDAT` month (`tolerance: 0.00`), plus 2 consecutive delta runs.
- **Evidence**: `KB-03-ADSO-STD` (`confidence: 0.90`, `best_practice`).

## EX-02: Complex ADSO with Routines
- **Source Behavior**: Standard ADSO `ZFI_AP_A02` with Start Routine (deletes parked docs `BSTAT='V'`, sorts/dedups), Field Routine (`SELECT SINGLE` on `ZMAT_MAP`), and End Routine (derives aging bucket + updates `OVERWRITE` status field vs `SUM` amount).
- **Sample Metadata**: `{"tlogo":"ADSO","name":"ZFI_AP_A02","trfn":"0TRFN_AP02","routines":{"start":1,"field":3,"end":1},"semantic_group":"BUKRS,BELNR"}`.
- **Target Design**: Raw Local Table `LT_RAW_AP` -> SQL View `V_AP_DEDUP_ENRICH` -> Transformation Flow -> Harmonized Local Table `LT_FI_AP_ITEMS`.
- **Transformation Logic**: Replace Start Routine filter/dedup with `WHERE BSTAT <> 'V'` + `ROW_NUMBER() OVER (PARTITION BY BUKRS,BELNR,GJAHR,BUZEI ORDER BY CPUDT DESC)`; replace `SELECT SINGLE` with `LEFT OUTER JOIN DIM_ZMAT_MAP`; emulate `SUM` vs `OVERWRITE` via `GROUP BY` + deterministic `LAST_VALUE` on load sequence.
- **Limitations**: Semantic-group package boundaries disappear (set-based SQL sees full table—verify tie-breakers!).
- **Validation Tests**: Record-level primary-key diff on 10k sample + full `SUM(WRBTR)` by `BUKRS, GJAHR` and aging-bucket distribution check.
- **Evidence**: `KB-04` (`sql_with_review` / `requires_redesign`, `confidence: 0.75`, SAP Note 2462639).

## EX-03: CompositeProvider with Joins
- **Source Behavior**: `ZSD_DELIV_CP01` performs `LEFT OUTER JOIN` between Delivery ADSO `ZSD_DLV_A01` (left) and Billing ADSO `ZSD_BIL_A01` (right) on `(DELIV_NUM, DELIV_ITEM)` with navigational attribute `0SOLD_TO__0COUNTRY`.
- **Sample Metadata**: `{"tlogo":"HCPR","name":"ZSD_DELIV_CP01","join_type":"LEFT_OUTER","left":"ZSD_DLV_A01","right":"ZSD_BIL_A01"}`.
- **Target Design**: Graphical/SQL View `V_SD_DELIV_BILL` (`LEFT OUTER JOIN`) -> Associations to `DIM_CUSTOMER` (`COUNTRY`) -> Analytic Model `AM_SD_DELIV_PERF`.
- **Transformation Logic**: Pre-aggregate Billing ADSO to `(DELIV_NUM, DELIV_ITEM)` in a CTE before joining if 1 delivery item can split across multiple invoices (prevents delivery-qty inflation!).
- **Limitations**: Fan-out check mandatory: BW CompositeProvider warns/aggregates differently if cardinality is `1:N`.
- **Validation Tests**: Assert `SUM(LFIMG)` before join == `SUM(LFIMG)` after join (`0.00` delta); verify unbilled deliveries retain `NULL` invoice fields.
- **Evidence**: `KB-03-HCPR`, `KB-01` (`confidence: 0.85`, `best_practice`).
