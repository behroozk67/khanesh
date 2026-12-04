// P225 (بررسیِ آفلاینِ ۳۳ برگه، ۲۰۲۶-۱۲-۰۴): «موارد اصلاح کن». توصیه‌های تکراری، جمله‌های بی‌مرجع، زمانِ رقیب در نوزاد،
// بندِ خالیِ خلاصه و فعلِ «۱ مورد … می‌شوند».
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { buildEngineRecommendations, condenseRecommendations, engineSummary } from "./prompt.js";

const r = (name, value, unit, reference, section) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}), ...(section ? { section } : {}) });
const run = (tests, patient) => { const e = runEngine({ patient, tests }); return { e, p: runPatterns(e) }; };
const recs = (x) => condenseRecommendations(buildEngineRecommendations(x.p, x.e));
const f = (p, id) => p.findings.find((x) => x.rule_id === id);

test("P225-1: فهرستِ ادغام‌شده — نامِ پیشوندِ نامِ دیگر یک بار (S12، S20)", () => {
  const out = condenseRecommendations(["درخواست آزمایش لام خون محیطی (شیستوسیت) از پزشک", "درخواست آزمایش LDH از پزشک",
    "درخواست آزمایش لام خون محیطی از پزشک", "درخواست آزمایش پروفایل چربی ناشتا (۱۲ ساعت) برای تأیید از پزشک",
    "درخواست آزمایش پروفایل چربی ناشتا (۱۲ ساعت) از پزشک"]);
  assert.equal(out.length, 1);
  assert.equal(out[0], "برای روشن شدن علت، پزشک ممکن است این آزمایش‌ها را لازم بداند: لام خون محیطی (شیستوسیت)، LDH، پروفایل چربی ناشتا (۱۲ ساعت) برای تأیید.");
});

test("P225-2: درخواستی که موردِ دیگر همان را خواسته نمی‌آید (S02، S19، S09)؛ نامِ در-گذر نه", () => {
  const s02 = condenseRecommendations(["نوبت عادی با پزشک. آزمایش الکتروفورز هموگلوبین را مطرح کنید.", "درخواست آزمایش الکتروفورز هموگلوبین از پزشک"]);
  assert.equal(s02.length, 1, s02.join(" | "));
  const s19 = condenseRecommendations(["در نوبتِ عادی با پزشک مطرح کنید و آزمایشِ کبد را ۴ تا ۱۲ هفته بعد تکرار کنید.", "درخواست تکرار ALT و AST از پزشک"]);
  assert.equal(s19.length, 1, s19.join(" | "));
  const s09 = condenseRecommendations(["تکرار آزمایش کلیه پس از چند هفته.", "درخواست تکرار کراتینین از پزشک", "درخواست آزمایش الکترولیت‌ها از پزشک"]).join(" | ");
  assert.ok(!/کراتینین/.test(s09), s09);
  // «کنترل قند و فشارخون بررسی شود» فشارخون را *نخواسته* است
  const s17 = condenseRecommendations(["این هفته با پزشک مطرح کنید تا کنترل قند و فشارخون بررسی شود.", "درخواست فشارخون از پزشک", "درخواست آزمایش HbA1c از پزشک"]).join(" | ");
  assert.match(s17, /بررسی‌ها را هم لازم بداند: فشارخون|لازم بداند: فشارخون/);
  // شرطی درخواستِ بی‌شرط را نمی‌پوشاند
  const cond = condenseRecommendations(["اگر باردار هستید، آزمایش فریتین را مطرح کنید.", "درخواست آزمایش فریتین از پزشک"]);
  assert.equal(cond.length, 2, cond.join(" | "));
});

test("P225-11: مقصدِ دیگر می‌ماند — «متخصص غدد» کنارِ دستورِ نهاییِ «متخصص گوارش»", () => {
  const findings = [
    { rule_id: "a", urgency: "this_week", action: "این هفته با پزشک، ترجیحاً متخصص گوارش، مطرح کنید.", suggest: [] },
    { rule_id: "b", urgency: "routine", action: "این هفته با متخصص غدد وقت بگیرید.", suggest: [] },
    { rule_id: "c", urgency: "routine", action: "در نوبتِ عادی با پزشک یا ماما پیگیری کنید.", suggest: [] },
  ];
  const out = buildEngineRecommendations({ findings }, { graded: [] }).join(" | ");
  assert.match(out, /متخصص غدد/);
  assert.match(out, /ماما/);   // دستورِ نهایی ماما را نام نبرده ⇒ می‌ماند
});

test("P225-3: استامینوفن/مکملِ گیاهی یک بار (S06)؛ «مشاوره … خطر قلبی» کنارِ «خطر قلبی» نه (S20)؛ نیمهٔ بارداریِ هشدارِ فولات کنارِ دستورِ فولات نه (S27)", () => {
  const s06 = condenseRecommendations(["تا تکرارِ آزمایش الکل ننوشید، و تا وقتی پزشک نگفته مکملِ گیاهی یا دوزِ بالای استامینوفن مصرف نکنید.",
    "تا وقتی پزشک بررسی نکرده، از داروهای بدون نسخه (به‌خصوص استامینوفن) و مکمل گیاهی پرهیز کنید."]);
  assert.deepEqual(s06, ["تا تکرارِ آزمایش الکل ننوشید، و تا وقتی پزشک بررسی نکرده از داروهای بدون نسخه (به‌خصوص استامینوفن) و مکملِ گیاهی پرهیز کنید."]);
  const s20 = condenseRecommendations(["این هفته با پزشک مطرح کنید تا سطح خطر قلبی شما … تعیین شود.", "مشاوره با پزشک دربارهٔ خطر قلبی‌عروقی"]);
  assert.equal(s20.length, 1);
  const s27 = condenseRecommendations(["اگر باردار هستید یا قصدش را دارید، کمبودِ فولات را همین هفته مطرح کنید.",
    "تا بررسیِ B12، خودسرانه دوزِ بالای اسید فولیک شروع نکنید؛ اگر قصدِ بارداری دارید، منتظر نمانید و همین هفته بپرسید."]);
  assert.equal(s27[1], "تا بررسیِ B12، خودسرانه دوزِ بالای اسید فولیک شروع نکنید.");
  // بی دستورِ فولات، هشدارِ P212 کامل می‌ماند
  const alone = condenseRecommendations(["تا بررسیِ B12، خودسرانه دوزِ بالای اسید فولیک شروع نکنید؛ اگر قصدِ بارداری دارید، منتظر نمانید و همین هفته بپرسید."]);
  assert.match(alone[0], /منتظر نمانید/);
});

