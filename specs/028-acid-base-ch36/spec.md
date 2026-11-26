# Feature Specification: Acid-Base, Blood Gases and Electrolytes (Tietz chapter 36): live defects and missing rules only

**Feature Branch**: `028-acid-base-ch36` (spec directory only; no git branch)

**Created**: 2026-11-25

**Updated**: 2026-11-26 (chapter-36 extraction output supplied and compared with the engine)

**Status**: Stories 1–3 implemented (P171, P173); Story 4, Story 5, Story 6 scenario 3, Story 7 and Story 8 scenario 2 implemented (P173). All await reviewer approval; nothing deployed. Waiting on the reviewer (no code): Story 6 scenarios 1–2 (Winters band), Story 8 scenarios 1 and 3, Story 9, Story 3 scenarios 4–6 (venous pH, ionised calcium, salicylate), and D1 (ketone level, default 3.0 mmol/L).

**Input**: First, a Persian source-bound extraction prompt for Tietz chapter 36. Then (2026-11-26) the extraction output (sections A–I and three closing lists, bracket and page references), with the instruction: add no duplicates, first determine which rules are needed.

## Source premise

The extraction is secondary output. The chapter text was not opened. Its quotes are not treated as verbatim, no rule cites it as a read source (N39, N46, same as P141), and every number from it goes to the reviewer under **P173** (to be opened in `MEDICAL_RULES.md` with the first behaviour; the register ends at P172).

## Current Behaviour

Measured on `HEAD` `a6bb821` (engine code identical to the last deployment) with synthetic names and values: `snapshots/probe_ch36.mjs`, output `snapshots/ch36_before.txt` (55-year-old man unless stated). The local server response was checked for two sheets only (`snapshots/probe_ch36_server.mjs`, `ch36_server.txt`). Production and real sheet spellings were not checked. Panels for Story 1: `snapshots/probe_gas.mjs`, `before.txt`, `matrix_*.txt`.

A row the engine does not recognise is not hidden: the result screen lists it as not interpreted and asks the patient to check it with a doctor, and a sheet with nothing else reads «این برگه تفسیر نشد». It gets no finding and no urgency.

### Wrong output today

| # | Sheet | What happens | Problem |
|---|---|---|---|
| W1 | «Beta-hydroxybutyrate» or «Beta Hydroxybutyrate» 0.1 or 0.3 mmol/L (also «Ketone» 0.1 without unit), HCO3 16–20, no glucose | **Emergency** «ترکیب قند خون بسیار بالا، وجود کتون، و اسیدی شدن خون می‌تواند نشانه‌ی وضعیتی به نام «کتواسیدوز دیابتی» باشد…» | Ketones are normal or unreadable, glucose was never measured. Any number above zero counts as a positive ketone; alone, a hydroxybutyrate row reads «در حدِ معمول است» |
| W1b | «BHB» 4 mmol/L with low bicarbonate, glucose 300 or 650; «Beta-hydroxybutyrate» 4 with FBS 300 and K 5.8 | «BHB» gives no ketoacidosis finding; beside glucose it reads «کتونِ ادرارِ روی این برگه اندازه‌گیری نشده» or a non-ketotic hyperosmolar finding. With the long name the potassium card loses the ketoacidosis context | The same defect in the other direction: a high ketone is missed because the readers match names differently (research R1) |
| W2 | Urine ketone 1+, FBS 70, HCO3 19 | Same emergency text | «قند خون بسیار بالا» beside a glucose of 70 |
| W3 | pH 7.10 alone, printed range 7.35–7.45 | Filed as urine pH. Server: «همهٔ ردیف‌های خوانده‌شدهٔ این برگه منفی‌اند یا یافتهٔ غیرعادی نشان نمی‌دهند.» and «نتایج را در پرونده خود نگه دارید.» | A severe blood acidity is reported as nothing abnormal. 7.58 is filed the same way (engine only). The urine reading for a lone pH is a recorded decision (P107j), taken without the printed-range clue |
| W4 | «Blood pH» 7.10; «Venous pH», «VBG pH», «pCO2 (Venous)»; «Total CO2» / «TCO2» | Unrecognised: no finding, no urgency | Listed as not interpreted only. The input states total CO2 is what is reported as serum bicarbonate; «CO2» and «HCO3» are already read that way |
| W5 | «Ionized Calcium» / «Ca++» 0.9 mmol/L (range 1.15–1.35); Salicylate 45 mg/dL | Unrecognised: no finding, no urgency | Low ionised calcium and a salicylate level above the input's 30 mg/dL get no caution beyond the unread list. «Ca++» is unmapped by decision (M27; `MEDICAL_RULES.md`: ionised calcium needs its own rule with pH and tourniquet caveats) |
| W6 | AG 24 with glucose 90, creatinine 0.9, lactate 1.0 | «از علل شایع آن قند خیلی بالا (کتواسیدوز)، کاهش کار کلیه، یا اسید لاکتیک است» | All three are on the sheet and normal; none is mentioned (N21) |

