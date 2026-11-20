# Feature Specification: Pituitary and Adrenal Cortex (Tietz chapters 40–41): gaps only

**Feature Branch**: `027-pituitary-adrenal-ch40-41` (spec directory only; no git branch)

**Created**: 2026-11-20

**Status**: Draft

**Input**: A Persian extraction of Tietz chapters 40 («Pituitary Function and Pathophysiology») and 41 («The Adrenal Cortex»), pasted as `پرونده_استخراج_دانش_بالینی_اختلالات_هیپوفیز_و_قشر_آدرنال (1).md`. Conditions set by the user: nothing the engine already has is rebuilt; only real gaps become rules; numeric conflicts with the engine are reviewer decisions, not patches.

## Current Behaviour

Coverage was inventoried with `engine-inventory.mjs` and a grep of `rules/`. Every panel was then probed on `HEAD` `64425e6` (clean tree apart from `.impeccable`, `.tmp-probe/`, `reports/`) through `runEngine` + `runPatterns`. Probes: `snapshots/probe_ch40_41.mjs` → `snapshots/before.txt`; patient-visible side channels (`noRef`, `unmapped`, the normal-result gate) `snapshots/probe_visible.mjs` → `snapshots/before_visible.txt`.

**Source premise.** The extraction is secondary and its quotes are unverified against the raw chapters. Under N39/N46, nothing from it goes into `sources:` or `guidelines.js` as if read, and every number it contributes is a reviewer question recorded under the next free number, **P165** (re-grepped on `64425e6`: `MEDICAL_RULES.md` ends at P164). The extraction's own §7 counts are not reused; each item was classified against the code and the probes.

### Already in the engine: duplicates that get no new rule

- All in `patterns_endocrine_pituitary.js` (P46, Henry chapter 25): `hyperprolactinemia`, `cortisol_untimed`, `adrenal_insufficiency_likely`, `adrenal_insufficiency_indeterminate`, `cortisol_am_high_nonspecific`, `cushing_screen_positive`, `cushing_likely`, `adrenal_discordant`. Also `serum_osmolality_abnormal` (`patterns_biochem.js`).
- **Cushing aetiology by ACTH** (extraction `CUSHING_ETIOLOGY_ACTH`): already inside `cushing_likely` (`acthClause`, lines 83–152) with low / grey / high / absent branches. Probes C1–C3, C2b.
- **DHEA-S very high in a woman** (extraction `ADRENAL_CARCINOMA_DHEAS`): already `female_androgen_excess` (> 700 µg/dL, tumour + imaging text). Probe H1.
- Keys that already exist: `CORTISOL_AM`, `CORTISOL_DST`, `ACTH`, `UFC`, `CORTISOL_SAL`, `PRL`, `OHP17`, `DHEAS`.

### Measured gaps

