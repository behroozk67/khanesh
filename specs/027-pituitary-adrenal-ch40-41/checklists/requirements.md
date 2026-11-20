# Specification Quality Checklist: Pituitary and Adrenal Cortex (Tietz ch. 40–41)

**Created**: 2026-11-20
**Feature**: [spec.md](../spec.md)

## Content Quality
- [x] No implementation details beyond the repo's own vocabulary (rule and key names are the domain here)
- [x] Focused on patient value and safety
- [x] All mandatory sections completed

## Requirement Completeness
- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded (out-of-scope list with reasons)
- [x] Dependencies and assumptions identified

## Feature Readiness
- [x] Every FR maps to a story or edge case
- [x] User scenarios cover the measured gaps G1, G1b and G2–G6 (G7 is decided during US4)

## Notes
- Probed on `64425e6` (`snapshots/before*.txt`). The original US5 (the Cushing ACTH side) and DHEA-S above 1000 in women turned out to be duplicates and were dropped. The newborn 17-OHP defect was promoted to P1.
- Success criteria name engine terms (`unmatched_abnormal`) because this repo's reviewers are clinical engineers; accepted deviation.
