// P167 — بازبینیِ تفسیرِ کودکِ ۶ ساله (job 8b374852، ۲۰۲۶-۱۱-۲۳): گازِ خونِ وریدی، فسفر و BUN «تفسیر نشدند»،
//   و «خون غلیظ» با هماتوکریتِ طبیعی + متنِ بزرگسال (سیگار، ساقِ پا) برای کودک.
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";

const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const run = (tests, patient) => { const e = runEngine({ tests, patient }); return { e, out: runPatterns(e) }; };
const find = (out, id) => out.findings.find((f) => f.pattern === id);
const CHILD = { age: 6, sex: "M" };

const cbc = (hb, rbc, hct) => [
  r("Hemoglobin", hb, "g/dL", "11.8-15.4"), r("RBC", rbc, "10^6/µl", "3.9-5.3"), r("Hematocrit", hct, "%", "35.8-43"),
  r("MCV", 80.6, "fL", "75-90"), r("MCH", 29, "pg", "25-33"), r("WBC", 8.6, "10^3/µl", "4.4-12.0"), r("Platelet", 399, "10^3/µl", "180-480"),
];

test("P167-1: کودکِ ۶ ساله، Hb 15.5 و RBC 5.35 با هماتوکریتِ طبیعی ⇒ «خون غلیظ» نیست", () => {
  const { e, out } = run(cbc(15.5, 5.35, 43.1), CHILD);
  assert.equal(e.graded.find((g) => g.test === "HCT").abnormal, false, "پیش‌شرط: هماتوکریت طبیعی گرید شد");
  assert.equal(find(out, "erythrocytosis"), undefined);
});

test("P167-2: کودک با هماتوکریتِ بالا ⇒ erythrocytosis هست و متنش بزرگسالانه نیست", () => {
  const { out } = run(cbc(17.5, 6.2, 52), CHILD);
  const f = find(out, "erythrocytosis");
  assert.ok(f, "erythrocytosis باید بماند");
  const txt = `${f.must_say} ${f.action} ${(f.warnings || []).join(" ")}`;
  for (const bad of ["سیگار", "آپنه", "ساق", "هستید"]) assert.ok(!txt.includes(bad), `«${bad}» نباید به کودک برسد`);
});

test("P167-3: بزرگسالِ Hct بالا ⇒ متنِ بزرگسال دست‌نخورده (سیگار + ساق)", () => {
  const { out } = run(cbc(19, 6.6, 57), { age: 45, sex: "M" });
  const f = find(out, "erythrocytosis");
  assert.ok(f);
  assert.ok(f.must_say.includes("سیگار") && (f.warnings || []).join(" ").includes("ساق"));
});

test("P167-4: اشباعِ اکسیژن روی برگه هست ⇒ دوباره درخواست نمی‌شود؛ نبودنش ⇒ درخواست می‌شود", () => {
  const withO2 = run([...cbc(19, 6.6, 57), r("O2 sat(Oxygen saturation)", 97, "%", "95-100")], { age: 45, sex: "M" });
  const without = run(cbc(19, 6.6, 57), { age: 45, sex: "M" });
  assert.ok(!find(withO2.out, "erythrocytosis").suggest.includes("اشباع اکسیژن خون"));
  assert.ok(find(without.out, "erythrocytosis").suggest.includes("اشباع اکسیژن خون"));
});

test("P167-5: اسم‌های چاپیِ شرح‌دار: pH خون، فسفر و BUN گرید می‌شوند، «تفسیر نشد» نمی‌مانند", () => {
  const { e } = run([
    r("PH(Potential of hydrogen)", 7.38, "", "7.32-7.42"), r("PCO2(pressure of carbon dioxide)", 38.7, "mmHg", "38-52"),
    r("PO2(pressure of oxygen)", 41, "mmHg", "35-40"), r("HCO3", 22.1, "mmol/L", "19-25"),
    r("Phosphorous (Ph)", 4.52, "mg/dL", "3.3-5.6"), r("Urea", 43, "mg/dL", "15-36"), r("BUN (urea/2.14)", 20.1, "mg/dL", "5-26"),
  ], CHILD);
  const keys = e.graded.map((g) => g.test);
  for (const k of ["PH", "PHOS", "UREA_N"]) assert.ok(keys.includes(k), `${k} باید گرید شود: ${keys}`);
  const un = (e.unmapped || []).join("|");
  for (const n of ["PH(", "Phosphorous", "BUN ("]) assert.ok(!un.includes(n), `«${n}» نباید unmapped بماند`);
});

