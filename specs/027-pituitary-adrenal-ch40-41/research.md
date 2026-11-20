# Research: Pituitary and Adrenal Cortex (Tietz ch. 40–41)

Measured on `HEAD` `64425e6`. Probe output: [snapshots/before.txt](snapshots/before.txt), [snapshots/before_visible.txt](snapshots/before_visible.txt).

## Source rule for every number

The extraction is secondary. No number from it is cited in `sources:` or `guidelines.js` (N39/N46). A number used in code either:
- (a) already exists in the engine (`DHEAS_VERY_HIGH_UGDL`, `ACTH_LOW_PGML`/`ACTH_HIGH_PGML`, `isNeonate`), or
- (b) is a named constant with a `P165` comment, listed in `MEDICAL_RULES.md` as unverified.

Phase-0 task R0 below decides whether any (b) number can be upgraded to a citation.

**R0 — open a primary source this session.** Before US2/US4 code, the `research` agent opens these and quotes the sentence:
- the Endocrine Society 2016 primary-aldosteronism guideline (open access) for the ARR cut-off and the PRA unit factor;
- an open SIADH source for the urine-osmolality > 100 and urine-sodium > 20–30 criteria.

If a quote is found, it is cited in `guidelines.js`. Otherwise the constant stays P165-unverified.

## D1 — Newborn 17-OHP (US1, G1)

- **Cause.** `adapter.js` (~3273) gives every `REPRO_HORMONE_KEYS` row under 16 the reason `pediatric`. `reproductive_hormone_context` then prepends `PREPUBERTAL_SENTENCE` when age < 10. `neonatalVoice` (`neonatal.js`) strips the adult-addressed sentences and leaves the reassuring fragment «اگر فرزندتان هنوز واردِ مرحلهٔ بلوغ نشده، این اعداد انتظارِ طبیعیِ همین سن است.»
- **Decision.** In the adapter, `OHP17` under 16 gets its own reason: `neonatal_screen` when `isNeonate(age)`, otherwise `adrenal_child`. It never gets `pediatric`. A new rule `ohp17_child_context` in `patterns_endocrine_pituitary.js` (the adrenal owner) reads both reasons.
  - **Newborn branch:** urgency `soon`. The text points to the programme's own cut-off, which depends on birth weight and sampling age, names the salt-wasting warning signs, and suggests sodium and potassium.
  - **Child branch:** `routine`. One line saying 17-OHP is an adrenal marker read by the paediatrician against an age-specific range, with no reassurance.
- **Integer age 0.** `isNeonate(0)` is `true` (probed: true up to 27 days, false from 28). Intake sends whole years, so 0 can be any infant under one year. At age exactly `0` the newborn text gets a conditional lead («اگر این نمونه در روزهای اولِ تولد گرفته شده…»). A fractional age under 28 days gets the plain text.
- **G1b, the wider defect.** `PREPUBERTAL_SENTENCE` is attached whenever any `pediatric` row exists under age 10, whatever the value (R1: DHEA-S 1200 at 7 y; R2: testosterone 300 ng/dL at 5 y). It was written for a *low* flag from an adult printed range (Z06).
  - **Decision (FR-006a):** attach it only when at least one paediatric row is below its printed range, and name exactly those rows. Other rows keep their context line without the reassurance.
  - **Lock:** Z06 (LH 0.10 against «0.7 - 7.4») stays green.
  - **Register:** recorded in P165 as an amendment to P119 for the reviewer.
- **Line diff.** The context line's `names.join` loses the OHP17 entry; nothing else changes. The test asserts this exact text diff, not byte identity.
- **Alternatives rejected.**
  - A neonatal cut-off: the extraction has none ("several hundred × ULN"). That is a P165 question.
  - `emergency`: N26 says no.

## D2 — Aldosterone / renin / ARR (US2, G2)

- **Keys.**
  - `ALDO`.
  - `RENIN_PRA` (activity: ng/mL/h, µg/L/h).
  - `RENIN_DRC` (concentration: mU/L, µIU/mL, pg/mL). This one is quote-only.
  - `ARR_PRINTED` (a lab-printed ratio). Also quote-only.
- **Bare «Renin».** With an activity unit it maps to `RENIN_PRA`, with a concentration unit to `RENIN_DRC`, and with no unit it is not graded (N3/N25). The disambiguation runs on the printed unit and `t.name`, not on the normalised key (N60).
- **Grading.** No `refs.js` range: both analytes depend on kit and posture. `ALDO` and `RENIN_PRA` join `PRINTED_FIRST_BOTH_KEYS` (the INSULIN shape), so a printed range decides both edges. Without one, the row goes to `noRef`.
- **Ratio.** It goes into `e.indices.arr` only when both rows carry a convertible printed unit:
  - Aldosterone: ng/dL ×1; pg/mL ÷10; pmol/L ÷27.7.
  - PRA: ng/mL/h and µg/L/h ×1; pmol/L/min ÷12.8.
  - The pmol factors are used only if R0 confirms them. Otherwise only ng/dL, pg/mL, ng/mL/h and µg/L/h are accepted.
- **Classifier.** `arrAxis(e)` returns one label: `positive` (ARR ≥ 23.6), `negative`, `secondary` (ARR low and renin high by its printed range), `unreadable` or `absent`. One rule, `aldosterone_renin_result`, speaks per label (CLAUDE.md "one classifier").
- **Potassium clause.** Three states, as a helper outside `build` (N56 `RULE_READS`):
  - K < 3.0 ⇒ "a low potassium can push the ratio falsely low".
  - Normal K.
  - K absent ⇒ "potassium should be checked with this test".