| # | Gap | Probe | What the patient gets today |
|---|---|---|---|
| G1 | **Newborn 17-OHP is reassured.** | O1 (4 days, 17-OHP 80 ng/mL) | `reproductive_hormone_context`: «اگر فرزندتان هنوز واردِ مرحلهٔ بلوغ نشده، این اعداد انتظارِ طبیعیِ همین سن است.» A possible CAH screen is called normal for the age. Urgency `soon` comes only from the newborn floor. |
| G2 | **Aldosterone, renin, ARR unmapped.** | A1–A6 | Rows go to `unmapped`; with nothing else abnormal the sheet gets the canned normal result plus the unmapped line. |
| G3 | **GH and IGF-1 unmapped.** | G1–G3 | Same as G2. |
| G4 | **Urine osmolality and urine sodium unmapped.** | D1, D2, S1, S2 | Plasma side is read; the urine side that separates DI / SIADH / glucose-driven loss is dropped. |
| G5 | **Adult 17-OHP and male/unknown-sex DHEA-S have no reader.** | O2, O3, H2, H3 | `noRef` line «محدوده مرجع نداریم … تفسیر نشدند» beside the canned normal result. DHEA-S 1200 in a man gets nothing more. |
| G6 | **ACTH beside a single positive screen is not read.** | C1b (DST 8 + ACTH 5) | `cushing_screen_positive` fires; ACTH goes to «تفسیر نشدند». The ACTH clause exists only in `cushing_likely`. |
| G1b | **The pre-puberty reassurance is value-blind for every paediatric hormone.** | R1 (7 y, DHEA-S 1200), R2 (5 y, testosterone 300 ng/dL) — `snapshots/before_review.txt` | Both get «در این سن که هنوز بلوغ شروع نشده، این هورمون‌ها به‌طورِ طبیعی در پایین‌ترین حدِ خود هستند … این اعداد انتظارِ طبیعیِ همین سن است.» An adult-male testosterone or a tumour-range DHEA-S in a young child is called normal for the age. The sentence (P119) was written to explain a *low* flag from an adult range. |
| G7 | **Pre-existing: osmolality listed twice under a blocker.** | S2 (Na 118, OSM 250) | `serum_osmolality_abnormal` quotes 250 and `unexplained_abnormal` lists the same 250 again. Fixed only if the SIADH work touches it (decided in the plan). |

Also observed: «Cortisol after 1mg DST» is unmapped. It is **not** added (N56: a spelling is added only when a real sheet prints it).

### Out of scope (and why)

- **Dynamic tests** (cosyntropin, metyrapone, water deprivation, high-dose dexamethasone, multi-day stimulation): the result row is a cortisol or osmolality with a time and a dose, not a key. `adapter.js` deliberately leaves «ACTH Stimulation Test» unmapped. A bare cortisol from such a test would be graded as a morning cortisol (N25).
- **Copeptin, prolactinoma cut-off**: not in the source text.
- **Macroprolactin**: needs a PEG-precipitation row the engine has no key for.

### Numeric conflicts with the engine: reviewer decisions, not patches

| Item | Engine | Extraction (Tietz) |
|---|---|---|
| Morning cortisol range | 5–23 µg/dL | 7–25 µg/dL |
| 1 mg DST suppression cut-off | < 1.8 µg/dL | ≤ 2 µg/dL (sensitive cut-off < 5) |
| ACTH-dependent Cushing cut-off | > 20 pg/mL (`ACTH_HIGH_PGML`) | > 50 pg/mL |
| DHEA-S tumour signal in a woman | > 700 µg/dL (`DHEAS_VERY_HIGH_UGDL`) | > 1000 µg/dL |

Changing any of these moves every rule reading that key's direction or band (N23). They are recorded under P165 as named reviewer questions; this feature does not change them.

Further reviewer questions the extraction cannot answer (P165): the glucose level that defines osmotic urine loss (proposal: graded glucose ≥ 180 mg/dL or positive urine glucose); a neonatal 17-OHP cut-off (the extraction says only "several hundred times the upper limit"); whether a positive ARR needs a minimum aldosterone (a very low renin inflates the ratio); the scale of a lab-printed ARR row, which depends on the units the lab divided.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A newborn's 17-OHP is never called normal for the age (Priority: P1)

Parents upload a newborn's sheet with a 17-OHP result. Today they are told the number is normal for a child who has not reached puberty (G1). A high newborn 17-OHP is the screen for congenital adrenal hyperplasia, whose salt-wasting crisis appears in the second week of life.

**Why this priority**: The only live false reassurance found by the probe, on a time-critical newborn screen.

**Independent Test**: 17-OHP at ages 0 days, 4 days, 20 days, 0.5 y and 8 y, with low / mid / high values, plus a newborn panel where 17-OHP sits beside another paediatric reproductive hormone (testosterone, LH).

**Acceptance Scenarios**:

