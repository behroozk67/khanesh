// P235 (گزارشِ بازبینیِ روزانه ۱۴۰۵-۰۹-۲۱ — جاب‌های f452da18، d4410d73، 201e1f83):
//   ۱. منیزیمِ ۲٫۳ (بالا رفتنِ خفیف، < ۳٫۰): هشدارهای شدیدِ کندی نبض، افت فشار و تنفس کند نمی‌آید؛
//      و هر یافتهٔ برگرفته از عددِ با اطمینان کمِ OCR (confidence: "low") در متن یادآوریِ تطبیق با برگه را دارد.
//   ۲. CRP کمیِ ۲۲ با بازهٔ چاپ‌شدهٔ «Up to 10.0»: بازهٔ برگه («0–10») نمایش داده می‌شود نه «0–5»؛
//      و وقتی فریتین هست و iron_deficiency_panel پیوندِ آهن و التهاب را می‌گوید، CRP دوباره در بندِ کم‌خونی تکرار نمی‌شود.
//   ۳. ادرار: «W.B.C. /HPF» و «R.B.C. /HPF» (با نقطه) خوانده می‌شوند (پیوریِ ۴–۶ و هماچوری از دست نمی‌روند)،
//      و در urine_pyuria_alone ظاهرِ نیمه‌کدر/کدر (Semi-Turbid) هم توضیح داده می‌شود.
//   ۴. خلاصهٔ برگهٔ روتین وقتی همهٔ ردیف‌های سنجیده‌شده در محدوده‌اند («۲۷ از ۲۷»): «همهٔ … نتیجهٔ سنجیده‌شده»
//      به‌جای «بیشترِ نتایج (۲۷ از ۲۷)» و اشاره به نکاتِ مرزی/جزئیِ ادامه (مثل B12ِ ۳۳۹).
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { engineSummary } from "./prompt.js";

const T = (name, value, unit = "", reference = "", extra = {}) => ({
  name,
  value: String(value),
  ...(unit ? { unit } : {}),
  ...(reference ? { reference } : {}),
  ...extra,
});

const run = (tests, patient = { sex: "M", age: 45 }) => {
  const e = runEngine({ patient, tests });
  const p = runPatterns(e);
  return { e, p, byId: (id) => p.findings.find((f) => f.rule_id === id) };
};

test("P235-1a: منیزیم ۲٫۳ هشدار شدیدِ تنفس کند/برادی‌کاردی/افت فشار ندارد؛ از ۳٫۰ به بالا دارد", () => {
  const mild = run([T("Magnesium", "2.3", "mg/dL", "6 - 2.5")], { sex: "F", age: 40 });
  const fMild = mild.byId("magnesium_abnormal");
  assert.ok(fMild, "magnesium_abnormal باید فعال بماند");
  assert.equal(fMild.urgency, "this_week", "فوریت P77 دست نخورد");
  assert.equal(fMild.warnings.length, 0, `در ۲٫۳ هشدار شدید نباید بیاید: ${fMild.warnings.join(" | ")}`);

  const mod = run([T("Magnesium", "3.2", "mg/dL")], { sex: "F", age: 40 });
  const fMod = mod.byId("magnesium_abnormal");
  assert.ok(fMod.warnings.some((w) => /تنفسِ کند/.test(w)), "در ۳٫۲ هشدار تنفس کند باید باشد");
  assert.ok(fMod.warnings.some((w) => /کند شدنِ ضربان قلب/.test(w)), "در ۳٫۲ هشدار کندی نبض باید باشد");
});

test("P235-1b: ردیف با confidence: low در متن یافته یادآوریِ تطبیق با برگهٔ اصلی می‌گیرد", () => {
  const low = run([T("Magnesium", "2.3", "mg/dL", "6 - 2.5", { confidence: "low" })], { sex: "F", age: 40 });
  assert.match(low.byId("magnesium_abnormal").must_say, /اطمینان کم خوانده شده/);

  const high = run([T("Magnesium", "2.3", "mg/dL", "6 - 2.5", { confidence: "high" })], { sex: "F", age: 40 });
  assert.doesNotMatch(high.byId("magnesium_abnormal").must_say, /اطمینان کم خوانده شده/);
});