test("P225-4: S08 — زیرِ اورژانسِ کتواسیدوز «در اورژانس بگویید پتاسیمتان … بوده» می‌ماند", () => {
  const x = run([r("Blood Sugar", 468, "mg/dL", "70 - 110"), r("Ketone", "3+", "", "Negative", "Urine Analysis"),
    r("Potassium", 5.9, "mmol/L", "3.5 - 5.1"), r("Sodium", 134, "mmol/L", "135 - 145")], { age: 24, sex: "M" });
  assert.match(recs(x).join(" | "), /در اورژانس بگویید پتاسیمتان 5\.9 بوده تا آن را پایش کنند/);
});

test("P225-5: S13 — دستورِ تیروئید نامِ آزمایش را دارد", () => {
  const x = run([r("TSH", 0.01, "µIU/mL", "0.4 - 4.2"), r("Free T4", 1.2, "ng/dL", "0.8 - 1.8"),
    r("Protein", "2+", "", "Negative", "Urine Analysis")], { age: 34, sex: "F" });
  const all = recs(x).join(" | ");
  assert.ok(!/معمولاً این آزمایش چند هفته/.test(all), all);
});

test("P225-6: S21 — هشدارهای هموسیستئین نامِ آزمایش را دارند", () => {
  const x = run([r("Homocysteine", 22, "µmol/L", "5 - 15")], { age: 50, sex: "M" });
  const all = recs(x).join(" | ");
  assert.match(all, /غربالگریِ عمومیِ آزمایشِ هموسیستئین/);
  assert.match(all, /پایین آوردنِ هموسیستئین با مکملِ ویتامین/);
  const w = f(x.p, "homocysteine_elevated")?.warnings ?? x.p.findings.flatMap((g) => g.warnings ?? []);
  assert.ok(w.length >= 3 && !w.some((s) => /این آزمایش|این عدد/.test(s)), w.join(" | "));
});

test("P225-10: S04 — «با پزشک یا ماما پیگیری کنید» کنارِ دستورِ نهاییِ «… ماما …» تکرار نمی‌شود", () => {
  const x = run([r("Beta hCG", 98000, "mIU/mL", "< 5"), r("TSH", 0.05, "µIU/mL", "0.1 - 4"), r("Free T4", 2.6, "ng/dL", "0.8 - 1.8"),
    r("FBS", 96, "mg/dL", "70 - 100")], { age: 29, sex: "F", pregnant: true, gestational_weeks: 10 });
  const all = recs(x).join(" | ");
  assert.match(all, /ماما/);
  assert.ok(!/^با پزشک یا ماما پیگیری کنید\.$/m.test(recs(x).join("\n")), all);
});

test("P225-7: S10 — بی‌کربناتِ نوزاد کنارِ قندِ زیرِ ۴۰ «همین حالا»، نه «همین امروز»", () => {
  const x = run([r("Blood Sugar", 36, "mg/dL", "40 - 90"), r("HCO3", 14.5, "mmol/L", "17 - 24")], { age: "4 روز", sex: "M" });
  const t = x.p.findings.map((g) => g.must_say).join(" ");
  assert.match(t, /نوزاد باید همین حالا دیده شود/);
  assert.ok(!/همین امروز دیده شود/.test(t), t);
});

test("P225-8: S32 — کشتِ آلوده در خلاصه بندِ گویا دارد", () => {
  const U = "Urine Analysis", C = "Urine Culture";
  const x = run([r("Nitrite", "Negative", "", "Negative", U), r("Leukocyte Esterase", "1+", "", "Negative", U), r("WBC", "8-10", "/HPF", "0 - 5", U),
    r("Culture", "Mixed growth", "", "", C)], { age: 35, sex: "F" });
  assert.equal(f(x.p, "urine_culture_result").headline, "کشتِ ادرارِ شما احتمالاً آلوده بوده است");
});

test("P225-9: خلاصهٔ برگهٔ روتین — «۱ مورد … مرور می‌شود»", () => {
  const x = run([r("ALT", 62, "U/L", "< 41"), r("AST", 30, "U/L", "< 40"), r("Hemoglobin", 15, "g/dL", "13 - 17"), r("WBC", 7, "10*3/µL", "4 - 11"),
    r("Platelet", 250, "10*3/µL", "150 - 450"), r("Creatinine", 1.0, "mg/dL", "0.7 - 1.3"), r("Sodium", 140, "mmol/L", "135 - 145")], { age: 50, sex: "M" });
  const s = engineSummary(x.e, x.p);
  assert.match(s, /۱ موردِ جزئی در ادامه آمده که در نوبتِ عادی با پزشک مرور می‌شود\./);
});
