# Feature Specification: Pregnancy (Tietz chapter 44): live defects in declared pregnancy and missing rules only

**Feature Branch**: `029-pregnancy-ch44` (spec directory only; no git branch)

**Created**: 2026-11-28

**Status**: Implemented 2026-11-28 (P176) and deployed the same day (five rules files of `c63c1f5`; rollback `/opt/khanesh/backup-predeploy-1795867007.tgz`). Decisions D1–D7 below were approved by the project owner on 2026-11-28 as written. No physician review is recorded. **Corrected 2026-11-28 (P177, `5ab2c20`) and redeployed**: AI-agent code and clinical review rejected the `c63c1f5` build (lower urgency when a row was added, CRP read as urine protein, lost numbers and warnings). Four rules files replaced; rollback to the defective `c63c1f5` files is `/opt/khanesh/backup-predeploy-1795872759.tgz`. Open items are listed under P177 in `MEDICAL_RULES.md`.

**Input**: The extraction output for Tietz chapter 44 "Pregnancy and Prenatal Testing" (rules 1–10, Tables 44.1–44.3, key numbers, conflicts and missing-number lists), with the instruction: add it to the rules, add no duplicates, add only the rules that are needed.

## Source premise

The extraction is secondary output. The chapter text was not opened. Its quotes are not treated as verbatim, no rule cites it as a read source (N39, N46), and every number from it goes to the reviewer under the next free `P` number (P176 at the time of writing; allocate in `MEDICAL_RULES.md` with the first behaviour, N37).

## Current Behaviour

Measured on `HEAD` `6982206`, rules unchanged in the working tree, with synthetic names and values (29-year-old woman, pregnancy declared): `snapshots/probe_ch44.mjs`, output `snapshots/ch44_before.txt`. Production and real sheet spellings were not checked. Panel ids below are the ids in those files.

### Wrong output today

| # | Panel | Sheet | What happens | Problem |
|---|---|---|---|---|
| W1 | E7 | Week 37, bilirubin 7.2, AST 180, ALT 140 | Only `soon`. No obstetrician, no pregnancy cause. Text offers «سندرم ژیلبر که شایع و بی‌خطر است» | Jaundice with high liver enzymes in late pregnancy gets the adult liver text |
| W2 | B1 | Same with glucose 48 and uric acid 8.1 | Emergency comes only from glucose, whose text points to diabetes medicine; liver finding stays `soon` | The liver–pregnancy link is never made |
| W3 | C1, E4, G1 | Week 28 to 34, creatinine 1.3 (E4 also urine protein 1+; G1 also bilirubin 3 and AST 150, where it stays a separate `routine` finding) | `routine`: «این افزایش جزئی است…», muscle mass, exercise, meat; «تکرار آزمایش کلیه پس از چند هفته» | The input lists creatinine above 1.1 as a pre-eclampsia severity criterion |
| W4 | C3 | Week 34, platelets 90 | `this_week`, internist or haematologist, ITP or viral infection, HIV and HCV tests | Pregnancy and blood pressure are never mentioned |
| W5 | C4 | Week 34, AST 95, ALT 105 (over 2 × upper limit) | `this_week`; «تا تکرارِ آزمایش الکل ننوشید» | No obstetrician, no blood pressure |
| W6 | E2, E3, G3 | Week 30–39, urine protein 1+; or 2+ with platelets 95 and uric acid 7.5; or 1+ with platelets 98 | 1+ alone: `routine`. With platelets: unlinked findings, `this_week`. E2 and E3 say «اگر باردار هستید…» to a declared pregnancy | The action contradicts the warning; the combination is not seen |
| W7 | A4, G4 | Week 34, bicarbonate 19 (A4) or 20.5 (G4), no pH | A4: «خون کمی اسیدی شده». G4: «ممکن است بدن اسیدِ اضافه داشته باشد», `routine` | A4 states acidity with no pH on the sheet. In G4 the mild fall expected in pregnancy (input: 81–85 % of non-pregnant mean) is not mentioned |
| W8 | A1, E1, A3 | Low creatinine, low magnesium, low total protein or albumin, low CK, urine glucose with normal fasting sugar, high total T3, high aldosterone | Muscle wasting; alcohol or stomach medicine; liver disease or malnutrition; «توضیح آماده‌ای نداریم»; possible uncontrolled diabetes; laboratory interference; no context | Each moves in this direction in normal pregnancy (input Table 44.2) and the text never says so |
| W9 | E3, B1 | High uric acid | Gout and diet advice, American rheumatology drug statement | Advice for a non-pregnant adult |
| W10 | B2, B4 | Liver tests high in pregnancy | «الکل ننوشید», sonography, hepatitis tests; no pregnancy cause at week 9 or 33 | Adult liver text in pregnancy |