1. **Given** a newborn (under 28 days) with any 17-OHP value, **When** analysed, **Then** the pre-puberty reassurance sentence is not attached to 17-OHP, and the text says this number is read against the newborn-screening programme's own cut-off, which depends on birth weight and the baby's age at sampling, and asks the parents to show it to the paediatrician or the screening centre without delay.
2. **Given** that newborn panel, **When** analysed, **Then** urgency is at least `soon` and is not `emergency` from the number alone (N26), and the text names salt-wasting signs (poor feeding, vomiting, drowsiness) as reasons to go urgently.
3. **Given** the same newborn sheet also carrying testosterone or LH, **When** analysed, **Then** the context line loses only the 17-OHP entry; the other hormones' lines are unchanged, and the test asserts that exact diff.
4. **Given** a child of 8 years with a 17-OHP, **When** analysed, **Then** the reassurance sentence does not cover 17-OHP either, because 17-OHP is an adrenal marker and not a puberty hormone.
5. **Given** integer age 0 (intake sends whole years, so this can be any infant under one year; N58), **When** a 17-OHP is analysed, **Then** the newborn text is used in a conditional form («اگر این نمونه در روزهای اولِ تولد گرفته شده…»), never as a claim that the baby is a newborn.
6. **Given** a child under 10 with a paediatric hormone that is within or above its printed range, or has no printed range, **When** analysed, **Then** the pre-puberty reassurance does not cover that row. It covers only rows read below their printed adult range, which is the case it was written for (P119, Z06 stays green).

---

### User Story 2 - Primary aldosteronism screen from aldosterone and renin (Priority: P1)

A patient with hypertension uploads a sheet with aldosterone and renin. Today those rows are unmapped and land in «تفسیر نشدند», so a screen-positive result is invisible.

**Why this priority**: Highest patient value of the five gaps (a common, treatable cause of hypertension) and it needs new keys, so it is the largest correctness surface.

**Independent Test**: Run panels through `runEngine`/`runPatterns`: ARR above, below and exactly at the cut-off, in each printed unit, with potassium low, normal and absent.

**Acceptance Scenarios**:

1. **Given** aldosterone and renin with a printed unit and an ARR at or above 23.6 (ng/dL per ng/mL·h), **When** analysed, **Then** the report says a primary-aldosteronism screen is probably positive, quotes both numbers and the ratio, and names a confirmatory step. It does not diagnose.
2. **Given** the same ARR with potassium below 3.0 mEq/L, **When** analysed, **Then** the text says the ratio may read falsely low until potassium is corrected and does not declare a negative screen.
3. **Given** aldosterone and renin printed in units the engine cannot convert, **When** analysed, **Then** no ratio is computed, the rows are reported as read-but-not-graded, and no urgency is raised (N3).
4. **Given** a low ARR with high renin, **When** analysed, **Then** the text names a secondary pattern and does not reuse the primary text.
5. **Given** a lab-printed ARR row with no aldosterone or renin row, **When** analysed, **Then** it is quoted and not graded, because its scale depends on units the sheet may not show.
6. **Given** a lone aldosterone or renin row graded against its printed range (probe A6, aldosterone 40 against «3-16»), **When** analysed, **Then** a finding quotes it in each direction and says the ratio needs the partner test; `unmatched_abnormal` is absent.

---

### User Story 3 - Growth hormone and IGF-1 (Priority: P2)

A patient's sheet carries GH and IGF-1. A random GH has no diagnostic value; a high IGF-1 supports acromegaly; a normal IGF-1 does not exclude adult GH deficiency.

**Why this priority**: Adds two unmapped analytes with direction-specific traps, but is rarer than US1.

**Independent Test**: Panels with IGF-1 high/normal/low and a random GH value, with and without the partner.

**Acceptance Scenarios**:

1. **Given** a high IGF-1 with a high random GH, **When** analysed, **Then** the report names acromegaly as a possibility, says a random GH alone does not decide it, and suggests a suppression test and pituitary imaging as questions for the doctor.
2. **Given** a normal IGF-1 and a low random GH, **When** analysed, **Then** the report does not say growth-hormone deficiency is excluded, and does not say it is present.
3. **Given** an IGF-1 in a child, **When** analysed, **Then** it is graded only against the range printed on the sheet (both edges) or not graded at all; an adult number is never applied (N53). The engine has no age-banded IGF-1 table.

