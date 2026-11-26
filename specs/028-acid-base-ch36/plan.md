# Implementation Plan: Acid-Base, Blood Gases and Electrolytes (live defects and missing rules)

**Branch**: `028-acid-base-ch36` (spec directory only; no git branch) | **Date**: 2026-11-26 | **Spec**: [spec.md](spec.md)

**Input**: `specs/028-acid-base-ch36/spec.md`

## Summary

**Open decision D1 (research R1) comes before task A1**: the blood-ketone level that counts as present. Recommended 3.0.

Phase A fixes two deployed wrong outputs: ketoacidosis read from the wrong ketone values (in both directions), and a blood pH reported as nothing abnormal. It adds no clinical number. Phase B adds missing explanations that need no number. Phase C waits for a reviewer. Story 1 is already implemented.

## Technical Context

**Language/Version**: JavaScript ES modules, Node (backend)

**Primary Dependencies**: none added

**Storage**: N/A

**Testing**: `node --test` (`npm test` in `khanesh-server/`)

**Target Platform**: the existing server

**Project Type**: web service; only the rules engine changes

**Performance Goals**: N/A

**Constraints**: deterministic engine; Persian patient text; no unapproved number in code; `server.js`, model prompt and frontend unchanged

**Scale/Scope**: Phase A touches four rules files and tests, no new rule id; Phase B adds two rule ids

## Constitution Check

| Gate | Before research | After design |
|---|---|---|
| I. Engine decides | pass | pass: no prompt or model change |
| II. Missing is not normal | pass | pass: ketone «unreadable» is neither present nor absent; absent glucose is said to be absent |
| III. Measure | pass | pass: baselines name `b1c0b8f` |
| IV. Test fails first | pass | pass: quickstart §3; tests in `engine.test.js`; rule-id diff |
| V. Persian | pass | pass: strings in the contract, written with file tools; any new key needs a Persian name (Phase C only) |
| Clinical constraint: no unapproved number | risk | pass for A and B (0.6 and 3.0 mmol/L, ÷ 10.4, 250, 6.8–7.8 already in code); numbers for C stay out of code until approved |
| One owner per analyte | risk | pass: one ketone reader, one acid-base classifier, chloride hand-off by owner ids |

Phase A changes urgency on some sheets without a new number (research R2). Following P171, it is implemented with reviewer approval pending and recorded as **P173** in the same commit. Deployment is a separate user decision.

## Phases

### Phase A: deployed defects (US2, US3 part)

| # | File | Change |
|---|---|---|
| A1 | `rules/patterns_utils.js` | `ketoneReading(e)`; blood-ketone levels moved from `bhbBuild` |
| A2 | `rules/patterns_biochem.js` | every ketone reader uses A1; `dka_pattern.match` = `dkaOwns`; text by glucose state, ketone quoted; severe-glucose and hyperosmolar ketone wording by source; pH-only `severe_acidosis` text |
| A3 | `rules/patterns_coverage_gaps.js`, `rules/patterns_p73_gaps.js` | `bhb_result` uses A1; `bicarbonate_low_moderate` says what a non-positive ketone argues and stops requesting it |
| A4 | `rules/adapter.js` | blood-range pH (research R4); names «Blood pH», total CO2, venous PCO2 |
| A5 | `rules/engine.test.js`, `MEDICAL_RULES.md` (P173), `CLAUDE.md` (Lab Notebook) | tests, record, lesson |

Verification: quickstart §1–4.

### Phase B: no number needed (US4, US5, US6 same-direction, US7, US8 false low sodium)

Research R7. Order: US5, US4, acid-base reading, sodium caveat. Each lands alone with tests; urgency unchanged (SC-006).

### Phase C: blocked on the reviewer

Research R8. P173 lists the questions: salicylate level; white-count level for false low potassium; urine potassium cut-off; Winters band and PCO2 cap; pH 7.55 caveat; urine chloride, osmolality and sodium cut-offs; ionised calcium and venous pH handling; and from Phase A, the bicarbonate gap (printed range against 18), urine ketone concentrations, and D1.

## Project Structure

### Documentation (this feature)

```text
specs/028-acid-base-ch36/
├── spec.md · plan.md · research.md · data-model.md · quickstart.md
├── contracts/findings.md · voices.mjs · voices.txt
├── snapshots/
└── tasks.md        # /speckit-tasks
```

### Source Code (repository root)

```text
khanesh-server/rules/
├── adapter.js
├── patterns_utils.js · patterns_biochem.js · patterns_coverage_gaps.js · patterns_p73_gaps.js
├── patterns.js · groups.js · preanalytical.js   # Phase B
└── engine.test.js
```

**Structure Decision**: existing engine layout; no new module.

## Complexity Tracking

No violation to justify.
