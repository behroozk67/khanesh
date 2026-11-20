# Tasks: Pituitary and Adrenal Cortex (Tietz ch. 40–41): gaps only

**Input**: [spec.md](spec.md) · [plan.md](plan.md) · [research.md](research.md) · [data-model.md](data-model.md) · [contracts/findings.md](contracts/findings.md) · [quickstart.md](quickstart.md)

**Tests**: Required. SC-005 and N10 say every new behaviour needs a regression test that fails on `HEAD` `031437c` (code identical to `64425e6`). All tests go in `khanesh-server/rules/p165.test.js` with Persian comments, in the shape of `p144.test.js` / `p161.test.js`.

**Paths**: relative to the repo root. Commands run from `khanesh-server/`.

**Persian text**: use Write, Edit or a Bash heredoc only. Never PowerShell `Get-Content`/`Set-Content` (N15). Strings come verbatim from `contracts/findings.md`. Do not rewrite them in code.

**Gate**: T003 needs the user's sign-off on the contract strings and on the P119 amendment (FR-006a). Until then, only Phases 1–2 and the red tests may proceed.

## Phase 1: Setup

- [X] T001 Measure the baseline. On a `git archive HEAD khanesh-server` tree with `node_modules` junctioned in (`mklink /J`), run `npm test`. Record pass/fail/total in `specs/027-pituitary-adrenal-ch40-41/quickstart.md` §1 and name every failing test (CLAUDE.md "Baselines").
- [X] T002 Re-run `probe_ch40_41.mjs`, `probe_visible.mjs` and `probe_review.mjs` from `khanesh-server/` on the clean tree. Diff each output against `specs/027-pituitary-adrenal-ch40-41/snapshots/before*.txt`; every diff must be empty. `ids_before.txt` already exists (292 ids). Regenerate it and confirm it is identical.
- [X] T003 Get the user's decision on:
  - (a) the contract strings C1–C7 in `specs/027-pituitary-adrenal-ch40-41/contracts/findings.md`;
  - (b) FR-006a (gate the P119 pre-puberty sentence on rows below their printed range);
  - (c) `GLU_OSMOTIC_MIN = 180`.
  Record the answers at the top of `contracts/findings.md`.

## Phase 2: Foundational (blocking)

- [X] T004 Create `khanesh-server/rules/p165.test.js` with three helpers and no assertions yet:
  - `run(tests, patient)`, which calls `runEngine` then `runPatterns` (copy it from `p144.test.js`);
  - `find(res, pattern)`;
  - `r(name, value, unit, reference)`.
- [X] T005 Allocate P165 in `MEDICAL_RULES.md`. Add a stub heading after P164: «### P165 — هیپوفیز و قشرِ آدرنال (Tietz فصل‌های ۴۰–۴۱، specs/027): فقط شکاف‌ها (۲۰۲۶-۱۱-۲۰) — در حالِ پیاده‌سازی». Re-grep that P165 is still free (N37).
- [X] T006 [P] Run the `research` agent (R0 in research.md) and save its report to `specs/027-pituitary-adrenal-ch40-41/research_r0.md`. Ask for:
  - (1) quoted sentences from the Endocrine Society 2016 primary-aldosteronism guideline for the ARR cut-off and the conversions pmol/L→ng/dL (aldosterone) and pmol/L/min→ng/mL/h (PRA);
  - (2) an open source quoting the SIADH urine-osmolality and urine-sodium criteria;
  - (3) real Iranian lab-sheet spellings and units for aldosterone, renin (activity and direct), ARR, GH, IGF-1, urine osmolality and spot urine sodium (N56).
  Outcomes: a factor without a quote is not implemented. A cut-off without a quote stays a P165-unverified constant.

**Checkpoint**: the harness exists and P165 is allocated. Each story phase is: tests → red on `HEAD` → implement → green.

## Phase 3: User Story 1, newborn 17-OHP and the pre-puberty reassurance (P1) 🎯 MVP

**Goal**: no newborn or child gets «انتظارِ طبیعیِ همین سن» for 17-OHP, or for a hormone at or above its printed range. Newborn 17-OHP gets C1.

**Independent test**: probes O1, R1–R4 and Z06 (`snapshots/before_review.txt`, `review1028.test.js` Z06).

### Tests

