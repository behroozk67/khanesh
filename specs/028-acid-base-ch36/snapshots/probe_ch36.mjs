// specs/028: chapter-36 extraction items run through the engine; output: ch36_before.txt. Synthetic names and values.
import { runEngine } from "../../../khanesh-server/rules/adapter.js";
import { runPatterns } from "../../../khanesh-server/rules/patterns.js";
const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const PH = (v) => r("pH", v, "", "7.35-7.45"), CO2 = (v) => r("PCO2", v, "mmHg", "35-45"), HCO = (v) => r("HCO3", v, "mmol/L", "22-29");
const NA = (v) => r("Sodium", v, "mmol/L"), K = (v) => r("Potassium", v, "mmol/L"), CL = (v) => r("Chloride", v, "mmol/L");
const P = [
  ["met acid, PCO2 expected (Winters 1.5*14+8=29)", [PH(7.30), CO2(29), HCO(14), NA(140), CL(100)]],
  ["met acid, PCO2 too high (resp acidosis too)", [PH(7.18), CO2(42), HCO(14), NA(140), CL(100)]],
  ["met acid mild, PCO2 too high 38 vs 33-37... HCO3 18", [PH(7.30), CO2(42), HCO(18), NA(140), CL(110)]],
  ["met acid, PCO2 too low", [PH(7.38), CO2(20), HCO(14), NA(140), CL(100)]],
  ["met alk, PCO2 60 >55", [PH(7.46), CO2(60), HCO(40), NA(140), CL(88)]],
  ["met alk, PCO2 33", [PH(7.55), CO2(33), HCO(34), NA(140), CL(92)]],
  ["resp acid primary", [PH(7.28), CO2(65), HCO(29)]],
  ["resp alk primary", [PH(7.52), CO2(28), HCO(23)]],
  ["pH only high 7.58 + Ca normal", [PH(7.58), r("Calcium", 9.2, "mg/dL")]],
  ["pH + PCO2 only", [PH(7.30), CO2(60)]],
  ["high AG with lactate+glucose+creat normal", [PH(7.31), CO2(30), HCO(16), NA(140), CL(100), r("Lactate", 1.0, "mmol/L"), r("FBS", 90, "mg/dL"), r("Creatinine", 0.9, "mg/dL")]],
  ["high AG with lactate 3.5", [HCO(16), NA(140), CL(100), r("Lactate", 3.5, "mmol/L")]],
  ["NAGMA K low + urine pH 6.5", [PH(7.31), HCO(18), NA(140), CL(114), K(3.0), r("Urine pH", 6.5)]],
  ["NAGMA K high", [PH(7.31), HCO(18), NA(140), CL(113), K(5.6), r("Creatinine", 1.0, "mg/dL")]],
  ["met alk + urine Cl low", [HCO(36), NA(140), CL(90), K(3.1), r("Urine Chloride", 5, "mmol/L")]],
  ["met alk + urine Cl high", [HCO(36), NA(140), CL(90), K(3.1), r("Urine Chloride", 60, "mmol/L")]],
  ["urine Cl lone", [r("Urine Chloride", 5, "mmol/L")]],
  ["urine K low K", [K(3.0), r("Urine Potassium", 15, "mmol/L")]],
  ["urine K 24h", [K(3.0), r("Urine Potassium 24h", 15, "mmol/day")]],
  ["isolated Cl high", [CL(115)]],
  ["isolated Cl low", [CL(88)]],
  ["Cl high + NA K HCO3 normal", [NA(140), K(4.2), CL(115), HCO(24)]],
  ["ionized Ca", [r("Ionized Calcium", 0.9, "mmol/L", "1.15-1.35")]],
  ["Ca++", [r("Ca++", 0.9, "mmol/L", "1.15-1.35")]],
  ["K high + WBC 120", [K(5.8), r("WBC", 120, "10^3/uL")]],
  ["K low + WBC 120 (pseudohypoK)", [K(2.8), r("WBC", 120, "10^3/uL")]],
  ["hypoNa + osm normal", [NA(128), r("Serum Osmolality", 288, "mOsm/kg")]],
  ["hypoNa + osm high + glucose 400", [NA(128), r("Serum Osmolality", 305, "mOsm/kg"), r("FBS", 400, "mg/dL")]],
  ["hypoNa + urine Na low", [NA(126), r("Serum Osmolality", 268, "mOsm/kg"), r("Urine Sodium", 8, "mmol/L")]],
  ["hypoNa + urine Na high", [NA(126), r("Serum Osmolality", 268, "mOsm/kg"), r("Urine Sodium", 45, "mmol/L"), r("Urine Osmolality", 450, "mOsm/kg")]],
  ["hyperNa + Uosm 900 UNa 10", [NA(154), r("Urine Osmolality", 900, "mOsm/kg"), r("Urine Sodium", 10, "mmol/L")]],
  ["K high + acidosis + creat", [PH(7.28), HCO(16), NA(138), CL(104), K(6.7), r("Creatinine", 4.0, "mg/dL")]],
  ["K low + Mg unmeasured alk", [PH(7.50), HCO(34), K(2.9)]],
  ["salicylate", [r("Salicylate", 45, "mg/dL")]],
  ["serum ketone + AG", [HCO(16), NA(140), CL(100), r("Beta Hydroxybutyrate", 4, "mmol/L")]],
  ["pregnant resp alk", [PH(7.47), CO2(30), HCO(20)], { age: 28, sex: "F", pregnant: true, conditions: ["pregnancy"] }],
  ["venous labelled", [r("Venous pH", 7.30, "", "7.32-7.42"), r("Venous PCO2", 55, "mmHg", "41-51"), r("HCO3", 26, "mmol/L")]],
  ["PCO2 kPa", [PH(7.28), r("PCO2", 8.5, "kPa", "4.7-6.0"), HCO(29)]],
  ["BHB 4 + HCO3 16, NO glucose", [HCO(16), r("Beta Hydroxybutyrate", 4, "mmol/L")]],
  ["BHB 4 + HCO3 16 + FBS 90", [HCO(16), r("Beta Hydroxybutyrate", 4, "mmol/L"), r("FBS", 90, "mg/dL")]],
  ["serum ketone positive + HCO3 16 no glucose", [HCO(16), r("Ketone", "Positive")]],
  ["urine ketone + HCO3 16 + FBS 90", [HCO(16), r("Urine Ketone", "2+"), r("FBS", 90, "mg/dL")]],
  ["lone pH 7.58 printed 7.35-7.45", [r("pH", 7.58, "", "7.35-7.45")]],
  ["lone pH 7.10 printed 7.35-7.45", [r("pH", 7.1, "", "7.35-7.45")]],
  ["lone Blood pH 7.10", [r("Blood pH", 7.1, "", "7.35-7.45")]],
  ["gas pH 7.58 PCO2 40 + Ca normal", [r("pH", 7.58, "", "7.35-7.45"), r("PCO2", 40, "mmHg", "35-45"), r("HCO3", 36, "mmol/L", "22-29"), r("Calcium", 9.2, "mg/dL")]],
  ["VBG header names", [r("VBG pH", 7.2, "", "7.32-7.42"), r("pCO2 (Venous)", 60, "mmHg", "41-51"), r("HCO3", 26, "mmol/L")]],
  ["pO2 low only", [r("PO2", 45, "mmHg", "80-100")]],
  ["BHB 0.1 normal + HCO3 20", [HCO(20), r("Beta Hydroxybutyrate", 0.1, "mmol/L", "0.02-0.27")]],
  ["BHB 0.2 + HCO3 18 + FBS 90", [HCO(18), r("BHB", 0.2, "mmol/L", "<0.6"), r("FBS", 90, "mg/dL")]],
  ["urine ketone Negative + HCO3 18", [HCO(18), r("Urine Ketone", "Negative")]],
  ["urine ketone Trace + HCO3 21 + FBS 85", [HCO(21), r("Urine Ketone", "Trace"), r("FBS", 85, "mg/dL")]],
  ["child ketone 1+ HCO3 19 FBS 70", [HCO(19), r("Urine Ketone", "1+"), r("FBS", 70, "mg/dL")]],
  ["TCO2 name", [r("Total CO2", 15, "mmol/L", "22-29")]],
  ["TCO2 short", [r("TCO2", 15, "mmol/L", "22-29")]],
  ["BHB hyphen 0.3 + HCO3 20", [HCO(20), r("Beta-hydroxybutyrate", 0.3, "mmol/L")]],
  ["BHB hyphen 0.3 lone", [r("Beta-hydroxybutyrate", 0.3, "mmol/L")]],
  ["BHB space 0.1 lone", [r("Beta Hydroxybutyrate", 0.1, "mmol/L")]],
  ["CO2 chemistry name", [r("CO2", 18, "mmol/L", "22-29")]],
];
for (const [label, tests, patient] of P) {
  const e = runEngine({ tests, patient: patient ?? { age: 55, sex: "M" } });
  const res = runPatterns(e);
  console.log(`## ${label} | ${res.overall_urgency} | hidden=${(res.suppressed_ids ?? []).join(",")}`);
  console.log(`  graded ${e.graded.map((g) => g.test + "=" + g.value + (g.abnormal ? "!" : "")).join(",")} | qual ${JSON.stringify(e.qual)} | unmapped ${JSON.stringify(e.unmapped)}`);
  for (const f of res.findings) console.log(`  > ${f.rule_id ?? f.pattern} ${f.urgency} | ${(f.must_say ?? "").replace(/\s+/g, " ")}${f.warnings?.length ? " || W: " + f.warnings.join(" ") : ""}`);
}