test("P235-2: CRP ۲۲ با «Up to 10.0» بازهٔ 0–10 را نشان می‌دهد و کنار فریتینِ پایین در بندِ کم‌خونی تکرار نمی‌شود", () => {
  const r = run([
    T("C.R.P (Quantitative)", "22", "mg/L", "Up to 10.0"),
    T("Ferritin", "26.0", "ng/mL", "Male : 16-220"),
    T("Hb", "12.0", "g/dL", "13-17"),
    T("MCV", "85", "fL", "80-100"),
  ], { sex: "M", age: 45 });

  const crp = r.byId("crp_elevated");
  assert.ok(crp, "crp_elevated باید فعال شود");
  assert.match(crp.must_say, /حد طبیعی 0–10\)/, `بازهٔ چاپی باید جای 0–5 بنشیند: ${crp.must_say}`);

  const anemia = r.byId("normocytic_anemia");
  assert.ok(anemia, "normocytic_anemia باید فعال شود");
  assert.doesNotMatch(anemia.must_say, /CRP شما هم بالاست/, "وقتی iron_deficiency_panel التهاب را می‌گوید، CRP در بند کم‌خونی تکرار نشود");
  assert.ok(r.byId("iron_deficiency_panel"), "iron_deficiency_panel باید فعال بماند");
});

test("P235-3: ادرار با «W.B.C. /HPF 4-6» و «Appearance: Semi-Turbid» پیوری را می‌گیرد و کدر بودن را توضیح می‌دهد", () => {
  const U = { section: "Urine Analysis" };
  const r = run([
    T("Color", "Yellow", "", "", U),
    T("Appearance", "Semi-Turbid", "", "", U),
    T("Specific Gravity", "1.020", "", "", U),
    T("pH", "6.0", "", "", U),
    T("Protein", "Negative", "", "", U),
    T("W.B.C. /HPF", "4-6", "", "", U),
    T("R.B.C. /HPF", "0-1", "", "", U),
    T("Bacteria", "Few", "", "", U),
    T("Mucus", "Many", "", "", U),
    T("Amorphous urates", "Few", "", "", U),
  ], { sex: "F", age: 35 });

  const pyuria = r.byId("urine_pyuria_alone");
  assert.ok(pyuria, `urine_pyuria_alone باید روی W.B.C. 4-6 فعال شود: ${r.p.findings.map((f) => f.rule_id).join(", ")}`);
  assert.match(pyuria.must_say, /4-6/, "بازهٔ 4-6 باید نقل شود");
  assert.match(pyuria.must_say, /کدر بودنِ ظاهرِ ادرار/, "ظاهر Semi-Turbid باید توضیح داده شود");

  // R.B.C. با نقطه هم باید هماچوری را بگیرد
  const hem = run([
    T("Color", "Yellow", "", "", U),
    T("R.B.C. /HPF", "8-10", "", "", U),
    T("W.B.C. /HPF", "0-1", "", "", U),
  ], { sex: "F", age: 35 });
  assert.ok(hem.byId("hematuria_pattern"), "R.B.C. /HPF 8-10 باید hematuria_pattern را فعال کند");
});

test("P235-4: خلاصهٔ روتین وقتی همهٔ سنجیده‌شده‌ها طبیعی‌اند «بیشترِ نتایج (N از N)» نمی‌گوید و نکتهٔ مرزی را نام می‌برد", () => {
  const base = [
    T("Vitamin B12", "339", "pg/mL", "200-900"),
    T("Hb", "13.5", "g/dL"),
    T("WBC", "6.5", "10*3/uL"),
    T("PLT", "250", "10*3/uL"),
    T("FBS", "88", "mg/dL"),
    T("Creatinine", "0.8", "mg/dL"),
  ];
  const r = run(base, { sex: "F", age: 35 });
  const s = engineSummary(r.e, r.p);
  assert.ok(s, "خلاصه باید ساخته شود");
  assert.doesNotMatch(s, /بیشترِ نتایج \(۶ از ۶\)/, `نباید بگوید «بیشترِ نتایج (۶ از ۶)»: ${s}`);
  assert.match(s, /همهٔ ۶ نتیجهٔ سنجیده‌شده در محدودهٔ طبیعی است/, s);
  assert.match(s, /نکتهٔ جزئیِ مرزی یا تکمیلی/, `باید به B12 مرزی اشاره کند: ${s}`);
});
