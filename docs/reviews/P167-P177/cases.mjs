// Review-pack cases for P167–P177: composed patient text from the current engine.
const R = "file:///c:/Users/surface/Desktop/khanesh-project/khanesh-server/rules/";
const { runEngine } = await import(R + "adapter.js");
const { runPatterns } = await import(R + "patterns.js");
const { buildEngineRecommendations } = await import(R + "prompt.js");

const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const u = (name, value) => ({ name, value, section: "Urinalysis" });

const CHILD6 = { age: 6, sex: "male" }, CHILD7 = { age: 7, sex: "male" }, CHILD4 = { age: 4, sex: "male" };
const MAN55 = { age: 55, sex: "male" }, MAN34 = { age: 34, sex: "male" };
const NEO = { age: 10 / 365, sex: "male" }, WARD = { age: 55, sex: "male", conditions: ["hospitalized"] };
const preg = (gestWeeks) => ({ age: 29, sex: "female", pregnant: true, ...(gestWeeks ? { gestWeeks } : {}) });

const cbc = (hb, rbc, hct) => [r("Hemoglobin", hb, "g/dL", "11.8-15.4"), r("RBC", rbc, "10^6/µl", "3.9-5.3"), r("Hematocrit", hct, "%", "35.8-43"), r("MCV", 80.6, "fL", "75-90"), r("MCH", 29, "pg", "25-33"), r("WBC", 8.6, "10^3/µl", "4.4-12.0"), r("Platelet", 399, "10^3/µl", "180-480")];
const gas = (ph, pco2, hco3) => [r("pH", ph, "", "7.35-7.45"), r("PCO2", pco2, "mmHg", "35-45"), r("HCO3", hco3, "mmol/L", "22-29")];
const H = (v) => r("HCO3", v, "mmol/L", "22-29"), G = (v) => r("FBS", v, "mg/dL", "70-100");
const CR = (v) => r("Creatinine", v, "mg/dL", "0.5-1.1"), BT = (v) => r("Bilirubin Total", v, "mg/dL", "0.2-1.2"), BD = (v) => r("Bilirubin Direct", v, "mg/dL", "0-0.3");
const AST = (v) => r("AST", v, "U/L", "5-40"), ALT = (v) => r("ALT", v, "U/L", "5-40"), PLT = (v) => r("PLT", v, "10^3/uL", "150-450"), BA = (v) => r("Bile Acids", v, "umol/L", "0-10");

