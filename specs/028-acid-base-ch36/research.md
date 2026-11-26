# Research: specs/028 design decisions

Measured on `b1c0b8f` (engine code equals `a6bb821`). Panels: `snapshots/probe_ch36.mjs` (72 sheets), output `snapshots/ch36_before.txt`. Line numbers are in `khanesh-server/rules/`.

## R1. One ketone reader (US2)

**Findings**. Four readers disagree: `severe_acidosis`, `dka_pattern` and `hhs_pattern` call `urinePositive` with a pattern that includes «hydroxybutyrate»; `ketoneState` (`patterns_biochem.js:2876`) first looks only for «ketone|کتون»; none sees «BHB»; `bhb_result` applies its own levels. Results today:

| Sheet | Output |
|---|---|
| BHB-family number below 0.6, HCO3 20 | false ketoacidosis emergency (W1) |
| «Beta-hydroxybutyrate» 4, FBS 300, K 5.8 | `dka_pattern` fires, `dkaOwns` says no: potassium card loses the ketoacidosis context and offers haemolysis; the severe-glucose card also fires and is hidden |
| «BHB» 4, HCO3 16 | no ketoacidosis finding (`soon`) |
| «BHB» 4, FBS 300 | «کتونِ ادرارِ روی این برگه اندازه‌گیری نشده» beside a ketone of 4 |
| «BHB» 4, FBS 650 | non-ketotic hyperosmolar finding beside a ketone of 4 |
| «Ketone» 0.1, no unit, HCO3 16 | false ketoacidosis emergency |

**Decision**. `ketoneReading(e)` in `patterns_utils.js` returns present, absent, unreadable or none, plus blood or urine and the printed row. Every reader uses it; `dka_pattern.match` becomes `dkaOwns` (one definition).

- Beta-hydroxybutyrate under any name (and any non-urine ketone row printed in mmol/L): the levels already in `bhbBuild` move here. Levels as today: below 0.6 mmol/L (mg/dL ÷ 10.4) absent, 0.6 to below 3.0 mild, 3.0 and above high; censored «<» and negative words are absent; positive words are present; a number with no unit or another unit is unreadable. Whether «mild» counts as present is decision D1 below.
- A non-urine ketone row that is a bare decimal («0.1») is unreadable.
- Every other row, including all urine rows, keeps today's reading.
- Order: present beats unreadable beats absent.

**Page context checked**: on a urine sheet (with and without page numbers) the adapter renames «Ketone» to «Urine Ketone», so urine rows keep today's reading. Limit: a urine value on a sheet with no urine marker keeps the name «Ketone» and, in mmol/L, would be read with blood levels. Existing, not changed: «Urine Ketone» 4 mmol/L is shown as «+۴».

