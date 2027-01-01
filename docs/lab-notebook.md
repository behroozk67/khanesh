# Lab Notebook

Real mistakes made in this repo. **Keeping it current:** when a change of yours (or a review of it) corrects something you
got wrong, append an entry in the same session before reporting done: title, commit, what was tried, what it did to the
patient-facing output, the generalizing rule. Log wrong *output*, not wrong turns. A repeat goes under the existing entry.
(Full entries with measurements: `git show 87ba305:CLAUDE.md`.)

**N1 — Wiring a test is not adding a test.** `NAME_MAP` + `refs.js` without a `patterns_*.js` rule ⇒ `unmatched_abnormal`
(«توضیح آماده‌ای نداریم» next to a clearly abnormal number). Verify `unmatched_abnormal` is absent on the panel.

**N2 — Unmapped ≠ normal.** Unmapped rows never reach `abnormal`; a sheet with only an unmapped abnormality got the canned
normal result. Get spellings from real sheets (`research`); no fuzzy matching (`resolveAlias` is prefix/plural/trailing-e only,
plus split `a+b` when both halves map to one key). A qualitative name must pass `NAME_MAP` *and* `QUALITATIVE`. Widening a matcher
can create a false positive (anti-HBs vs HBsAg). Recurs on every new analyte family (hemostasis, neutrophils, LIS exports,
random glucose, OGTT): check both `dir`s, and ask which population prints the name most.
Repeated in P143: fasting insulin, C-peptide and anti-GAD were unmapped and silently dropped. The first owner rule
for insulin also left low insulin at glucose 45 with no owner, and a lone C-peptide too. **A new key needs an owner
for every `dir` in every context, low glucose included. Probe for `unmatched_abnormal`, not just "my finding fired".**
Repeated in P146: the dipstick pad «Blood/Hb: Trace» on a 7-year-old's ward sheet went to «تفسیر نشدند». My first fix claimed every
`blood+hb` name and `continue`d, which would have swallowed a numeric «Blood Hb 13 g/dL» too. **A name widened for a dipstick pad is
gated on the dipstick value set; a number falls through to normal mapping.**
Repeated in P173: the short name «BHB» reached only `bhb_result`, so «BHB 4» beside HCO3 16 was `soon`, and beside FBS 300 the card said «کتونِ ادرارِ روی این برگه اندازه‌گیری نشده». «Total CO2», «TCO2», «Blood pH» and venous PCO2 were unmapped.

**N3 — Grading against the wrong unit.** WBC 7000 vs 4.4–11 ⇒ false leukocytosis; troponin ng/L vs µg/L ⇒ false ER referral.
Normalize in `adapter.js` with thresholds far above any real value; never reintroduce urea→BUN. A key with a bespoke adapter branch
is invisible to `units.js`. **Convert only when the sheet prints the unit; with no unit and no decisive range, don't grade**
(`decideUnit` → `unit_unknown_values`, never an emergency, urgency = minimum across readings, a *floor* not a ceiling). Decimal
comma (`commaToDot`), digits inside units, age «48 h», printed ranges travel with the printed unit, fallbacks from paediatric to
adult rows must be explicit. Before a range-decided unit, list every unit labs print. Derive units from sheet identities (MCHC=Hb/Hct) before magnitude guesses.
- **Repeat (P222, 2026-12-03):** `cfuOf` ignored «/L»; «10^7 CFU/L» (= 10⁴/mL) was called «باکتریِ قابلِ‌توجه». Count parsers check the printed unit too.

**N4 — Telling the patient about a test they didn't have.** `!low` is not "normal": three-way (high/normal/absent), four with
direction. "Absent" means absent from `graded` *and* `ungraded` (`ungradedFa`, `missingFa`). Device placeholders are missing, not qualitative.
Repeated in P171: «پتاسیمِ پایین خودش قلیایی‌شدنِ خون را نگه می‌دارد» was appended to every high bicarbonate, with potassium normal or not on the sheet.

**N5 — Printing a derived number as if on the sheet.** Corrected Ca/Na, eGFR (invalid in rhabdo). Say measured vs corrected; quote what's printed.

**N6 — Never convert qualitative to numeric; a qualitative value is a closed set.** Negations contain the positive word
(`undetected`, `+/-`). Use `qualVerdict()`/`qualState`, match the whole value.

**N7 — Fix "the model dropped it" in the engine.** Sentence caps and substring nets backfired. Caps are gone; `action`/`warnings`/`suggest`
never reach the model; `general_recommendations` is always `buildEngineRecommendations()` with one `pickFinalAction()`. Nets compare meaning (`coverage.js`).

**N8 — Engine vocabulary reaching the patient.** Raw keys, «درخواست آزمایش X» around non-tests, already-measured tests re-requested,
new surfaces (`unitConversions`, `noRef`). Everything through `faName()`; suggest strings in `SUGGEST_TESTS` (exact match, absent row fails open);
`suggest` holds names of things to order, never sentences; `M32` checks `FA_NAMES` coverage. Quoted English values get a gloss (`applyQualGloss`).
**Repeat (2026-12-22, commit: this change):** the patient-facing *fallback* strings still said «موتور» and «توضیح آماده‌ای نداریم». `faName()` fixes keys, not implementation vocabulary. The server-side deterministic fallback strings now avoid both, and `rules/text-review.test.js` runs normal, all-negative, uninterpreted, specimen and no-rule panels through that check.

**N9 — Never fix clinical wrongness with a prompt or a bigger model.**

**N10 — A regression test must fail on the old code.** Run it against the pre-fix tree. Never `SKIP_HOOKS=1` past a red clinical test.

**N11 — Frontend assumptions.** StrictMode double mount; hook exec bit (`git update-index --chmod=+x`); `REF` in `labRefs.js` is a separate copy
(record divergence in `REF_DIFF.md`); `overflow-x: hidden` kills `position: sticky` (use `clip`); assert post-scroll geometry, not a top screenshot.

**N12 — Severity and direction are two axes.** `crit` doesn't say which end. Derive direction from `graded.dir`, never from a severity cutoff
or `?.abnormal`; an index that two opposite states can produce (anion gap) needs its direction-supplying measurement as a gate; a sentence quoting an index must agree with it; a converted value must not be compared to a printed range.
Repeated in P171 (`721b63f`): three owners claimed the blood's direction from HCO3 alone, against the sheet's own pH. pH 7.38 / PCO2 60 / HCO3 34
read «خون به سمتِ قلیایی رفته»; pH 7.48 / HCO3 18 read «خون کمی اسیدی شده»; `severe_acidosis` named only metabolic causes beside PCO2 75.
My first neutral text still offered «یا از یک علتِ متابولیک» as an alternative while pH sat on the opposite side (caught in review). It hid because
M51/M52 had no pH or PCO2. **A claim about blood direction is gated on the graded pH. With pH abnormal on the opposite side, the partner process
is a second disorder, never an alternative explanation: compensation does not carry pH past normal.**
Second review, before deploy (my own tests were green): a newborn's normal HCO3 14.2 read «پایین‌تر» (`sideFa(undefined)`); «بدن جبران کرده» was
said with PCO2 in range or moved the wrong way; `dka_pattern` still said «اسیدی شدن خون» beside the new «نمی‌شود گفت خون اسیدی شده»; quoting HCO3
in the new text silently removed the hidden anion-gap card. **A sentence rewritten in one owner is re-read beside every other card of the same
panel, with glucose and ions on it; quoting a number changes what the rescue net brings back.**
After deploy: the new ER warning reached an inpatient as «… همان لحظه به، همین حالا به پرستارِ بخش …» and a child's parent as «دارید».
**Every new action or warning sentence is run through the inpatient, child and newborn voices before it ships; read the output, not the rule.**
P172 review: the third-person converter turned a syphilis screen's «اگر تماسِ پرخطر… دارید» into «اگر نوزاد تماسِ پرخطر… دارد», dropping the mother's exposure. **Changing the voice changes whom a question is about; an exposure or history question for an infant is about the mother.** The same review showed my «ویلسون/ادرار» inpatient fix came from a per-string snapshot and changed no composed report. **Show a voice defect in a composed report before calling it fixed.**
P173 (commit: this change): `applyPhCitation` ran after the child and newborn voices, so a parent read «pHِ خونِ شما 7.1 است» under «خون فرزندتان بیش از حد اسیدی شده». **Text appended to a finding is appended before the voices run.**
P193 (commit: this change): P183 moved pH 7.10 and HCO3 9 into the ketoacidosis card as «pHِ خون 7.1 (حد طبیعی 7.35–7.45) و بی‌کربنات 9 … است», a number with no verdict; the patient was never told the blood was acidic. **Quoting a number next to its range is not a verdict; every quoted abnormal number says its direction.**

**N13 — Never give OCR raw data to diagnostic LLMs** (models ignore "ignore these ranges"). Why `USE_GRAPH` is off.

**N14 — A blanket `*.png` gitignore ate the landing images.** Anchor ignores (`/*.png`); verify against the index tree; delete unreferenced assets from the reference side;
don't call two files the same asset without reading dimensions; a licence file covering a folder rots when files are added.

**N15 — A green suite proves nothing when the damage is invisible to it.** Bulk `sed` made 62 array holes (silently skipped by `if (!rule?.id) continue`) and mojibake
hid 37 red tests. Guards: `M36` (RULES integrity), `M37` (mojibake scan; `?` runs = unrecoverable), `M38` (language). Skip-guards must count what they skip.
**Never move Persian through PowerShell 5.1 `Get-Content`/`Add-Content`/`Set-Content`** — use Write/Edit, Bash `cat >>`, or `fs.appendFileSync`. Prove a mechanical repair content-neutral.

**N16 — Deletion has no artefact.** Diff the rule-id set before/after a rewrite; verify the replacement is in `RULES`; write the negative control (filter the id out, watch the test go red).
The other direction (P195, caught before commit): S09 told a 64-year-old with creatinine 1.4 (eGFR ≈ 56) «افزایشِ جزئی». I found `ckdEpiEgfr` uncalled since `f95115e`, called it an accidental deletion, and restored it; ten tests went red, including R3/M56b/V3, whose comment (2026-10-16) records the removal as a decision. **Before restoring something that looks dead, grep the tests for it: a deletion locked by a test is a decision, and reversing it is the user's call, not a bug fix.**

**N17 — A rule reading a key that doesn't exist asserts instead of going quiet.** `val(e)` is graded tests only; derived values are in `e.indices`, qualitative in `e.qual`.
Never write `x != null ? x : 'طبیعی'`.

**N18 — A net that fires only when nothing else did is no net.** `=== 0` guards on partial coverage: `unmatched_abnormal`, recommendation lists (`missingSuggestions`),
`always_show`+`brief` for rules that can sit under a `blocks_others` emergency, coverage is a property of the text the patient *sees* (not of matched or hidden findings),
a rule that merely *reads* a key removes it from the net, "all normal" must mention unmapped/noRef rows, routing gates must keep urine-only/ungraded sheets on the engine path,
hidden findings with an unexplained number are rescued as «یافتهٔ تکمیلی». `always_show` doesn't guarantee the brief carries the number. Check both `dir`s per key.

**N19 — Covering the borderline but not the frank case.** A band `match` claims someone owns the region below; verify. Missing partner analyte must not become "not urgent" (Hct without Hb).