- [X] T007 [US1] In `khanesh-server/rules/p165.test.js`, add tests N1a–N1h:
  - **N1a** — 17-OHP 80 ng/mL, age 4/365, M. Expect:
    - finding `ohp17_child_context`, urgency `soon`;
    - text contains «مرکزِ غربالگری» and «80»;
    - no finding's text contains «انتظارِ طبیعیِ همین سن»;
    - no `reproductive_hormone_context` mentions 17-OHP.
  - **N1b** — same panel at integer age 0. Text starts with «اگر این نمونه در روزهای اولِ تولد گرفته شده».
  - **N1c** — age 27/365 ⇒ newborn branch; 28/365 and 29/365 ⇒ child branch (C2), urgency `routine`.
  - **N1d** — newborn 17-OHP 80 + testosterone 50 ng/dL. `reproductive_hormone_context` still lists testosterone. Its must_say equals the `HEAD` must_say for testosterone alone on the same patient: compute both in the test and compare.
  - **N1e** — 7 y F, DHEA-S 1200 µg/dL. No text contains «هنوز بلوغ شروع نشده».
  - **N1f** — 5 y M, testosterone 300 ng/dL, no printed range. No reassurance.
  - **N1g** — 8 y M, 17-OHP 3 ng/mL. C2 text; no reassurance.
  - **N1h** — newborn 17-OHP 80 + K 7.0 mmol/L. Overall urgency is `emergency` from potassium. The final action in `buildEngineRecommendations` is the potassium action, not a sentence from C1 (N20). Import as `api-contract.test.js` does.
- [X] T008 [US1] Run `node --test rules/p165.test.js` against the `git archive HEAD` tree. N1a–N1h must be red; record which assertion fails for each in the commit message draft. `review1028.test.js` Z06 must be green on both trees.

### Implementation