### Missing rules

| # | Sheet | Today |
|---|---|---|
| M1 | Chloride high or low, nothing else abnormal | «برای این ترکیب توضیح آماده‌ای نداریم» |
| M2 | pH 7.18, PCO2 42, HCO3 14 (PCO2 above what bicarbonate predicts) | No mention of a second disturbance |
| M3 | pH 7.55, PCO2 33, HCO3 34 (both push alkaline) | Metabolic text only; PCO2 quoted separately with no meaning |
| M4 | pH 7.28, PCO2 65, HCO3 29 | «تا معلوم شود علت تنفسی است یا متابولیک», with PCO2 65 on the sheet |
| M5 | K 2.8 with WBC 120 | No false-low-potassium caveat |
| M6 | Na 128 with measured osmolality 288 | «آبِ بدن نسبت به نمک زیاد شده»; no possibility of a false low sodium |
| M7 | pH 7.58 with total calcium normal | No ionised-calcium caveat |
| M8 | Urine chloride, urine potassium | Unrecognised |
| M9 | Na 154 with urine osmolality 900 and urine sodium 10 | Urine values play no part in the text |

## Already in the engine: duplicates, no new rule

| Item in the input | Existing owner |
|---|---|
| Anion gap formula and mean 12 | Same formula, threshold above 12; albumin correction already applied |
| Delta ratio (input: not in chapter) | `high_anion_gap`, P15, unchanged |
| High and normal anion gap, severe acidosis, metabolic alkalosis | `high_anion_gap`, `normal_ag_acidosis`, `severe_acidosis`, `metabolic_alkalosis` |
| PCO2, PO2, saturation, base excess | `blood_gas_printed_only` (printed range, P168) |
| Blood pH | `blood_ph_abnormal`, `ph_type_ambiguous` |
| Na, K, Ca, Mg, phosphate, low or moderate bicarbonate | `sodium_critical`, `potassium_critical`, `calcium_abnormal`, `magnesium_depletion`, `magnesium_abnormal`, `phosphate_abnormal`, `hypophosphatemia_severe`, `bicarbonate_low_moderate` |
| False high potassium (haemolysis, cell counts) | `hemolysis_potassium`, `pseudohyperkalemia_cell_count` |
| False low sodium from lipid or protein | `pseudohyponatremia_lipid_protein` (TG or total protein only; the osmolality trigger is M6) |
| Sodium with high glucose, hyperosmolar state | glucose correction, `hhs_pattern` |
| Osmolality, osmolal gap and its alcohols | `serum_osmolality_abnormal`, `osmolal_gap_high` |
| SIADH and diabetes insipidus patterns | `water_balance_pattern` (P165) |
| Lactate | `lactate_elevated`, sepsis rule from 4 |
| Low potassium and magnesium | `potassium_critical` text, `magnesium_depletion` |
| Pattern rows 2, 6, 7, 8 of section G | owners above |