### Missing rules

| # | Panel | Sheet | Today |
|---|---|---|---|
| M1 | B3 | Week 33, bile acids 45 µmol/L (printed range 0–10) | Unrecognised: **urgency none**. Listed as not interpreted only |
| M2 | B2 | Same with high ALP, ALT, bilirubin | Bile acids unrecognised; nothing says cholestasis of pregnancy |

## Already in the engine: duplicates, no new rule

| Item in the input | Existing owner |
|---|---|
| hCG positive threshold, sex and age context (rule 1) | `hcg_result` (engine uses > 5; input says ≥ 5, left as is; the post-menopause pituitary branch already exists) |
| Haemoglobin in pregnancy | WHO cut-off 11.0 and pregnancy severity bands |
| Fibrinogen in pregnancy | Pregnancy range and `fibrinogen_pregnancy_low` |
| HELLP (rule 4) | `pregnancy_hellp_severe_features` |
| 24-hour urine protein ≥ 300 mg with severe features | `pregnancy_proteinuria_24h` |
| Gestational diabetes | OGTT rules (IADPSG); the chapter gives no numbers |
| Maternal serum screening markers | specs/013; Table 44.3 gives directions only, no thresholds |
| ALP rises in pregnancy | `alp_isolated` text |
| Low urea, high TIBC and transferrin, D-dimer, ESR, cortisol, prolactin, lipids, total T4 | Existing texts already name pregnancy |

## Excluded

| Item | Reason |
|---|---|
| HELLP limits «ALT/AST 2–10 ×», «weeks 27–36», «pre-eclampsia present» | As match conditions they would silence frank cases of an existing emergency rule (N19) |
| AFLP gates «AST above ALT», «both below 6 ×» | Typical picture, not a diagnostic threshold; as conditions an emergency rule would miss most cases |
| Cholestasis «ALP 2–4 ×» | The input's own Table 44.2 puts normal term ALP near 347 % |
| Table 44.2 percentages as reference ranges | Means of 29 women, not limits; no range or grade changes from them |
| TSH, platelets, PT, aPTT in pregnancy | TSH conflicts with the existing source; the rest barely move |
| PTH and 1,25-(OH)2 vitamin D rise | PTH direction needs a reviewer check against a current source |
| Low ferritin and saturation | Expected fall in iron stores must never be worded as normal |
| Blood pressure, MAP, urine output, headache, vision, pain, itching, ultrasound | Not on a lab sheet; they appear only as warnings to the patient |
| «Severe» criteria with oliguria and 6-hour spacing (rule 3) | Needs blood pressure; believed superseded by later ACOG wording (not checked this session) |
| PAMG-1, fetal fibronectin, lamellar body count, L/S, phosphatidylglycerol | Bedside or hospital tests, no real-sheet spellings (N2); they stay in the not-interpreted list |
| Amniotic fluid table, hCG doubling time, risk calculation, Rh titre | Reference data, needs two samples, never recalculated, or no number in the chapter |

## One owner per value in declared pregnancy

First match wins; the owner speaks for every contributing value and takes its warnings:

1. The existing HELLP finding (platelets with liver enzymes). Creatinine and urine protein numbers on the same sheet must still be visible beside it.
2. The existing 24-hour protein finding.
3. A pre-eclampsia laboratory finding, whenever platelets, creatinine or urine protein are involved. It also takes any high AST, ALT or bilirubin on the sheet.
4. A pregnancy liver finding, when only liver-family values are involved (AST, ALT, ALP, bilirubin, bile acids), at any week. This includes weeks 20–27 with high bilirubin (G2).

Urgency is the highest of D1, D2 and every finding the owner replaces; it is never lower than any of them (N29). Example: week 30, bilirubin 3, AST 150, creatinine 1.3 (G1) is one `emergency` finding from owner 3.

## Decisions taken at specification time (approved by the project owner, 2026-11-28)

| # | Decision | Why |
|---|---|---|
| D1 | From week 20, or week unknown: one lab severity feature (platelets < 100 000, creatinine > 1.1 mg/dL, AST or ALT ≥ 2 × upper limit) is `soon`; two features, or one feature with urine protein, is `emergency`. The upper limit is that of the range the engine graded with, as in the HELLP finding, not a differing printed one | Matches the two existing owners (HELLP and 24-hour protein with features are `emergency`); blood pressure is not visible to the engine. **False-emergency risk to judge**: term, urine protein 1+, platelets 98 000 (G3), where platelets often fall mildly in healthy pregnancy |
| D2 | From week 28, or week unknown: high bilirubin with high AST or ALT is `soon` same day; adding bilirubin > 6 mg/dL, glucose below range or creatinine > 1.1 makes it `emergency` | The chapter's acute-fatty-liver numbers only raise urgency here; they never gate a finding |
| D3 | Bile acids are judged only against the range printed on the sheet; no external cut-off | The chapter gives none |
| D4 | The bicarbonate-without-pH wording is changed in the pregnancy branch only | The same defect outside pregnancy is older and general; it is recorded as open, not widened silently |
| D5 | Bile acids above range outside pregnancy are `this_week` | No source; matches the existing mild liver finding |
| D6 | The sentence «pregnancy lowers bicarbonate» is allowed only from 20 mmol/L up to the lower limit; below 20 (A4 = 19, E8 = 17) it never appears | The chapter gives a share of the mean, not a limit; 81 % of a mean near 25 is about 20. An existing pregnancy clause for respiratory alkalosis is already in the blood-gas finding |
| D7 | Every `soon` finding from D1 and D2 tells her to be seen today | Follows the newborn-bilirubin finding; other `soon` findings say 24–48 hours |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Pre-eclampsia laboratory signs are not read as ordinary adult results (Priority: P1)

A pregnant woman uploads blood or urine results showing low platelets, raised creatinine, raised liver enzymes or urine protein. The report tells her this needs her obstetrician and a blood-pressure check, with the urgency of D1, in one linked explanation.

**Why this priority**: Under-reading a pre-eclampsia sign can cost mother and baby; today three of four panels read as routine or non-obstetric (W3–W6).

**Independent Test**: Panels C1, C3, C4, E2, E3, E4, B5, G1 and G3.

**Acceptance Scenarios**:

1. **Given** declared pregnancy at week 28 and creatinine 1.3, **When** interpreted, **Then** urgency is `soon`, the action names the obstetrician and blood pressure today, and no muscle, exercise or meat explanation appears.
2. **Given** week 34 and platelets 90 alone, **Then** `soon` with the obstetric action; the viral-test list is not the lead advice.
3. **Given** week 34 and AST and ALT over twice the limit with normal platelets, **Then** `soon`, obstetric, no alcohol sentence.
4. **Given** urine protein 1+ or more with any one feature, **Then** one `emergency` finding that quotes every contributing number.
5. **Given** urine protein 1+ or more alone from week 20, **Then** `this_week` with blood-pressure measurement, and no «اگر باردار هستید».
6. **Given** platelets and liver enzymes meeting the HELLP rule, **Then** only the existing HELLP finding speaks for those values.
7. **Given** week 12 and creatinine 1.3, **Then** at least `this_week` to the obstetrician, with no mention of pre-eclampsia and no exercise or meat explanation.
8. **Given** trace urine protein, **Then** nothing changes except that a declared pregnancy is not addressed as «اگر».

