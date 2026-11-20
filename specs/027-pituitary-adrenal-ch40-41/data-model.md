# Data Model: Pituitary and Adrenal Cortex

## New engine keys

| Key | Printed names (seed list; real-sheet spellings via `research`) | Units accepted | Grading | Owner |
|---|---|---|---|---|
| `ALDO` | Aldosterone, Aldo, آلدوسترون | ng/dL; pg/mL (÷10); pmol/L (÷27.7, R0) | printed range, both edges; else `noRef` | `aldosterone_renin_result` |
| `RENIN_PRA` | Plasma Renin Activity, PRA, Renin (activity unit), فعالیت رنین | ng/mL/h, µg/L/h; pmol/L/min (÷12.8, R0) | printed range, both edges; else `noRef` | `aldosterone_renin_result` |
| `RENIN_DRC` | Direct Renin, DRC, Renin Mass, Renin (concentration unit) | mU/L, µIU/mL, pg/mL | quote-only | `aldosterone_renin_result` |
| `ARR_PRINTED` | Aldosterone/Renin Ratio, ARR, PAC/PRA | as printed | quote-only | `aldosterone_renin_result` |
| `GH` | Growth Hormone, GH, hGH, هورمون رشد | ng/mL = µg/L | never graded (`context`) | `gh_igf1_result` |
| `IGF1` | IGF-1, Somatomedin C, سوماتومدین | ng/mL | printed range, both edges; else `noRef` | `gh_igf1_result` |
| `U_OSM` | Urine Osmolality, Osmolality (Urine) | mOsm/kg | not graded | `water_balance_pattern` or `noRef` |
| `U_NA` | Urine Sodium, Urine Na, Na (Urine), سدیم ادرار | mmol/L = mEq/L (spot only) | not graded | `water_balance_pattern` or `noRef` |

Existing keys with new readers: `OHP17` (under 16: reasons `neonatal_screen` / `adrenal_child`), `DHEAS` (non-female > 700), `ACTH` (read by `cushing_screen_positive`).

## Derived index

- `e.indices.arr = { value, aldo_ngdl, pra, converted: bool }`. It is set only when both inputs are present with a convertible unit and no value conflict.
- The text always calls it «نسبتِ محاسبه‌شده» (N5).

## Classifiers (one label per input space)

```
arrAxis(e)   → "positive" | "negative" | "secondary" | "unreadable" | "absent"
arrAxis(e)   additionally reports lone: "aldo" | "renin" | null   (label "absent" + a graded lone row ⇒ lone-row branch)
waterAxis(e) → "osmotic" | "adrenal_first" | "di_possible" | "siadh_possible" | "none"
cortisolState(e), tshState(e) → "low" | "normal" | "high" | "absent"   (SIADH exclusion clauses)
kState(e)    → "low" (<3.0) | "normal" | "high" | "absent"    (helper outside build)
ohp17Reason  → "neonatal_screen" | "adrenal_child" | (adult: existing no_range)
```

`waterAxis` checks in this order: `osmotic`, `adrenal_first`, `di_possible`, `siadh_possible`. A sheet with glucose ≥ 180 never gets a DI sentence, and a sheet with low cortisol never gets SIADH as the leading explanation.

## New rules

| Rule id | File | Urgency | Flags | Group |
|---|---|---|---|---|
| `ohp17_child_context` | patterns_endocrine_pituitary.js | `soon` (newborn) / `routine` | — | hormones |
| `aldosterone_renin_result` | patterns_endocrine_pituitary.js | `this_week` (positive) / `routine` | — | hormones |
| `gh_igf1_result` | patterns_endocrine_pituitary.js | `this_week` (IGF-1 high) / `routine` | — | hormones |
| `water_balance_pattern` | patterns_biochem.js | ≤ `this_week` | `keep_under_blocker` | biochem |
| `dheas_very_high_nonfemale` | patterns_reproductive.js | `this_week` | — | same as `female_androgen_excess` |

Modified:
- `cushing_screen_positive`: ACTH sentence.
- `reproductive_hormone_context`:
  - no longer sees `OHP17` under 16 (via the adapter);
  - the pre-puberty sentence covers only rows below their printed range and names them (FR-006a);
  - DHEA-S drops out of its line when `dheas_very_high_nonfemale` owns it.

## Constants (P165 unless R0 cites them)

`GLU_OSMOTIC_MIN = 180` (mg/dL), `ARR_SCREEN_POSITIVE = 23.6`, `ARR_K_LOW = 3.0`, `UOSM_DILUTE = 300`, `POSM_HIGH = 300`, `POSM_LOW = 280`, `UNA_SIADH_MIN = 20`, `UOSM_SIADH_MIN = 100`. Reused: `DHEAS_VERY_HIGH_UGDL`, `isNeonate`.