- [X] T009 [US1] In `khanesh-server/rules/adapter.js`, in the `REPRO_HORMONE_KEYS` reason block (~line 3273), `OHP17` with age < 16 gets reason `neonatal_screen` when `isNeonate(age)` and `adrenal_child` otherwise; it never gets `pediatric`. Import `isNeonate` from `./refs.js` if it is not imported already.
- [X] T010 [US1] In `khanesh-server/rules/patterns_endocrine_pituitary.js`, add rule `ohp17_child_context`, which reads `e.ungraded.OHP17` with reason `neonatal_screen` / `adrenal_child`.
  - Newborn: C1 at `soon`, with the age-0 conditional lead (`e.age === 0`).
  - Child: C2 at `routine`.
  - `action` must be a non-emergency sentence, for example «این نتیجه را بدونِ تأخیر به پزشکِ نوزاد نشان دهید.»
  - `explains: ["OHP17"]`, `suggest: ["سدیم", "پتاسیم"]` (only when not already on the sheet, N8).
  - Confirm `RULES_PITUITARY` (or the file's export) is already spread into `RULES` in `patterns.js`.
- [X] T011 [US1] In `khanesh-server/rules/patterns_reproductive.js`:
  - `CONTEXT_REASONS` does not need the two new reasons. Confirm `reproductive_hormone_context` ignores them.
  - Gate `prepubertalAdd` (~line 580) so it is attached only when at least one `pediatric` row is below its printed range, and append C1b's «(این توضیح دربارهٔ {rows} است.)».
  - "Below its printed range" is read from `e.printedRefs`/the adapter's printed-range channel. Find the field the adapter already carries for no-range rows (grep `printed_range` / `printedRefsAll` in `adapter.js`). If no such channel exists for `pediatric` rows, add `printed_low: true` to the ungraded entry in `adapter.js` when value < printed lower edge. Do not re-parse the range in the rule.
- [X] T012 [US1] Add `ohp17_child_context` to `RULE_GROUP` in `khanesh-server/rules/groups.js` (hormones group) and to the `adrenal` row of `SUGGEST_TESTS` in `khanesh-server/rules/patterns.js`. Add `SUGGEST_TESTS` rows for «سدیم» and «پتاسیم» if they are absent.
- [X] T013 [US1] Run `node --test rules/p165.test.js rules/review1028.test.js rules/engine.test.js`. N1a–N1h and Z06 green. Then run `npm test`. Any newly red test is a finding, not something to re-baseline (N23); quote it.

**Checkpoint**: US1 alone is shippable. Commit it separately if later stories stall (with P165 §US1 in the same commit, N37).

## Phase 4: User Story 2, aldosterone / renin / ARR (P1)

**Goal**: probes A1–A6 give the C3 texts. A sheet with only aldosterone and renin no longer gets the canned normal result.

**Independent test**: A1–A6, ARR edges in each accepted unit, K low / normal / absent.

### Tests

- [X] T014 [US2] In `khanesh-server/rules/p165.test.js`, add tests A2a–A2j:
  - **A2a** — Aldosterone 20 ng/dL + PRA 0.5 ng/mL/h + K 4.2. `aldosterone_renin_result` `this_week`; positive text; quotes «20», «0.5», «40»; says «محاسبه‌شده».
  - **A2b** — same with K 2.8. K-low tail present; `hypokalemia` finding unchanged against `HEAD` (compare must_say).
  - **A2c** — K absent ⇒ K-absent tail.
  - **A2d** — aldosterone 200 pg/mL ⇒ same verdict as A2a (÷10).
  - **A2e** — ARR edges 23.5 / 23.6 / 23.7: negative / positive / positive, via aldosterone 23.5 / 23.6 / 23.7 ng/dL and PRA 1.0.
  - **A2f** — aldosterone 550 pmol/L + direct renin 5 mU/L ⇒ `unreadable`, no `e.indices.arr`, urgency ≤ `routine`.
  - **A2g** — a lone printed «Aldosterone/Renin Ratio» 35 ⇒ quoted, not graded, no `this_week`.
  - **A2h** — lone aldosterone 40 against «3-16» ⇒ lone-row branch; `unmatched_abnormal` absent; same for aldosterone 1 against «3-16».
  - **A2i** — PRA 5 against «0.5-3.3» with aldosterone 6 ⇒ `secondary` text.
  - **A2j** — `healthScore` on a clean CBC+chemistry panel equals the same panel plus aldosterone 10 («3-16») and PRA 1.5 («0.5-3.3»).
  - If R0 confirmed the pmol factors, add aldosterone 554 pmol/L ≈ 20 ng/dL; otherwise assert it is `unreadable`.
- [X] T015 [US2] Run A2a–A2j on the `HEAD` archive: all red (rows unmapped) except A2j, which may be green on both. Record the result.

### Implementation

- [X] T016 [US2] In `khanesh-server/rules/adapter.js`:
  - **`NAME_MAP`:** add the T006 spellings for `ALDO`, `RENIN_PRA`, `RENIN_DRC`, `ARR_PRINTED` and the seed list in data-model.md.
  - **Bare «Renin»:** route it by printed unit. An activity unit (`ng/mL/h`, `ng/ml/hr`, `µg/L/h`, `pmol/L/min`) goes to `RENIN_PRA`; a concentration unit (`mU/L`, `µIU/mL`, `pg/mL`) goes to `RENIN_DRC`; no unit means not graded. Decide on `t.name` plus unit, not the normalised key (N60).
  - **`PRINTED_FIRST_BOTH_KEYS`:** add `ALDO` and `RENIN_PRA`.
  - **Quote-only:** `RENIN_DRC` and `ARR_PRINTED` go to `ungraded` with reason `context`.
- [X] T017 [US2] In `khanesh-server/rules/units.js`, add the conversions aldosterone pg/mL → ng/dL (÷10) and, only if T006 quoted them, pmol/L → ng/dL (÷27.7) and PRA pmol/L/min → ng/mL/h (÷12.8). Each conversion produces a `unitConversions` row (the existing pattern).
- [X] T018 [US2] In `khanesh-server/rules/adapter.js`, compute `indices.arr = { value, aldo_ngdl, pra }` only when `ALDO` and `RENIN_PRA` both have a converted or native unit and no `valueConflicts` entry. Round to 1 decimal.
- [X] T019 [US2] In `khanesh-server/rules/patterns_endocrine_pituitary.js`:
  - Add `arrAxis(e)` (labels from data-model.md) and the `kState(e)` helper outside `build` (N56). Define the constants `ARR_SCREEN_POSITIVE = 23.6` and `ARR_K_LOW = 3.0`, each with a `// P165` comment.
  - Add rule `aldosterone_renin_result` with one branch per label plus the lone-row branch.
  - Strings: C3 verbatim. Quote values with `shownWith`. `explains` lists every key it quotes.
- [X] T020 [US2] `FA_NAMES` in `khanesh-server/rules/names.js`:
  - `ALDO: "آلدوسترون"`
  - `RENIN_PRA: "فعالیتِ رنینِ پلاسما"`
  - `RENIN_DRC: "رنینِ مستقیم"`
  - `ARR_PRINTED: "نسبتِ آلدوسترون به رنین"`

  Also add `RULE_GROUP` (hormones) in `groups.js`, and a `SUGGEST_TESTS` row («آلدوسترون», «فعالیتِ رنین», «پتاسیم») in `patterns.js`.
- [X] T021 [US2] Run `node --test rules/p165.test.js`, then `npm test`. `M32` (FA_NAMES coverage), `GR1` and the metamorphic suite must be green. If A2j fails, add a `score.js` exemption for the new keys (N46) and say so in P165.

## Phase 5: User Story 3, GH and IGF-1 (P2)

**Goal**: IGF-1 is graded only against the printed range; GH is never graded; C4 texts.

**Independent test**: G1–G3 plus edges.

- [X] T022 [US3] Tests G3a–G3f in `khanesh-server/rules/p165.test.js`:
  - **G3a** — IGF-1 600 («100-300») + GH 8 (M 50). `gh_igf1_result` `this_week`, high text and GH-alone line.
  - **G3b** — IGF-1 150 + GH 0.05. No «کمبود» claim, adult-GHD caveat present.
  - **G3c** — IGF-1 80 («100-300»). Low text listing four causes, with N21 states.
  - **G3d** — child 8 y, «Somatomedin C» 40 («88-474»). Graded against the printed range only. Without a range ⇒ `noRef`, no finding; the adult number is never used.
  - **G3e** — GH alone 8 ng/mL. One line, `routine`, not graded.
  - **G3f** — `healthScore` unchanged by a normal IGF-1.

  Run them on the `HEAD` archive: red.
- [X] T023 [US3] `khanesh-server/rules/adapter.js`:
  - `NAME_MAP` for `GH` and `IGF1` (T006 spellings);
  - `IGF1` in `PRINTED_FIRST_BOTH_KEYS`;
  - `GH` → `ungraded` reason `context`.

  Confirm that `getRef` returns nothing for `IGF1` at every age, so there is no adult fallback (N53).
- [X] T024 [US3] `khanesh-server/rules/patterns_endocrine_pituitary.js`: rule `gh_igf1_result` with C4 strings.
  - In the IGF-1-low branch, each cause gets supported / argued against / not measured from the sheet (N21): TSH graded high ⇒ supports hypothyroidism; albumin or INR abnormal ⇒ supports liver disease; absent ⇒ not measured.
  - `FA_NAMES`: `GH: "هورمونِ رشد"`, `IGF1: "IGF-1 (سوماتومدین C)"`.
  - Add `RULE_GROUP` and the `SUGGEST_TESTS` row («آزمونِ مهارِ هورمونِ رشد با قند», «IGF-1»).
- [X] T025 [US3] `node --test rules/p165.test.js`, then `npm test`: green.

## Phase 6: User Story 4, water balance: DI / SIADH / osmotic (P2)

**Goal**: probes D1, D2, S1, S2 and R6 give the C5 labels. No urgency change on any existing sodium finding.

**Independent test**: the `waterAxis` cross panels.

- [X] T026 [US4] Tests W4a–W4j in `khanesh-server/rules/p165.test.js`:
  - **W4a** — D1 ⇒ `di_possible`.
  - **W4b** — D2 (FBS 400) ⇒ `osmotic`, no «دیابتِ بی‌مزه».
  - **W4c** — FBS 105 + Uosm 200 + Posm 310 ⇒ `di_possible`.
  - **W4d** — glucose 179/180/181 ⇒ DI / osmotic / osmotic.
  - **W4e** — S1 ⇒ `siadh_possible` with cortisol-absent and TSH-absent tails.
  - **W4f** — S2 (Na 118). `hyponatremia` stays `emergency` with must_say identical to `HEAD`; `water_balance_pattern` is visible under the blocker (`keep_under_blocker`).
  - **W4g** — R6 (cortisol 2) ⇒ `adrenal_first`, no «SIADH» wording as the leading explanation; `adrenal_insufficiency_likely` identical to `HEAD`.
  - **W4h** — Uosm 299/300/301 and Posm 279/280/281 and 299/300/301 edges.
  - **W4i** — «Osmolality» with no specimen still maps as today (compare to `HEAD`); «Sodium 140 mEq/d» (24 h) does not become `U_NA`.
  - **W4j** — Uosm 400 alone ⇒ `noRef` («تفسیر نشدند»), no finding.

  Run them on the `HEAD` archive: red.
- [X] T027 [US4] `khanesh-server/rules/adapter.js`: `U_OSM`/`U_NA` mapping only from urine identity, meaning a name with a urine marker or a urine page kind (the P149 `X (Urine)` shape, N25/N56). Neither key is graded. Excluded: 24 h units (`/d`, `/24h`) stay in the specimen channel.
- [X] T028 [US4] `khanesh-server/rules/patterns_biochem.js`:
  - Add `waterAxis(e)` and the helpers `cortisolState` and `tshState` outside `build`.
  - Define the constants `GLU_OSMOTIC_MIN`, `UOSM_DILUTE`, `POSM_HIGH`, `POSM_LOW`, `UNA_SIADH_MIN` and `UOSM_SIADH_MIN`, each with `// P165`.
  - Add rule `water_balance_pattern`: C5 strings, `keep_under_blocker: true`, urgency ≤ `this_week`.
  - `FA_NAMES`: `U_OSM: "اسمولالیتهٔ ادرار"`, `U_NA: "سدیمِ ادرار"`.
  - Add `RULE_GROUP` (biochem) and `SUGGEST_TESTS` rows («اسمولالیتهٔ ادرار», «سدیمِ ادرار», «کورتیزولِ صبح», «TSH»).
- [X] T029 [US4] G7: in S2, find why `unexplained_abnormal` lists OSM 250 while `serum_osmolality_abnormal` quotes it. Grep `unexplained_abnormal` and the hidden-finding rescue in `khanesh-server/rules/patterns.js`.
  - If the cause is the rescue reading the wrong field, fix it there and add test W4k, red on `HEAD`.
  - Otherwise write the cause into P165 and leave the code.
- [X] T030 [US4] `node --test rules/p165.test.js`, then `npm test`: green, including the metamorphic suite and the contradiction sweeps `M70`, `M91e`, `M162` and `M307`.

## Phase 7: User Story 5, DHEA-S in a man or with sex unknown (P3)

- [X] T031 [US5] Tests D5a–D5f in `khanesh-server/rules/p165.test.js`:
  - **D5a** — M 50, DHEA-S 1200 µg/dL ⇒ `dheas_very_high_nonfemale` `this_week`, C6.
  - **D5b** — no sex, DHEA-S 1200 ⇒ same finding; `reproductive_hormone_context` absent or not mentioning DHEA-S.
  - **D5c** — F 40, DHEA-S 1200 ⇒ only `female_androgen_excess`, identical to `HEAD`.
  - **D5d** — M 699 / 700 / 701 ⇒ none / none / fires (strict `>`, the same as `female_androgen_excess`).
  - **D5e** — M, DHEA-S 20 ⇒ `noRef`, identical to `HEAD`.
  - **D5f** — adult F, 17-OHP 6 ⇒ identical to `HEAD` (M113 stays green).

  Red on `HEAD`: D5a, D5b, D5d.
- [X] T032 [US5] `khanesh-server/rules/patterns_reproductive.js`:
  - Export `DHEAS_VERY_HIGH_UGDL`.
  - Add rule `dheas_very_high_nonfemale`. It reads `e.ungraded.DHEAS` with reason `no_range` or `sex_unknown`; the unit is checked with `dheasUgDl`. Use the C6 string.
  - In `reproductive_hormone_context`, skip DHEAS when the new rule's predicate holds: one shared predicate function, called by both.
  - Add `RULE_GROUP` (the same group as `female_androgen_excess`) and the `SUGGEST_TESTS` entry.
- [X] T033 [US5] `node --test rules/p165.test.js`, then `npm test`: green; engine.test line 6880 ("دو مالک برای یک عدد") still green.

## Phase 8: User Story 6, ACTH beside a single positive screen (P3)

- [X] T034 [US6] Tests C6a–C6c in `khanesh-server/rules/p165.test.js`:
  - **C6a** — «Cortisol post DST» 8 µg/dL + ACTH 5 pg/mL ⇒ `cushing_screen_positive` contains «ACTH» and «5» and the C7 sentence; ACTH is not in the `unexplainedNoRef` output (import it from `server.js` as `api-contract.test.js` does).
  - **C6b** — the same panel without ACTH ⇒ must_say identical to `HEAD`.
  - **C6c** — C2b (`cushing_likely`) ⇒ identical to `HEAD`.

  Red on `HEAD`: C6a.
- [X] T035 [US6] `khanesh-server/rules/patterns_endocrine_pituitary.js`: in `cushing_screen_positive`, append C7 through `shownWith(e, "ACTH", …)` when `ungradedOf(e, "ACTH")` exists, and add `"ACTH"` to `explains`. Do not touch `acthClause`, `ACTH_LOW_PGML` or `ACTH_HIGH_PGML`.
- [X] T036 [US6] `node --test rules/p165.test.js`, then `npm test`: green.

## Phase 9: Polish & cross-cutting

- [X] T037 From `khanesh-server/`, write `snapshots/after.txt`, `after_visible.txt` and `after_review.txt` with the three probes. Diff each against its `before*.txt`. Only the probes listed in the quickstart table may change. Paste the diff summary into `quickstart.md` §3.
- [X] T038 Write `snapshots/ids_after.txt` and diff it against `ids_before.txt`. Expected: exactly +5 (`ohp17_child_context`, `aldosterone_renin_result`, `gh_igf1_result`, `water_balance_pattern`, `dheas_very_high_nonfemale`), none removed (N16). For one new rule, write the negative control: filter its id out of `RULES` in a scratch script and confirm its p165 test goes red.
- [X] T039 Sweep for raw keys and English in the patient text. Run every p165 panel through `runPatterns` and assert that no `must_say`/`headline`/`action` contains `ALDO|RENIN_|ARR_|IGF1|U_OSM|U_NA|OHP17|DHEAS\b` as raw keys (N8). `M38` covers the language.
- [X] T040 Complete P165 in `MEDICAL_RULES.md`:
  - **For each story:** the finding, the patient impact, and the test ids with their red-on-`HEAD` evidence.
  - **Numeric conflicts:** the four from the spec table.
  - **Open reviewer questions:** the neonatal 17-OHP cut-off, the aldosterone floor, the printed-ARR scale and the osmotic glucose gate.
  - **P119 amendment:** FR-006a.
  - **Every `// P165` constant**, marked verified (with the T006 quote) or unverified.
  - **G7:** the outcome.

  Write it with Edit, never PowerShell.
- [X] T041 Run `npm test` in `khanesh-server/` and quote pass/fail/total against the T001 baseline. No `SKIP_HOOKS`.
- [X] T042 Append a Lab Notebook entry to `CLAUDE.md` if any story's first implementation was corrected by its own probe or by review (N-rule for "the reassurance was value-blind" at minimum, since G1b was a wrong patient-facing output).
- [ ] T043 Commit the code + P165 + tests in one commit (N37). Commit US1 separately earlier if T013 finished first. Then run the `code-reviewer` agent and the `eval-medical-reviewer` agent on the diff. Fix or record every finding before deploy.

## Dependencies

- **Phase 1 → Phase 2 → stories.** T003 (user sign-off) blocks T009 onward. T006 (R0) blocks T016–T019 and T027–T028, the unit factors and spellings. It does not block US1, US5 or US6.
- **US1, US5 and US6** are independent of each other and of R0.
- **US2** before **US4**, because both add helpers named `kState`/`tshState`. Keep each one local to its own file, so there is no ordering beyond avoiding name clashes.
- **US4** uses `CORTISOL_AM` grading, which already exists. It does not depend on US2.
- **Phase 9** runs after every story that is shipped.

## Parallel opportunities

- **T006 (research agent) runs alongside T007/T008** (US1 tests).
- **US5 (T031–T033, `patterns_reproductive.js`) and US6 (T034–T036, `cushing_screen_positive`)** can proceed in parallel with US2/US3. Caveats:
  - US5 shares `patterns_reproductive.js` with US1 T011, so do it after T011.
  - `p165.test.js` is a shared file, so test tasks are sequential edits to it, not [P].

## Implementation strategy

1. **MVP = US1** (T001–T013). It removes the live false reassurance and is committable alone.
2. **Then US2 → US3 → US4**, one commit each or a combined commit, each carrying its P165 subsection.
3. **US5 and US6** are small closers.
4. **Phase 9 before deploy.** Deploy from a clean worktree (memory: deploy server).