### User Story 2 - Liver results in pregnancy get pregnancy causes and the obstetrician (Priority: P1)

**Why this priority**: The worst measured output (W1) tells a woman with late-pregnancy jaundice about a harmless inherited condition.

**Independent Test**: Panels B1, B2, B4, B6, E7, G2.

**Acceptance Scenarios**:

1. **Given** week 37, bilirubin 7.2, AST 180, ALT 140, **Then** `emergency`, obstetric emergency unit, no «ژیلبر» sentence.
2. **Given** week 33, bilirubin 1.6 with raised ALT and AST, **Then** `soon`, same-day obstetric action naming pregnancy causes without diagnosing one.
3. **Given** week unknown and the same sheet, **Then** the same urgency with a sentence that says the week is not known.
4. **Given** week 9 and ALT three times the limit with bilirubin 1.7, **Then** urgency is unchanged, severe pregnancy vomiting is named conditionally, and no late-pregnancy disease is named.
5. **Given** any pregnant liver finding, **Then** the alcohol warning is replaced, and warning signs (itching, jaundice, headache, vision change, upper abdominal pain, repeated vomiting) are listed.
6. **Given** the existing low-sugar emergency on the same sheet, **Then** both findings appear and the report ends with the obstetric emergency instruction.

### User Story 3 - Bile acids are recognised (Priority: P2)

**Why this priority**: It is the one test for cholestasis of pregnancy and today a high value raises no urgency at all (M1).

**Independent Test**: Panels B2, B3, plus a non-pregnant and a no-range variant.

**Acceptance Scenarios**:

1. **Given** pregnancy and bile acids above the printed range, **Then** `soon`, obstetrician, cholestasis of pregnancy named as one possibility, itching asked about.
2. **Given** a non-pregnant adult and bile acids above range, **Then** a liver and bile-flow finding at `this_week`, with no pregnancy words.
3. **Given** bile acids with no printed range, **Then** the value is shown with no verdict and is never called normal; in pregnancy the text asks for it to be shown to the obstetrician.
4. **Given** bile acids within range, **Then** no finding; with itching mentioned nowhere on the sheet, no reassurance sentence is invented.
5. **Given** a health score, **Then** the new row is checked on a clean sheet with and without it, and its score behaviour is stated in the decision record.

### User Story 4 - Changes that pregnancy itself causes are said as such (Priority: P3)

A value that moved in the direction pregnancy normally moves it gets one added sentence saying so. Grade, urgency and score stay as they are.

**Why this priority**: These are alarms and wrong explanations (W7–W9), not missed disease.

**Independent Test**: Panels A1, A3, A4, E1, E8, G4, plus an opposite-direction panel for each.

**Acceptance Scenarios**:

1. **Given** low creatinine, low magnesium, low albumin or total protein, low CK, high total T3 or high aldosterone in pregnancy, **Then** the explanation names pregnancy as a common reason, and the sheet does not leave CK in the «توضیح آماده‌ای نداریم» line.
2. **Given** the opposite direction (high creatinine, high magnesium, high albumin, low T3), **Then** no pregnancy-expected sentence appears.
3. **Given** low albumin or protein together with urine protein or a severity feature, **Then** no pregnancy reassurance appears.
4. **Given** bicarbonate with no pH in pregnancy, **Then** the text never says the blood is acidic; **and given** it is 20 or more, with normal glucose, no ketones and no high anion gap (D6), **Then** it adds that pregnancy lowers bicarbonate. The warnings stay.
5. **Given** low bicarbonate with high glucose, ketones, high anion gap or low pH, **Then** no pregnancy reassurance appears.
6. **Given** urine glucose with normal fasting sugar in pregnancy, **Then** the text says some urine sugar occurs in pregnancy and that gestational diabetes is excluded only by blood-sugar testing.
7. **Given** high uric acid in pregnancy, **Then** gout, diet and drug advice are replaced by showing it to the obstetrician.
8. **Given** week below 14, **Then** no sentence attributes a high ALP or other late-pregnancy change to pregnancy.