export const CASES = {
  "167a": ["کودکِ ۶ ساله: Hb 15.5، RBC 5.35، هماتوکریتِ طبیعی 43.1", CHILD6, cbc(15.5, 5.35, 43.1)],
  "167b": ["کودکِ ۶ ساله: هماتوکریتِ بالا (Hb 17.5، RBC 6.2، Hct 52)", CHILD6, cbc(17.5, 6.2, 52)],
  "168a": ["مردِ ۳۴ ساله: Hb 12.8، بازهٔ چاپیِ 12-16", MAN34, [r("Hemoglobin", 12.8, "g/dL", "12-16")]],
  "168b": ["همان مرد: Hb 9.8، بازهٔ چاپیِ 9-16 (نگهبانِ زیرِ ۱۰)", MAN34, [r("Hemoglobin", 9.8, "g/dL", "9-16")]],
  "168c": ["مردِ ۳۴ ساله: PLT 142، بازهٔ 140-450", MAN34, [r("PLT", 142, "10^3/uL", "140-450")]],
  "168d": ["کودکِ ۶ ساله: گازِ خونِ وریدی + کلسیمِ ادرار", CHILD6, [r("PH(Potential of hydrogen)", 7.38, "", "7.32-7.42"), r("PCO2(pressure of carbon dioxide)", 38.7, "mmHg", "38-52"), r("PO2(pressure of oxygen)", 41, "mmHg", "35-40"), r("HCO3", 22.1, "mmol/L", "19-25"), r("O2 sat(Oxygen saturation)", 75.7, "%", "50-70"), r("Calcium (Ca)", 10.9, "mg/dL", "8.5-10.5"), r("Ca (R)/Creatinine (R)", 0.05, "mg/mg Cr", "<0.21")]],
  "169": ["کودکِ ۶ ساله: MCHC 36، بازهٔ 34.2-35.7", CHILD6, [r("MCHC", 36, "g/dL", "34.2-35.7"), ...cbc(13, 4.6, 36.5)]],
  "170": ["زنِ ۴۵ ساله: TSH 85، FT4 0.3، LDL 195، CK 600، Hb 10.8", { age: 45, sex: "female" }, [r("TSH", 85, "mIU/L", "0.4-4.5"), r("Free T4", 0.3, "ng/dL", "0.8-1.8"), r("Cholesterol", 290, "mg/dL", "<200"), r("LDL", 195, "mg/dL", "<130"), r("CK", 600, "U/L", "26-192"), r("Hemoglobin", 10.8, "g/dL", "12-16"), r("MCV", 92, "fL", "80-100")]],
  "171a": ["مردِ ۵۵: pH 7.38، PCO2 60، HCO3 34", MAN55, gas("7.38", 60, 34)],
  "171b": ["مردِ ۵۵: pH 7.48، PCO2 25، HCO3 18", MAN55, gas("7.48", 25, 18)],
  "171c": ["مردِ ۵۵: pH 7.20، PCO2 75، HCO3 28", MAN55, gas("7.20", 75, 28)],
  "171d": ["مردِ ۵۵: pH 7.40، HCO3 17", MAN55, gas("7.40", 40, 17)],
  "171e": ["مردِ ۵۵: pH 7.36، PCO2 15، HCO3 8", MAN55, gas("7.36", 15, 8)],
  "171f": ["نوزادِ ۱۰ روزه: HCO3 14.5 تنها", NEO, [H(14.5)]],
  "172a": ["بستری: BHB 0.1، HCO3 20", WARD, [r("BHB", "0.1", "mmol/L"), H(20)]],
  "172b": ["کودکِ ۷ ساله: قندِ ناشتا 45", CHILD7, [G(45)]],
  "172c": ["نوزادِ ۱۰ روزه: غربالگریِ سیفلیسِ منفی (VDRL)", NEO, [{ name: "VDRL", value: "Non Reactive" }]],
  "173a": ["بزرگسال: Beta-hydroxybutyrate 0.1 mmol/L، HCO3 20", MAN55, [r("Beta-hydroxybutyrate", "0.1", "mmol/L"), H(20)]],
  "173b": ["بزرگسال: BHB 4، HCO3 16", MAN55, [r("BHB", "4", "mmol/L"), H(16)]],
  "173c": ["بزرگسال: Ketone 1.5 mmol/L، FBS 300، HCO3 24 (باندِ ۱٫۵ تا ۲٫۹)", MAN55, [r("Ketone", "1.5", "mmol/L"), G(300), H(24)]],
  "173d": ["کودکِ ۷ ساله ناشتا: کتونِ ادرار 1+، FBS 70، HCO3 19", CHILD7, [u("Urine Ketone", "1+"), G(70), H(19)]],
  "173e": ["بزرگسال: pHِ تنها 7.10، بازهٔ 7.35-7.45", MAN55, [r("pH", "7.10", "", "7.35-7.45")]],
  "173f": ["بزرگسال: Na 139، Cl 104، HCO3 10، قند 112 (شکافِ آنیونی)", MAN55, [r("Na", 139, "mmol/L", "136-145"), r("Cl", 104, "mmol/L", "98-107"), H(10), G(112)]],
  "173g": ["بزرگسال: سدیمِ 128 با اسمولالیتهٔ سرمِ 285", MAN55, [r("Na", 128, "mmol/L", "136-145"), r("Serum Osmolality", 285, "mOsm/kg", "275-295")]],
  "173h": ["بزرگسال: کلرِ تنها 115", MAN55, [r("Cl", 115, "mmol/L", "98-107")]],
  "173i": ["بزرگسال: pH 7.25، PCO2 55، HCO3 18 (هر سه یک جهت)", MAN55, gas("7.25", 55, 18)],
  "175a": ["کودکِ ۴ ساله: Hct 48، RBC 6.1", CHILD4, [r("HCT", 48, "%", "34-40"), r("RBC", 6.1, "10^6/uL", "3.9-5.3")]],
  "175b": ["کودکِ ۴ ساله: Hct طبیعی 38، RBC 6.1", CHILD4, [r("HCT", 38, "%", "34-40"), r("RBC", 6.1, "10^6/uL", "3.9-5.3")]],
  "175c": ["بزرگسال: گازِ وریدی با pH/PCO2/HCO3 طبیعی، PO2 ِ بالاتر از بازهٔ 35-40", MAN55, [r("pH", 7.38, "", "7.35-7.45"), r("PCO2", 41, "mmHg", "38-52"), r("HCO3", 24, "mmol/L", "22-29"), r("PO2", 55, "mmHg", "35-40"), r("O2 sat", 80, "%", "50-70")]],
  "176a": ["هفتهٔ ۲۸: کراتینین 1.3", preg(28), [CR(1.3)]],
  "176b": ["هفتهٔ ۳۹: پروتئینِ ادرار 1+ و پلاکتِ 98 هزار", preg(39), [u("Urine Protein", "1+"), PLT(98)]],
  "176c": ["هفتهٔ ۳۳: اسیدِ صفراوی 45", preg(33), [BA(45)]],
  "176d": ["هفتهٔ ۳۳: اسیدِ صفراوی 120", preg(33), [BA(120)]],
  "176e": ["هفتهٔ ۳۱: PLT 70 هزار، AST 210، ALT 190، LDH 900", preg(31), [PLT(70), AST(210), ALT(190), r("LDH", 900, "U/L", "125-220")]],
  "176f": ["هفتهٔ ۲۴: آلبومین 3.1، پروتئینِ تام 5.6", preg(24), [r("Albumin", 3.1, "g/dL", "3.5-5.2"), r("Total Protein", 5.6, "g/dL", "6.4-8.3")]],
  "176g": ["هفتهٔ ۲۴: HCO3 20 بی‌pH", preg(24), [H(20)]],
  "176h": ["هفتهٔ نامعلوم: AST 90، ALT 95", preg(0), [AST(90), ALT(95)]],
  "177a": ["هفتهٔ ۳۶: بیلی‌روبین 7، AST 70، ALT 60، کراتینین 1.3", preg(36), [BT(7), AST(70), ALT(60), CR(1.3)]],
  "177b": ["هفتهٔ ۳۷: بیلی‌روبینِ تنها 12", preg(37), [BT(12)]],
  "177c": ["هفتهٔ ۳۰: بیلی‌روبین 4، مستقیم 0.3، Hb 8.8", preg(30), [BT(4), BD(0.3), r("Hb", 8.8, "g/dL", "12-16")]],
  "177d": ["هفتهٔ ۱۲: بیلی‌روبینِ تنها 1.8", preg(12), [BT(1.8)]],
  "177e": ["هفتهٔ ۲۵: اسیدِ اوریک 6.8", preg(25), [r("Uric Acid", 6.8, "mg/dL", "2.6-6.0")]],
  "177f": ["هفتهٔ ۲۴: منیزیم 1.5 (بازه 1.7-2.4)", preg(24), [r("Magnesium", 1.5, "mg/dL", "1.7-2.4")]],
  "177g": ["هفتهٔ ۳۴: HCO3 19، PCO2 38، Na 138، Cl 108", preg(34), [H(19), r("PCO2", 38, "mmHg", "35-45"), r("Na", 138, "mmol/L", "136-145"), r("Cl", 108, "mmol/L", "98-107")]],
  "177h": ["هفتهٔ ۳۰: AST 1200، ALT 1500، بیلی‌روبین 3", preg(30), [AST(1200), ALT(1500), BT(3)]],
  "177i": ["هفتهٔ ۳۳: اسیدِ صفراوی 45 با بازهٔ «Normal < 10, Pregnancy < 19»", preg(33), [r("Bile Acids", 45, "umol/L", "Normal < 10, Pregnancy < 19")]],
  "177j": ["هفتهٔ ۳۲: پلاکتِ 12 هزار", preg(32), [PLT(12)]],
  "168e": ["مردِ ۳۴ ساله: کراتینین 1.4، بازهٔ چاپیِ 0.7-1.5", MAN34, [r("Creatinine", 1.4, "mg/dL", "0.7-1.5")]],
  "173j": ["کودکِ ۷ ساله ناشتا: کتونِ ادرار 1+، FBS 70، HCO3 17", CHILD7, [u("Urine Ketone", "1+"), G(70), H(17)]],
  "175d": ["کودکِ ۷ ساله: AST 120، ALT 50، GGT 90", CHILD7, [r("AST", 120, "U/L", "5-40"), r("ALT", 50, "U/L", "5-40"), r("GGT", 90, "U/L", "5-32")]],
  "176i": ["هفتهٔ ۱۲: کراتینین 1.3", preg(12), [CR(1.3)]],
  "177k": ["هفتهٔ ۳۴: HCO3 20، PCO2 38 (بی‌pH)", preg(34), [H(20), r("PCO2", 38, "mmHg", "35-45")]],
};

export function run(id) {
  const [label, patient, tests] = CASES[id];
  const e = runEngine({ patient, tests });
  const p = runPatterns(e);
  return { id, label, e, p, rec: buildEngineRecommendations(p, e) };
}
