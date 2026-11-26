# Tasks: Acid-Base, Blood Gases and Electrolytes (specs/028)

**Input**: [plan.md](plan.md), [spec.md](spec.md), [research.md](research.md), [data-model.md](data-model.md), [contracts/findings.md](contracts/findings.md), [quickstart.md](quickstart.md)

**Tests**: required (spec FR-012, constitution IV). Every behaviour task follows a test task, and each test is seen to fail on the old code.

**Paths**: relative to the repository root. Commands run in `khanesh-server/` unless stated. Line numbers are those of `b1c0b8f` (engine code unchanged since).

## Rules for every task

- Patient text is copied verbatim from `contracts/findings.md`. Write Persian with the file tools, never PowerShell `Get-Content`/`Set-Content`. Never strip U+200C.
- Never type a unit into a sentence; quote the row as printed. A value that is absent is never called normal.
- New red-flag sentences go in `warnings`, not `action`.
- New tests go in `khanesh-server/rules/engine.test.js`, comments in Persian, names prefixed `S28-`.
- Test helper (add once, T006): `row = (name, value, unit, reference) => ({ name, value: String(value), unit, reference })`; run with `runPatterns(runEngine({ patient, tests }))`.
- Commit own files only, never push, never `SKIP_HOOKS=1`. Do not touch `docs/backlink-virgool-article.md`, `khanesh/public/sitemap.xml`, `note.md`, `.tmp-probe/`, `reports/`. Deployment is a separate user decision.

## Phase 1: Setup

- [X] T001 Add a `P173` entry to `MEDICAL_RULES.md` (after P172): status «در انتظار بازبینی»; D1 = 3.0 mmol/L as the **default pending the reviewer**, with the two-column trade table from `specs/028-acid-base-ch36/research.md` R1; the urgency table R2; the blood-pH range rule R4; the open questions listed in `plan.md` Phase C. Confirm first that the number is free: `grep -n "P17[3-9]" MEDICAL_RULES.md` must return nothing (entries use `###`).
- [X] T002 Build the old-code tree for failing-test checks: `git archive b1c0b8f khanesh-server | tar -x -C <scratch>/base`, then junction `<scratch>/base/khanesh-server/node_modules` to `khanesh-server/node_modules` (`cmd /c mklink /J <link> <target>`; remove the junction with `cmd /c rmdir <link>`, never a recursive delete through it). Run `npm test` in the working tree and record the counts; save the rule ids (`node -e "import('./rules/patterns.js').then(m=>console.log(m.RULES.map(r=>r.id).sort().join('\n')))"`) to `specs/028-acid-base-ch36/snapshots/rules_before.txt`.

## Phase 2: Foundational

- [X] T003 In `specs/028-acid-base-ch36/contracts/findings.md`: add under the severe-glucose heading a mild line «کتونِ خونِ شما {ketone} است؛ بالاتر از حدِ معمول، ولی پایین‌تر از حدی که برای کتواسیدوز در نظر گرفته می‌شود.»; replace «کتونِ روی برگه واحد ندارد و دربارهٔ آن قضاوت نمی‌کنیم» with «کتونِ روی برگه {ketone} است ولی واحدش خوانا نیست و دربارهٔ آن قضاوت نمی‌کنیم» and «کتونِ خونِ شما در حدِ معمول است» with «کتونِ خونِ شما {ketone} است و در حدِ معمول» (both must quote the row, N52); add a `hhs_pattern` heading saying it reuses the mild, unreadable and normal-blood sentences, each as its own sentence; note that `dka_pattern` (reached with a mild ketone only through bicarbonate below 18) uses «کتونِ خونِ شما {ketone} است و بالاتر از حدِ معمول.». Then `cd specs/028-acid-base-ch36/contracts && node voices.mjs > voices.txt` and read the changed lines.
- [X] T004 Read before editing, in `khanesh-server/rules/`: tests M91d and M91e (`engine.test.js:5297`, `:5312`), M297 (`:12564`), P104-4 (`review1013.test.js:224`), P151 and P153 and P158 (`p150.test.js:41-140`), P162 (`p161.test.js:64-100`). They must stay green unchanged.

