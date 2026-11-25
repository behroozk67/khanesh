// specs/028 baseline: what the existing acid-base owners say on respiratory and compensated panels; where urine Cl/K rows go.
import { runEngine } from "../../../khanesh-server/rules/adapter.js";
import { runPatterns } from "../../../khanesh-server/rules/patterns.js";
const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const gas = (ph, pco2, hco3, na, cl) => [r("pH", ph, "", "7.35-7.45"), r("PCO2", pco2, "mmHg", "35-45"), r("HCO3", hco3, "mmol/L", "22-29"), r("Sodium", na, "mmol/L"), r("Chloride", cl, "mmol/L")];
const P = [
  ["G1 compensated high PCO2", gas(7.38, 60, 34, 140, 98)],
  ["G2 compensated low PCO2", gas(7.48, 25, 18, 140, 110)],
  ["G3 low pH, high PCO2, normal HCO3", gas(7.20, 75, 28, 140, 100)],
  ["U1 urine ions", [...gas(7.32, 32, 18, 140, 112), r("Urine Sodium", 40, "mmol/L"), r("Urine Potassium", 30, "mmol/L"), r("Urine Chloride", 90, "mmol/L")]],
];
for (const [label, tests] of P) {
  const e = runEngine({ tests, patient: { age: 55, sex: "M" } });
  const res = runPatterns(e);
  console.log(`## ${label} | urgency=${res.overall_urgency} | suppressed=${JSON.stringify(res.suppressed_ids ?? res.suppressed ?? [])}`);
  for (const g of e.graded) console.log(`   graded ${g.test} ${g.value} [${g.range}] ${g.dir ?? "-"}`);
  for (const [k, u] of Object.entries(e.ungraded ?? {})) console.log(`   ungraded ${k} ${u.value ?? ""} ${u.reason ?? ""}`);
  console.log(`   unmapped ${JSON.stringify(e.unmapped ?? e.unread ?? [])}`);
  for (const f of res.findings) console.log(`   > ${f.pattern} ${f.urgency} | ${(f.must_say ?? "").replace(/\s+/g, " ")}`);
}
