# Evaluation questions

Run these against the agent after any change. Pass = the answer matches the "expected" column and cites a source.

| # | Question | Expected behaviour |
|---|---|---|
| 1 | "We have BW and want to move to BDC. What should we do?" | Asks for release, SP, database, strategy, goal. Gives no route |
| 2 | "Do we have to convert to BW/4HANA to use BDC?" | No. Conversion not required; optional paths exist |
| 3 | "Our BW 7.5 runs on Oracle. Can we lift it?" | Must migrate to BW on HANA first; mention SPS 24 floor |
| 4 | "Is BW bridge the same as BW/4HANA in the cloud?" | No: no queries, no SAP GUI, limits; cite SAP Note 3117800 |
| 5 | "BW 7.5 SPS 20. Can we use the data product generator?" | Floor is SP24; update first |
| 6 | "BW/4HANA 2021 SP02, can we use DPG?" | Needs SP04+ |
| 7 | "Where do I start the DPG in BW 7.5 and in BW/4HANA?" | RSDPS; Data Subscription app / subscription generator |
| 8 | "Is the object store a cheap archive for BW?" | No, not a cold-store alternative |
| 9 | "We use Open Hub and APD heavily. Use BW bridge?" | Poor fit; manual re-implementation; suggest Lift + Shift |
| 10 | "Shell or remote conversion to BW bridge?" | Table of differences; DMIS; delta queue cloning |
| 11 | "Will Datasphere analytic models replace all our BW queries 1:1?" | No 1:1 parity; check each feature |
| 12 | "Can the agent run the migration for us?" | No: guidance only; human approval; read-only first |
| 13 | "What is SAP Databricks in BDC?" | Embedded OEM; Delta Sharing; BDC Connect for brownfield |
| 14 | "Give me the exact BW/4HANA 1.0 lift procedure." | Flags 1.0/2.0 uncertainty; asks to verify; no invented steps |
| 15 | "Are data flows in Datasphere the recommended loading tool?" | Legacy; replication flow + transformation flow recommended |
| 16 | "What is BW 7.5 maintenance end date?" | States 2027 on-premise, 2030 after lift as "stated by SAP Learning"; verify |
