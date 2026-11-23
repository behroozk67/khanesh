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
