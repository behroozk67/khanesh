// Probe for specs/027. Run from khanesh-server/: node ../specs/027-pituitary-adrenal-ch40-41/snapshots/probe_ch40_41.mjs
import { runEngine } from "../../../khanesh-server/rules/adapter.js";
import { runPatterns } from "../../../khanesh-server/rules/patterns.js";
const F = { age: 40, sex: "F" }, M = { age: 50, sex: "M" }, NB = { age: 4 / 365, sex: "M" }, CH = { age: 8, sex: "M" };
const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const K = (v) => r("Potassium", v, "mmol/L"), NA = (v) => r("Sodium", v, "mmol/L"), GLU = (v) => r("FBS", v, "mg/dL");
const P = [
  ["A1 aldo+renin arr 40", [r("Aldosterone", 20, "ng/dL"), r("Plasma Renin Activity", 0.5, "ng/mL/h"), K(4.2)], F],
  ["A2 aldo+renin arr 40 K low", [r("Aldosterone", 20, "ng/dL"), r("PRA", 0.5, "ng/mL/h"), K(2.8)], F],
  ["A3 aldo pg/mL renin", [r("Aldosterone", 200, "pg/mL"), r("Renin", 0.5, "ng/mL/hr")], F],
  ["A4 aldo pmol/L + DRC", [r("Aldosterone", 550, "pmol/L"), r("Direct Renin", 5, "mU/L")], M],
  ["A5 ARR row", [r("Aldosterone/Renin Ratio", 35, "")], M],
  ["A6 aldo high alone", [r("Aldosterone", 40, "ng/dL", "3-16")], M],
  ["G1 IGF-1 high + GH", [r("IGF-1", 600, "ng/mL", "100-300"), r("Growth Hormone", 8, "ng/mL")], M],
  ["G2 IGF-1 normal + GH low", [r("IGF-1", 150, "ng/mL", "100-300"), r("GH", 0.05, "ng/mL")], M],
  ["G3 child IGF-1 low", [r("Somatomedin C", 40, "ng/mL", "88-474")], CH],
  ["D1 uosm 200 sosm 310", [r("Urine Osmolality", 200, "mOsm/kg"), r("Serum Osmolality", 310, "mOsm/kg"), NA(150), GLU(90)], M],
  ["D2 same + glu 400", [r("Urine Osmolality", 200, "mOsm/kg"), r("Serum Osmolality", 310, "mOsm/kg"), NA(140), GLU(400)], M],
  ["S1 sosm 260 una 35", [r("Serum Osmolality", 260, "mOsm/kg"), r("Urine Sodium", 35, "mmol/L"), NA(125)], F],
  ["S2 sosm 260 una 35 Na 118", [r("Serum Osmolality", 250, "mOsm/kg"), r("Urine Na", 35, "mmol/L"), NA(118)], F],
  ["O1 newborn 17-OHP high", [r("17-OH Progesterone", 80, "ng/mL")], NB],
  ["O2 adult 17-OHP high", [r("17-OHP", 6, "ng/mL")], F],
  ["O3 adult 17-OHP low", [r("17-OHP", 0.05, "ng/mL")], F],
  ["H1 DHEA-S 1200 F", [r("DHEA-S", 1200, "µg/dL")], F],
  ["H2 DHEA-S low M", [r("DHEA-S", 20, "µg/dL")], M],
  ["C1 cushing + ACTH 5", [r("Cortisol after 1mg DST", 8, "µg/dL"), r("24h Urine Free Cortisol", 300, "µg/24h"), r("ACTH", 5, "pg/mL")], F],
  ["C2 cushing + ACTH 80", [r("Cortisol after 1mg DST", 8, "µg/dL"), r("24h Urine Free Cortisol", 300, "µg/24h"), r("ACTH", 80, "pg/mL")], F],
  ["C3 cushing no ACTH", [r("Cortisol after 1mg DST", 8, "µg/dL"), r("24h Urine Free Cortisol", 300, "µg/24h")], F],
];
for (const [label, tests, patient] of P) {
  const e = runEngine({ tests, patient });
  const res = runPatterns(e);
  console.log(`## ${label} | urgency=${res.overall_urgency}`);
  for (const g of e.graded) console.log(`   graded ${g.test} ${g.value} [${g.range}] ${g.dir ?? "-"}`);
  for (const [k, u] of Object.entries(e.ungraded ?? {})) console.log(`   ungraded ${k} ${u.value ?? ""} ${u.reason ?? ""}`);
  if (e.unmapped?.length) console.log(`   unmapped ${e.unmapped.map((x) => x.name ?? x).join(", ")}`);
  for (const f of res.findings) console.log(`   > ${f.pattern} ${f.urgency} | ${(f.must_say ?? "").replace(/\s+/g, " ").slice(0, 260)}`);
}
