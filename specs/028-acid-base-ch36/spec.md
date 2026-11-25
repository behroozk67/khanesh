# Feature Specification: Acid-Base, Blood Gases and Electrolytes (Tietz chapter 36): compensation, mixed disorders, urine anion gap

**Feature Branch**: `028-acid-base-ch36` (spec directory only; no git branch)

**Created**: 2026-11-25

**Status**: User Story 1 implemented (P171, reviewer approval pending). Stories 2–4 wait for the chapter-36 extraction output. The table below shows the behaviour before P171.

**Input**: A Persian extraction prompt for Tietz chapter 36 (acid-base disorders, blood gases, electrolytes). It asks a source-bound extractor for tables and formulas (sections A to I), forbids anything not in the uploaded chapter, and lists what the engine already has (section 0). It states that the engine does not assess mixed disorders or compensation. The input holds instructions only: no chapter text, no table, no number from the chapter.

## Current Behaviour

Measured on the working tree with the code of `HEAD` `87495c9` (modified files are documentation, sitemap and notes only). Panels: `snapshots/probe_gas.mjs`; output: `snapshots/before.txt`. Man, 55 years; printed ranges pH 7.35–7.45, PCO2 35–45 mmHg, HCO3 22–29 mmol/L.

**Defects: existing owners speak wrongly on respiratory and compensated panels.**

| Panel (pH / PCO2 / HCO3) | What the patient reads today | Problem |
|---|---|---|
| G1: 7.38 / 60 / 34 | `metabolic_alkalosis`: «خون به سمتِ قلیایی رفته است»; causes are vomiting, diuretics, antacids; adds a low-potassium sentence | pH is in range and PCO2 is high; no potassium on the sheet |
| G2: 7.48 / 25 / 18 | `normal_ag_acidosis` (this week): «خون کمی اسیدی شده»; causes are diarrhoea, fluids, kidney; the same paragraph ends with pH 7.48 | The measured pH is high, the opposite of the claim |
| G3: 7.20 / 75 / 28 | `severe_acidosis` (emergency): causes are diabetes, kidney, poor oxygen delivery; «بی‌کربنات خیلی پایین یا pH پایین» | Bicarbonate is normal and no respiratory cause is named. PCO2 75 survives only as a separate compact supplementary line |

**Source premise.** No chapter text or extraction output exists in the repository, and a filename search of the user's Desktop, Documents and Downloads found none. No threshold, formula or band below comes from chapter 36. Every number this feature will need is empty until the extraction output is supplied, and then goes to the reviewer under **P171** (`MEDICAL_RULES.md` ends at P170). A secondary extraction is not cited as a read source and its quotes are not treated as verbatim (N39, N46).

**Already in the engine. Duplicates, no new rule** (section 0 of the input omits or understates several):

| Item | Existing behaviour |
|---|---|
| Mixed disorder (delta ratio) | `high_anion_gap` computes (AG − 12) ÷ (24 − HCO3) when HCO3 ≤ 20; below 0.8 or above 2 it warns that more than one disorder is likely (P15). So "mixed disorder is not assessed" is only partly true |
| Anion gap | Na − (Cl + HCO3); albumin correction adds 2.5 × (4.0 − albumin); threshold above 12; silent when HCO3 is high |
| Normal-gap acidosis | `normal_ag_acidosis` (HCO3 low and at least 15, pH not below 7.25) |
| Severe acidosis, metabolic alkalosis | `severe_acidosis` (HCO3 < 15 or pH < 7.25), `metabolic_alkalosis` (HCO3 high, pH not below 7.35) |
| Sodium corrected for glucose | Na + 0.024 × (glucose − 100) when glucose > 250 mg/dL; anion gap and osmolality use measured Na |
| Calcium corrected for albumin | Ca + 0.8 × (4.4 − albumin), only when albumin < 3.5 g/dL (P148) |
| Osmolality and osmolal gap | `osmolal_gap_high` (gap > 10 and > 25), `serum_osmolality_abnormal` |
| Water balance, sweat chloride | `water_balance_pattern` (P165), `sweat_chloride_result` (P141) |
| PCO2, PO2, SO2, base excess | `blood_gas_printed_only` (P168): judged against the sheet's printed range only, no diagnosis, routine urgency |
| Lactate | `lactate_elevated` below 4; sepsis rule from 4 |
| Na, K, Ca, Mg, phosphate | `sodium_critical`, `potassium_critical`, `calcium_abnormal`, `magnesium_abnormal`, `magnesium_depletion`, `phosphate_abnormal`, `hypophosphatemia_severe` |