## Excluded

| Item | Reason |
|---|---|
| Respiratory acute and chronic compensation formulas; urine anion gap; AG with potassium; AG albumin correction; osmolality formula; pre-analytical blood-gas errors; A-a gradient, P/F; base-excess formula | Input says «در فصل نیامده» (or refers to chapter 24). Former Story 4 (urine anion gap) is dropped |
| Rate-of-fall and two-digit pH shortcuts | Second forms of the same estimate as the Winters band; the input applies one of them to alkalosis as well |
| Section G rows 3–5 | Need volume status, which a sheet does not carry; only the urine-value text in Story 9 |
| Treatment steps (insulin, bicarbonate, saline, water replacement, correction speed) | FR-008 |
| GFR below 20, bicarbonate reabsorption threshold, minimum urine pH, normal alveolar pressures | Nothing to decide from a sheet |
| Altitude, symptom duration, sample handling | Not on the sheet |
| Elderly hyperosmolar note, faster symptoms in children | No number; no change in output proposed |

## Numeric conflicts: recorded, not applied (FR-002)

| Item | Engine | Input |
|---|---|---|
| False high potassium, platelets / white cells | ≥ 500 / ≥ 50 ×10³ | > 1,000 / > 100 ×10³ |
| Critical low potassium | ≤ 2.5 | < 3.0 |
| High potassium emergency | ≥ 6.0 | ECG changes > 6.5 |
| Sodium range | engine range | 135–150 (probably an extraction error) |
| Bicarbonate, chloride | engine or printed ranges | mean 27; pattern rows use Cl > 108 and < 98 |
| Anion gap in pattern row 8 | > 12 | > 16 |
| Urine potassium in low potassium | none | < 25 (figure 36.4) against < 30 (text): conflict inside the source |
| Arterial PO2 | printed range | 89 (figure) against 90–100 (text) |

## Constraint: sample type

Compensation formulas assume one matched blood-gas set, usually arterial. The engine has no sample-type input, and a bicarbonate printed on a chemistry panel is not necessarily the one from the gas report (N25). Stories 6 and 7 are subject to this.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - No claim that the sheet's own pH or PCO2 contradicts (Priority: P1, implemented)

Blood direction and cause statements follow the graded pH and PCO2.

**Why this priority**: It was wrong output.

**Independent Test**: Panels G1–G3 and the 160-combination matrix (`snapshots/matrix_after.txt`).

**Acceptance Scenarios**:

1. **Given** pH in range, high PCO2 and high bicarbonate, **When** interpreted, **Then** the text does not say the blood has turned alkaline, and quotes both values.
2. **Given** high pH and low bicarbonate, **When** interpreted, **Then** the text does not say the blood has turned acid.
3. **Given** low pH, high PCO2 and bicarbonate in range, **When** interpreted, **Then** the emergency stays, the finding names PCO2, and it does not call bicarbonate low or list metabolic causes alone.
4. **Given** no pH and no PCO2, **When** interpreted, **Then** the output is identical to the output before P171.
5. **Given** pH in range and low bicarbonate, with or without sodium and chloride, **When** interpreted, **Then** neither low-bicarbonate finding says the blood has turned acid.

---

### User Story 2 - Ketoacidosis is claimed only from what the sheet shows (Priority: P1)

A patient is not sent to emergency for diabetic ketoacidosis because a normal ketone number was read as positive, and is never told of very high blood sugar that was not measured or was normal.

**Why this priority**: Deployed false emergency and false statement (W1, W2).

**Independent Test**: Ketone normal, raised and qualitative (blood and urine), each with glucose high, normal and absent, under every printed name.

**Acceptance Scenarios**:

1. **Given** a numeric blood ketone that its own reading calls normal, **When** interpreted, **Then** no ketoacidosis finding appears, with or without high glucose, and low bicarbonate keeps its own finding.
2. **Given** a positive ketone with low bicarbonate and no glucose, **When** interpreted, **Then** no statement says glucose is high; the text says glucose is not on the sheet.
3. **Given** the same with normal glucose, **When** interpreted, **Then** the glucose is quoted and the text does not call it high or the state diabetic.
4. **Given** high glucose, positive ketone and low bicarbonate, **When** interpreted, **Then** the output is unchanged.
5. **Given** a positive ketone under scenarios 2 and 3, **When** interpreted, **Then** urgency stays as today until the reviewer decides otherwise.
6. **Given** the same ketone value under any recognised name, **When** interpreted, **Then** the verdict is the same.

---

### User Story 3 - A dangerous gas or ion value is never reassured or left unjudged (Priority: P1)

A blood pH is never reported as nothing abnormal. Total CO2, venous gas values, ionised calcium and salicylate are judged where a safe basis exists, and otherwise stay clearly marked as not interpreted.

**Why this priority**: A deployed false reassurance (W3) and potentially urgent values with no urgency (W4, W5).

**Independent Test**: Each row alone, abnormal and normal, with and without a printed range, plus urine pH controls.

**Acceptance Scenarios**:

1. **Given** a lone pH whose printed range is a blood range, **When** interpreted, **Then** it is not treated as normal urine pH and the result does not say nothing is abnormal.
2. **Given** a urine pH, with a urine range or urine context, **When** interpreted, **Then** the output is unchanged.
3. **Given** total CO2 under its printed names, **When** interpreted, **Then** it is handled as serum bicarbonate and is not confused with PCO2.
4. **Given** a venous-labelled gas row, **When** interpreted, **Then** it is judged only against its own printed range.
5. **Given** ionised calcium, **When** interpreted, **Then** it never enters the total-calcium path, and without a printed range no verdict is invented.
6. **Given** salicylate at or above the reviewer-approved level, **When** interpreted, **Then** a finding quotes it and states the next step.

---

### User Story 4 - High anion gap causes are weighed against the sheet (Priority: P2)

The causes named for a high anion gap say which the sheet argues against, which it supports and which were not measured (W6).

**Why this priority**: The current list points at causes the patient's own numbers do not support.

**Independent Test**: One panel per measured cause (normal, high, absent).

**Acceptance Scenarios**:

1. **Given** a normal glucose, **When** interpreted, **Then** it argues against diabetic ketoacidosis only, not against ketoacidosis from fasting or alcohol.
2. **Given** a raised lactate or creatinine, **When** interpreted, **Then** the finding names it as support with its value.
3. **Given** a cause not measured, **When** interpreted, **Then** it is never called normal.
4. **Given** the measured common causes all normal, **When** interpreted, **Then** the further causes in the input (toxic alcohols, salicylate, long paracetamol use) are mentioned for the doctor, without diagnosis.

---

### User Story 5 - Abnormal chloride has an explanation (Priority: P2)

A patient with only an abnormal chloride gets what it can mean and what it is read with (M1).

**Why this priority**: A routine analyte currently ends in «no explanation».

**Independent Test**: High and low chloride, alone and with sodium and bicarbonate normal, high, low or absent; and beside an emergency.

**Acceptance Scenarios**:

1. **Given** isolated abnormal chloride, **When** interpreted, **Then** one routine finding quotes it and names the input's causes for that direction.
2. **Given** an acid-base finding that already quotes chloride, **When** interpreted, **Then** no second chloride finding appears.

---

### User Story 6 - A second disturbance is pointed out (Priority: P3)

For metabolic primary disorders only: measured PCO2 against the expected value.

**Why this priority**: A single-disorder reading of a mixed picture under-reads the sheet.

**Independent Test**: Values inside, at the edge of and outside each band; each value missing; PCO2 in both units.

**Acceptance Scenarios**:

1. **Given** low pH and low bicarbonate with PCO2 outside 1.5 × HCO3 + 8 ± 2 mm Hg (Table 36.3, p. 693), **When** interpreted, **Then** the text says more than one disturbance may be present, quotes the values and asks for review.
2. **Given** high pH and high bicarbonate with PCO2 below its printed range, or above 55 mm Hg (p. 695), **When** interpreted, **Then** the same statement appears. The 6-per-10 rise has no tolerance in the input and defines no band. Deviation for the reviewer: the input says «PCO2 < 40»; the printed lower bound is proposed instead because 40 is an arterial mean.
3. **Given** abnormal pH with PCO2 and bicarbonate both pushing that way, **When** interpreted, **Then** both processes are named, without any formula.
4. **Given** PCO2 inside the band, or any value missing, **When** interpreted, **Then** nothing is said about compensation.
5. **Given** a delta-ratio warning on the same sheet, **When** both fire, **Then** the patient reads one consistent statement.

---

### User Story 7 - A respiratory primary change is named (Priority: P3)

pH and PCO2 abnormal in opposite directions of effect (low pH with high PCO2, or high pH with low PCO2) are named as a respiratory-side pattern, never a diagnosis (M4).

**Why this priority**: Metabolic patterns have owners; respiratory ones do not.

**Independent Test**: Each pH direction with its partner values, and pregnancy.

**Acceptance Scenarios**:

1. **Given** low pH with PCO2 above its printed range, **When** interpreted, **Then** the pattern is named and the text no longer asks whether the cause is respiratory or metabolic without using PCO2.
2. **Given** pregnancy and a respiratory alkaline pattern, **When** interpreted, **Then** pregnancy is mentioned as a known contributor, with no pregnancy range.
3. **Given** an existing emergency owner, **When** interpreted, **Then** its urgency and instruction stand.

---

### User Story 8 - Sample and ion caveats the input supports (Priority: P4)

**Why this priority**: Each prevents a misreading of one number.

**Independent Test**: Each trigger and its near miss.

**Acceptance Scenarios**:

1. **Given** low potassium with a white count at or above the reviewer-approved level, **When** interpreted, **Then** a possible false low is mentioned; emergency-level potassium gets no softening caveat.
2. **Given** low sodium above the emergency edge with measured osmolality in range and no high glucose, **When** interpreted, **Then** a possible false low sodium is mentioned and the sodium text does not assert water excess.
3. **Given** pH above 7.55 with total calcium in range (p. 695), **When** interpreted, **Then** the text says total calcium may hide a low active calcium.

---

### User Story 9 - Urine values add a clue when the sheet has them (Priority: P4)

Urine chloride and potassium become readable; urine sodium and osmolality are used where an owner exists.

**Why this priority**: Rare on routine sheets.

**Independent Test**: Each owner with each urine value present, absent, lone, and in another unit.

**Acceptance Scenarios**:

1. **Given** metabolic alkalosis with urine chloride below 10 or above 20 mmol/L (p. 695), **When** interpreted, **Then** the existing finding says what each argues for.
2. **Given** low potassium with urine potassium, **When** interpreted, **Then** the value is quoted; no cut-off is applied while the source conflicts.
3. **Given** high sodium with urine osmolality and urine sodium (p. 684), **When** interpreted, **Then** the finding says what they point to, conditional on hydration.
4. **Given** a normal-gap acidosis with low or high potassium and a urine pH (p. 695), **When** interpreted, **Then** the clue is offered for the doctor only.
5. **Given** any urine row alone or in an unreadable unit, **When** interpreted, **Then** it is not described as normal and nothing is calculated.

### Edge Cases