**Checkpoint**: record and contract are complete.

## Phase 3: User Story 2, ketoacidosis only from what the sheet shows (P1) 🎯 MVP

**Goal**: one ketone reading used everywhere; no false emergency, no missed high ketone, no invented glucose.

**Independent test**: the ketone panels in `snapshots/probe_ch36.mjs`.

### Tests

- [X] T005 [US2] All `S28-` tests use only `runEngine` and `runPatterns` (an import of a new helper or constant would crash the whole file on the old tree and prove nothing, N10). In `khanesh-server/rules/engine.test.js` add `S28-U2a` (age 55, male): no `dka_pattern` for «Beta-hydroxybutyrate» 0.1 and 0.3 mmol/L and «Beta Hydroxybutyrate» 0.1 with HCO3 20 (range 22-29); «Ketone» 0.1 without unit with HCO3 16; «Beta-hydroxybutyrate» 3.5 without unit with HCO3 18; «Beta-hydroxybutyrate» 0.1 with FBS 300 and HCO3 24; «BHB» 0.8 mmol/L with HCO3 21 and FBS 95 (`overall_urgency` is `this_week`); «BHB» 1.5 with FBS 300 and HCO3 24 (`soon`, and no finding says «همان کتواسیدوزِ دیابتی»). In each, the bicarbonate (when low) still has a finding that quotes it.
- [X] T006 [US2] Same file, add the `row` helper and `S28-U2b`: «BHB» 4 mmol/L with HCO3 16, with FBS 300 + HCO3 24, and with FBS 650 + HCO3 24 each give `dka_pattern`; none shows or suppresses `hhs_pattern` or `severe_hyperglycemia_uncertain_ketosis`, and no text says «اندازه‌گیری نشده» about ketones; «Beta-hydroxybutyrate» 4 + FBS 300 + K 5.8 gives a potassium text containing «کمبودِ انسولین»; «BHB» 40 mg/dL behaves as high; «BHB» 1.5 mmol/L + FBS 650 and «Beta-hydroxybutyrate» 3.5 without unit + FBS 650 give `hhs_pattern` whose text quotes the ketone value; «Urine Ketone» «5 mg/dL» + HCO3 16 and a urine sheet (`Color`, `Specific Gravity`, «Ketone» 1.5 mmol/L) + FBS 400 + HCO3 20 stay `emergency`.
- [X] T007 [US2] Extend M91d's mirror check in `khanesh-server/rules/engine.test.js` (do not add a parallel sweep): names «Ketone», «BHB», «Beta-hydroxybutyrate», «Beta Hydroxybutyrate», «Urine Ketone» × values 0.1, 1.5, 4 mmol/L, 3.5 without unit, «Positive», «Negative» × glucose 650, 300, 95, absent × HCO3 24, 16: `dka_pattern` never coexists (shown or in `suppressed_ids`) with `hhs_pattern` or `severe_hyperglycemia_uncertain_ketosis`; and whenever a ketone row is on the sheet, every shown finding among `dka_pattern`, `hhs_pattern` and `severe_hyperglycemia_uncertain_ketosis` quotes its value (`bhb_result` stands down beside them).
- [X] T008 [US2] Same file, add `S28-U2c` for text: positive ketone + HCO3 16 with FBS 70 quotes 70 and contains no «قند خون بسیار بالا»; without any glucose says «قندِ خون روی این برگه نیست»; `dka_pattern` text contains the ketone value; FBS 300 + positive ketone + HCO3 16 keeps «ترکیب قند خون بسیار بالا»; a 2-hour glucose 300 + «Urine Ketone» 2+ + HCO3 16 quotes 300 and never says «در حدِ بسیار بالا نیست»; «BHB» 0.1 + HCO3 20 gives a `bicarbonate_low_moderate` text containing «در حدِ معمول است» and no request for «کتون».
- [X] T009 [US2] Copy the new `engine.test.js` into the T002 base tree, run `node --test rules/engine.test.js` there, and record that `S28-U2a`, `S28-U2b`, `S28-U2c` and the extended M91d fail for the expected reasons.

