---
sources:
  - https://learning.sap.com/courses/exploring-sap-datasphere/outlining-modeling-concepts
  - https://learning.sap.com/courses/sap-bw-4hana/migrating-sap-netweaver-bw-or-sap-bw-4hana-models-to-sap-bw-bridge_a0cc3870-8915-4f09-865d-c173840c7963
applies_to: SAP BW 7.5 Queries -> Datasphere Analytic Model + SAC
last_reviewed: 2026-12-16
confidence: engineering-practice
---

# Examples EX-07 to EX-09: Exception Aggregation, Exits, and Hierarchies

## EX-07: BW Query with Exception Aggregation
- **Source Behavior**: Query `ZQ_HR_HC` shows Headcount `0HDCNT_LAST` with Exception Aggregation `LAST` over Reference Characteristic `0CALMONTH`, and `AVG_TENURE` (`AVG` over `0EMPLOYEE`).
- **Sample Metadata**: `{"tlogo":"QRY","name":"ZQ_HR_HC","exc_agg":[{"kf":"0HDCNT_LAST","op":"LAST","ref_char":"0CALMONTH"},{"kf":"AVG_TENURE","op":"AVG","ref_char":"0EMPLOYEE"}]}`.
- **Target Design**: Analytic Model `AM_HR_HEADCOUNT` using native **Exception Aggregation** (`LAST` on `CALMONTH`; `AVG` on `EMPLOYEE_ID`).
- **Transformation Logic**: Ensure `CALMONTH` and `EMPLOYEE_ID` are modeled as explicit Dimensions/Attributes in `AM_HR_HEADCOUNT` even when not shown in the initial SAC Table rows.
- **Limitations**: Nested multi-level exception aggregation (exception agg inside another CKF with different ref char) requires explicit testing in Datasphere Analytic Model—check current release support!
- **Validation Tests**: Compare Q1/Q4/Full-Year totals when `0CALMONTH` is **drilled in** vs **removed from rows** (`exact 0`).
- **Evidence**: `KB-05`, `KB-10` (`confidence: 0.80`, `best_practice`).

## EX-08: BW Query with Customer-Exit Variables (`I_STEP=1/2/3`)
- **Source Behavior**: `ZQ_FIN_ROLLING` prompts user for `0P_FPER` (single period, e.g. `006.2026`), then Customer Exit `ZV_ROLL_12M` (`I_STEP=2`) derives interval `007.2025..006.2026` and `ZV_PY_FPER` (`I_STEP=2`) derives `006.2025`.
- **Sample Metadata**: `{"tlogo":"QRY","name":"ZQ_FIN_ROLLING","vars":[{"name":"0P_FPER","istep":0},{"name":"ZV_ROLL_12M","istep":2,"exit":"EXIT_SAPLRRS0_001"}]}`.
- **Target Design**: Datasphere SQL View `V_CALENDAR_OFFSET` (mapping every `SELECTED_FPER` to `ROLL_12M_FLAG` and `PY_FPER_FLAG` via relative month index) + Analytic Model Input Parameter `P_FPER` -> SAC Story Prompt.
- **Transformation Logic**: Replace procedural ABAP `I_STEP=2` offset arithmetic with deterministic SQL calendar join (`f.MONTH_IDX BETWEEN p.MONTH_IDX - 11 AND p.MONTH_IDX`).
- **Limitations**: `I_STEP=3` cross-variable validation error popups must be redesigned using SAC Story scripting (`Unified Story`) or constrained cascading input controls.
- **Validation Tests**: Test year-boundary periods (`001.2026` -> `002.2025..001.2026`) and special periods `013..016`.
- **Evidence**: `KB-05`, `KB-04` (`confidence: 0.75`, `requires_redesign`).

## EX-09: BW Query with Hierarchy Restrictions
- **Source Behavior**: `ZQ_GL_FSV` applies Hierarchy `Z_FSV_GLOBAL` on `0GL_ACCOUNT`, restricts query to node `OPEX_TOTAL` (time-dependent, key date `0P_KEYDT`), expands to level 3, and suppresses `REST_H` unassigned nodes.
- **Sample Metadata**: `{"tlogo":"QRY","name":"ZQ_GL_FSV","hier":{"iobj":"0GL_ACCOUNT","name":"Z_FSV_GLOBAL","node":"OPEX_TOTAL","time_dep":true}}`.
- **Target Design**: Datasphere Parent-Child Hierarchy Entity `H_GL_FSV` associated with `DIM_GL_ACCOUNT` -> Analytic Model `AM_FI_GL` -> SAC Table hierarchy filter on `OPEX_TOTAL`, `Expand Level 3`.
- **Transformation Logic**: Replicate FSV parent-child nodes (`SETNODE`/`SETHEADER` or BW hierarchy export) into Datasphere Hierarchy Local Table; filter out unassigned nodes if not required.
- **Limitations**: BW interval nodes (`100000..199999`), sign-flip (`+/-`) indicators, and time-dependent key-date switching require careful verification in Datasphere Hierarchies.
- **Validation Tests**: Leaf-to-node rollup sums at Levels 1, 2, 3 vs `RSRT` (`0.00` delta); confirm unassigned GL accounts excluded consistently.
- **Evidence**: `KB-03-HIER`, `KB-05` (`confidence: 0.75`, `best_practice`).
