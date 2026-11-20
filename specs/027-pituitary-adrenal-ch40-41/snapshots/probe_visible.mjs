// What reaches the patient besides findings: noRef («تفسیر نشدند»), unmapped (_engine.unread), abnormal count (normal-result gate).
import { runEngine } from "../../../khanesh-server/rules/adapter.js";
import { runPatterns } from "../../../khanesh-server/rules/patterns.js";
const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const F = { age: 40, sex: "F" }, M = { age: 50, sex: "M" }, NB = { age: 4 / 365, sex: "M" };
const P = [
  ["A1 aldo+renin only", [r("Aldosterone", 20, "ng/dL"), r("Plasma Renin Activity", 0.5, "ng/mL/h")], F],
  ["O1 newborn 17-OHP", [r("17-OH Progesterone", 80, "ng/mL")], NB],
  ["O2 adult 17-OHP", [r("17-OHP", 6, "ng/mL")], F],
  ["H2 DHEA-S low M", [r("DHEA-S", 20, "µg/dL")], M],
  ["H3 DHEA-S 1200 M", [r("DHEA-S", 1200, "µg/dL")], M],
  ["C1b cushing DST mapped ACTH 5", [r("Cortisol post DST", 8, "µg/dL"), r("ACTH", 5, "pg/mL")], F],
  ["C2b cushing DST mapped ACTH 35", [r("Cortisol post DST", 8, "µg/dL"), r("24h Urine Free Cortisol", 300, "µg/24h"), r("ACTH", 35, "pg/mL")], F],
];
for (const [label, tests, patient] of P) {
  const e = runEngine({ tests, patient });
  const res = runPatterns(e);
  const normalGate = res.findings.length === 0 && e.abnormal.length === 0;
  console.log(`## ${label} | urgency=${res.overall_urgency} | noRef=${JSON.stringify(e.noRef ?? [])} | unmapped=${(e.unmapped ?? []).map((x) => x.name ?? x).join(",")} | normalResult=${normalGate}`);
  for (const g of e.graded) console.log(`   graded ${g.test} ${g.value} [${g.range}] ${g.dir ?? "-"}`);
  for (const [k, u] of Object.entries(e.ungraded ?? {})) console.log(`   ungraded ${k} ${u.value ?? ""} ${u.reason ?? ""}`);
  for (const f of res.findings) console.log(`   > ${f.pattern} ${f.urgency} | ${(f.must_say ?? "").replace(/\s+/g, " ")}`);
}