### Implementation

- [X] T010 [US2] In `khanesh-server/rules/patterns_utils.js` add `export const KETONE_PRESENT_MMOL = 3.0; // P173 D1` and `export function ketoneReading(e)` returning `{ state, source, name, raw }` with `state` in `present|mild|absent|unreadable|none` (order present > mild > unreadable > absent). Rows: `e.qual` keys matching `/ketone|کتون|hydroxybutyrate|بتاهیدروکسی/i` or whose normalised key (`lowercase, remove [\s.\-_()/%#:]`) matches `/^betahydroxybutyrate|^bhb|^hydroxybutyrate|^bhydroxybutyrate/`, skipping `isCastKey`. Blood quantitative = the second pattern, or a non-urine-named ketone row (`!/urine|ادرار/i`) whose `qualState` is `num` with an mmol unit: mmol = value (mg/dL ÷ 10.4); `<` ⇒ absent; ≥ `KETONE_PRESENT_MMOL` present; ≥ 0.6 mild; else absent; missing or other unit ⇒ unreadable; `qualState` pos ⇒ present, neg ⇒ absent, anything else ⇒ unreadable. A non-urine row that is a bare decimal («0.1») ⇒ unreadable. Every other row, urine included: present if `urinePositive` is true for that row alone, else absent. `source` is `blood` for blood quantitative rows, `urine` otherwise.
- [X] T011 [US2] In `khanesh-server/rules/patterns_coverage_gaps.js` `bhbBuild` (`:430-468`) take the level from the shared helper's thresholds (export a small `bhbMmol(raw)` from `patterns_utils.js` if needed) so 0.6 and 3.0 exist once; M297 stays green. The «high» level of `bhb_result` stays 3.0 even if `KETONE_PRESENT_MMOL` changes.
- [X] T012 [US2] In `khanesh-server/rules/patterns_biochem.js`: `ketoneState(e)` (`:2876`) returns `positive|mild|negative|unreadable|absent` from `ketoneReading`; `dka_pattern.match` (`:1311-1325`) becomes `(e) => dkaOwns(e)`; replace the three `urinePositive(e, /ketone…/)` calls (`:453`, `:1320`/`:1330`, `:1378`) with `ketoneState(e) === "positive"`; `hhs_pattern` build adds the urine-strip caveat (`:1410`) only when the reading is `absent` with `source === "urine"`, and appends the T003 sentence quoting the row when the reading is `mild`, `unreadable`, or blood `absent`. `grep -n "KETONE_RE\|urinePositive(e, /ketone" rules/*.js` must show no remaining reader.
- [X] T013 [US2] Same file, `dka_pattern` build (`:1326-1354`): the text's glucose state follows `topGlucose(e)` (highest of `GLU_F`, `GLU_RANDOM`, `GLU_2H`): `high` when it is ≥ 250 (quote that value; keep today's sentences, insert the contract ketone sentence after it, omit «، وجود کتون» unless the ketone state is `present`), `not_high` only when every glucose on the sheet is below 250, `absent` when there is none; the last two use the contract sentence sets. The `match` condition is not changed by this. In `not_high`/`absent`, when `bloodNotAcid(e)` keep the sentences (they claim ketones, not acidity). `headline`, `action`, `warnings`, `urgency` unchanged.
- [X] T014 [US2] Same file, `severe_hyperglycemia_uncertain_ketosis` (`:3099-3136`): the two «کتونِ ادرارِ شما مثبت» branches apply only to a urine `source`; a blood `positive` uses the contract blood sentence; `mild` uses the T003 mild sentence followed by the existing bicarbonate part and never the words «همان کتواسیدوزِ دیابتی»; blood `negative` uses «کتونِ خونِ شما در حدِ معمول است» without the urine-strip caveat; `unreadable` uses the T003 sentence. `suggest` includes «کتون» when the state is `absent` or `unreadable`.
- [X] T015 [P] [US2] In `khanesh-server/rules/patterns_p73_gaps.js` `bicarbonate_low_moderate` (`:405-440`), both branches (the strings at `:419` «کراتینین و قند و کتون را هم می‌سنجد» and `:434` «کراتینین و قند و کتون را می‌خواهد»): when `ketoneReading(e).state` is not `none`, drop «و کتون» from that list (keeping the sentence grammatical) and append the contract clause for the state (blood absent, urine negative, mild, unreadable). Put the clause builder outside `build` (N56).
- [X] T016 [US2] `npm test`; then run `node probe_ch36.mjs > ch36_after.txt` in `specs/028-acid-base-ch36/snapshots/` and check the ketone rows against `quickstart.md` §1. If `metamorphic.test.js` fails only because a unitless blood ketone is now unreadable, add an `ALLOWED_DROPS` entry (`metamorphic.test.js:114`) citing N3; never re-baseline.