### Edge Cases

- Gestational week unknown: wording is conditional; urgency follows D1 and D2.
- Pregnancy declared with sex male or unknown: ignored, as today.
- Pregnant 15-year-old: child voice must still read correctly for the new sentences.
- Pregnant inpatient: the action goes to the ward nurse or doctor and reads grammatically.
- Platelets exactly 100 000, creatinine exactly 1.1, bile acids exactly at the limit: boundary stated in tests.
- Liver upper limit missing from the sheet and from the engine: the twice-limit feature is not claimed.
- Platelet or creatinine row without a readable unit: it does not count as a feature.
- Two severity findings and a low-sugar emergency on one sheet: no contradiction in the last sentence of the report.
- A report with an `emergency` blocker: the numbers of every contributing feature remain visible.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Every new behaviour MUST apply only when pregnancy is declared by the user; it is never guessed from the sheet.
- **FR-002**: Output for non-pregnant users MUST be unchanged, except the new bile-acid recognition.
- **FR-003**: Declaring pregnancy MUST never lower the urgency of any sheet compared with today's output.
- **FR-004**: No reference range, grade or score weight MUST change from this chapter's numbers.
- **FR-005**: Each analyte on each panel MUST have exactly one owning finding, in the order of «One owner per value»; the owner takes over from the adult findings, carries their warnings and numbers, and is never less urgent than any of them.
- **FR-005a**: Within declared pregnancy a worse value or an added abnormal value MUST never lower urgency.
- **FR-006**: No text MUST state a diagnosis (pre-eclampsia, HELLP, fatty liver, cholestasis); it names a possibility and says what is not visible on the sheet, including blood pressure.
- **FR-007**: A sentence calling a change expected in pregnancy MUST be gated on that direction and MUST not appear when another finding on the sheet argues against it.
- **FR-008**: No treatment, drug or delivery instruction MUST be given.
- **FR-009**: All new patient text MUST be Persian, free of internal keys, and read correctly in adult, child and inpatient voices.
- **FR-010**: Each new threshold MUST be recorded in the decision register with its approval state (owner-approved for D1–D7, no physician review), with the chapter marked as not opened.

### Key Entities

- **Pregnancy context**: declared flag and optional gestational week.
- **Severity feature**: platelets, creatinine or liver enzyme beyond the D1 limit, each with its quoted number.
- **Urine protein evidence**: dipstick grade or 24-hour amount.
- **Bile acids**: value, unit, printed range.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All wrong-output rows W1–W10 and missing rows M1–M2 give the accepted behaviour on re-running the saved panels.
- **SC-002**: No pregnant panel in the saved set reads adult-only advice (alcohol ban, gout drug statement, harmless inherited jaundice, exercise and meat explanation).
- **SC-003**: Across at least 5000 random panels, non-pregnant output is unchanged apart from bile acids; adding pregnancy lowers urgency in zero cases; and within pregnancy, at weeks unknown, 12, 24 and 39, a worse value lowers urgency in zero cases. The existing worse-value suite has one pregnant profile and no gestational week, so this sweep is new.
- **SC-004**: Every new test fails on the current code and passes after the change; the full existing suite stays green.

## Assumptions

- Gestational week and pregnancy flag are already collected by the web intake form and the mobile profile screen; no screen changes are expected (server receipt from mobile not traced).
- The existing 20-week boundary for pre-eclampsia rules is kept; the 28-week boundary for D2 and the 14-week boundary for first-trimester wording are new reviewer items (the chapter says 35 weeks for fatty liver).
- Urine protein 1+ counts as in the chapter; alone it gives only `this_week`.
- Open, not in this feature: protein-to-creatinine ratio in pregnancy is silent today (no number in the chapter); creatinine 1.0 reads normal in pregnancy (no pregnancy upper limit in the source); bicarbonate without pH outside pregnancy.