---

### User Story 4 - Diabetes insipidus and SIADH patterns (Priority: P2)

Dilute urine with a concentrated plasma, or low plasma osmolality with inappropriately high urine sodium, is a recognisable pattern. The engine reads plasma osmolality only.

**Why this priority**: Touches electrolytes already owned by other rules (`sodium_critical`), so the main risk is contradiction (N20), not silence.

**Independent Test**: Panels crossing urine osmolality × plasma osmolality × sodium × glucose, each value high/normal/absent.

**Acceptance Scenarios**:

1. **Given** urine osmolality below 300 and plasma osmolality above 300 mOsm/kg with normal glucose, **When** analysed, **Then** the report says a diabetes-insipidus pattern is possible and suggests the doctor decide on a desmopressin response test.
2. **Given** the same urine value with a high glucose, **When** analysed, **Then** the report says glucose-driven urine loss must be excluded first and does not name diabetes insipidus.
3. **Given** plasma osmolality below 280 with urine sodium 20–40 mmol/L, **When** analysed, **Then** the report says SIADH is possible, notes it needs a euvolaemic state that a lab sheet cannot show, and does not contradict `sodium_critical` or its urgency.
4. **Given** that SIADH panel with a low morning cortisol (probe R6), **When** analysed, **Then** the text says the low cortisol on this sheet can itself cause this pattern and must be dealt with first. It does not offer SIADH as the leading explanation beside `adrenal_insufficiency_likely`. Cortisol and TSH each have three states in the SIADH text: on the sheet and normal (supports SIADH), on the sheet and abnormal (argues against it), absent (must be checked) (N21).
5. **Given** a mildly high glucose (for example FBS 105) with dilute urine, **When** analysed, **Then** the `osmotic` label does not fire; it needs a glucose high enough to spill into the urine, or a positive urine glucose.

---

### User Story 5 - Adult 17-OHP and DHEA-S outside the female-androgen rule (Priority: P3)

An adult 17-OHP, and a DHEA-S in a man, in a person of unknown sex, or a low DHEA-S, reach the patient only as «محدوده مرجع نداریم … تفسیر نشدند» (G5). A DHEA-S of 1200 µg/dL in a man says nothing about the adrenal gland.

**Why this priority**: Rare, and the patient is already told the row was not interpreted; this replaces a non-reading with a cautious reading.

**Independent Test**: `OHP17` and `DHEAS` low / mid / high in F, M and unknown sex, adult and child, with and without a printed range.

**Acceptance Scenarios**:

1. **Given** a man or a person of unknown sex (today: reason `sex_unknown`, «قضاوت نمی‌کنیم», probe R5) with DHEA-S above the tumour threshold the reviewer settles on (engine default: the existing 700 µg/dL), **When** analysed, **Then** the text names an adrenal source as a possibility and suggests the doctor consider imaging. It does not say cancer, and it never duplicates `female_androgen_excess` for a woman. With unknown sex the verdict is given only because 700 µg/dL is above the upper limit of both sexes (N50), and `reproductive_hormone_context` drops DHEA-S from its line so one number has one owner.
2. **Given** an adult 17-OHP, **When** analysed, **Then** behaviour is unchanged: it stays in the not-interpreted line. The extraction gives no adult 17-OHP cut-off, so no adult reading is added.
3. **Given** any `OHP17` or `DHEAS` row, **When** analysed, **Then** `unmatched_abnormal` is absent and the row is either owned by a finding or appears in the not-interpreted line, never neither.

---

### User Story 6 - ACTH beside a single positive Cushing screen (Priority: P3)

When only one screen is positive (`cushing_screen_positive`) and ACTH is on the sheet, ACTH goes to «تفسیر نشدند» (G6).

