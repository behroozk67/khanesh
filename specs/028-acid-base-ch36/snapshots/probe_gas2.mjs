// specs/028 US1: every pH / PCO2 / HCO3 direction combination around the three metabolic owners.
import { runEngine } from "../../../khanesh-server/rules/adapter.js";
import { runPatterns } from "../../../khanesh-server/rules/patterns.js";
const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const full = process.argv.includes("--full");
for (const ph of [null, 7.20, 7.30, 7.40, 7.50]) for (const pco2 of [null, 22, 40, 70]) for (const h of [12, 18, 24, 33]) for (const ions of [true, false]) {
  const tests = [ph && r("pH", ph, "", "7.35-7.45"), pco2 && r("PCO2", pco2, "mmHg", "35-45"), r("HCO3", h, "mmol/L", "22-29"), ions && r("Sodium", 140, "mmol/L"), ions && r("Chloride", 140 - h - 8, "mmol/L")].filter(Boolean);
  const res = runPatterns(runEngine({ tests, patient: { age: 55, sex: "M" } }));
  console.log(`## pH ${ph} PCO2 ${pco2} HCO3 ${h} ions ${ions} | ${res.overall_urgency} | ${res.findings.map((f) => `${f.rule_id}:${f.urgency}`).join(" ")}`);
  if (full) for (const f of res.findings) console.log(`   > ${f.rule_id} | ${f.headline} | ${(f.must_say ?? "").replace(/\s+/g, " ")}`);
}
