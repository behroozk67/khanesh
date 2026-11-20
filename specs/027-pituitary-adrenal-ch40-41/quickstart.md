# Quickstart: validating specs/027

All commands from `khanesh-server/`.

## 1. Baseline (done on `64425e6`)

```bash
node ../specs/027-pituitary-adrenal-ch40-41/snapshots/probe_ch40_41.mjs > ../specs/027-pituitary-adrenal-ch40-41/snapshots/before.txt
node ../specs/027-pituitary-adrenal-ch40-41/snapshots/probe_visible.mjs  > ../specs/027-pituitary-adrenal-ch40-41/snapshots/before_visible.txt
node -e "import('./rules/patterns.js').then(m=>console.log(m.RULES.map(r=>r.id).sort().join('\n')))" > ../specs/027-pituitary-adrenal-ch40-41/snapshots/ids_before.txt
```

## 2. Red first (N10)

`rules/p165.test.js` is written before code. Run it against an archive of `HEAD` with `node_modules` junctioned in (see CLAUDE.md "Baselines"). Every story's test must be red there.

## 3. Per-story expected outcomes

| Probe | Expected after |
|---|---|
| O1 newborn 17-OHP 80 | `ohp17_child_context` `soon`, C1 text; no `PREPUBERTAL_SENTENCE` fragment; no `reproductive_hormone_context` for OHP17 |
| newborn 17-OHP + testosterone | testosterone line byte-identical to `before` |
| A1 ARR 40, K 4.2 | `aldosterone_renin_result` `this_week`, positive text, ARR quoted as calculated |
| A2 ARR 40, K 2.8 | positive text + K-low tail; `hypokalemia` unchanged |
| A3 aldo pg/mL | converted ÷10, same verdict as A1-equivalent |
| A4 pmol/L + DRC | `unreadable`, no ratio, urgency ≤ `routine` |
| A5 printed ARR only | quote-only, not graded |
| G1 IGF-1 600 (100–300) | `gh_igf1_result` high text + GH-alone line |
| G3 child IGF-1 low printed | graded against printed range only |
| D1 Uosm 200 / Posm 310 / glu 90 | `di_possible` |
| D2 + glu 400 | `osmotic`, no DI sentence |
| S1 / S2 | `siadh_possible`; `hyponatremia` urgency unchanged (S2 still `emergency`); finding visible under blocker |
| H3 DHEA-S 1200 M | `dheas_very_high_nonfemale` |
| H1 DHEA-S 1200 F | only `female_androgen_excess` (unchanged) |
| C1b DST 8 + ACTH 5 | screen text + C7; ACTH not in «تفسیر نشدند» |
| A6 lone aldo 40 («3-16») | `aldosterone_renin_result` lone-row branch; no `unmatched_abnormal` |
| R1 7 y DHEA-S 1200 / R2 5 y testosterone 300 | no pre-puberty reassurance on those rows |
| Z06 (LH 0.10 vs «0.7 - 7.4», 9 y) | reassurance kept and names LH |
| R3 integer age 0, 17-OHP 80 | C1 with the conditional lead |
| R4 newborn 17-OHP + testosterone | context line loses only the 17-OHP entry |
| R5 unknown-sex DHEA-S 1200 | `dheas_very_high_nonfemale`; DHEA-S absent from `reproductive_hormone_context` |
| R6 low cortisol + Na 125 + Posm 260 + UNa 35 | `water_balance_pattern` `adrenal_first`; `adrenal_insufficiency_likely` unchanged |
| FBS 105 + Uosm 200 + Posm 310 | `di_possible`, not `osmotic` |
| C1 newborn panel beside a real emergency (e.g. K 7) | the final action comes from the real emergency, not from C1 |

Edges (FR-012): ARR 23.5 / 23.6 / 23.7 in each unit; Uosm 299/300/301; Posm 279/280/281 and 299/300/301; DHEA-S 699/700/701 M and unknown sex; neonatal age 27/28/29 days and integer 0; glucose 179/180/181 for `osmotic`.

Probe scripts: `probe_ch40_41.mjs`, `probe_visible.mjs` and `probe_review.mjs`, with before outputs `before.txt`, `before_visible.txt` and `before_review.txt`.

## 4. Guards

```bash
node --test rules/p165.test.js
npm test                                   # whole suite incl. metamorphic, M36–M38, GR1, M32
node -e "…ids…" > snapshots/ids_after.txt  # diff vs ids_before: exactly +5 ids, none removed (N16)
```

- **`healthScore`:** clean sheet vs clean sheet + normal ALDO/PRA/IGF1/U_OSM/U_NA rows ⇒ identical score.
- **Diff `after.txt` vs `before.txt`:** only the probes listed above change.
