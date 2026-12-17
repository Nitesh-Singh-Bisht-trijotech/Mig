---
sources:
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/modernizing-sap-bw-with-sap-business-data-cloud/innovating-sap-bw-in-sap-business-data-cloud
applies_to: SAP BW 7.5 + BusinessObjects -> Datasphere & SAC Operations, Security & QA
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Examples EX-28 to EX-30: Process Chains, Row-Level Auth, and E2E Reconciliation

## EX-28: Process Chain Redesign
- **Source Behavior**: Nightly BW Meta-Chain `ZPC_FIN_NIGHTLY` runs Master Data sub-chain -> `AND` gate -> 4 parallel ADSO loads + activations -> ABAP Decision variant (`Is_Month_End_Close?`) -> `RSPC` email alert on failure.
- **Sample Metadata**: `{"tlogo":"RSPC","name":"ZPC_FIN_NIGHTLY","variants":["TRIGGER","LOCAL_CHAIN","AND","DTP_LOAD","ODS_ACTIV","ABAP_DECISION"]}`.
- **Target Design**: Datasphere **Task Chain** `TC_FIN_NIGHTLY` executing Replication Flow syncs + Dimension Transformation Flows (parallel) -> Fact Transformation Flows -> View Persistence refresh + Failure Email Notification.
- **Transformation Logic**: Replace ABAP Decision (`Is_Month_End_Close?`) with SQL `WHERE` / Task Chain split (`TC_FIN_DAILY` vs `TC_FIN_MEC` triggered on calendar schedule or external enterprise scheduler calling Datasphere CLI/REST API).
- **Limitations**: Datasphere Task Chains do not execute ABAP Decision formulas or listen for SAP ECC `BP_EVENT_RAISE` events natively.
- **Validation Tests**: Simulate upstream failure on step 2 -> confirm downstream Fact TF halts cleanly, alert fires, and restart/recovery succeeds without duplicate rows.
- **Evidence**: `bw/bw-process-chains-ops`, `KB-03-RSPC` (`confidence: 0.75`, `best_practice`).

## EX-29: Row-Level Authorization Migration
- **Source Behavior**: BW Analysis Authorization `ZAUTH_EMEA` restricts `0COMP_CODE = 1000, 1100` and `0PROFIT_CTR` via hierarchy node `EMEA_NORTH` (`I_STEP=0` exit for Cost Center managers); BO Universe also enforces `@Variable('BOUSER')` on `PLANT`.
- **Sample Metadata**: `{"auth_bw":"ZAUTH_EMEA","chars":["0COMP_CODE","0PROFIT_CTR"],"hier_auth":true,"bo_dsp":"PLANT=BOUSER"}`.
- **Target Design**: Replicate HR/Manager org mapping + flattened `EMEA_NORTH` profit-center leaves into `LT_SEC_USER_PERMISSIONS` (keyed by IAS `SESSION_USER` email) -> Datasphere **Data Access Controls** `DAC_FIN_COMP_PC` & `DAC_SCM_PLANT` attached to consumption Views / Analytic Models -> SAC Live SSO.
- **Transformation Logic**: Never copy PFCG role names blindly; map exact `0TCA*` values & hierarchy leaf expansions into relational permission rows and normalize `SESSION_USER` casing!
- **Limitations**: BW colon `:` aggregated-only authorization has no direct row-level DAC equivalent without separating aggregated summary views from detail views.
- **Validation Tests**: Run dual-persona suite: User_DE (`1000` only), User_FR (`1100` only), User_EXEC (`*`), and negative filter test (`User_DE` queries `1100` -> `0` rows).
- **Evidence**: `KB-09`, `bdc/datasphere-security-governance` (`confidence: 0.70`, `requires_redesign`).

## EX-30: End-to-End Source-to-Target Reconciliation
- **Source Behavior**: Full vertical slice from S/4HANA -> BW `ZFI_GL_A01` -> `ZFI_GL_CP01` -> `ZQ_FIN_YTD` + `WebI_Exec_PnL` -> cutover to Datasphere `LT_FI_GL` -> `V_FI_GL` -> `AM_FIN_PNL` -> SAC Story `ST_FIN_PNL`.
- **Sample Metadata**: `{"scope":"Wave1_Finance","objects":14,"parallel_cycles":5,"gates":["G1","G2","G3","G4","G5"]}`.
- **Target Design**: Automated Reconciliation Harness executing `validation_spec.schema.json` across 5 layers: (1) Table Row & Key Counts, (2) Currency & Special-Period Totals, (3) Exception Agg & CKF Ratios, (4) Hierarchy Node Rollups, (5) Dual-Persona Auth & P95 Latency.
- **Transformation Logic**: Export BW `RSRT` & WebI CSV baselines + Datasphere SQL/SAC CSV outputs -> run automated Python/SQL diff (`FULL OUTER JOIN`, `ABS(diff) > tolerance`) generating audit-ready Gate 3 Evidence Report.
- **Limitations**: Minor `0.01` FX rounding differences must be explicitly approved via documented human tolerance waiver (Agent G never auto-waives!).
- **Validation Tests**: 5 consecutive daily + 1 month-end close parallel cycles with `0` unexplained variances and signed Gate 3/4/5 approvals.
- **Evidence**: `KB-10`, `bw_bdc_migration/validation-cutover-rollback` (`confidence: 0.90`, `best_practice`).