**N20 — `urgency` and its action sentence are two copies of one decision; and rival findings contradict.** Derive the sentence from the computed urgency (`actionFor`);
before adding a rule that qualifies another, ask what turns the other off; hand-offs are gated on the owner's own severity predicate and call the owner (never restate its threshold);
`blocks_others` is the wrong instrument for one-analyte conflicts. Closing a hand-off orphans what the retired rule covered (keys, warnings). New emergency rules: test the *ordinary* input
(false emergencies hit the common case). `M70`, `M91e`, `M162`, `M307` sweep for contradiction/silence. An `action` you write is also a candidate for the report's last word — test beside every other emergency.
Repeated in P176 (specs/029, commit: this change, found before deploy): the pregnancy liver owner stepped aside whenever the pre-eclampsia owner fired, including its early-pregnancy creatinine branch, which owns creatinine only. At week 12, bile acids 40 with ALT 90 read `soon`; adding creatinine 1.6 dropped the bile acids to no owner and the sheet to `this_week`. Only the worse-value sweep saw it. **A step-aside condition names the owner branch that really takes the values, not the rule id.**
Repeated in P177 (N18/N20/N29; commit: this change): P176 shipped before any review. An owner that replaces adult findings lost what they carried: adding creatinine, urine protein or platelets to late-pregnancy jaundice turned an emergency into «همین امروز»; urea, ALP, CK, the drug and fever warnings vanished; a CRP row was read as urine protein (non-pregnant too). My sweep pushed values worse but never *added* rows. My first fix then introduced three new blockers (a narrowed protein regex lowered an emergency; a man was told «بگویید باردارید»; Gilbert reassurance returned), found only on re-review. **Replacing a finding means re-saying every number, warning and instruction it carried. A sweep over an owner adds rows, rotates printed spellings, diffs non-pregnant output and counts numbers no longer said. Review before deploy, and review the fix too.**

**N21 — Listing causes without saying which the sheet already argues against.** Every cause the panel can speak to gets supported / argued against / not measured.

**N22 — A reference range is not a target.** LDL 114 with FBS 209 needs a second `match` arm (ADA < 100), cited separately in `guidelines.js`; don't change `refs.js`.

**N23 — Changing a range silently moves every rule reading `dir === "low"`.** Pin old clinical cut-offs in constants (`ALB_LOW_MARKER_GDL`, `ferritinIdCut`) when adopting a range; run the boundary panel;
under-16 needs the question asked again for every literal cut-off; a rule absorbing another's content inherits its warnings; re-baseline freezes only after proving the diff is the intended one.
Repeated in P180 (commit: this change, caught by clinical review before deploy): a sourced adolescent MCV row (78) moved a 12-year-old's iron deficiency with ferritin 6 to «کم‌خونیِ نورموسیتیک» and left MCH 24–26 with no owner; taking the wider of two tables also lowered the neutrophil floor to 1000 and erased a neutropenia of 1200. P181 in the same change capped GGT/ALP at this_week «because a dangerous partner brings its own floor», which bilirubin 6 doesn't, so cholestatic jaundice dropped from emergency. **A sourced range is still a classifier boundary: run the panels whose owner hinges on it (IDA, thal trait) on both sides. "Union of two tables" is wrong for a floor whose lowness matters. Before claiming a partner value floors itself, probe the partner.**

**N62 — A "printed range decides" override took both edges, and a printed range was read as proof of an arterial sample.** (P184; commit: this change, both caught by review before deploy.) Newborn K 2.6 with a printed «2.5–5.9» became «طبیعی»; a venous gas on an ABG template became an emergency; a newborn's confirmed acidaemia (pH 7.32) was downgraded to «همین امروز»; a pregnant UPCR card had no blood-pressure or pre-eclampsia warning. **An override justified by one edge applies to one edge. A printed range is not evidence of the specimen. A new proteinuria reader inherits the pregnancy owner's safety text.** An unsourced cut-off (PaO2 50) does not ship on a suggestion alone.
**Repeated in P194** (commits f406311…, caught by two reviews before deploy): to show pH 7.10 on a ketoacidosis sheet without PCO2, I let a printed blood range decide the specimen on bicarbonate-only pages; venous 7.33 and pH 7.0 with HCO3 24 became graded, and a toddler's acidaemia fell from soon to routine. The pH the DKA card quoted («pHِ خون», kasra) also sat under an emergency «توضیح نداریم», because the coverage net only knew «pH خون». My first narrowing gated on any «Ketone» row, so a negative urine dipstick reopened the drop. **A widened identity gate is gated on the clinical context it was written for, read through the one reader for that context (positive ketone via `ketoneReading`), and swept against the pre-change tree with the common negative rows in the pool.**

**N24 — Auth is a property of a route pair.** Poll route was open while start was authed; graph route unauthenticated. Tighten → grep every caller (`analyzeJob.js` sent no header).
A fallback that never ran isn't a fallback — make a test take it.

**N25 — A row name is not an identity; `(page kind, name)` is.** pH/WBC/RBC on semen vs urine vs CBC; cast rows vs loose cells vs dipstick pads; HbS/HbC/HbE vs anti-HBs/c/e (a regex was the only thing keeping HbS from becoming Hb 40);
reusing a `reason` string collides with another reader; combined LIS sheets (`cellTwinRoutes`, `detectDipstickPages`); "last write wins" is a silent decision (`valueConflictLines`);
prenatal markers vs tumour markers (`rules/prenatal.js`). Every side channel needs a reader; page-kind detectors have two error directions — test both.
Repeated in P173 (specs/028, commit: this change): a lone «pH 7.10» printed with 7.35–7.45 was filed as urine pH, and the server told the patient every row was negative. **A printed range is evidence of identity: a pH range wholly inside 6.8–7.8 with the value outside it is blood, not urine.** My first gate excluded only urine and strip pages, so pleural pH 7.10 (range 7.60–7.64), CSF and synovial pH became blood and fired `severe_acidosis` (found before deploy). **A range is evidence against one specimen, not for one: exclude every specimen whose range overlaps.** The fix still keyed on a row naming the fluid; the independent review found a bare-named pleural sheet («Appearance», «LDH», pH 7.10 / 7.60–7.64) still fired the emergency, and that a bare «Ketone 5.5 mmol/L» had lost its unit in the adapter, so the new reader called it unitless and dropped an emergency (5.5 ranked below 4). **A new reader is probed with the printed unit and with bare-named sibling rows, not only with the spellings I wrote.**

**N26 — A safety floor is a floor on the timeline, not a promotion to emergency.** Newborn floor is `soon`; emergency only from the number's own severity.

**N27 — A client gate reading its switch through an un-proxied path is always open.** Read `/api/health`, not `/health`; failure must not pick "off".

**N28 — A recognised channel with no reader is a silent drop, and tests that froze the gap read as guards.** For every recognised key name its reader; probe lone/unitless/child/other-unit;
unit-decisive unitless numbers aren't graded by guess; new row kinds in an existing channel → re-read every consumer (nets assumed `qual` = urine).

**N29 — A rule closing a coverage gap keeps the gap's urgency (`netUrgency`) and hands off by naming owner ids** (`P73_OWNERS`), not by `RULE_READS`. A "high" rule needs the partner's direction in `match`.

**N30 — One substring-reads-a-negative bug lived in eight readers.** `qualVerdict()` is the only qualitative reader; censored values («<6») go to «تفسیر نشدند»; hand-offs gated on the owner's severity predicate.
Repeated in P173 (specs/028, commit: this change): four ketone readers disagreed. `urinePositive` read any number above zero as positive, so «Beta-hydroxybutyrate 0.1 mmol/L» beside HCO3 20 was a ketoacidosis emergency; `dka_pattern.match` and `dkaOwns` were two copies that disagreed on the long name, so the potassium card offered haemolysis beside a ketoacidosis. **One reader (`ketoneReading`) for every owner; a quantitative row is read with its own levels, never by `> 0`.**

**N31 — A guard that is a subset of its neighbour condition does nothing; only metamorphic sweeps see it.** Keep `metamorphic.test.js` green; no `ALLOWED_DROPS` entry without a clinical reason.
Decide unitless differentials once per sheet from its arithmetic (`unitlessDiffIsPercent`), not per row.

**N32 — A display score must use range geometry, per-system attribution, and be checked on the narrowest ranges (pH, osmolality, Cl).** Missing attribution raises the score; probe where the engine reads context (`patient`, not top-level).

**N33 — A sweep over a new surface found yesterday's leak.** Rewrites that can delete text need counting guards (`H10`); sweep new surfaces over combined panels; Persian-escape fixtures via `String.fromCharCode`.

**N34 — Audit claims must be re-measured.** Hard-coded child thresholds, `mergePages` compared raw strings, `key_number` used `includes`, `suggest` held a sentence. Before calling two tables different, call both with the argument form each takes. `CRP`/`TROPONIN_T` `PED_REFS` rows are intentionally inert — remove only with `score.js`/`score.test.js`.

**N35 — Closing a gap can over-instruct; a score signature must not include the score.** Routine findings with nothing to do get one line (`minor` channel); don't cap lists.

**N36 — A field added to engine state for one rule is read by shared display code.** When a byte-lock goes red on an input you never mentioned, bisect; don't re-baseline.

**N37 — Allocate the `P` number from `MEDICAL_RULES.md` before using it in code**; the entry lands with the behaviour; on collision document under a free number and cross-reference.

**N39 — A healthy 9-year-old came out with four abnormalities.** Printed units are never "unknown" for long (`EXTRA_PRINTED_UNITS`/`PRINTED_ONLY_CONVERSIONS`); compare printed vs engine range only in one unit;
age-dependent index gates read `getRef`, not an adult literal; every abnormal row needs an owner; a guideline-based owner rule is cited from a source read *this session*; a reviewer-listed threshold is a named user decision, not a patch;
screening advice needs evidence beyond one cutoff; advice text inherits age gates (`pastChildbearing`).
Repeated in P175 (commit: this change): the child fix for «سیگار» had gone into `erythrocytosis`, which steps aside when a child's Hct is normal; the case fell to `hct_rbc_high`, which still said smoking and testosterone to a 4-year-old's parent. **When an owner hands a case away, run the same age panel through the receiving owner; sweep random child panels for adult words.**

**N40 — "The feature didn't work" because the running server predated the code.** `curl` the route (`404` = stale process) before debugging. History is recorded at the response layer from the projection, not from `jobs`.

**N41 — Visual history-card defects.** Display percentages in baseline-relative terms (not log); RTL `flex-start` means right (fix coordinates with `direction: ltr`); number+unit is one bidi atom (`dir=ltr`, nowrap, isolate); state status once.

**N42 — Five sessions share one dirty tree; the toolbar I extended wasn't in `HEAD`.** `git show HEAD:<file> | grep -c <marker>` before promising a commit; never commit a partial that breaks navigation; `print()` doesn't fire in a hidden tab.

**N43 — A new SPA route 404s on refresh until nginx knows it.** Add it to `deploy/nginx.conf` *and* the live site; edit the symlink target, not the symlink.

**N44 — A fixed overlay inside the hero lost blur and z-index.** Portal it to `document.body`; when an effect doesn't show, read `getComputedStyle` (`none` = not applied).

**N45 — The CSS minifier kept only the `-webkit-` half of a prefixed pair.** Write the prefixed property first, the standard one last; grep `dist/assets/*.css` for the property.