**Why this priority**: Reuses the existing `acthClause`; no new key or threshold.

**Independent Test**: `CORTISOL_DST` high alone with ACTH low / grey / high / absent.

**Acceptance Scenarios**:

1. **Given** a single positive screen and an ACTH on the sheet, **When** analysed, **Then** the screen finding quotes ACTH and says that ACTH is used to find the source only after excess cortisol is confirmed. It claims no side, because the excess is not yet confirmed.
2. **Given** ACTH absent, **When** analysed, **Then** the screen text is unchanged (no ACTH request before confirmation).

---

### Edge Cases

- A hormone printed with no unit and no decisive printed range: not graded (N3); never an emergency.
- Aldosterone and renin from different pages, or two sheets with a conflicting duplicate: `valueConflictLines` applies; no ratio from conflicting inputs (N25).
- «Renin» printed as plasma renin activity versus direct renin concentration: two different units and cut-offs; the ratio threshold applies only to activity (ng/mL·h). A concentration (mU/L or pg/mL) is not graded by guess.
- The patient is on spironolactone, a diuretic, an ACE inhibitor or a beta-blocker: the sheet cannot show it, so the text states ARR validity depends on medicines the doctor knows (never a claim about the patient's medicines).
- Pregnancy or oestrogen use: CBG rises, so serum cortisol and the 1 mg DST read falsely high; the existing Cushing text already carries this and must not be contradicted by a new clause.
- A normal-valued new row on a healthy sheet must not move the health score (N46/N57).
- Child ages at integer boundaries: probe N and N + 0.5 (N53).
- Every new rule has a `RULE_GROUP` entry, a `FA_NAMES` entry for every new key, and any suggested test is an exact string in `SUGGEST_TESTS`.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST recognise aldosterone, renin (activity and concentration as separate readers), GH, IGF-1, urine osmolality and urine sodium under the spellings Iranian labs print, and MUST show each by its Persian name, never a raw key.
- **FR-002**: The system MUST compute the aldosterone/renin ratio only when both values carry a printed unit the engine can convert to ng/dL and ng/mL·h; otherwise it MUST report the rows as not graded and raise no urgency.
- **FR-003**: A positive primary-aldosteronism screen MUST be worded as probable, MUST quote the aldosterone, renin and ratio, and MUST state the potassium state in three branches (low, normal, absent) with a different sentence for each.
- **FR-004**: The DI, SIADH and glucose-driven-loss patterns MUST each be decided by one classifier returning one label, so two rules cannot contradict, and MUST NOT change `sodium_critical`'s urgency.
- **FR-005**: Every row of a new or newly-owned key (`ALDO`, `RENIN`, `GH`, `IGF1`, urine osmolality, urine sodium, `OHP17`, `DHEAS`) MUST, in each direction and context, either be quoted by an owner finding or appear in the not-interpreted («تفسیر نشدند») line. It MUST never reach `unmatched_abnormal`, and it MUST never be absent from both.
- **FR-006**: A newborn `OHP17` MUST NOT be covered by the pre-puberty reassurance sentence, MUST point to the newborn-screening programme's own cut-off, MUST keep urgency at least `soon`, and MUST NOT become `emergency` from the number alone. On the same sheet, the other paediatric hormones' lines change only by losing the 17-OHP entry.
- **FR-006a**: The pre-puberty reassurance (P119) MUST cover only paediatric rows read below their printed range, and MUST name the rows it covers. This changes a reviewed sentence, so it is recorded in P165 as a proposed amendment to P119.
- **FR-006b**: For integer age 0, the newborn 17-OHP text MUST be conditional on the sample having been taken in the first days of life.
- **FR-007**: `cushing_screen_positive` MUST quote an ACTH that is on the sheet without claiming a source side; `cushing_likely`'s existing `acthClause` and its thresholds MUST NOT change.
- **FR-007a**: A DHEA-S tumour sentence for a man or unknown sex MUST reuse the existing threshold constant, and MUST NOT fire for a woman (who stays with `female_androgen_excess`).
- **FR-008**: Every sentence about a partner analyte (potassium, glucose, IGF-1, ACTH, renin) MUST have a branch per direction and per state: high / normal / absent.
- **FR-009**: The four numeric conflicts in the table above, the four further reviewer questions and the P119 amendment (FR-006a) MUST be recorded in `MEDICAL_RULES.md` as reviewer questions under **P165** in the same commit as the behaviour, and `refs.js` MUST NOT change for them.
- **FR-010**: Every number taken from the extraction MUST be marked unverified in `MEDICAL_RULES.md` and MUST NOT appear in `guidelines.js` as a source read this session (N39).
- **FR-011**: Adding the new rows to a healthy sheet MUST NOT change its health score; the test MUST run the score with and without the rows.
- **FR-012**: Classifier edges (ARR 23.6; urine osmolality 300/600; plasma 280/300; DHEA-S tumour threshold for men; newborn age 27/28/29 days and integer age 0; osmotic glucose gate) MUST be probed at edge − ε, edge and edge + ε in every printed unit.
- **FR-013**: Every new clinical string MUST be Persian, probabilistic, and free of definitive-diagnosis claims.
- **FR-014**: The metamorphic suite, rule-integrity guards (`M36`, `M37`, `M38`) and the rule-id-set diff (N16) MUST stay green; no `ALLOWED_DROPS` entry is added without a clinical reason.

### Key Entities

- **Hormone row**: a printed name, value, unit and printed range for one of the new analytes; carries a page kind and specimen (plasma, serum, urine, saliva) because the name alone is not an identity (N25).
- **Ratio index**: ARR derived from two rows; never printed on the sheet, so the text labels it as calculated (N5).
- **Axis label**: one classifier output per partitioned input space (urine/plasma concentrating ability; ACTH source side).
- **Reviewer question (P165)**: a named, numbered entry holding a proposal, reasoning and patient impact, pending a human reviewer.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-000**: No newborn panel in the probe set attaches the pre-puberty reassurance sentence to 17-OHP (today: 2 of 2 do: O1, R3), and no child panel attaches it to a row within or above its printed range (today: R1, R2 do).
- **SC-001**: On a panel with aldosterone and renin in a printed convertible unit, a positive screen is named in 100% of probe cases at or above the cut-off and in 0% below it, across every printed unit tested.
- **SC-002**: On every panel built for the six stories, `unmatched_abnormal` is absent and no analyte row is left without an owner or an explicit not-graded line.
- **SC-003**: A healthy panel scores identically with and without the new normal rows.
- **SC-004**: No panel in the probe set produces two findings that contradict each other about the same analyte, measured by the existing contradiction sweeps.
- **SC-005**: The full backend suite passes with the new tests, and each new regression test fails against the pre-change tree (N10).
- **SC-006**: A reviewer can open P165 and find every unverified number, the four numeric conflicts, the four open questions and the P119 amendment, each with a question that can be answered yes or no.

## Assumptions

- The extraction is accepted as the working source for rule design only; no figure is treated as verified until the reviewer answers P165.
- The ARR cut-off 23.6 applies to plasma renin activity; direct renin concentration is a separate reader and is out of scope until the plan finds a defensible cut-off in text read this session.
- Spelling and unit lists for aldosterone, renin and urine osmolality come from real Iranian sheets gathered by the `research` agent, not retyped (N56).
- Dynamic-test result rows stay unmapped; no free-text parsing of test protocols is attempted.
- New keys, if the plan adds them, follow the five-file checklist in `rules-engine.md` plus `RULE_GROUP`, `SUGGEST_TESTS` and `FA_NAMES`.
- The client-side `REF` copy in `labRefs.js` is touched only if manual entry must offer the new rows, and any divergence is recorded in `REF_DIFF.md`.
