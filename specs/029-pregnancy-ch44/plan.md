# Implementation Plan: Pregnancy (Tietz chapter 44)

**Spec**: [spec.md](spec.md) · **Date**: 2026-11-28 · **Register entry**: P176

## Technical Context

Backend only (`khanesh-server/rules/`), plain Node ESM, tests with `node --test`. No frontend, server or prompt change. Pregnancy and gestational week already arrive as `e.pregnant` and `e.gestWeeks` (`adapter.js`).

## Constitution Check

- I (engine decides): all logic in rules; no prompt edits. PASS.
- II (missing ≠ normal): every feature is three-state; absent rows are named "not on the sheet", never counted. PASS by design; probe checks it.
- III (measure): before/after from `snapshots/probe_ch44.mjs`; suite counts measured, not quoted.
- IV (fail first): each new test run against `HEAD` before the change (N10).
- V (Persian): new strings through `faName()`; no keys in patient text (M38 guard).
- Clinical constraints: D1–D7 owner-approved, recorded in P176 with "chapter not opened".

## Design

1. **New module `rules/patterns_pregnancy.js`**, spread into `RULES` in `patterns.js`, ids added to `groups.js`:
   - `pregnancy_preeclampsia_labs` (owner 3): declared pregnancy, week ≥ 20 or unknown, and platelets < 100, creatinine > 1.1 or urine dipstick protein ≥ 1+. Urgency per D1. Below 20 weeks, creatinine > 1.1 alone gives an early-pregnancy variant (`this_week`, obstetrician, no pre-eclampsia words). Steps aside when HELLP or 24-hour protein fires.
   - `pregnancy_liver` (owner 4): declared pregnancy, AST, ALT or bilirubin high or bile acids above the printed range, and owner 3 not firing. Urgency per D1/D2, bile acids `soon`, else at least `this_week`. Causes depend on week (≥ 20: pre-eclampsia family, cholestasis; ≥ 28 or unknown with bilirubin: acute fatty liver; < 20: severe vomiting, conditional).
   - `bile_acids_result`: non-pregnant above range `this_week` (D5); pregnant with no printed range `routine` asking to show the obstetrician.
2. **Post-processor `applyPregnancyOwners` in `patterns.js`**, after `applyGasOwner`: when owner 3 or 4 is present, remove `kidney`, `isolated_thrombocytopenia`, `proteinuria_pattern`, `liver_pattern`, `bilirubin_total_alone`, `hyperuricemia`, `alp_isolated` and raise the owner to the highest removed urgency, rebuilding its action from that urgency (N20, N29). Emergencies from other owners (`severe_thrombocytopenia`, `bilirubin_emergency`, `creatinine_emergency`, `hypoglycemia`) stay.
3. **Bile-acid row**: `BILE_ACID` in `NAME_MAP`, `FA_NAMES`, `PRINTED_REF_ONLY_KEYS` (printed range only, D3), `UNIT_KEPT` (no-range row keeps its unit).
4. **Wording (Story 4)**, each gated on pregnancy and the expected direction, inside the owning rule: `creatinine_low`, `magnesium_abnormal` (low), `total_protein_abnormal` and albumin-low owner (no proteinuria or feature), `thyroid` (total T3 high), `aldosterone_renin_result` (high), `glycosuria_pattern` (normal fasting sugar), `hyperuricemia` (pregnancy variant without gout drugs), `normal_ag_acidosis` and `bicarbonate_low_moderate` (no pH: no "acidic" claim; D6 sentence from 20), CK low (new routine line). `proteinuria_pattern` drops «اگر باردار هستید» for declared pregnancy.

## Tasks (execution order) and verification

| # | Task | Verify |
|---|---|---|
| T1 | Write failing tests `rules/pregnancy029.test.js` for W1–W10, M1–M2, G1–G3, ownership, non-pregnant unchanged | run on `HEAD`: red |
| T2 | Bile-acid row (3) | `node --test rules/pregnancy029.test.js` M1 cases |
| T3 | Owners 3 and 4 + post-processor (1, 2) | Story 1–3 cases |
| T4 | Wording (4) | Story 4 cases |
| T5 | Probe after: `snapshots/ch44_after.txt`; diff with before | read every changed sentence, adult, inpatient voices |
| T6 | Sweep: 5000 random panels non-pregnant unchanged; pregnancy never lowers urgency; worse value never lowers urgency at weeks unknown/12/24/39 | `snapshots/sweep_ch44.mjs` |
| T7 | `npm test` full suite | 0 fail |
| T8 | P176 in `MEDICAL_RULES.md`, Lab Notebook if a wrong output of mine is corrected, commit own paths | `git show --stat` |