- A blood ketone with no unit: no claim that ketones are present or absent beyond what its own owner says; low bicarbonate keeps its finding.
- Normal pH with abnormal PCO2 and bicarbonate.
- A venous sample labelled as such; an unlabelled sample.
- Newborns, children and pregnancy: no adult band.
- PCO2 in kPa.
- Two bicarbonate rows with different values (chemistry panel and gas report).
- Urine pH, urine bicarbonate or «CO2» rows from breath tests must never enter a blood calculation.
- Values at each band edge, edge minus and edge plus.
- Every new sentence read in the inpatient, child and newborn voices.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: No threshold, factor or band MUST enter the engine unless it appears in the extraction output with a table or page reference and is recorded under P173 (P171 for Story 1) for reviewer approval.
- **FR-002**: Items listed as duplicates MUST NOT get a second owner. A different number from the extraction MUST be recorded as a conflict and not applied without a reviewer decision.
- **FR-003**: Compensation MUST be evaluated only when blood pH, PCO2 and bicarbonate are all graded on the same sheet.
- **FR-004**: A sheet identified as venous or capillary MUST NOT be judged with the compensation bands.
- **FR-005**: For an unlabelled sample, any compensation statement MUST say it assumes the values come from one sample and that the doctor checks the sample type.
- **FR-006**: Statements from Stories 4–9 MUST NOT raise or lower the urgency of the sheet.
- **FR-007**: A ketone MUST count as present only when its value is qualitatively positive or abnormal by the engine's own reading of that value and unit, in every place that uses ketone presence.
- **FR-008**: The text MUST describe a pattern and a next step, never a diagnosis or a treatment, including any rate of correction.
- **FR-009**: Acid-base, ketone and ion statements MUST NOT contradict each other on the same sheet.
- **FR-010**: Every quoted number MUST be one printed on the sheet or be labelled as calculated, with its unit.
- **FR-011**: Newborns, children under 16 and pregnancy MUST get no adult compensation band.
- **FR-012**: Every behaviour change MUST have a test that fails on the current code, and the score of a clean sheet MUST be unchanged.
- **FR-013**: All patient text MUST be Persian and use Persian analyte names.
- **FR-014**: An acid-base direction or cause statement MUST NOT contradict the graded direction of pH or PCO2. Rewording MUST NOT lower urgency or leave an abnormal value unexplained.
- **FR-015**: A sentence MUST NOT assert a measurement (glucose, ketone, acidity) that the sheet does not show.
- **FR-016**: Every newly recognised analyte MUST have a Persian name and an explanation or explicit «not interpreted» statement for every direction and when it is the only row.

### Key Entities

- **Blood-gas set**: pH, PCO2, bicarbonate or total CO2, optional PO2, saturation and base excess; printed ranges and units; sample type if printed.
- **Ketone reading**: blood or urine, value, unit, verdict (present, absent, unreadable).
- **Expected band**: primary disturbance, formula, tolerance, population, chapter reference, reviewer status.
- **Acid-base reading**: one label per sheet (single pattern, possibly mixed, not assessable).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of numbers used by new statements trace to a chapter reference and an approved register entry.
- **SC-002**: Zero probe panels claim high glucose without a high glucose on the sheet, or claim ketones from a normal ketone value.
- **SC-003**: Zero probe panels with a blood-range pH say nothing is abnormal, and every row listed in W4–W5 ends with a judgment or an explicit «not interpreted».
- **SC-004**: Every approved mixed-picture panel gets a statement; every panel inside its band or missing a value gets none.
- **SC-005**: Zero probe panels show two statements that disagree.
- **SC-006**: Panels for Stories 4–9 keep the urgency they have today.
- **SC-007**: Sheets containing none of the analytes touched here produce identical output.

## Assumptions

- Order of work: Stories 2 and 3 first, because they are wrong output in the deployed version.
- Story 2 changes text and the reading of ketone presence; urgency for a truly positive ketone is the reviewer's decision.
- Story 3 scenario 1 revisits the lone-pH decision in P107j and needs reviewer approval; ionised calcium stays on printed ranges only.
- Reviewer choices still open (recorded under P173, no value assumed): salicylate level, white-count level for false low potassium, urine potassium cut-off.
- The delta ratio and every existing range stay as they are.
- No change to photo reading or to the model prompt.