**Checkpoint**: US2 works alone.

## Phase 4: User Story 3, a dangerous gas value is never reassured (P1)

**Goal**: a blood-range pH is never «nothing abnormal»; the new names are read.

**Independent test**: lone pH 7.10 and 7.58 with range 7.35–7.45, with urine controls.

### Tests

- [X] T017 [US3] In `khanesh-server/rules/engine.test.js` add `S28-U3a`: lone «pH» 7.10 (range `7.35-7.45`) ⇒ `severe_acidosis`, `overall_urgency` emergency, text without «دیابت» or «کلیه»; lone 7.58 ⇒ `blood_ph_abnormal` emergency; «pH» 7.33 with `7.32-7.42` ⇒ no finding; «pH» 6.0 with `5.0-8.0` and 8.0 with `4.5-8` ⇒ stays `qual["Urine pH"]`; «pH» 6.5 with `7.35-7.45` ⇒ in `unmapped`, not graded, not «Urine pH»; urine sheet with «pH» 6.0 and no range unchanged.
- [X] T018 [US3] Same file, add `S28-U3b`: «Blood pH» 7.10 ⇒ graded `PH`, emergency; «Blood pH» 6.5 on a urine sheet (`Color`, `Specific Gravity`, `Nitrite`) ⇒ not graded, no acidosis finding; «Total CO2» 12 and «TCO2» 12 ⇒ graded `HCO3`; «pCO2 (Venous)» 60 (range `41-51`) and «Venous PCO2» ⇒ graded `PCO2`; «Venous pH», «VBG pH», «Ionized Calcium», «Salicylate» remain `unmapped`.
- [X] T019 [US3] Run the new tests on the T002 base tree and record the failures.

### Implementation

- [X] T020 [US3] In `khanesh-server/rules/adapter.js`, branch `if (key === "ph")` (`:2194-2206`): after the `hco3Only` line (`:2202`) and before `qual["Urine pH"]` (`:2203`) add: `const pr = t.reference ? parseReference(t.reference, inferSex(ocr)) : null;` when `pr?.lo != null && pr?.hi != null && pr.lo >= BLOOD_PH_MIN && pr.hi <= BLOOD_PH_MAX && v != null && (v < pr.lo || v > pr.hi) && !onUrinePage && !onStripPage`: if `v` is inside `BLOOD_PH_MIN..BLOOD_PH_MAX` fall through to normal mapping, else `unmapped.push(t.name); continue;`. Leave `bloodEligible` and the `ambiguousPh` path untouched. First confirm with a one-line trace that a lone-pH sheet has `onUrinePage` false.
- [X] T021 [US3] Same file: handle `key === "bloodph"` **before** mapping, with the same gate (`!onUrinePage && !onStripPage` and value inside `BLOOD_PH_MIN..BLOOD_PH_MAX`, else `unmapped`), then map to `PH` (a bare `NAME_MAP` entry would skip the gate, N25). Add `NAME_MAP` entries `totalco2`, `tco2` → `HCO3` and `pco2venous`, `venouspco2` → `PCO2` beside the existing lines `:397` and `:401`.
- [X] T022 [P] [US3] In `khanesh-server/rules/patterns_biochem.js` `severeAcidosisSay` (`:3458-3476`), before the final `return`, add: when there is neither a graded `HCO3` nor a graded `PCO2`, return the contract pH-only string. Other branches unchanged.
- [X] T023 [US3] `npm test`, then run explicitly P107e-L3, P107h-19, P107i-19, P107j-19 (`review1013.test.js`) and the two U1 pH tests (`engine.test.js:350-370`): they pass no printed range and must be green unchanged. Run `snapshots/probe_ch36_server.mjs` (command in `quickstart.md` §2): the lone pH sheet must not say «منفی‌اند» and `has_critical` must be true.

