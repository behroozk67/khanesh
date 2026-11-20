# Implementation Plan: Pituitary and Adrenal Cortex (Tietz ch. 40–41): gaps only

**Branch**: `main`. This work has a spec directory only, with no git branch. | **Date**: 2026-11-20 | **Spec**: [spec.md](spec.md)

## Summary

The probe on `64425e6` found that two of the five planned gaps were already built: the Cushing ACTH side, and DHEA-S above 700 in women. It also found one live false reassurance: a newborn 17-OHP was told it is "normal for the age".

A follow-up probe showed the reassurance is value-blind for every paediatric hormone (G1b): DHEA-S 1200 at 7 years and testosterone 300 at 5 years are also called normal for the age.

This plan closes seven measured gaps (G1, G1b and G2–G6):

1. Newborn 17-OHP leaves the pre-puberty reassurance and gets a screening-programme sentence. The reassurance now covers only rows below their printed range, which is a proposed amendment to P119.
2. Aldosterone, renin activity and their ratio are read, with a three-state potassium clause.
3. GH is quote-only, and IGF-1 is graded only against the range printed on the sheet.
4. Spot urine osmolality and urine sodium feed one water-balance classifier: osmotic / DI / SIADH.
5. DHEA-S above 700 in a man or a person of unknown sex gets an adrenal sentence.
6. `cushing_screen_positive` quotes an ACTH that is on the sheet.

No existing threshold changes. The four numeric conflicts and three open questions go to P165. Decisions are in [research.md](research.md), keys and rules in [data-model.md](data-model.md), strings in [contracts/findings.md](contracts/findings.md), and checks in [quickstart.md](quickstart.md).

## Technical Context

- **Stack:** Node (ESM), Express. Rules engine in `khanesh-server/rules/`.
- **Tests:** `node --test`. New file: `rules/p165.test.js`.
- **Storage / external calls:** none.
- **Constraints:**
  - Output is byte-identical outside the probes listed in the quickstart.
  - The metamorphic suite stays green, with no new `ALLOWED_DROPS`.
  - Persian strings never pass through PowerShell `Set-Content`.
- **Scale:** 5 new rules, 8 new keys, about 9 files touched.
- **Unknowns:**
  - R0 (research.md): whether the ARR cut-off, the pmol unit factors and the SIADH criteria can be cited from a source opened this session. If not, they stay P165-unverified constants. This does not block design.
  - G7 (osmolality listed twice under a blocker): diagnose during US4, then fix it or record it.

## Constitution Check

| Principle | Status |
|---|---|
| I. The engine decides | ✅ All logic is in `rules/`. No prompt change. |
| II. Missing ≠ normal | ✅ Every partner sentence is three-state (K, glucose, GH, U_OSM). Every new key is either owned by a finding or listed in `noRef` (FR-005). GH is never graded. |
| III. Measure, never quote | ✅ The baseline was measured on `64425e6`. The probes are kept in `snapshots/`. |
| IV. Test fails first | ✅ `p165.test.js` is run red against a `git archive` of `HEAD`. |
| V. Persian | ✅ Contract C1–C7, `FA_NAMES` for the 8 keys, `SUGGEST_TESTS` rows. |
| Clinical register | ✅ P165 lands in the same commit as the behaviour (N37). Unverified numbers are flagged (N39). |

**Re-check after design:** no violations. One deviation is recorded: thresholds from a secondary extraction are used as P165-flagged constants rather than citations. This follows the P144 precedent and is justified in research.md, "Source rule".

## Project Structure

```text
specs/027-pituitary-adrenal-ch40-41/
├── spec.md · plan.md · research.md · data-model.md · quickstart.md
├── contracts/findings.md
├── checklists/requirements.md
└── snapshots/ probe_ch40_41.mjs · probe_visible.mjs · before.txt · before_visible.txt · ids_before.txt

khanesh-server/rules/
├── adapter.js                     NAME_MAP (8 keys), renin PRA/DRC split by unit, U_OSM/U_NA urine identity,
│                                  OHP17 <16 reasons, PRINTED_FIRST_BOTH_KEYS += ALDO, RENIN_PRA, IGF1, e.indices.arr
├── units.js                       aldosterone pg/mL·pmol/L → ng/dL; PRA pmol/L/min → ng/mL/h (R0-gated)
├── patterns_endocrine_pituitary.js ohp17_child_context, aldosterone_renin_result, gh_igf1_result, ACTH sentence
├── patterns_biochem.js            water_balance_pattern (+ waterAxis)
├── patterns_reproductive.js       export DHEAS_VERY_HIGH_UGDL/dheasUgDl; dheas_very_high_nonfemale
├── names.js · groups.js · patterns.js (SUGGEST_TESTS)
├── score.js                       exemption only if the healthScore probe drops
└── p165.test.js                   new
MEDICAL_RULES.md                   P165
```

## Order

1. Write `p165.test.js`, one block per story, and prove it red on `HEAD`.
2. **US1 newborn 17-OHP.** This is the safety fix. It may be committed alone if the later stories stall.
3. Run R0 through the `research` agent, together with real Iranian spellings and units for aldosterone, renin, IGF-1 and urine osmolality/sodium (N56).
4. Then US2 (ARR), US3 (GH/IGF-1), US4 (water balance + G7), US5 (DHEA-S), US6 (ACTH).
5. Write `after.txt` and diff it against `before.txt`. Diff `ids_after` against `ids_before`: +5 ids, none removed. Run the `healthScore` probe. Run `npm test` in full.
6. Add P165 to `MEDICAL_RULES.md` and commit the behaviour with it.
7. Run `code-reviewer` and the eval-gate medical reviewer before deploy.

## Complexity Tracking

| Choice | Why | Simpler alternative rejected |
|---|---|---|
| Two renin keys (PRA / DRC) | Activity and concentration differ in unit and scale; only activity has the ratio cut-off (N25) | One `RENIN` key: a mU/L value would be divided as if it were ng/mL/h |
| `waterAxis` classifier | DI, osmotic loss and SIADH partition one input space; one label means they cannot contradict | Three independent rules |
| OHP17 gets new adapter reasons, not a sentence edit | Keeps the other paediatric hormones byte-identical (FR-006) | Editing `PREPUBERTAL_SENTENCE` |