// ═══ P168 (اجرای پیشنهادهای بازبینیِ همان برگه) ═══
const SHEET6 = () => [
  r("PH(Potential of hydrogen)", 7.38, "", "7.32-7.42"), r("PCO2(pressure of carbon dioxide)", 38.7, "mmHg", "38-52"),
  r("PO2(pressure of oxygen)", 41, "mmHg", "35-40"), r("HCO3", 22.1, "mmol/L", "19-25"),
  r("O2 sat(Oxygen saturation)", 75.7, "%", "50-70"), r("Base(Ecf)", -2.4, ""),
  r("Calcium (Ca)", 10.9, "mg/dL", "8.5-10.5"), r("Ca (R)/Creatinine (R)", 0.05, "mg/mg Cr", "<0.21"),
  r("Urine Ca (Randum)", 4, "mg/dL", "0.8-30.1"), r("Urine Creatinine Random", 83.61, "mg/dL", "2-149"),
];

test("P168-1: گازِ خون با بازهٔ چاپی: گرید می‌شود و ردیفِ خارج از بازه مالک دارد", () => {
  const { e, out } = run(SHEET6(), CHILD);
  const keys = e.graded.map((g) => g.test);
  for (const k of ["PCO2", "PO2", "SO2", "U_CACR", "U_CA_RANDOM", "U_CR_RANDOM"]) assert.ok(keys.includes(k), `${k}: ${keys}`);
  const f = find(out, "blood_gas_printed_only");
  assert.ok(f, "blood_gas_printed_only");
  assert.match(f.must_say, /41/); assert.match(f.must_say, /75\.7/);
  assert.ok(!(out.uncovered || []).some((k) => ["PO2", "SO2"].includes(k)), "PO2/SO2 نباید بی‌مالک بمانند");
});

test("P168-2: Ca/Cr ادرار کنارِ کلسیمِ بالا گفته می‌شود (سه‌حالته)", () => {
  const normal = find(run(SHEET6(), CHILD).out, "hypercalcemia");
  assert.ok(normal && normal.must_say.includes("0.05") && normal.must_say.includes("زیاد نیست"));
  const hi = SHEET6().map((t) => (t.name.startsWith("Ca (R)") ? r(t.name, 0.4, "mg/mg Cr", "<0.21") : t));
  assert.ok(find(run(hi, CHILD).out, "hypercalcemia").must_say.includes("بالاتر است"));
  const none = SHEET6().filter((t) => !t.name.startsWith("Ca (R)"));
  assert.ok(!find(run(none, CHILD).out, "hypercalcemia").must_say.includes("نسبت کلسیم به کراتینین"));
});

test("P168-3 (= P166): کراتینینِ کودک 0.59 با بازهٔ چاپیِ 0.3–0.7 طبیعی است؛ شدید تخفیف نمی‌گیرد", () => {
  const ok = run([r("Creatinine (Cr)", 0.59, "mg/dL", "0.3-0.7")], CHILD);
  assert.equal(ok.e.graded.find((g) => g.test === "CREAT").abnormal, false);
  const hbLow = run([r("Hemoglobin", 9.5, "g/dL", "9-15")], { age: 40, sex: "M" });
  assert.equal(hbLow.e.graded.find((g) => g.test === "HGB").abnormal, true, "Hb < 10 تخفیف نمی‌گیرد");
  const crHigh = run([r("Creatinine (Cr)", 3.0, "mg/dL", "0.5-3.5")], { age: 40, sex: "M" });
  assert.equal(crHigh.e.graded.find((g) => g.test === "CREAT").abnormal, true, "Cr > 1.5× سقف تخفیف نمی‌گیرد");
});

test("P168-4: ائوزینوفیلِ مطلقِ پایین مالک دارد و «توضیح نداریم» نمی‌شود", () => {
  const { out } = run([r("WBC", 8.6, "10^3/µl", "4.4-12"), r("Eosinophil %", 1, "%", "0-4"), r("Neutrophil %", 48, "%", "42-75"), r("Lymphocyte %", 50, "%", "20-51")], CHILD);
  const f = find(out, "eosinopenia_isolated");
  assert.ok(f, "eosinopenia_isolated");
  assert.ok(!(out.uncovered || []).includes("EOS_ABS"));
});

test("P169: MCHCِ بالا بی‌مالکِ دیگر ⇒ mchc_high_isolated، نه «توضیح نداریم»؛ میکروسیتوز و اسفروسیتوز کنار می‌روند", () => {
  const { out, e } = run(cbc(15.5, 5.35, 43.1), CHILD);
  assert.equal(e.graded.find((g) => g.test === "MCHC")?.abnormal ?? true, true);
  const withM = run([...cbc(15.5, 5.35, 43.1), r("MCHC", 36, "g/dL", "32-35")], CHILD);
  const f = find(withM.out, "mchc_high_isolated");
  assert.ok(f && f.must_say.includes("36"));
  assert.ok(!(withM.out.uncovered || []).includes("MCHC"), "MCHC نباید بی‌مالک بماند");
  void out;
});