**Checkpoint**: Phase A behaviour complete.

## Phase 5: Close and commit Phase A

- [X] T024 Regression diffs in `specs/028-acid-base-ch36/snapshots/`: `node probe_gas2.mjs > matrix_ch36.txt && diff matrix_after.txt matrix_ch36.txt` (expect no difference: all 160 rows carry bicarbonate and no ketone, so neither Phase A change can reach them); diff `ch36_before.txt` against a fresh `ch36_after.txt`, including `hidden=` lists and `unexplained_abnormal` lines (research R3); every difference must appear in `quickstart.md` §1. Rule ids must equal `rules_before.txt`.
- [X] T025 Composed voices: run the changed panels with age 7, age 10 days and `conditions: ["hospitalized"]`; save the full reports (headline, must_say, action, warnings) to `snapshots/voices_composed.txt` and read them. Fix any sentence that is cut, addresses the parent as the patient, or loses a red flag.
- [X] T026 Update `MEDICAL_RULES.md` P173 with the implemented behaviour and measured urgency changes; in the `CLAUDE.md` Lab Notebook add these as repeats under the existing entries with «commit: this change», not as new entries (constitution): N30 (readers of the ketone row disagreed and any number counted as positive), N2 (the short name «BHB» reached no ketoacidosis reader), N25 (a lone pH with a blood range was filed as urine pH and read «منفی»). Run `npm test`, then commit code, tests, snapshots and both records in one commit.

## Phase 6: User Story 4, high anion gap causes weighed against the sheet (P2)

**Independent test**: one panel per measured cause (normal, high, absent).

- [ ] T027 [US4] Add `S28-U4` to `khanesh-server/rules/engine.test.js` (Na 140, Cl 100, HCO3 16): with glucose 90, creatinine 0.9, lactate 1.0 the `high_anion_gap` text contains the three «نیست» sentences and «علت‌های کمتر شایع»; with each cause high it contains that cause's support sentence and value; with none measured it lists them as «روی این برگه نیست» and never «در محدوده»; urgency unchanged; with pH 7.50 no «تجمع اسید» claim. Confirm failure on the base tree.
- [ ] T028 [US4] In `khanesh-server/rules/patterns_biochem.js`: add a helper outside the rule's `build` that returns the contract US4 sentences from graded glucose, creatinine and lactate (ungraded printed rows via `ungradedFa`); replace the fixed cause sentence in `high_anion_gap` (`:524-527`) with it; omit the acidity sentence when `bloodNotAcid(e)` and pH is graded high; set `rescue_ignores` for keys the helper quotes and compare which hidden cards return on the probe panels.
- [ ] T029 [US4] `npm test`, composed voices for the new panels, P173 note, commit.

## Phase 7: User Story 5, abnormal chloride has an explanation (P2)

**Independent test**: high and low chloride, alone, with partners, beside an emergency.