**Known numeric conflict, not reopened here.** The osmolality formula (2 × Na + glucose/18 + BUN/2.8) against the Tietz chapter 24 extraction was recorded in spec 024 and left to the reviewer.

**Gaps found.** A text search of the rules found no owner for:

1. **Expected compensation.** Nothing compares measured PCO2 with the value expected for the HCO3, or HCO3 with the value expected for an acute or chronic respiratory change.
2. **Respiratory primary disorders.** An abnormal PCO2 is quoted with its printed range; no finding names respiratory acidosis or alkalosis.
3. **Urine anion gap.** No calculation exists. Urine potassium and urine chloride are unmapped (panel U1; urine sodium is read, without a range).

Everything else in sections C to I of the input is undetermined until the extraction output is compared with the engine.

**Not executable from a lab sheet:** sample type (arterial or venous) when the sheet does not print it, air bubbles, transport delay, heparin excess, patient temperature, inspired oxygen fraction (needed for oxygenation indices unless printed), altitude, and symptom duration (acute or chronic).

## Constraint: sample type

Compensation formulas assume a matched blood-gas set from one sample, usually arterial. The engine has no sample-type input, and a bicarbonate printed on a chemistry panel is not necessarily the one from the gas report, although both arrive as the same analyte (N25). Every requirement below is subject to this.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - No claim that the sheet's own pH or PCO2 contradicts (Priority: P1)

A patient with a gas report is not told the blood has turned acid or alkaline when the measured pH says otherwise, and is not given only metabolic causes when PCO2 is the abnormal driver. This story needs no chapter-36 number: it uses only the verdicts already given to the printed values.

**Why this priority**: This is wrong output today, not a missing feature.

**Independent Test**: Panels G1 to G3, plus the same panels without PCO2 and without pH.

**Acceptance Scenarios**:

1. **Given** pH in range, high PCO2 and high bicarbonate, **When** interpreted, **Then** the text does not say the blood has turned alkaline, and quotes both values.
2. **Given** high pH and low bicarbonate, **When** interpreted, **Then** the text does not say the blood has turned acid.
3. **Given** low pH, high PCO2 and bicarbonate in range, **When** interpreted, **Then** the emergency stays, the finding names PCO2, and it does not call bicarbonate low or list metabolic causes alone.
4. **Given** no pH and no PCO2, **When** interpreted, **Then** the output is identical to today's.
5. **Given** pH in range and low bicarbonate, with or without sodium and chloride, **When** interpreted, **Then** neither low-bicarbonate finding says the blood has turned acid.

Baseline and result for 160 pH, PCO2 and bicarbonate combinations: `snapshots/matrix_before.txt`, `snapshots/matrix_after.txt`. Isolated high chloride has no owner in both; out of scope.

---

### User Story 2 - A second acid-base disturbance is pointed out (Priority: P2)

A patient's gas report shows pH, PCO2 and bicarbonate. The change in one does not match what the other should produce on its own. Today the patient reads about one disturbance, or only that PCO2 is outside the printed range.

**Why this priority**: It is the gap the input names, and a single-disorder reading of a mixed picture under-reads the sheet.

**Independent Test**: Run gas panels with a measured value inside, at the edge of, and outside the reviewer-approved expected band, and compare the patient text.

**Acceptance Scenarios**:

1. **Given** pH, PCO2 and bicarbonate on one sheet and the measured partner outside the approved expected band, **When** the sheet is interpreted, **Then** the text says the numbers may reflect more than one disturbance, quotes the measured values, and asks for a doctor's review.
2. **Given** the measured partner inside the band, **When** interpreted, **Then** no mixed-disorder statement appears.
3. **Given** any one of the three values missing, **When** interpreted, **Then** no compensation statement appears and the missing value is not described as normal.
4. **Given** a delta-ratio warning already on the sheet, **When** compensation also flags it, **Then** the patient reads one consistent statement, not two.

### User Story 3 - The primary disturbance is named as a pattern (Priority: P3)

pH and PCO2 or bicarbonate point to a metabolic or respiratory primary change. The patient gets the pattern and the next step, without a diagnosis.

**Why this priority**: Metabolic patterns already have owners; respiratory ones do not.

**Independent Test**: One panel per combination of pH direction and primary driver, plus a normal-pH panel with both partners abnormal.

**Acceptance Scenarios**:

1. **Given** low pH with high PCO2, **When** interpreted, **Then** the pattern is named as leaning respiratory acid, with the printed ranges quoted.
2. **Given** a pH direction that contradicts the partner values, **When** interpreted, **Then** no primary disorder is claimed.
3. **Given** an existing emergency owner for the same numbers, **When** interpreted, **Then** that owner's urgency and instruction stand and nothing contradicts them.