Not in this plan: deploy (separate request), the non-pregnant bicarbonate-without-pH defect, UPCR in pregnancy.

## Progress

**Completed 2026-11-28** (resumed after the stop below): T1–T8 done. Story 4 wording lives in `applyPregnancyPhysiology` (`patterns_pregnancy.js`), called after `applyPregnancyOwners`. The 24-hour-protein step-aside moved into `applyPregnancyOwners` so the module does not read the specimen channel (U14). `P107b-H2` now asserts `pregnancy_liver`. Measured on the working tree: `node --test rules/pregnancy029.test.js` 16/16 (13 red on `HEAD`); `npm test` 2094 tests, 2093 pass, 0 fail; sweep 5000 panels 0/0/0 after fixing the early-creatinine step-aside it found. After-snapshot: `snapshots/ch44_after.txt`; every changed panel urgency went up, none down.

### Stop record (kept)

Work in the **uncommitted working tree** only; nothing committed or deployed for code.

### Done (T2, T3, partial)

- `khanesh-server/rules/patterns_pregnancy.js` (new): `pregnancy_preeclampsia_labs` (owner 3, D1; early-pregnancy creatinine variant `pregnancy_creatinine_early` below week 20), `pregnancy_liver` (owner 4, D1/D2; bile-acid-only branch; early-pregnancy text and warning without blood-pressure words), `bile_acids_result` (D3/D5; pregnant no-range ⇒ `this_week`). Exports `PREG_ACTION`, `pregActionFor`, `urgMax`, `peFeatures`, `PREGNANCY_OWNER_IDS`.
- `patterns.js`: import, `...RULES_PREGNANCY` after `RULES_REVIEW1013`, `SUGGEST_TESTS["اسیدهای صفراوی"]`, post-processor `applyPregnancyOwners` called right after `applyGasOwner` (removes `replaces` ids, raises owner to the highest removed urgency, rebuilds action and brief, carries `blocks_others` at emergency, deletes the internal `replaces` field).
- `adapter.js`: `BILE_ACID` in `NAME_MAP` (bileacid(s), totalbileacid(s), serumbileacid(s), اسیدصفراوی, اسیدهایصفراوی, اسیدصفراویتام), `PRINTED_REF_ONLY_KEYS`, `UNIT_KEPT`.
- `names.js`: `BILE_ACID: "اسیدهای صفراوی"`. `groups.js`: `pregnancy_preeclampsia_labs` in kidney, `pregnancy_liver bile_acids_result` in liver.

### Measured after (probe, synthetic panels)

C1 creat 1.3 w28 `routine` → `soon`; C3 plt 90 → `soon`; C4 liver 2× → `soon`; E2 dip 1+ → `this_week`; E3, E4, G1, G3 → `emergency` (one finding); E7 bili 7.2 w37 → `emergency`, no Gilbert sentence; B1 → hypoglycemia + `pregnancy_liver` both `emergency`; B2, B3 (bile acids 45) → `soon`; B4 w9 `this_week` with severe-vomiting text; B5 HELLP unchanged; F1 week unknown → `soon` with week sentence. Not yet saved to `snapshots/ch44_after.txt`.

### Full suite on the working tree: 2078 tests, 2075 pass, 2 fail (both expected by the change, not yet fixed)

1. `review1013.test.js` P107b-H2: asserts a pregnant ALT/AST 50 gives `liver_pattern` `this_week`; that value is now owned by `pregnancy_liver` (`this_week`). Update the assertion to the new owner.
2. `specimen.test.js` U14: only `patterns_specimen.js` may mention "specimen"; the new module imports `RULES_SPECIMEN` to ask whether `pregnancy_proteinuria_24h` fires. Fix by importing that check differently (e.g. export a `pregProteinuriaFires` from patterns_specimen and import under a neutral name, or move the check into patterns.js) — do not weaken the guard.

### Remaining

- T1: write `rules/pregnancy029.test.js` and run it against `HEAD` first (N10).
- T4 (Story 4 wording): not started — creatinine_low, magnesium low, albumin/total protein low, CK low, total T3 high, aldosterone high, glycosuria with normal sugar, hyperuricemia pregnancy variant (uric acid alone), normal_ag_acidosis and bicarbonate_low_moderate without pH (D4/D6), proteinuria_pattern trace «اگر باردار هستید» for declared pregnancy (W6 for 1+ is fixed by owner 3).
- Not yet checked: score behaviour of `BILE_ACID`, inpatient voice on the new actions, final-action pick on B1 (Story 2.6), pregnant 15-year-old voice, HELLP sheet with creatinine/protein numbers visible.
- T5–T8: after-snapshot, random sweep, full suite, P176 register entry, commit.