- [X] T030 [US5] Add `S28-U5` to `khanesh-server/rules/engine.test.js`: CL 115 alone and CL 88 alone ⇒ one `chloride_abnormal_alone`, no `unmatched_abnormal`, text quotes the value; with sodium and HCO3 normal the partner clause quotes them, absent ones are «روی این برگه نیست»; beside `normal_ag_acidosis` (CL high) and `metabolic_alkalosis` (CL low) no second chloride finding and the owner text quotes the chloride number; no key `CL` in `unexplained_abnormal`; `healthScore(e, p).value` is a number and equals the base tree's value on each panel (N57). Confirm failure on the base tree.
- [X] T031 [US5] In `khanesh-server/rules/patterns_p73_gaps.js`: add rule `chloride_abnormal_alone` to `RULES_P73_GAPS` with contract strings, urgency `netUrgency(e, cl)` (N29), action `ACT[urgency]`, `explains: ["CL"]`; it stands down only when `normal_ag_acidosis` fires with chloride high or `metabolic_alkalosis` fires with chloride low (owners that quote it, N52). In `khanesh-server/rules/patterns_biochem.js` add the printed chloride value in parentheses wherever `metabolic_alkalosis` says chloride is low (both `causeTxt` variants at `:819-822` and the `low` list at `:827`); no other wording changes.
- [X] T032 [US5] Add `chloride_abnormal_alone` to the `electrolyte` list in `khanesh-server/rules/groups.js` (`:89`), else GR1 fails; `npm test` (add a `pro_text.js` entry only if a guard demands it); rule-id diff shows exactly this addition; P173 note; commit.

## Phase 8: User Story 6, a second disturbance without a formula (P3, scenario 3 only)

**Independent test**: all three values pushing one way, against controls with one missing or opposite.

- [ ] T033 [US6] In `specs/028-acid-base-ch36/contracts/findings.md` add two strings under a new «`acid_base_reading`: both» heading: «pHِ خون {ph} غیرطبیعی است و بی‌کربنات {hco3} و فشارِ دی‌اکسیدِ کربن {pco2} هر دو در جهتی تغییر کرده‌اند که آن را توضیح می‌دهد.» and «پس احتمالاً هم یک علتِ تنفسی و هم یک علتِ غیرتنفسی (متابولیک) در کار است.». Then reword these and the US7 lines so that the PCO2 number appears only through the existing `pco2QuoteFa` sentence, which opens the finding (write `{pco2Quote}` there and drop `{pco2}` elsewhere): `applyGasOwner` recognises that exact sentence. Run `voices.mjs`.
- [ ] T034 [US6] Add `S28-U6` to `khanesh-server/rules/engine.test.js` with printed ranges: pH 7.52 / PCO2 30 / HCO3 34 ⇒ `acid_base_reading` with label `both_alk`; pH 7.30 / PCO2 55 / HCO3 20 ⇒ `both_acid` unless `severe_acidosis` fires; any value missing, pH in range, or opposite directions ⇒ no finding; `overall_urgency` and `healthScore(e, p).value` (assert it is a number) identical to the base tree on every panel; no compensation wording; no second PCO2 sentence from `blood_gas_printed_only`. Confirm failure on the base tree.
- [ ] T035 [US6] Add `acidBaseReading(e)` to `khanesh-server/rules/patterns_utils.js` returning `both_acid|both_alk|none` from graded `PH`, `PCO2`, `HCO3` directions (acid: pH low, PCO2 high, HCO3 low; alkaline: the reverse), `none` when `severe_acidosis` already names it. Add rule `acid_base_reading` to `khanesh-server/rules/patterns_biochem.js` (`RULES_BIOCHEM`), urgency `routine`, `keep_under_blocker: true`, `explains` the three keys, contract strings plus the sample-type sentence; put `pco2QuoteFa(p)` verbatim in `must_say`; add the id to `groups.js` `electrolyte` and to `ACID_BASE_OWNERS` in `khanesh-server/rules/patterns.js` (`:539`), so PCO2 is not quoted twice (FR-009); `npm test`, rule-id diff, P173 note, commit.

## Phase 9: User Story 7, a respiratory primary change is named (P3)

**Independent test**: each pH direction with PCO2, and pregnancy.