**N46 — A labelled multi-band printed range was reduced to its first band; a no-verdict row rendered as «در محدوده»; a "normal" tumour marker lowered the score.** (specs/019, commit: this change.) `cleanPrintedRef` split on `/ ; | ،` and returned the first parseable part, so CEA 7 against «Non smoker: < 5 / Smokers: < 10» came out *above* (the smoker band silently dropped); with spaces the range was unread; «Smokers: < 10» alone read CEA 7 as *within*. «<» was read as «≤»; «At or below: 31.0» unread. Adding marker rows to `_engine.tests` would have shown any `abnormal:null` row as green «در محدوده» (`!t.abnormal`), written it to history as in-range (`!!null`), and let the client re-derive a verdict from the range text; and a *normal* CEA already cut a clean sheet 98 → 90 («مطلوب» → «نیاز به توجه») via an unattributed finding cap + the «unread» flag. Rules: detect labelled bands on the *whole* string before any split, and report unreadable rather than first-part; strictness is part of the printed text; **a row with no verdict needs its own state in every reader** (resultStates, normTest, Scorecard sentence «همه داخل محدوده بودند», history, expert view) — grep `!x.abnormal` before adding any row kind with `abnormal:null`; a finding that owns no graded key must not cap the whole sheet when it is outside the score by decision. Unverified pre-existing clinical sentences are *kept and flagged*, not silently deleted (MEDICAL_RULES_TUMOR_MARKERS.md §4); a summarizer's «verbatim» quotes are not verbatim until checked against raw text (ASCO 2015 quotes were absent from the raw PMC text).
**Repeated in P185** (commit: this change, found on a live S04 run): P183 added `not_normal` so a number a finding calls high is not listed as normal, and applied it to the closing paragraph only. The results table and the expert view still showed «طبیعی» beside «بالاتر از حد طبیعی». **A verdict override is applied where the row is serialized, for every surface, through one reader (`notNormalKeys`).**

**N47 — A paywall on the route locked the result already paid for; the money path had no test.** (Commit: this change.) `PlanRequired` wrapped `/app/:mode`, so spending the last credit sent a refresh or a locked phone to the plan form and the stored result (possibly an emergency) was unreachable. `/api/payment/verify` returned the patient's interpretation and card PAN to anyone holding the Authority; a job-bound payment granted all the plan's credits on top of the unlocked result; `planOf` ignored `PAYMENT_EXEMPT_PHONES`, so the exempt number lost history the moment `REQUIRE_PAYMENT=true`; `-15` was documented as domain mismatch (it is `-14`; `-15` = suspended). `getJobById(id)` with its second argument missing matched no rows, so the "already verified" branch silently returned no result — an audit reading the route called that a leak, and only the test showed it was dead code. Rules: a gate on spending never blocks reading what was bought; an Authority is in a URL and is not an identity; a turned-on switch needs re-reading every reader of it; drive money flows end to end in a test (`paymentFlow.test.js`, fake gateway via `--import`) before trusting either the route or a review of it.

**N48 — Two `BEGIN`s on one shared SQLite connection; a new row kind inherits every reader.** (Commit: this change.) `DELETE /api/auth/me` right after an analysis returned 500 at random, because `insertLabEvent` was mid-transaction: «cannot start a transaction within a transaction». It only showed once a test deleted an account immediately after a job, and passed when run alone; `beginTx` now serialises transactions (`database.tx.test.js`). A test that goes red only under load is a finding, not noise — run it alone before blaming the harness. Family members (P131) touch the same lesson as N25: "the same user" was the identity behind history owner, `getLatestCompletedJob` and the cascade delete, and all three had to learn the member, or a child's values get compared with an adult's. History was recorded when the analysis finished, before any payment decision: an Empire user with no credits read an unpaid sheet's values from `/history`. The verify route also recorded under `user:<id>` while every reader uses `u:<id>`, so that row could never be read or deleted. Both are one rule: record at delivery (`shim` delivery branch, `settlePayment`), with the owner captured from the request.
Follow-up (`7069493` and the next commit): `paid` and the credit were two writes, so a crash between them left a paid row with no credit, and nothing retried it: Zarinpal had already verified it, so `unVerified` no longer listed it. Now both happen in one transaction (`settlePaymentRecord`). The row is marked `verifying` before calling the gateway, and reconcile re-verifies stuck rows (code 101). `markPaymentFailed` had no status guard, so a concurrent rejection could turn `paid` into `failed`, and the next verify credited twice. Rule: `firstTime` is the double-credit lock, so every write that can move a row out of `paid` guards on status. Also, an Empire user with 0 credits saw «پلن فعالی ندارید» while history was open. "No credit" is not "no plan".

**N49 — The Free-PSA ratio was read inverted: an antibody reader on a ratio.** (specs/020, P132; commit: this change.) The seven P77 tumour-marker keys (AFP, B2M, calcitonin, CgA, PSA total/free/ratio) went through `abVerdict`, which reads «> N» as an antibody's positive cut-off. Two consequences:
- **Ratio.** «درصد Free PSA» 18 % against «> 25», the side that argues for a biopsy, was told «داخلِ محدودهٔ چاپ‌شده». The same paragraph quoted a ~20 % biopsy-cancer probability. A ratio of 30 % was told «بالاتر از مرزِ».
- **Score.** A normal PSA cut a healthy sheet from 98 «high» to 90 «mid». This is the N46 CEA defect, still live for PSA, because `score.js` exempted only `tumor_markers_result`.

Rules:
- «> N» on a ratio or percentage is the lower normal limit, not a positive cut-off. Never run a concentration or a ratio through a reader written for antibodies.
- A fix scoped to a key set (`TM_KEYS`) must grep every key that takes the same route (`assay_printed`). The 019 fix covered four of eleven.
- An exemption listed by finding id must list every finding that owns those keys.

**N50 — With the sex unknown, a sex-banded range took the male band; my first fix turned a clearly high value into "unreadable".** (specs/020, P132-6a; commit: this change.)
- **The bug.** For calcitonin 6 against «Male: < 8.4 Female: < 5» with no sex on the sheet, `parseReference` took the male band and said «داخل», an under-read for a woman. «Female: < 5» on its own was applied to anyone.
- **My first fix.** "Sex label + unknown sex ⇒ unreadable" made calcitonin 9, which is above *both* bands, «خوانده نشد» with `routine` urgency. That is a worse under-read, and it was found only by running real panels after the tests were green.
- **Rule.** When the input that picks a band is missing, evaluate every band and give a verdict only if they all agree (`kind: "sexed"`, the same shape as the smoker `between` case). "Don't guess" must never mean "don't say a value that is high whichever band applies".

**N51 — An ACR printed in mg/mmol was classified on the converted mg/g value; 3.0–3.39 mg/mmol read as normal.** (specs/021, P133; commit: this change.)
- **The bug.** An ACR printed as «3.2 mg/mmol (< 3.0)» was converted to mg/g (×8.84 = 28.3) and then classified on the mg/g edges (30/300). 3.0–3.39 mg/mmol came out A1 «طبیعی» with no finding at all, against KDIGO (A2 ≥ 3 mg/mmol) and against the lab's own printed range; 30.1–33.9 mg/mmol came out A2 instead of A3. `key_number` quoted 30.9 mg/g, a number not on the sheet, and no «واحدها» row explained it.
- **Why it hid.** M17 locked «8 mg/mmol → A2» — a value far from either edge. Every test sat in the middle of a band; no test probed the band edges in the *printed* unit.
- **Rule.** A category with published edges in two units is decided in the unit the sheet printed, with that unit's edges, not by converting and reusing the other unit's edges — rounding in the guideline's equivalence (3 mg/mmol ≈ 30 mg/g) lands exactly on the boundary. Probe classifier edges in every printed unit (edge − ε, edge, edge + ε). The same probe found a second class: a high urea next to a high creatinine fell into «توضیح نداریم» under four different owners, and under a blocker only keys named *in the rule's own source* (`RULE_READS`) are rescued — a helper's internal key names don't count.

**N52 — «HCV Ag Reactive» was read as an antibody and told «may be a past infection»; a card that owned albumin never named it.** (specs/022, P134; commit: this change.)
- **The bugs.**
  - `hcv_screen_reactive` matched any name containing `hcv`, so the core antigen, which shows the virus is present now, got the antibody text.
  - `cirrhosis_pattern` quoted no number at all. `albumin_low_alone` handed albumin to it through `P73_OWNERS`, so albumin 2.7 sat in «توضیح نداریم» directly under the cirrhosis card.
  - The probe found three more surfaces with no numbers: ammonia (an emergency), ALP, and INR without an aPTT.
- **Rules.**
  - A name regex is an identity claim: antigen, antibody and RNA/DNA of one virus are three readers, not one (N25).
  - An owner listed in a hand-off table must quote the key in the text the patient sees, or the hand-off is an orphan (N18/N20).
  - Re-routing a misread row can lower urgency (here `this_week` → «تفسیر نشد»). Say so in the decision record; don't let the probe hide it.
- **Repeated in P188** (sheet S06, commit: this change): GGT 610 and direct bilirubin 4.4 were read by owners but quoted nowhere, and
  `cirrhosis_pattern` counted an obstructive bilirubin plus a vitamin-K INR as «مشکل مزمن کبد» with no platelet row. **A sign that one
  owner already explains (obstruction) is not a vote for a second diagnosis.**

**N63 — The vision model put the TIBC number on the iron row.** (P189, job 2bbaed80; commit: this change.) «Fe (Iron) 323» with the
iron range 40–120 printed beside it, and «T.I.B.C.» returned unreadable; the patient read «آهن 323 بالا». The prompt already said
"never assign a row's value to another row". **A prompt rule is not a guard: when a neighbour row is unreadable and a value fits the
neighbour's range far better than its own, the engine declines to grade it** (`ironLooksShiftedFromTibc`).
**Repeated in P191** (commit: this change): the same sheet, photographed sideways, was read three ways by three jobs (AST/ALT swapped
twice, iron 323 or 158 against a real 153, once the whole reference column one row down). P189's guard treated one symptom. In my
first report I called the correct read the swapped one, from database values alone; only the user's photos settled it. Two fixes I
tried did nothing on the real photos: re-reading risky row pairs (rejected) and a per-row `line` transcription (0 disagreements in 3
runs: the model builds the line from the same misaligned columns). Straightening the photo first gave 3/3 correct reads.
**Reproduce an OCR defect on the original photo before designing a fix; a database row is not ground truth. Asking the model "which
edge is up" was wrong on 8 of 15 rotated photos; "which of these 4 rotations is upright" was 20/20** (`uprightImage`).

**N64 — A 4-day-old with glucose 36 got the neutral summary, and a printed «CRP: Negative» vanished.** (P198, job a2d4ad7d; commit:
this change.) P152 made emergency summaries engine-written but excluded newborns "for tone", although newborn findings were already
voiced; the model copied the prompt's own neutral example («برخی مقادیر خارج از محدوده‌اند…») above an emergency. Separately, a
negative qualitative CRP had no owner (only positive CRP did), so it appeared nowhere: not a finding, not «طبیعی», not «تفسیر نشد».
And the bicarbonate row said «14.5 in 14–28, not counted as normal» while the text judged it against the sheet's 17–24.
**An exclusion from a safety net needs its own reason written next to it; "tone" was already handled. A qualitative row needs an
owner for every state, not just the abnormal one. A row and the sentence about it must use the same range.**
- While adding the AAP hour chart I made «14.8 on day 1» an emergency while «14.9» (above the CALIPER band, graded) stayed `soon`,
  because `bilirubin_emergency` starts at 15. The monotonic sweep in p198 caught it. **A new band inside one path has to be swept
  across the boundary into the neighbouring path.**
- **Repeated in P198-R** (commit: this change, caught by review before deploy): the hour-chart escalation text said «… زودرس‌تر *یا* عاملِ
  خطر … رسیده است» when only 35 weeks *and* a risk factor, at the earliest hour of the window, reaches it; and «برای نوزادِ رسیده و بی
  عاملِ خطر زیرِ آن» was said for day 2 / 13.5 although the 37-week curve at 24 h is 11.7. **A band licenses only the sentence its own
  bounds prove; a reassurance about a subgroup needs that subgroup's curve, checked at the worst end of the age window.**