- **Aldosterone floor.** Not implemented as a number. When the label is `positive` and aldosterone is not above its printed range, a sentence says a very low renin alone can raise the ratio. P165 asks the reviewer for a floor.
- **Lone row** (label `absent`, but `ALDO` or `RENIN_PRA` is graded against its printed range, as in probe A6): the same rule quotes the row in each direction and says the ratio needs the partner test, at `routine`. Without this branch a graded lone row is `unmatched_abnormal` (N1).
- **Urgency.** `this_week` for `positive`, `routine` otherwise. It never raises `has_critical`.

## D3 — GH and IGF-1 (US3, G3)

- **Keys.** `GH` and `IGF1`, with spellings including «Somatomedin C» and «سوماتومدین».
- **`GH` is never graded.** A random value has no meaning (extraction trap). It is stored as quote-only with reason `context`.
- **`IGF1`** is printed-range-first with both edges, at every age. With no printed range it goes to `noRef`. There is no adult fallback, so a child never gets an adult number (N53).
- **Rule.** `gh_igf1_result`:
  - IGF-1 high ⇒ acromegaly possible; suggest a glucose-suppression test and a pituitary review.
  - IGF-1 low ⇒ several causes (GH deficiency, malnutrition, liver disease, hypothyroidism). Each cause the panel can speak to is marked supported / argued against / not measured (N21).
  - IGF-1 normal ⇒ no claim, plus the adult-GHD caveat only when a GH row is present.
  - GH alone ⇒ one line saying a single GH cannot be interpreted.

## D4 — Urine osmolality / urine sodium (US4, G4, G7)

- **Keys.** `U_OSM` and `U_NA`, spot urine only. They map only from urine identity:
  - a name with a urine marker («Urine Osmolality», «Osmolality (Urine)», «Urine Na»), or
  - a urine-page kind (N25/N56).
  - 24 h sodium in mEq/d stays in the P87 specimen channel. «Osmolality» without a specimen stays as it is today.
- **No range.** Both depend on intake.
- **Classifier.** `waterAxis(e)` returns:
  - `osmotic`: a graded glucose ≥ 180 mg/dL (`GLU_OSMOTIC_MIN`, P165; an approximate renal threshold) or a positive urine glucose. Checked first. Not "any high glucose": FBS 105 would otherwise block DI and make a false claim.
  - `adrenal_first`: the SIADH criteria are met but `CORTISOL_AM` is graded low. The text says the low cortisol on the sheet can itself cause this pattern. It never offers SIADH as the leading explanation beside `adrenal_insufficiency_likely` (probe R6).
  - `di_possible`: U_OSM < 300 and (OSM > 300 or Na high).
  - `siadh_possible`: OSM < 280 and U_NA ≥ 20 and (U_OSM > 100 or U_OSM absent, said conditionally).
  - `none`.
  - The upper 40 of "U_NA 20–40" is not used: it is not a ceiling for SIADH. This is a P165 note.
  - **Exclusion clauses for `siadh_possible`** (N21). Cortisol and TSH each have three states: on the sheet and normal (supports SIADH), on the sheet and abnormal (argues against it, or `adrenal_first` for low cortisol), and absent (must be checked). Both are helpers outside `build`.
- **Rule.** `water_balance_pattern` has `keep_under_blocker`, because it explains a hyponatraemia emergency (N59). It never sets urgency above `this_week`, and `sodium_critical` and the hyponatraemia/hypernatraemia rules are untouched. With label `none`, the urine rows go to `noRef`.
- **G7** (OSM listed twice under the Na 118 blocker). This is a rescue-path bug, pre-existing. Investigate during US4:
  - if the cause is the hidden-finding rescue reading `must_say` instead of `brief`, fix it with a test that is red on `HEAD`;
  - otherwise record it in P165 and leave it.

## D5 — DHEA-S in men / unknown sex (US5, G5)

- **Rule.** Export `DHEAS_VERY_HIGH_UGDL` and `dheasUgDl` from `patterns_reproductive.js`. Add rule `dheas_very_high_nonfemale` (sex `M` or unknown, value > 700): adrenal source possible; imaging is the doctor's decision.
  - It is placed in `patterns_reproductive.js`, next to its sister rule, so the threshold has one home.
  - **Unknown sex.** The adapter gives `DHEAS` the reason `sex_unknown`, not `no_range` (probe R5), so `noRangeEntry` misses it. The rule reads `e.ungraded.DHEAS` for both reasons. When it fires, `reproductive_hormone_context` drops DHEA-S from its line, so one number has one owner (the engine.test 6880 shape). A verdict with unknown sex is allowed only because 700 µg/dL is above both sexes' upper limits (N50).
- **Unchanged.** Low DHEA-S and adult 17-OHP stay in `noRef`.

## D6 — ACTH beside a single screen (US6, G6)

`cushing_screen_positive` adds one sentence quoting ACTH through `shownWith(e, "ACTH", …)` and `explains: ["ACTH"]`. It claims no side. ACTH absent ⇒ no change.

## D7 — Score, groups, names

- **`FA_NAMES`** for every new key.
- **`RULE_GROUP`** for four new rules:
  - `ohp17_child_context`, `aldosterone_renin_result` and `gh_igf1_result` go under `hormones`;
  - `water_balance_pattern` goes under `biochem`;
  - `dheas_very_high_nonfemale` goes with `female_androgen_excess`'s group.
- **`SUGGEST_TESTS`** rows for every suggested test.
- **Score.** Run `healthScore` on a clean sheet with and without each new normal row. Add an exemption in `score.js` only if the probe drops.

## Rejected scope

Dynamic tests, copeptin, macroprolactin, and changes to the existing ACTH or DHEA-S thresholds (see spec). Adding the «Cortisol after 1mg DST» spelling (N56: no real sheet).