### User Story 4 - A normal-gap acidosis gets a urine clue when the sheet has it (Priority: P4)

A sheet with normal-gap acidosis also prints urine sodium, potassium and chloride. Urine potassium and chloride must first become readable analytes, each with Persian name and an explanation for every direction (N1, N2).

**Why this priority**: Urine chloride is rarely on a routine sheet.

**Independent Test**: A normal-gap panel with all three urine values, then with each one missing.

**Acceptance Scenarios**:

1. **Given** all three urine values in one unit, **When** interpreted, **Then** the existing normal-gap finding adds what the urine result argues for and against.
2. **Given** any value missing or in an incompatible unit, **When** interpreted, **Then** nothing is calculated.

### Edge Cases

- Normal pH with abnormal PCO2 and bicarbonate (two opposing disturbances or full compensation).
- A venous sample labelled as such; an unlabelled sample.
- Capillary samples in newborns and children; pregnancy; high altitude: no adult band applies unless the chapter gives one for that group.
- PCO2 printed in kPa.
- Two bicarbonate rows (chemistry panel and gas report) with different values.
- Urine pH or urine bicarbonate must never enter a blood calculation.
- Values at each band edge, edge minus and edge plus, in each printed unit.
- A band that cannot be computed because the extraction gives conflicting tables: no statement.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: No threshold, factor or band MUST enter the engine unless it appears in the supplied chapter-36 extraction output with a table or page reference and is recorded under P171 for reviewer approval.
- **FR-002**: Items listed as duplicates MUST NOT get a second owner. A different or more precise number from the extraction is recorded as a conflict and not applied without reviewer decision.
- **FR-003**: Compensation MUST be evaluated only when blood pH, PCO2 and bicarbonate are all graded on the same sheet.
- **FR-004**: A sheet identified as venous or capillary MUST NOT be judged with arterial bands.
- **FR-005**: For an unlabelled sample, any compensation statement MUST say it assumes the values come from one sample and that the doctor checks the sample type.
- **FR-006**: Compensation and urine-gap statements MUST NOT raise or lower the urgency of the sheet.
- **FR-007**: When acute and chronic bands differ and the sheet cannot tell them apart, the system MUST claim a mixed picture only if the value lies outside both.
- **FR-008**: The text MUST describe a pattern and a next step, never a diagnosis or a treatment, including any rate of correction of an electrolyte.
- **FR-009**: Compensation, delta ratio and the existing acid-base findings MUST NOT contradict each other on the same sheet.
- **FR-010**: Every quoted number MUST be one printed on the sheet or be labelled as calculated, with its unit (N5).
- **FR-011**: Newborns, children under 16 and pregnancy MUST get no adult compensation band unless the extraction states it applies to them.
- **FR-012**: Every new pattern rule MUST have tests that fail on the current code, and the score of a clean sheet MUST be unchanged.
- **FR-013**: All patient text MUST be Persian and use Persian analyte names.
- **FR-014**: An acid-base direction or cause statement MUST NOT contradict the graded direction of pH or PCO2 on the same sheet. Withdrawing or rewording it MUST NOT lower urgency or leave any abnormal value unexplained (N29), and is recorded under P171. FR-003 to FR-005 do not block it.

### Key Entities

- **Blood-gas set**: pH, PCO2, bicarbonate, optional PO2, saturation and base excess; printed ranges and units; sample type if printed.
- **Expected band**: primary disturbance, formula, tolerance, acute or chronic, population, chapter reference, reviewer status.
- **Acid-base reading**: one label per sheet (single pattern, possibly mixed, not assessable).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of numbers used by new statements trace to a chapter reference and an approved P171 entry.
- **SC-002**: Every reviewer-approved probe panel with a mixed picture gets a statement; every panel inside its band or missing a value gets none.
- **SC-003**: Zero probe panels show two acid-base sentences that disagree.
- **SC-004**: Zero probe panels change urgency compared with the current engine.
- **SC-005**: Sheets without PCO2 and without urine chloride produce output identical to today's.

## Assumptions

- The extraction prompt will be run against the chapter and its output supplied. Without it, only User Story 1 can be planned.
- Defaults pending reviewer decision: unlabelled samples are evaluated with the caveat in FR-005; urgency is untouched; the doctor is asked to confirm.
- The delta ratio bases (12 and 24) and bands stay as they are (P15) unless the reviewer changes them.
- Oxygenation indices (alveolar-arterial gradient, P/F ratio), temperature correction and a new ketone or ionised-calcium path are out of scope until the extraction shows what the chapter states.
- No change to photo reading or to the model prompt.