**N53 — A 3-year-old was graded in the 1–3-year row, and the text quoted an adult man's Hct range.** (P135; commit: this change.)
- **The bugs.**
  - `getPedRef` used `age <= maxAge`. Intake sends whole years, so a child exactly N years old fell into the younger row at 37 integer boundaries: ALP 495 against 76–308 instead of 80–800, and Hct 34.9 against 36–44 instead of CALIPER 31.3–41.7.
  - P110's "same verdict ⇒ show only the printed range" swapped the paediatric engine range for the sheet's adult range, so the card said 36–44 and the text said 41.5–50.4.
  - An unmapped row (1,25-(OH)₂ vitamin D, correctly not VIT_D) was in no count: 4 + 19 ≠ 24.
- **Why it hid.** Every paediatric test used a mid-band age or a fractional one. M360 locked a 4-year-old to the "3 to <4" row.
- **Rules.**
  - Age arrives as completed years, so an age band is half-open. Probe every boundary at N and N + 0.5 (PB2 does this for the whole table).
  - A display rule that picks "the" range must know which population the graded range came from.
  - Every row read off the sheet appears in some count or list on the screen that counts.
- **Repeated in P183-R** (commit: this change, caught by my own regression probe before deploy): a 2-year-old's MCV 74 was "normal" by the printed 70–86, and my new sentence quoted the engine's 75–87: «74 … داخلِ محدودهٔ سنِ کودک (75–87)». **A sentence saying "inside the range" quotes the range that made the verdict (`printedNormal` ⇒ `printedRanges`).**

**N54 — The static SEO page put a direction-less sentence under «بالا بودن»; the REF test pages had none of the app's content.** (Commit: this change.) `gen-static-heads.mjs` rendered `EXTRA_TESTS[key].results[0]` as «بالا بودن X» and `results[1]` as «پایین بودن X», but `results[]` has no direction: on 236 live pages, D-dimer said «منفی بودن… خبرِ خوب است» under «بالا بودن D-dimer». The same file read `EXTRA_TESTS` only, so the 46 `REF` pages (B12, INR, PT…) never showed their `TEST_PAGES` content, and Google left them «Crawled – currently not indexed». Rules: a label that claims a direction needs a field that has one; the static HTML Google reads is a second renderer of the same content, so diff what it prints against `TestPage`/`ExtraTestPage`.

