# Independent review (T041): b1c0b8f..HEAD, khanesh-server

Reviewer: a separate code-review agent with no edit rights. It reproduced each finding with runEngine/runPatterns and compared against b1c0b8f. All four findings were re-reproduced before fixing and are fixed in the commit after 98186b4. Regression test: `S28-R1` (red on 98186b4).

| # | Severity | Finding | Fix |
|---|---|---|---|
| 1 | High | «Ketone 5.5 mmol/L» lost its unit in the adapter, read as unitless: emergency → this_week; 5.5 got lower urgency than 4 (not monotonic) | `adapter.js` keeps mmol/L on bare ketone rows; `ketoneReading` reads them with BHB levels, source «unspecified» (no specimen claim) |
| 2 | High | Pleural pH 7.10 with range 7.60–7.64 on a sheet whose rows don't name the fluid became blood pH: false `severe_acidosis` emergency | printed range must also contain 7.40 (`BLOOD_PH_RANGE_CENTRE`) |
| 3 | Medium | Pseudohyponatraemia caveat blamed fat or protein the same sheet showed normal; `sodium_critical` dropped its cause list | caveat names only TG/TP not measured-normal, else says the two values disagree; cause list kept as «اگر سدیم واقعاً پایین باشد …» |
| 4 | Medium | FBS 112 beside a high anion gap «کتواسیدوز را هم مطرح می‌کند»; low glucose lost the starvation/alcohol caveat | «raises» only from 250 (existing DKA cut-off); mildly high gets its own sentence; caveat kept for every glucose below 250 |

## Checked and correct (reviewer)

BHB 0.1–0.3 no false DKA; urine-page ketone emergency kept; «Ketone 15 mg/dL» unchanged; semen pH to SEMEN_PH; named-fluid pages unchanged; pH citation in child/newborn voice; `acid_base_reading` directions, newborn floor, PCO2 quoted once, score unchanged; `chloride_abnormal_alone` partners in three states, score unchanged.

## Pre-existing, not changed here

«Serum Ketone», «Blood Ketone», «Ketone (Serum)» are unmapped (listed as not interpreted). A CSF sheet whose rows don't name CSF grades glucose and WBC as blood (before this change too). `blood_ph_abnormal`'s `comp()` quotes the engine HCO3 range, not the printed one.

## Not checked

Inpatient composed voice for every new string (checked for chloride, sodium, ketone and pH panels only); real `_page`-tagged ABG sheets from production `extracted_tests`; production server.