**D1, open (P173): which blood level counts as present for the ketoacidosis owners.** Recommendation: 3.0 (already in the code with the same ADA 2024 consensus as P104's bicarbonate below 18).

| | 0.6 | 3.0 |
|---|---|---|
| «BHB» 0.8, HCO3 21, FBS 95 (fasting ketosis; today `this_week`) | new emergency | stays `this_week` |
| «BHB» 1.5, FBS 300, HCO3 24 (today `soon`) | new emergency | stays `soon` |
| Long-name 0.6–2.9 with low bicarbonate or glucose ≥ 250 (today emergency) | stays emergency | falls to the other owners unless glucose ≥ 250 with HCO3 below 18, or HCO3 below 15 |
| Cost | contradicts the «کتوزِ خفیف» wording of `bhb_result` | needs the mild state kept apart; spec FR-007 is amended |

**Rationale**. No new number; the wrong readings are all blood numbers. **Rejected**: (a) reading urine concentrations such as «80 mg/dL» as unreadable, because it would remove a ketoacidosis emergency that fires today; reviewer question. (b) the 3.0 mmol/L ketoacidosis level for «present»: reviewer alternative, it would lower urgency for 0.6–2.9.

## R2. Urgency changes caused by R1 (each goes into P173; confirm by probe)

| Sheet | Today | After |
|---|---|---|
| Blood ketone < 0.6, low HCO3, glucose normal or absent, HCO3 ≥ 15 | emergency | the bicarbonate owners' urgency |
| Blood ketone < 0.6, glucose 250–500, HCO3 ≥ 18 | emergency | `soon` (severe glucose) |
| Unitless blood number, low HCO3 ≥ 18, or HCO3 15–17 without high glucose | emergency | the other owners' urgency (matches N3; a real reduction) |
| «BHB» 3.0 or more, low HCO3 | `soon` | emergency |
| «BHB» 3.0 or more, glucose 250–599 | `soon` | emergency |
| «BHB» 3.0 or more, glucose ≥ 600 | emergency (hyperosmolar) | emergency (ketoacidosis) |
| «BHB» 0.6–2.9 | `this_week` from its own owner (`soon` beside glucose ≥ 250) | depends on D1 |

**Open reviewer question, unchanged here**: without high glucose the rule fires at any bicarbonate below the printed range; with high glucose and no ketone it needs below 18 (P104). That gap keeps a fasting child (urine ketone 1+, FBS 70, HCO3 19) at emergency. Phase A fixes the text only.

## R3. Rescue nets (US2)

`RULE_READS` is built from rule source text. Moving the `dka_pattern` match into `dkaOwns` removes key names from that rule's source; its `build` still reads glucose and bicarbonate. Diff the rescue output on the probe panels (N56, N59).

## R4. Blood pH identified by its printed range (US3)

**Decision**. Only where today's outcome is «Urine pH» (`adapter.js:2201–2204`, not the ambiguous bicarbonate-only branch): if the row's printed range, read by the existing `parseReference`, lies wholly inside 6.8–7.8 (the existing blood life range), the value is outside that printed range, and the page is not a urine or strip page, then
- value inside 6.8–7.8: blood pH;
- value outside: unrecognised row (listed as not interpreted), never «nothing abnormal».

**Rationale**. A urine range starts near 4.5–5, so no new window number is needed. A value inside its printed range keeps today's quiet handling, so a normal venous 7.33 is not graded on the arterial range. The bicarbonate-only branch (P107j) is untouched; its tests pass rows without a printed range and are expected to stay green (to be confirmed by running them). **Rejected**: grading every blood-range pH (false «acidic» for normal venous values); a new venous key now.

## R5. Names (US3)

«Blood pH» → blood pH; «Total CO2», «TCO2» → bicarbonate (the existing «CO2» precedent); venous PCO2 spellings → PCO2 (the existing «pvco2» precedent, printed range only). «Venous pH» and «VBG pH» wait: mapping them would feed arterial-range owners (FR-004) and needs a sample-type field.

## R6. `severe_acidosis` with pH alone (US3)

Its fixed text names metabolic causes («دیابت … کلیه … اکسیژن‌رسانی») with neither bicarbonate nor PCO2 on the sheet. A pH-only branch uses the contract string; the printed pH is still appended by the existing citation step.

## R7. Phase B designs

- **US4**: a helper outside the rule's `build` weighs glucose, creatinine and lactate (N56). Set `rescue_ignores` for keys the helper quotes, then compare which hidden cards return. Absent is never «normal».
- **US5**: `chloride_abnormal_alone` in `patterns_p73_gaps.js`, handing off by owner ids that quote chloride in shown text (N52); `RULE_GROUP` entry; routine, as the current «no explanation» finding.
- **US6 same-direction and US7**: one classifier in `patterns_utils.js` giving one label, one rule `acid_base_reading` reading it; `keep_under_blocker`, routine. It must not fire when a venous label is present with the compensation wording, nor claim a direction the graded pH contradicts (N12).
- **US8 false low sodium**: extend the existing caveat's trigger to measured osmolality in range without high glucose, same sodium > 120 gate; withhold the water-excess sentence on that trigger.

## R8. Blocked until a reviewer approves a number or a new analyte (constitution: no unapproved number in code)

Compensation band (Winters ±2) and the PCO2 55 cap (US6); ionised-calcium caveat at pH > 7.55 and the white-count level for false low potassium (US8); urine cut-offs and new urine keys (US9); ionised calcium, salicylate and venous pH (US3 scenarios 4–6). PCO2 in kPa also needs its printed unit carried to the engine before any band.

## R9. Voices

First draft run: the newborn voice deleted the sentence naming ketoacidosis (it also mentioned alcohol) and cut another at «؛». The claim and the adult-only examples are now separate sentences (`contracts/voices.txt`). The inpatient voice does not touch finding text, only `action` and `warnings`. The newborn voice still drops the alcohol and pregnancy sentences, which is intended. Strings are checked alone; composed reports are checked at implementation (N12).