**N55 — Anti-TPO 20 against the sheet's «<30» was told «TPO بالاست»; RF 18 against «<15» was silently normal.** (specs/023, P136; commit: this change.)
- **What happened:** both keys were graded against one kit's range in `refs.js` (0–9 and 0–20), ignoring the range printed on the same row.
- **Patient-facing effect:** a false thyroid-autoimmunity alarm in one direction, and a missed positive RF in the other. The TPO text also quoted no number.
- **Rules:**
  - A kit-dependent antibody stored as a graded key needs the printed range first (`PRINTED_FIRST_KEYS`, the P114 shape); "the assay path reads the printed range" only covers keys that take that path.
  - Probe the printed limit in both directions (below and above the engine's limit). A probe that sits mid-range never shows either error.

**N56 — A hospital HIS sheet: LDH 338 against «Adult: <65year up to 480 / >65year up to 530» was told high; Hb «%g» was not judged; urea and ALP vanished.** (P137; commit: this change.)
- **What happened:**
  - `parseReference` knew sex bands, not age bands, so the LDH range was unread and the engine's 100–250 came back. That produced a false finding, three extra tests recommended, and a cut health score with LDH as the worst value in «خون‌سازی».
  - `%g` was missing from the g/dL spellings. The 4-band Hb range was unreadable and the sheet had no MCHC/MCH, so nothing decided the unit.
  - Tariff names («اندازه گیری کمی اوره خون/سرم/ پلاسما») and OCR's «(ALP (ALK» were unmapped. The same OCR shape had already been fixed for AST/ALT only.
- **What I got wrong on the way:** my first report blamed «تا N», found on a synthetic panel. The real sheet's cause was the age bands. **Reproduce on the real sheet text before naming a cause.**
  - The user's document also claimed "anaemia in a man". The interpretation had run with a female profile.
- **Rules:**
  - A multi-band printed range picks the band from sex *and* age, and gives a verdict only when every non-excluded band agrees (N50).
  - Stripping name affixes is a fallback after an exact miss. It never strips a specimen that changes identity (urine).
  - `RULE_READS` scans a rule's source, so naming a key in `build` marks it covered even when the text omits it. A conditional mention belongs in a helper outside `build`.
- **Repeated in P149 (lupus sheet, second round):** P147's GN, nephrotic and lupus-link fixes were green on a synthetic panel («Protein», «ANA»)
  and never fired on the real sheet. «Protein (Urine)», «Blood/Hb (Urine)» and «ANA (CL)» were unmapped. The patient kept «مشکل مزمن کبد»,
  «اگر در آزمایش ادرار نشانه‌ای … نباشد» and «ANA روی این برگه نیست» after the fix was deployed. **A fix made from a real sheet is tested on
  that sheet's printed names, taken from the job's `extracted_tests`, not on names I retyped.** A specimen written as a suffix («X (Urine)»)
  is identity, not an affix to strip: map it to the urine name, gated on the dipstick value set.

**N57 — A known diabetic was told to «confirm the diagnosis», and a negative anti-GAD lowered the score.** (specs/025, P143; commit: this change.)
- **What happened:**
  - With the `dm2` condition active, HbA1c 7.8 got «برای قطعی‌شدن تشخیص، این آزمایش باید یک بار دیگر تکرار شود», HbA1c 6.2 got «پیش‌دیابت… از پیشرفت به دیابت جلوگیری», and FBS 150 was treated the same way.
  - Only the LDL arm (`dmTarget`) had ever read the condition. `glycemia` spoke as if every sheet were a first diagnosis.
  - While closing the gap, the new negative anti-GAD finding took a healthy sheet from 100 to 90 (the N46 shape again).
- **Rules:**
  - An active condition changes the *wording* of every finding about that disease, not only the one rule that once read it. When activating a condition, grep every rule that describes the same disease.
  - A new finding that owns no scored key must state its score behaviour. Run `healthScore` on a clean sheet with and without the new row before calling it done.
  - Second review, before deploy: a high C-peptide at glucose 45 was told «a low C-peptide is expected» (reversed direction). A high insulin next to FBS 180 was told «with normal glucose». **For a sentence about a partner analyte, write a branch per direction and per state (high / normal / missing), and probe each one.** My green tests only checked the shapes I had written.

**N58 — A patient with known hypothyroidism and a thyroglobulin row was told «Hashimoto, nothing new», next to a cancer follow-up sentence.** (specs/026, P144; commit: this change.)
- **What happened:**
  - Activating `hypothyroid` added a context tail to `thyroid_tpo_positive`, and I checked the cancer context (B5) only in the antibody-only branch. So TPO 300 + Tg 0.5 got «همان علتِ کم‌کاریِ شما (هاشیموتو) و یافتهٔ تازه‌ای نیست». A thyroidectomy patient on levothyroxine is exactly who ticks «کم‌کاری تیروئید».
  - The high-TSH text said «پزشک دوز را با همین عدد تنظیم می‌کند» unconditionally, to someone who may be untreated.
  - The newborn screening sentence fired at age 0, which can be a «0 Y» infant.
- **Also found while implementing:** the spec claimed a printed TSH range "keeps deciding". TSH is not printed-first: a printed range only vetoes an abnormal engine verdict. So lowering the fallback to 0.4 silently un-flags 0.4–0.49 on a sheet printing «0.5-4.5».
- **Rules:**
  - A tail you add to one branch inherits every guard its sibling branches already have. Grep the guard (`thyroidCancerContext`) and apply it to each new tail.
  - "Conditional" means every sentence, not only the first one.
  - Before writing "the printed range still decides", probe it: is the key in `PRINTED_FIRST_KEYS`?
- **Second review:** I narrowed the model's tone context from "active" to "used" (`applied_conditions`). Dialysis then vanished from the prompt, because the dialysis branches never wrote that field. A Cr 8 `routine` finding reached the model with no mention of dialysis. **Before filtering on a field, grep that every producer writes it, and test every value of the set (P144-R8c).**

**N59 — A blocker was hiding the cause of its own emergency; removing it exposed what it had been hiding.** (P147; commit: this change.)
- **What happened:** pancytopenia was a fixed `emergency` with `blocks_others`. On a lupus-flare sheet it hid ten findings. ANA and complement kept only their first sentence, so anti-dsDNA 145 and C4 7 appeared nowhere, and the rheumatology/nephrology referrals dropped.
- **My first fix exposed two new bugs:**
  - The `kidney` routine finding came back saying «if the urine has no protein or blood… repeat in a few weeks», next to a GN finding whose urine had both.
  - Once cirrhosis stopped counting nephrotic albumin, albumin 2.9 had no number anywhere: `nephrotic_pattern` never quoted it.
- **Rules:**
  - `blocks_others` assumes everything less urgent is noise. Findings that explain the blocker are not noise (`keep_under_blocker`).
  - Turning a blocker off is a text change on every panel it covered. Re-run those panels and read every sentence that was hidden before, especially conditionals and «repeat in N weeks».
  - When a rule stops claiming a key, check that the remaining owner quotes the number (N52).

**N60 — A Graves sheet: calcium 11.2 with no explanation, "more than twice the limit" for ALT 1.8×, and TRAb re-requested though it was on the sheet.** (P148; commit: this change.)
- **What happened:**
  - `GroupedText.#relocate` moved the parenthetical «(این مقدار با آلبومین تصحیح شده؛ … 10.6.)» into the liver paragraph, because it names only «آلبومین». The calcium paragraph said 11.2, a number not on the sheet, with nothing beside it.
  - `liverVisit` said «بیش از دو برابرِ حدِ بالای طبیعی» whenever `liverBorderline` was false. Any high ALP makes it false.
  - «TRAb (TSH Receptor Ab)» was unmapped. The adapter hands routing a normalized key, `trabtshreceptorab`, where the parentheses are already gone.
- **My own slip, caught by the freeze diff:** the new iron-deficiency sentence said «فریتین این دو را از هم جدا می‌کند» on a sheet whose ferritin of 6 had already decided it.
- **Rules:**
  - A sentence-mover keyed on test names must not move a dependent clause. A parenthetical belongs to the sentence before it.
  - "Not X" with several reasons doesn't license one specific claim. Test the claim's own condition (ALT/AST ≥ 2×).
  - Structure in a printed name (`X (Y)`) is lost after normalization. Disambiguate on `t.name`.
  - A sentence that recommends a test checks that the test isn't already on the sheet (N8).

**N61 — A newborn's 17-OHP was called "normal for the age"; «Sodium 40 mEq/d» was a blood-sodium emergency.** (specs/027, P165; commits `68f68cf`…`06cda69`.)
- **What happened:**
  - P119's pre-puberty sentence was attached to every paediatric hormone, whatever the value. A 4-day-old's 17-OHP 80 (a CAH screen) got «این اعداد انتظارِ طبیعیِ همین سن است». So did DHEA-S 1200 at 7 y and testosterone 300 ng/dL at 5 y.
  - A bare «Sodium» row with a per-day unit was graded against the blood range: 40 mEq/d ⇒ «emergency».
  - Two of the five planned gaps (Cushing side by ACTH, DHEA-S > 700 in women) already existed. Only the probe showed it.
- **My own slips, caught by the probe, not the tests:** aldosterone 550 pmol/L was quoted «550 ng/dL», and IGF-1 in nmol/L was quoted «ng/mL». Both came from a unit hard-coded in the text.
- **Rules:**
  - A reassuring sentence is a claim about the value. Gate it on the direction it explains (`printed_low`), and name the rows it covers.
  - An adrenal marker on the reproductive-hormone route inherits that route's sentences. Give it its own reason.
  - A per-day unit is never a blood concentration (`PER_DAY_NEVER_SERUM`).
  - Quote the printed unit unless a conversion row exists. Never type a unit into a sentence.
  - Probe the spec's gaps before writing the plan. A secondary extraction's cut-off (ARR 23.6) can be absent from the guideline it claims to summarise (ES 2016 says 30).
- **Second review (medical FAIL, the code review agreed):**
  - I wrote "sodium is low" without reading sodium, and called an in-range osmolality "low".
  - I said "aldosterone is not high" for a row with no verdict.
  - I divided by a censored «<0.2».
  - I invented an "osmotic" label that is physiologically backwards (dilute urine is not glucose diuresis) and that hid a DI finding.
  - My score locks compared `healthScore().score`, a field that does not exist (undefined === undefined). **A test asserting equality must first assert it compared a number.**
  - **Rule:** every clinical claim in a sentence needs its own predicate on the value it names; a label's sentence is not licensed by the label.
- **Third review (P165-D):** a "child before adrenarche" rule had only an upper age bound, so a 5-day-old's physiologically high DHEA-S got «premature adrenarche» and a `soon` floor. A "low aldosterone" sentence ran before the check for the sheet's own «high» flag. **An age band has two edges: ask what the youngest age in it does to the analyte. A sentence about a value's direction is gated on the graded direction first.**
- **Repeated in P185-R** (commit: this change, caught by clinical and code review before deploy): the new hCG sentence fired beside a negative hCG on the same sheet, at hCG 8 and beside «Anti TPO: Positive», calling it «often transient»; the new no-verdict table state silently dropped the row from history, so «compared with last visit» showed two old visits under today's result. **A mechanism sentence needs the hormone level that produces it, the sheet's own negative result switches it off, and a gate on an antibody reads its qualitative and unread rows too. With no sourced cut-off, say the condition and keep the old cause.**
- **Repeated in P187** (commit: this change, caught by two reviews before deploy): P186 added «که آن هم پایین‌تر از حد طبیعی است» to a percent with no verdict (WBC 1.2, neutrophils 60 % read as low; ANC 720 left the text); my tests only had a printed range. Tightening the Hb floor sent many panels to the old «تعدادشان کم است» with RBC normal, high or absent, and flagged second-trimester Hb 10.8 from a source I never opened. **A verdict word belongs to the number that was graded. Widening a gate means re-reading every sentence the newly admitted panels reach, with the partner test low, normal, high and absent.**
- **Repeated in P186** (commit: this change, found on a live S05 run): P183 fixed «MCV 77 smaller than normal / listed as normal» for under-12 only; a 12-year-old still read «زیرِ ۸۰ … مرزی» and «طبیعی‌اند: MCV 77». **A contradiction fixed on one branch is re-probed on the sibling branch with the sheet that reported it.** The first version of the new headline, «کم‌خونی دارید …», reached a parent as «کم‌خونی دارد و گلبول‌های قرمز فرزندتان» (found after commit, before deploy; N12).
- **Repeated in P179** (commit: this change, caught by code and clinical review before deploy). Lowering the pregnancy TSH floor to 0.1 sent TSH 0.15 with FT4 2.6 to the card that says «often a lab error, routine». My replacement text then said «hCG or Graves» for any TSH in range, including TSH 1.5 at week 20. A censored «<0.2» was also read as normal, because `censoredIndeterminate` asked `getRef` without pregnancy. **Moving a range edge re-routes cards that read "not low", so read every card the moved value can now reach. A mechanism sentence (hCG, Graves) needs the TSH that mechanism produces. Every `getRef` caller gets the same context.**

**N65 — Reading one more row turned «این عدد» wrong for two numbers.** (P202; commits `f574269`, fixed in `afefd3a`, neither deployed.)
- **What was tried:** mapped «2 Hours …» to the 2-hour glucose, and added a «urine albumin concentration is not read separately» warning beside ACR.
- **What it did:** a diabetic with FBS and 2-hour glucose was told «این عدد برای تشخیص نیست» after two numbers; the results card's unread footnote still told the patient to check the urine albumin with a doctor, contradicting the new warning. The first commit's tests passed; the advisor found both.
- **Rule:** a mapping that admits one more row re-opens every sentence that counts rows (re-read number agreement). A sentence that replaces a warning must be checked against every other surface that renders the same list (`_engine.unread`, not only `ocr_warnings`).

**N66 — A number was called «normal» beside the index the lab flagged from it.** (P203; found reviewing sheet S16.)
- **What it did:** «انسولین 22» sat in «طبیعی‌اند» while the same sheet's HOMA-IR (computed from that insulin) was above the lab's limit and unexplained. P202's gate on the fasting caveat covered diabetics only, so HbA1c 5.9 was still told a repeat fasting glucose separates «پیش‌دیابت» from «طبیعی».
- **Rule:** leaving a derived index unmapped does not license a reassuring sentence about its inputs. A caveat gated for one population is re-checked against the other analytes on the sheet that make it false.

**N67 — A man was told menstruation can raise his albuminuria; the sheet's own eGFR 58 got no word.** (P204; sheet S17.)
- **What it did:** P146 gated «قاعدگی» in the haematuria rules only; `albuminuria_pattern` kept it for everyone. The printed eGFR was unmapped while the kidney card could quote a computed eGFR as «روی برگه نیست».
- **Rule:** a sex/age gate added to one sentence is grepped for across every rule that says the same word. Before quoting a computed index, check whether the sheet prints it.

**N68 — Regexes written through a patch script lost their backslashes, and the tests passed.** (P203 `4c05eb4`, deployed; P204 `74157a2`, caught before deploy.)
- **What was tried:** source edits as JS template literals inside a shell heredoc, `\\s` expected to land as `\s`.
- **What it did:** `homa[s_.-]*ir` and `estimateds+gfr` shipped: «HOMA IR» and «Estimated GFR» stayed «تفسیرنشده», a censored value with a leading space was quoted. Every test used the one spelling with no space.
- **Rule:** write regex-bearing patches from a file (Write tool, `String.raw`), then grep the added lines for the pattern as it landed. A name pattern is tested with every separator it claims to accept.
- **Repeat (P223, 2026-12-03):** `khanesh/src/onboarding/Intake.jsx` had `/^پلنs+/` (from `d2d5074`), so the active plan showed «پلن فعال: پلن طلایی». Found by the TS-parser regex scan over `khanesh/src` and `mobile/src`; the backend acorn scan never covered JSX. The same session's scanner and test lost a backslash through a heredoc twice — write regex-bearing scripts with the Write tool, not shell heredocs.

**N69 — A printed LDL 156 was called «not on this sheet».** (P205; sheet S18.)
- **What it did:** «LDL Cholesterol (Direct)» had no mapping (the method-suffix strip lists assay names only), so the rule saw no LDL and asserted its absence.
- **Rule:** a qualifier that does not change the analyte is stripped per analyte, never globally («Bilirubin (Direct)» is another test). A sentence saying a test is absent checks the unread rows, not only the mapped keys.
- **Repeated in P205 review** (commit `b096bf8`, caught before deploy): mapping the Direct LDL row removed its «تفسیرنشده» warning, and the TG ≥ 500 branch never mentions LDL, so 156 was said nowhere. **Making a row readable removes a warning: check that every branch that can now receive it says it.**

**N70 — Folding the CK card into the liver card dropped causes the standalone card states** (found in S19 review, fixed in P206).
- **What was tried:** P110 folded a mildly high CK into liver_pattern with its own shorter sentence.
- **What it did:** a 66-year-old cardiac patient was told only «ورزش»; statins, named by ck_elevated_alone, vanished, and nothing said not to stop the drug.
- **Rule:** when one card absorbs another, diff what the absorbed card says (causes, warnings) and carry over what still applies.
- **P206 review** (commit `4369110`, caught before deploy): the «do not stop your statin» gate read total bilirubin only, so it fired beside a high direct bilirubin; the printed-range note sat next to «muscle origin likely». **A safety gate reads every row that signals the same thing; a new sentence is read inside each card it lands in.**

**N71 — A kit-dependent analyte graded on a fixed range contradicted the sheet's own flag** (S22 review, fixed in P208).
- **What was tried:** FT4 stayed on Henry 0.7–2 while TSH and Anti-TPO on the same card used the printed range.
- **What it did:** a sheet printing `L 0.7` was listed under «طبیعی» and overt hypothyroidism was called «تحت‌بالینی», dropping the pregnancy sentence.
- **Rule:** when one panel member is graded on the printed range, check its partners; a verdict that flips the sheet's flag must at least be said.
- **Same S22 review (P208):** an antibody explained in the text was missing from the results list and abnormal count (`ungraded` is not serialized), and a link card's action survived the timeline stripper only as «به هر دو یافته اشاره کنید.». Check `_engine.tests` and the final recommendation list, not only the card text.
- **P208 review (before deploy):** «اول تیروئید … کم‌کاریِ آن» was gated on high TSH alone and told a TSH-high + FT4-high patient they were hypothyroid (the link card already did). A narrow-kit FT4 also turned a normal-TSH sheet into a pituitary referral. **Gate a diagnosis word on every partner value, and probe a new grading rule with the partner normal.**

**N72 — The overt-hypothyroid branch warned about pregnancy; the overt-hyperthyroid branch, which names methimazole, did not** (S24 review, fixed in P209).
- **What it did:** a 27-year-old woman with Graves' picture was told about antithyroid drugs and nothing about pregnancy; the final instruction came from the liver card and never named the thyroid; «این آنزیم‌های کبد» pointed at a paragraph not yet shown.
- **Rule:** mirror a safety sentence across the opposite-direction branch (and its variants: T3-only), and print the whole recommendation list, not the card.
- **Repeat (P222):** calcitonin > 100 got «نیازمندِ ارزیابیِ تخصصی» in its body but the generic «در بیماری‌های خوش‌خیم هم دیده می‌شود» in the top summary (P216). A summary built from a finding must carry the finding's strongest sentence, not a template.

**N73 — «Repeat in a few weeks is enough» sat next to a strongly positive Anti-CCP, and that number was missing from the results list** (S25 review, fixed in P210).
- **What it did:** a woman with RF 3×, Anti-CCP 12× and CRP 28 was told waiting was fine; the RF card spoke of Anti-CCP as a test still to be done; ESR was partly blamed on a mild anemia.
- **Rule:** a generic reassurance or «next test» sentence in one card must check what the other rows on the sheet already say. Third time for ungraded rows missing from `_engine.tests` (tumor markers, thyroid antibodies, autoimmune): a card that explains a value needs a row for it.
- **P210 review (before deploy):** trimming RF’s joint sentence assumed the CRP card always owns the final action; with qualitative CRP and a normal ESR another card does, and the sentence vanished. New rows with a titre string rendered as «1» (the site draws only numbers; mobile prints `value` raw). **Before removing a sentence because another card says it, gate on that card’s own firing condition; run new `_engine.tests` rows through `normTest`.**

**N74 — Three autoimmune cards each wrote a full essay, and the conclusion came last** (S26, fixed in P211).
- **What it did:** ~17 sentences with five «not a diagnosis» hedges and criteria points three times; headlines named antibodies never tested; a generic «Anti Phospholipid IgG» went unread.
- **Rule:** when a link card summarizes member cards, the members drop to their numbers (gate on the link’s own firing condition). Removing a referral suggestion because an action names the specialist must be decided where the final list is built: under an emergency that action is dropped and the referral would vanish.
- **P211 review (before deploy):** the new generic aPL pattern also matched the lipid test «Phospholipids»; and an action worded «X مطرح کنید و این برگه را همراه ببرید» lost its specialist when it was not the final one. **Probe a new name pattern with the non-antibody namesake, and read the list with another card in first place.**

**N75 — Three deficiencies and a 12× tTG-IgA on one sheet, never connected** (S27, fixed in P212).
- **What it did:** iron was blamed on menstruation and vitamin D on sunlight; iron was explained and warned twice; a pregnant woman with low folate was told only not to start folic acid.
- **Rule:** when one result explains others, the cards that own those others must say so. An action naming «فولات» is silently dropped by another finding’s `forbid`; print the final list. A test of a new sentence about a printed range must read the field the engine actually returns (`printedRanges`, not `printedRefsAll`).
- **Found in the pre-deploy review of the same fix:** with HbF raised the iron card dropped its cause although the anaemia card takes another branch; the new pregnancy sentence asked for a B12 that was on the sheet. A “this card owns it” test must follow that card’s branch order, and a sentence asking for a test must check the sheet first.

- **Repeat of N75** (fixed in P213): P212’s own folate wording asked for a B12 already on the sheet, said “this week” while the action said “routine”, asked a 13-year-old about planning a pregnancy, and said nothing to a pregnant woman whose low folate was owned by the macrocytic card. A new sentence must be read for every state of the numbers it names, for every owner of the finding, and as a non-final action.

**N76 — A normal tumour-marker sheet read like a warning** (S28, fixed in P214).
- **What it did:** six normal markers produced five per-marker caveat paragraphs (cirrhosis, Lewis-negative “a normal result is not reassuring”), «با پزشک مطرح کنید», and HE4 — unknown to the engine — got «حتماً با پزشک بررسی کنید».
- **Rule:** a caveat belongs next to the result it qualifies. A conditional sentence (cirrhosis, Lewis, “no printed range”) needs its condition on the sheet; an unknown analyte’s fallback warning is a finding of its own, so a common printed name must be mapped before it reaches a patient.

**N77 — The backup gateway was dead for days and nobody saw it** (fixed in P215).
- **What it did:** Hormouz dropped `google/gemini-2.5-flash`; every failover returned 404. When AvalAI started failing on images (2026-12-03) each photo retried for ~2.5 minutes and ended «نهایتاً شکست»; the log showed `Hormouz error … 404` on every attempt.
- **Rule:** a fallback that is only exercised during an outage must be probed on its own — list the gateway's models or send a tiny request — before you rely on it. A new backup model gets the photo-like/rotated sheet test, and reasoning models need `reasoning:{effort:"none"}` or they spend `max_tokens` thinking and answer nothing.

**N78 — A one-character misread erased an abnormal result and the summary denied it** (fixed in P216).
- **What it did:** with AvalAI returning 502, DeepSeek read «CA 125» on S29 as «CA 12S». The engine's name match is exact, so the row (52, printed range < 35) went to `unread`; the CA 125 paragraph and its benign-causes sentence vanished, and the model — which never saw the row — wrote «فقط CA 19-9 کمی بالاتر از محدودهٔ مرجع است». The only trace was «موتور تفسیرشان نمی‌کند: CA 12S».
- **Rule:** text the model writes about "the sheet" only covers what the engine passed it. When a row goes unread, anything that summarises the sheet must say so. Fix it once for every misread (unread row outside its own printed range ⇒ the summary and warning say it), not with an alias for one typo (N2).

**N79 — A review fix removed the only word that explained a row** (`5126d3f`, fixed in `69651b0`).
- **What it did:** P220's infection text said the culture «نوعِ باکتری را مشخص می‌کند». On S32 (culture «Mixed growth») that was false, so I removed the clause and deployed. That clause was the only «باکتری» in S32's findings (nitrite negative), and the unexplained-row net matches row names to words. «Bacteria (Moderate)» went back to «چیزی نشان می‌دهند ولی توضیح داده نشده‌اند» in production.
- **Rule:** before deleting a word from `must_say`, grep `QUAL_WORDS` for it: the unexplained-row net depends on it. Run the 33-sheet diff on *every* text change, including review fixes made after deploy.

**N80 — A number parser assumed one thousands separator** (`7a1bdc9`, fixed in `0b87a28` before deploy).
- **What it did:** `cfuOf("100.000 CFU/ml")` returned 100, so a significant culture would have been told «کمتر از ۱۰۰٬۰۰۰».
- **Rule:** a sheet's number formats come from many labs. When parsing printed counts, test «100,000», «100.000», «100 000», «10^5», «10⁵» and Persian digits together.
- **Repeat (P222):** `parseReference("150.000-450.000")` gave 150–450, so P216's net called an unread platelet count of 250000 «بیرون از محدوده». Graded rows were fine (unit conversion); only the unread-row net used the raw parse.

**N81 — A later net silently disabled an earlier one** (P123 group assembly vs. P105-M35; found 2026-12-03 in the full 33-sheet review).
- **What it did:** M35 sends an empty model reply (`{}`) to the engine fallback. P123 then started filling `interpretation` from `must_say` *before* that check, so `{}` passed it and the page had no summary — 22 of 33 reference sheets showed `SUMMARY: undefined`, and nobody read that line. The fallback path also skipped `condenseRecommendations`, so a model error returned the uncondensed 20-line request list. M35's test only asserted `interpretation`, which the assembly always fills.
- **Rule:** a net's check must read the model's raw output, not a field another net already rewrote. A net's test asserts every field it protects, and the 33-sheet output is read for `undefined`, not only diffed.

**N82 — Two parsers that each normalised digits their own way** (found 2026-12-03, number-format sweep).
- **What it did:** the adapter reads «۶» as 6, but the smear row has its own `blastPct`, which did not; «Blasts ۶ %» became «تفسیر نشد» and the `soon` blast finding vanished. The free-text smear parser also split «Blasts 22.5%» at the decimal point, so ≥20% blasts lost their percentage and their emergency.
- **Rule:** every parser of a printed value gets the same format sweep (Persian/Arabic digits, «٫», decimals, thousands separators). Run it across all sheets (`mutate.mjs` approach); don't trust that "the adapter normalises digits" covers a side channel.

**N83 — An unknown urine row on a mixed sheet vanished** (found 2026-12-03, misread sweep).
- **What it did:** on the photo path an unrecognised urine-page row goes to `qual` as «Urine X», not to `unread`. On a sheet with blood tests too, the unexplained-row net only checked a closed list of dipstick names, so «RBC 15-20» misread as «RBQ» (S26, S33) appeared nowhere. The same misread on a urine-only sheet was named.
- **Rule:** when a net narrows its scope to avoid false alarms (CRP, troponin), narrow by the property that defines the false alarm (not a urine row), not by a list of the rows you happened to know.

**N84 — A conditional red flag asked about something the sheet already showed** (P221 → P224, S33).
- **What it did:** the stone-crystal action said «اگر دردِ پهلو یا خون در ادرار دارید، زودتر مراجعه کنید» to a patient whose same sheet had Blood 2+ and RBC 15–20. P221 gated that clause only on the UTI finding, so the hematuria case stayed broken.
- **Rule:** an «اگر … دارید» clause is checked against the sheet's own rows, not against one other finding. When gating it, grep every row the condition names (here: urine blood and RBC), and gate on the row, because the finding that owns the row can hand off to another rule.

**N85 — Dropping a timeline sentence orphaned the sentence after it** (found 2026-12-04, 33-sheet offline review; fixed in P225).
- **What it did:** under another finding's final instruction, a non-final action loses its unconditional timeline sentence. «نوبت عادی. معمولاً این آزمایش چند هفته بعد تکرار می‌شود.» left «این آزمایش» with no referent on an 8-finding sheet (S13). «در اورژانس بگویید پتاسیمتان 5.9 بوده…» was itself classed as timeline (it says «اورژانس») and dropped, so the ER never heard the potassium value (S08).
- **Rule:** an action sentence after a timeline sentence must name its subject («آزمایشِ TSH», not «این آزمایش»). A sentence that carries information for the clinician is content even if it names a place. Check every multi-finding sheet's recs for pronoun-led items.

**N86 — A guard against an OCR misread hid real high iron** (P189 → reverted in P229, 2026-12-05).
- **What it did:** after one photo put the TIBC value (323) on the iron row, P189 withheld any iron of 200–349 µg/dL that was over 2× its printed limit whenever a TIBC/UIBC row was blank. A real iron of 240–349 next to an unfilled TIBC row became «تفسیر نشد»; on a sheet with nothing else abnormal the urgency fell from routine to none. The owner rejected it: «آهنِ بالا باید تفسیر شود».
- **Rule:** fix an OCR misread at the reading step (prompt, upright image, re-read), not by withholding a plausible value in the engine. A guard that hides a number has to be justified by that number being impossible, not just unlikely.

**N87 — CBC's home category was decided by list order, so its Google description said «badkimi»** (SEO review 2026-12-09; this change).
- **What it did:** `extraBySlug` treated the explicit `PRIMARY_CAT_EXTRA` entry as a hint that only counted if the item was also listed in that guide. CBC was declared `wellness` but was not in the wellness item list, so the fallback chose the first guide that listed it — «نشانگرهای سرطان» — and both the breadcrumb and the meta description of `/test/cbc` came from that item: «اولین چیزی که در بدخیمی‌های خونی غیرطبیعی می‌شود». The commonest checkup page on the site opened with a cancer sentence, and its «related» links were tumour markers instead of Hb/MCV/ferritin. ۲۶ مورد دیگر در همان جدول همین حالت را داشتند (پنل‌ها)، بی‌آنکه کسی ببیند.
- **Rule:** when a mapping table exists *because* array order is untrustworthy, the table must win even when the data it points at is incomplete — otherwise a missing list entry silently re-enables the bug the table was written to stop. Read the rendered `<title>`/description of the highest-traffic page, not the React page: the meta description comes from the catalogue item, not from the article body.

**N88 — The urgency-verification gate could not see every marker that can trigger an emergency** (PR #1, 2026-12-20; fixed in this change).
- **What it did:** `urgencyEvidence.checkUrgency` only checked the original 18 markers. A sheet with HCO3 8, lactate 10, ammonia 300, Hct 15, lymphocytes 100, urea/BUN high, random glucose 20, 2hpp 20, or INR 12 was published as an emergency even when the unit was missing or unrelated; the engine accepted those units and the guard never looked. The same hole existed for the DIC markers PT, fibrinogen and D-dimer. `alternate` also missed random/2h glucose, so a unitless 20 fell to «soon» instead of verification.
- **Rule:** a safety gate's marker list is part of its contract. Derive it from every pattern that can return emergency, then test each marker with a missing and an unrelated unit; a new emergency rule without a guard test is an untested promise. Equivalent units (L/L Hct, mg/dL lactate, g/L fibrinogen, µg/mL FEU D-dimer, s PT, ratio INR) must stay valid and not become false verification.

**N89 — Encoding two-range discordance as `abnormal: null` erased charts, dropped rows into «بدون حکم», and let PSA age labels become fake chart ranges** (found 2026-12-22, P244).
- **What it did:** (1) `referenceRow` overwrote discordant rows (e.g. Hb 17.2: lab 13–17 vs Azmayar App 13.7–17.5) with `abnormal: null, verdict: "context"`, which made both web (`resultModel.js`) and mobile (`engine.ts`) return `null` for the chart and pushed the row into «بدون حکم» on mobile while `erythrocytosis_who_screen` still wrote «داخل محدودهٔ آزمایشگاه» next to `explain()`'s «بالاتر از محدودهٔ چاپ‌شدهٔ آزمایشگاه». (2) `tumor_markers.js` split PSA age bands only on `\n`, failing when OCR collapsed newlines to spaces, AND sent the raw multi-band string (`40-49 years: <2.5 ...`) in `range`, so web/mobile range parsers plotted `40–49` (patient age!) as the PSA reference band. (3) `groups.js` kept `erythrocytosis*` under `anemia` and `prompt.js` still sent `{ title: "کم‌خونی و آهن" }` to the LLM.
- **Rule:** never hide a two-range disagreement behind `abnormal: null` alone — carry explicit structured `ranges: { lab, engine, discordant, chartable }` and `clinicalThresholds` as the single source of truth for charts, tables, mobile, and PDFs; send only the selected age-specific interval as the chartable PSA range; and derive group titles from active findings in both deterministic rendering and the LLM prompt payload.


**N90 — Censored `<10.0` hCG treated as pregnant, `printedNormal` listed as normal, and Iranian unit/OCR variants broke valid sheets** (found 2026-12-23, 48h production review; fixed in P246).
- **What it did:** (1) `hcgState` checked `u.value > 5` without checking whether `u.raw` started with `<`/`≤`, so a negative lab result `BHCG = <10.0 mIU/mL` (lab cutoff `0–10`) told a 45-year-old woman she was pregnant (`72a9bb7b`). (2) `printed.js` and `prompt.js` excluded discordant rows only when `labState !== "within"`, so `printedNormal` rows (Ferritin 29 in an 82yo with Hb 8.2; TG 179/167/189; pediatric Hb 15.1) appeared as abnormal in the text AND in «مواردی که در محدودهٔ طبیعی‌اند» right below. (3) `unitGuard.js` rejected OCR `I→l` (`mlu/ml`, `mlu/L`) and common Iranian spellings (`flit`, `pgr`, `Micgr/dl`), causing 4 pregnancy tests to fail as `_uninterpreted` and dropping MCV/TSH. (4) Trailing colons (`Appearance:`, `Blood:`) and dotted `e.G.F.R` (58.8 = CKD stage 3) went to `unmapped`.
- **Rule:** every threshold check on a value that can carry `<`/`≤` must inspect the operator first (censored below a cutoff can never prove above a lower cutoff); every normal-list / normal-count check must test BOTH `labState === "within"` and `engineState === "within"` (and `!g.printedNormal`); and `unitGuard` / `adapter` must strip label punctuation (`:`) and cover verified OCR `I→l` and Iranian lab unit spellings.

**N91 — `PATIENT_MISMATCH` only offered «cancel» or «force wrong profile», causing family sheets to run with pediatric/opposite-sex ranges** (found 2026-12-23, 48h production review; fixed in P247).
- **What it did:** Out of 25 age/sex mismatch events in 48h (11 stopped, 14 continued), 10/10 sex mismatches were female sheet on male profile, and users uploading a family member's sheet clicked «ادامه بده» to see a result — interpreting a 29yo adult with 4yo pediatric ranges (`91ad73b3`) and a 71yo woman with 47yo male ranges (`62212496`).
- **Rule:** Offer an explicit `useSheetPatient: true` option («با مشخصاتِ روی برگه تفسیر کن») that isolates the run from the account owner: use only the sheet's printed `{ age, sex }` via `sheetOnlyPatient`, drop profile `conditions`/`pregnant`/`gestWeeks`/`birthGA`, omit `priorLabs`/`priorHistory`, and skip `recordAnalysis` (both direct and post-payment) so another person's labs never corrupt the account owner's clinical grading or longitudinal trend history.

**N92 — Fixing one `<X` bug on HCG left identical censored-`<X`, `Negative`-with-number, and `m²` unit holes in Troponin, hs-CRP, RF, HbA2, nephrology, and `unreadOutOfRange`** (found 2026-12-23 via property-based audit; fixed in P248).
- **What it did:** Scanning the entire ruleset with property-based tests (`invariants.property.test.js`) immediately uncovered 6 latent class-level bugs before any patient hit them: (1) `hs-cTnI = "<50 ng/L" [ref <14]` fired a false **emergency MI** (`troponin_hs_above_99th`); (2) `hs-CRP = "<3.0 mg/L"` fired `hscrp_ascvd_risk`; (3) `HBA2 = "<8%"` was graded `high` (beta-thalassemia trait); (4) `RF = "<20"` and `CRP = "<1.0 mg/dL"` skipped `censoredIndeterminate`; (5) `patterns_nephrology.js` still tested raw `ungraded.HCG.value > 5`; and (6) `parseReference(">=60 mL/min/1.73 m²")` returned `null` because the sex-splitter matched the `m` in `m²` as "Male"!
- **Rule:** Whenever a clinical safety bug is fixed on one analyte, audit the whole class across all rules and encode the invariant in `invariants.property.test.js` over `Object.keys(ADULT_REFS)`, tumor markers, serology, and `unreadOutOfRange`, alongside non-intrusive OCR row-copy and mathematical cross-field guards (`ocrInvariants.js`).

**N93 — `Calprotectin >1000` missed twice (alias + semicolon ref), `NRBC ٪` flipped back to `NRBC_ABS`, `HBc Ab (IgM) 0.06` ignored printed cutoff, and `*_PCT` keys leaked raw names** (found 2026-12-24, 24h production review; fixed in P249).
- **What it did:** (1) `Calprotectin Ag (Fecal) = >1000` (`Normal value: 5-50; Positive value: >50; ...`) missed `serology.js` aliases AND `parseReference` returned `null` on semicolon-separated labelled bands, so `unreadOutOfRange` missed it and returned `routine` ("normal"). (2) `unreadOutOfRange` skipped duplicate multi-page rows (`if (hits.length !== 1) continue`), hiding `Sodium 130/132` vs `136-145`. (3) `adapter.js` only checked ASCII `u.includes("%")` in the `*_PCT → *_ABS` fallback, flipping `NRBC 0.0 ٪` right back to `NRBC_ABS` and causing `VERIFY_REPORT` (`d81b396c`/`057bea95`/`98e574dc`). (4) `isQualitative` never populated `serologyRef`, so `antiHbcBuild`/`antiHbsBuild`/`asoBuild` ignored printed cutoffs like `Nonreactive < 1; Reactive >= 1`; `cleanPrintedRef` also truncated `Positive: >=20; Negative: <20` to `Positive: >=20`. (5) All 6 `*_PCT` diff keys were missing from `FA_NAMES`, leaking raw `MONO_PCT`/`EOS_PCT`/`BASO_PCT`. (6) `server.js` repeated duplicate `unmapped` names and emitted `reviewNotice` value conflicts on top of `valueConflictLines`.
- **Rule:** Check `parseMultiBandRef` on labelled `;`/`|`/`\n` references; allow `unreadOutOfRange` to report multi-page duplicates when all parseable hits agree out of range; use normalized `isPercentUnit` (including `٪`/`percent`/`/100 WBC`) everywhere `_PCT` vs `_ABS` is checked; share `numericCutVerdict` + `serologyRef` across all qualitative serology builders and never truncate a two-sided `Positive + Negative` ref; and enforce `FA_NAMES` completeness across `NAME_MAP`, `AI_KEYS`, and diff `%` keys via `PROP-6`.

**N94 — Scale-converted rows skipped dual-range checks (`WBC 4000 /µl` → «مغز استخوان»), `verificationSoft` rows leaked into «تفسیر تخصصی در دسترس نیست», and `HbA1c برای پایش` bypassed `SUGGEST_TESTS` dedup** (found 2026-12-25, post-P249 production review; fixed in P250).
- **What it did:** (1) `referenceContext.js` skipped any row with `Number(t.value) !== g.value`, so `WBC = 4000 /µl` (inside lab range `3900–11500`) lost its lab-range comparison and triggered «گاهی بررسی مغز استخوان» in `leukopenia` (`550b143f`). (2) `adapter.js` pushed `verificationSoft` rows (`PDW`/`MPV`/`T.S.H (ELISA)`) into `unmapped`, causing `server.js` to tell the patient both "unit incompatible" and "specialized interpretation not available" for the same rows (`550b143f`). (3) `adultRangeInChild` printed adult `RBC 4.5–5.9` even when the lab's printed `3.9–5.4` agreed and appeared in the card (`550b143f`). (4) `Gran%`/`Gran#`, `ABO group`, and urine `Acetone` fell into `unmapped` (`570d9dff`, `6d9a2f5e`). (5) `engineSummary` repeated two near-identical glucose headlines (`glycemia` + `severe_hyperglycemia_uncertain_ketosis`), `HbA1c برای پایش` wasn't in `SUGGEST_TESTS` so `HbA1c` was recommended twice, and pediatric `GLU_F` printed `54.05–108.11`.
- **Rule:** Scale printed lab bounds by `gradedVal / rawVal` (with magnitude guard) in `referenceContext.js` before comparing; track `verificationSoftNames` so soft unit rejections never enter `notRead`; check `!printedRangeAgrees(x, e)` in `adultRangeInChild`; register every `"X برای پایش"` string in `SUGGEST_TESTS`; and round converted pediatric `GLU_F` bounds to clean integers.

**N95 — Non-emergency `EMERGENCY_TRACKED_KEYS` unit mismatches (PLT) and multi-value conflicts (PRL) blocked entire sheets with 422 `VERIFY_REPORT`, leaving users with zero interpretation** (found 2026-12-26, 24h production review: `6dc3006b`/`4c36d8bc`/`f4047316` and `6bdf0ac2`/`a886e4ec`/`5dba366f`; fixed in P251).
- **What it did:** (1) `adapter.js` kept `EMERGENCY_TRACKED_KEYS` (such as `PLT`) out of `verificationSoft` so `checkUrgency` could shadow-grade them; when `PLT` was normal (not urgent), `checkUrgency` returned `null`, and `requiresReview` hard-blocked the entire multi-test sheet with 422 `VERIFY_REPORT` (and on confirmed-emergency sheets, the bad-unit row stayed in `graded`). (2) `reviewNotice` treated every `valueConflicts`/`unitlessConflicts`, `suspectIntervals`, unverified `U24_PROT`, and ambiguous `PCT` as whole-sheet blockers even when dozens of valid rows were present on the same report.
- **Rule:** After `checkUrgency` runs (preserving unverified emergency pre-payment safety nets), run `isolateUnreliableRows` (`rules/rowIsolation.js`) to strip ONLY the non-emergency unreliable/conflicting rows (unit mismatches, multi-value conflicts except emergency-driving ones like `VC1`, suspect low-confidence inverted intervals, unverified `U24_PROT`, and ambiguous `PCT` with immediate-review notice), re-run the engine on remaining valid rows, record excluded raw names in `_engine.unread` (`unmapped`) and `verificationSoftNames`, announce excluded test names immediately in `summary` and `ocr_warnings` (via `faName`, adding `U24_PROT` to `FA_NAMES`), and return full 422 `VERIFY_REPORT` only when zero interpretable rows remain (or `checkUrgency` fires without an independent emergency). Also fixed four companion classes from the same 24h review: microgram/micro-IU/micromole unit prefix variants (`unitGuard.js`/`patterns_trace_elements.js`), 25-OH Vitamin D naming class (`adapter.js`, guarding `1,25-(OH)2`), general derived ratio matcher `derivedRowBases`, and urine spelling variants + case-insensitive `urineNegativeFa` + deterministic `engineSummary` for info-only negative urine sheets.

**N96 — Combined Urine+Stool page overwrote `Urine RBC 5-10` with stool `RBC: Not Seen`, shifted CBC diff ranges falsely flagged normal lymphocytes (`2500`), and `PATIENT_MISMATCH` fired before `NOT_LAB_SHEET`** (found 2026-12-28, 48h production review: `5a8f1db8`, `89126db4`, `0045449d`, `37cd815e`, `b45f7eb8`/`c909739a`, `2061453a`, `aecdc0f4`, `ad151ed5`, `8fe849a4`/`f3a159bb`, `1c0660a3`; fixed in P252).
- **What it did:** (1) On a single page containing both urinalysis and stool exam without OCR `section` labels (`5a8f1db8`), stool `RBC: Not Seen` fell into `onUrinePage` and overwrote `qual["Urine RBC"] = "5-10"`, completely hiding microscopic hematuria (`routine` instead of `this_week`). (2) OCR merged `Neutrophils #`'s multi-line reference with `Lymphocytes #` (`89126db4`), shifting Monocyte range `0.2-0.9` onto `Lymphocytes # = 2.50` and flagging normal `2500` as abnormal with zero warnings. (3) `unitGuard.js`/`units.js` rejected `/Lit` (`TSH 2.4 mIU/Lit` in pregnancy week 25), `flt` (`MPV`/`PDW`), `Milion/uL`, `x1000/mici`, `x million/m`, and `1000/Unit`, dropping critical CBC/thyroid markers and causing `differential_without_wbc` to falsely claim "WBC is not on the sheet". (4) Missing aliases dropped `Platelete Count` (thrombocytopenia `125`), `Erythrocyte Sedimentation Rate(ESR 1 hrs)` (`21`), `Thyroxine (T4)`, parenthetical lipid ratios, `SSA(Ro) Ab`, `Lupus anti coagulant IgG`, `Anti .centromer (Im.Blot)`, `Wright Agglutination Test`, and `Adult male:;` age-banded `Free PSA`. (5) `server.js` checked `PATIENT_MISMATCH` before `NOT_LAB_SHEET`, forcing users uploading non-lab documents with mismatched patient metadata through a wasted second OCR call; `supplement.js` prepended "covers only interpreted rows" onto uninterpreted (`no_engine`) sheets; and 7 negative/unsure autoimmune headlines lacked predicates.
- **Rule:** Track ordered stool-exam section activation per combined Urine+Stool page (reset by urine-only anchors, never intercepting `isHpyloriKey`), never overwrite a non-negative `Urine` qual value with a negative one, and enforce physiological lineage plausibility bounds + multi-range bleed shift detection across all 5 CBC diff lineages (`#` and `%`). Normalize `/lit(er|re)`, `flt`, `milion`, `/mici` at the family level in `units.js`/`unitGuard.js`; always check `NOT_LAB_SHEET` before `PATIENT_MISMATCH`; skip `supplement` scope prefix on uninterpreted summaries; keep `QUAL_WORDS` in sync with abbreviated labels (`Ep.Cells`, `centromer`, `lupus anti coag`); and verify `IDENTITY_LABEL` never strips analyte names like `HLA-DR`.

**N97 — Flow cytometry CD panels misread as 3-part CBC differentials, `stripUnmeasuredClaims` deleted primary summary findings leaving dangling «همچنین…», infant 45d received smoking/exercise lipid advice, CT angiography bypassed `NOT_LAB_SHEET`, and pre-deploy integrity audit caught `mm3` `*_ABS` inversion & cross-page flow leakage** (found 2026-12-30, 48h production review + rules integrity audit: `df5974c9`, `fcafd2d0`, `62056345`, `6506dfd5`, `7babd884`, `be0da353`, `97d2abc9`, `aeced8c0`, `d50dd3bd`/`dea8586d`, `5320f8fd`; fixed in P253).
- **What it did:** (1) On a 17-row immunophenotyping sheet (`df5974c9`: 15 `CD*` markers + `Granulocytes/Monocytes/Lymphocytes %`), the engine dropped all `CD*` markers to `unread` and treated the 3 lineage fractions as a routine 3-part CBC differential (`differential_without_wbc`). (2) `stripUnmeasuredClaims` matched `"آهن"` in the LLM's summary sentence about low ferritin (`iron_deficiency_panel`, no serum `IRON` on sheet) and deleted the entire first sentence of `summary`, erasing both `this_week` findings (`Ferritin 12.9`, `TSH 9.5`) and leaving a dangling `"همچنین سطح ویتامین D..."` (`fcafd2d0`). (3) A 45-day-old infant (`62056345`) received adult HDL advice ("ورزش منظم و ترک سیگار") and `CK-MB` chest-pain warnings (`6506dfd5`). (4) Coronary CT angiography reports with 32–39 tabular vessel/calcium-score rows bypassed `NOT_LAB_SHEET` into `no_engine` (`d50dd3bd`/`dea8586d`). (5) Pre-deploy integrity audit additionally caught: `rawCountUnit("mm3")` returning `false` in `adapter.js` (inverting `Absolute Mono Count = 72 mm3` into `72,000` monocytosis on `7babd884`), sheet-wide `detectFlowSheet` stealing CBC/PBS/MPO-ANCA rows from page 1 when page 2 is Flow Cytometry, `W.B.C 7200 /ul` hijacked into `Urine W.B.C` (`urine_pyuria_alone`), stool-first combined Urine+Stool swallowing `Color: Yellow`, `Rh factor: Positive` beside `Blood Group` leaking as `unreadQual`, negative-regex drift across `QUAL_NEGATIVE`/`URINE_NEG_VALUE`/`qualState`, and 7 unreachable `NAME_MAP` keys.
- **Rule:** Parse flow cytometry CD-marker panels in a per-page isolated `e.flow` channel (`detectFlowPages`, `flow_cytometry.js` / `patterns_flow_cytometry.js`) grounded in WHO 5th / ELN 2022 / EuroFlow / Bethesda 2006 guidelines, guarding `MPO` with antibody units/cutoffs, serum `mg/L` light chains, and CBC blood pages (`hasBloodCbcOnPage`) per N25. Keep `rawCountUnit` aligned with `unitGuard.js` (`mm3`/`cmm`/`cu.mm`) and guard `*_ABS` scaling against printed `/µL` ranges; keep blood count rows (`isBloodCountRow`) out of `Urine` qual; reset `stoolSectionActive` when urine `Color`/`Appearance` starts after stool; treat qualitative `Rh factor` beside `Blood Group` as blood-group metadata while keeping `NAME_MAP.rhfactor = "RF"` (`P218-3`). Authorize engine-finding vocabulary in `stripUnmeasuredClaims` and rebuild dangling/empty summaries deterministically from engine headlines; guard infant (`<2y`) and pediatric (`<16y`) lifestyle/symptom text; enforce deterministic `looksLikeNonLabReport` before `no_engine`; accept same-scale dual parenthetical units in `unitGuard`/`units`; strip section prefixes on stool rows (keeping numeric/positive stool microscopy in `unmapped` per M26); harmonize negative qualitative regexes across `qualState`/`DIPSTICK_VALUE_RE`/`URINE_NEG_VALUE`/`QUAL_NEGATIVE`; include `normal|طبیعی` in serology `negWords`; and keep `MM6` non-silence and `PB3` child-voice invariants intact.

**N98 — Comma-formatted `/mm3` WBC/PLT counts broke `scalePrintedBounds` (`10 < 4000–10000`), `ageBand` collapsed 37-day infant and 12-year-old into one `"child"` band, `glycemia` called normal `HbA1c 5.3%` prediabetic & gave diet/exercise advice to a 37-day infant, and OCR-reversed `µl/`/`µ/l` dropped WBC/PLT** (found 2027-01-01, 48h production review: `67ef9aab`, `e6c32024`, `1b0d2996`, `1eb58a56`, `245cb10c`, `42b7e6e2`, `d2af7eae`; fixed in P254).
- **What it did:** (1) `scalePrintedBounds` called bare `Number("10,040")` → `NaN`, returning unscaled `4000–10000` and `140000–450000` against `WBC = 10` and `PLT = 267` (`67ef9aab`), falsely reporting both as "below lab printed range" while `10,040` was actually above `10,000` (`adapter.js` also truncated `10.04` to `10`). (2) `ageBand` grouped 28d–16y into `"child"`, letting a 12-year-old's normal `Creatinine 0.82` run silently on a 37-day-old profile (`0.15–0.44`) and fire false `kidney` (`this_week`, `e6c32024`). (3) `glycemia` fired adult prediabetes (`GLU_F 103`, diet/exercise) on a 37-day-old infant (`e6c32024`), counted normal `HbA1c 5.3%` in `"این عددها در محدودهٔ پیش‌دیابت هستند"`, and left `GLU_F 103` in `normalRangeParagraph` (`1b0d2996`). (4) Bidi/OCR-reversed `µl/` and `µ/l` failed `unitGuard` on `WBC 8200` and `PLT 168000` (`1eb58a56`), cascading into false `differential_without_wbc`, while `MIX(MON&ESO*` missed `DIFF_MIXED_RE` because `norm()` preserves `&`. (5) `TSH 2.17 mIU/mL (ref 0.5-5.0)` (`1b0d2996`) and `Beta-HCG 0 ng/mL (ref <10 Negative)` (`245cb10c`) were rejected despite unambiguous printed references. (6) `parseReference` missed `Premenopause`/`Postmenopausal` prolactin bands (`d2af7eae`); `smear_rbc_size` called `printedNormal` MCV 78 "طبیعی است", `hct_rbc_high`/`erythrocytosis` mixed "شما"/"کودک" at age 12, and `engineSummary` left `printedNormal` rows uncounted when `referenceContext` was disabled (`42b7e6e2`); and `Pathologist Comments` (plural), normal derived `Non-HDL`, matching `Risk Factor`, and low-risk `FIB-4` went to `unread`.
- **Rule:** Parse thousand-separated numeric strings with exact power-of-10 matching and rounding tolerance in `scalePrintedBounds` (never returning unscaled 1000× intervals), and retain 2 decimals on scaled `WBC`. Split `infant` (`<1y`) from `child` (`1–16y`) in `ageBand` with a `≥4y` intra-child mismatch guard (tolerating 11mo↔1y transition). Guard `glycemia` prediabetes off `<2y` infants, only count `HBA1C >= 5.7` as prediabetic, and populate `not_normal` for prediabetes keys. Normalize Greek-micro `µ/l` (before `[µμ]→u`, never Latin `U/L`) and trailing-slash `µl/`/`mm3/` as `/µL` across `unitGuard`/`unitDisplay`/`adapter`. Rescue `TSH mIU/mL` and `HCG ng/mL` strictly via confirming printed reference intervals (`basis: "reference"`), keeping unconfirmed rows in `verificationSoft`. Parse `Premenopause`/`Postmenopausal` bands conservatively (`<45` / `>55`, ambiguous `45–55` → `null`, female-only). Align `hct_rbc_high`/`erythrocytosis` third-person child wording with `CHILD_VOICE_MAX_AGE = 12`, mark `printedNormal` distinctly in `smear_rbc_size`/`engineSummary`, match plural comment headers and verified normal derived lipid/FIB-4 rows, and rebuild LLM summaries starting with `"این معمولاً یعنی"` or `"چندین مشکل در سلامت"`.
