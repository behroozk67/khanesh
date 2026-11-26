# Quickstart: validating specs/028

Run from the repository root. Text contract: [contracts/findings.md](contracts/findings.md). Readings: [data-model.md](data-model.md).

## 1. Probe diff

```bash
cd specs/028-acid-base-ch36/snapshots
node probe_ch36.mjs > ch36_after.txt
diff ch36_before.txt ch36_after.txt
```

Phase A expected differences, and no others:

| Panel | After |
|---|---|
| BHB-family normal numbers with HCO3 20 | no ketoacidosis finding |
| Unitless «Ketone» 0.1 and hydroxybutyrate 3.5 with HCO3 16 | no ketoacidosis finding; bicarbonate keeps its owner |
| «BHB» 0.8 with HCO3 21 and FBS 95; «BHB» 1.5 with FBS 300 | per D1: unchanged at 3.0, ketoacidosis emergency at 0.6 |
| «urine sheet» ketone panels | same urgency as before |
| «BHB 4» with HCO3 16, FBS 300 or FBS 650 | ketoacidosis finding quoting 4; no «کتون اندازه‌گیری نشده», no hyperosmolar finding |
| Hydroxybutyrate 4, FBS 300, K 5.8 | potassium text carries the ketoacidosis context; no haemolysis-only wording |
| Urine ketone with FBS 70, and positive ketone without glucose | no «قند خون بسیار بالا» |
| «urine ketone 5 mg/dL» | same urgency as before |
| Lone pH 7.10 and 7.58 with range 7.35–7.45 | emergency blood pH findings; 7.10 names no bicarbonate cause list |
| «Blood pH», «Total CO2», «TCO2», venous PCO2 | recognised |
| «Venous pH», «VBG pH», ionised calcium, salicylate | unchanged, unrecognised |

## 2. Server check

```bash
cd khanesh-server
PORT=18799 DB_FILE=<temp file> AVALAI_API_KEY=dummy AUTH_REQUIRED=false USE_GRAPH=false ALLOW_LEGACY_PATH=false NODE_ENV=test \
  node ../specs/028-acid-base-ch36/snapshots/probe_ch36_server.mjs
```

Expected: the lone pH 7.10 sheet no longer says «منفی‌اند»; `has_critical` is true.

## 3. Tests

- `cd khanesh-server && npm test`.
- New tests (in `rules/engine.test.js`) must fail on the old code: `git archive b1c0b8f khanesh-server | tar -x -C <tmp>`, copy the new test file content in, link `node_modules` (junction), run `node --test rules/engine.test.js`.
- Required guards: ketone sweep (names «Ketone», «BHB», «Beta-hydroxybutyrate», «Beta Hydroxybutyrate», «Urine Ketone» × normal, raised, unitless, qualitative × glucose high, normal, absent) asserting `dkaOwns === dka_pattern.match`; urine pH controls; the P107 tests unchanged.
- Rule-id set before and after: Phase A identical.

## 4. Composed voices

Run the changed panels with age 7, age 10 days and `conditions: ["hospitalized"]` and read the whole report, `action` included. `node specs/028-acid-base-ch36/contracts/voices.mjs` checks single strings only.