- [ ] T036 [US7] Add `S28-U7` to `khanesh-server/rules/engine.test.js`: pH 7.30 / PCO2 60 / HCO3 26 ⇒ label `resp_acid`; pH 7.52 / PCO2 28 / HCO3 23 ⇒ `resp_alk`, with the pregnancy sentence only for a pregnant patient; `blood_ph_abnormal` on those panels no longer contains «تا معلوم شود علت تنفسی است یا متابولیک», and still does without PCO2; urgency, action and `healthScore(e, p).value` (a number) unchanged; `severe_acidosis` panels get no second respiratory finding. Confirm failure on the base tree.
- [ ] T037 [US7] Extend `acidBaseReading` in `khanesh-server/rules/patterns_utils.js` with `resp_acid` (pH low, PCO2 high, HCO3 not low) and `resp_alk` (pH high, PCO2 low, HCO3 not high); add the contract US7 strings to the rule in `patterns_biochem.js`; in `patterns_p73_gaps.js` (`:700`) drop the «تا معلوم شود…» clause only when the reading is not `none`; `npm test`, composed voices, P173 note, commit.

## Phase 10: User Story 8, false low sodium by osmolality (P4, scenario 2 only)

**Independent test**: Na 128 with osmolality 288, and near misses.

- [ ] T038 [US8] Add `S28-U8` to `khanesh-server/rules/engine.test.js`: Na 128 + OSM 288 ⇒ the contract false-low-sodium caveat on `sodium_critical`, and its text has neither «نسبت آب به نمک» nor «آبِ بدن نسبت به نمک»; none of this for Na 118, OSM 268, OSM absent, FBS 400, a high urea, or when the TG/protein caveat already applies (one caveat only); urgency unchanged. Confirm failure on the base tree.
- [ ] T039 [US8] In `khanesh-server/rules/preanalytical.js` add caveat `pseudohyponatremia_osmolality` (attach `sodium_critical`; sodium low and > 120, no glucose correction, `OSM` graded and not abnormal, no high glucose, no high `UREA` or `UREA_N` because urea raises measured osmolality without protecting against true low sodium, TG/protein caveat not matching; record the urea gate in P173 as a reviewer question) with the contract string; export its predicate and use it in `khanesh-server/rules/patterns_biochem.js` `sodium_critical` (`:1025-1035`) to withhold the two water-excess sentences; `npm test`, composed voices, P173 note, commit.

## Phase 11: Polish

- [ ] T040 Run `quickstart.md` end to end on the final tree; update the «Status» line of `specs/028-acid-base-ch36/spec.md` with what is implemented and what waits.
- [ ] T041 Independent review of the whole diff against `b1c0b8f` (medical and code) before any deployment is proposed; list findings in `specs/028-acid-base-ch36/review.md`.

## Blocked: reviewer (no task IDs on purpose)

No number below enters code until it is approved in P173.

- US6 scenarios 1–2: Winters band (1.5 × HCO3 + 8 ± 2), PCO2 cap 55; needs the PCO2 unit carried to the engine and a venous flag (FR-004).
- US8 scenario 1: white-count level for false low potassium. Scenario 3: ionised-calcium caveat above pH 7.55.
- US9: urine chloride, osmolality and sodium cut-offs, urine potassium cut-off, new urine keys.
- US3 scenarios 4–6: venous pH, ionised calcium, salicylate level.
- From Phase A: D1; bicarbonate gap without high glucose (printed range against 18); urine ketone concentrations.

## Dependencies

- T001–T004 → everything.
- US2 (T005–T016) and US3 (T017–T023) are independent in behaviour but share `engine.test.js` and `patterns_biochem.js`: do them in order.
- T024–T026 need both. Phase A ends there.
- US4, US5 need Phase A. US6 before US7 (shared classifier). US8 is independent of US4–US7.

## Parallel opportunities

Few: almost every story edits `engine.test.js`. Marked [P]: T015 (`patterns_p73_gaps.js`, after T010) and T022 (`patterns_biochem.js`, only if US2 edits to that file are finished).

## Implementation strategy

**MVP = Phase A** (T001–T026): the two deployed wrong outputs, one commit, then review before deployment. Phase B stories follow one at a time, each with its own test and commit.
