// specs/028 T025: گزارشِ ترکیبیِ پنل‌های تغییرکرده در سه لحن (کودکِ ۷ ساله، نوزادِ ۱۰ روزه، بیمارِ بستری).
const R = "file:///c:/Users/surface/Desktop/khanesh-project/khanesh-server/rules/";
const { runEngine } = await import(R + "adapter.js"); const { runPatterns } = await import(R + "patterns.js");
const { buildEngineRecommendations } = await import(R + "prompt.js");
const row = (name, value, unit, reference) => ({ name, value: String(value), unit, reference });
const H = (v) => row("HCO3", v, "mmol/L", "22-29"), G = (v) => row("FBS", v, "mg/dL", "70-100");
const PANELS = [
  ["BHB 4 + HCO3 16", [row("BHB", "4", "mmol/L"), H(16)]],
  ["urine ketone 2+ + HCO3 16 + FBS 70", [row("Urine Ketone", "2+"), H(16), G(70)]],
  ["urine ketone 2+ + HCO3 16 + FBS 300", [row("Urine Ketone", "2+"), H(16), G(300)]],
  ["BHB 0.1 + HCO3 20", [row("BHB", "0.1", "mmol/L"), H(20)]],
  ["BHB 1.5 + FBS 300", [row("BHB", "1.5", "mmol/L"), G(300), H(24)]],
  ["BHB 1.5 + FBS 650", [row("BHB", "1.5", "mmol/L"), G(650)]],
  ["lone pH 7.10", [row("pH", "7.10", "", "7.35-7.45")]],
  ["lone pH 7.58", [row("pH", "7.58", "", "7.35-7.45")]],
];
const PATIENTS = [["child 7y", { age: 7, sex: "male" }], ["newborn 10d", { age: 10 / 365, sex: "male" }], ["inpatient 55y", { age: 55, sex: "male", conditions: ["hospitalized"] }]];
for (const [pl, tests] of PANELS) for (const [who, patient] of PATIENTS) {
  const e = runEngine({ patient, tests }); const p = runPatterns(e);
  console.log(`\n## ${pl} — ${who} | ${p.overall_urgency}`);
  for (const f of p.findings) console.log(`  > ${f.rule_id} ${f.urgency}\n    H: ${f.headline}\n    M: ${f.must_say}\n    A: ${f.action}\n    W: ${(f.warnings ?? []).join(" / ")}`);
  console.log(`  REC: ${buildEngineRecommendations(p, e).join(" | ")}`);
}
