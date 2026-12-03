// P223 (۲۰۲۶-۱۲-۰۳، تصمیمِ کاربر روی مواردِ بازِ بازبینیِ جامع): هر تست روی 99ec14f قرمز است.
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { engineSummary, buildEngineRecommendations, unreadOutOfRange, withFarUnreadRec } from "./prompt.js";
import { normalRangeParagraph } from "./printed.js";
import { TM_CANCER_FA } from "./oncology.js";

const row = (name, value, unit, reference, section) => ({ name, value, unit, reference, section });
const run = (tests, patient = { age: 30, sex: "F" }) => { const e = runEngine({ tests, patient }); return { e, p: runPatterns(e) }; };
const f = (p, id) => p.findings.find((x) => x.rule_id === id);
const UA = [row("Nitrite", "Positive", "", "Negative", "Urine Analysis"), row("Leukocyte Esterase", "2+", "", "Negative", "Urine Analysis"),
  row("WBC", "25-30", "/HPF", "0 - 5", "Urine Analysis")];
const cult = (org, n) => [row("Culture", org, "", "", "Urine Culture"), row("Colony Count", n, "CFU/mL", "", "Urine Culture")];

test("P223-1: کلنیِ ۱۰⁴ کنارِ نشانه‌های عفونت «قابلِ‌توجه نیست» نمی‌شنود؛ بازهٔ «10^4 - 10^5» از کفش خوانده نمی‌شود", () => {
  const m = f(run([...UA, ...cult("E. coli", "10000")]).p, "urine_culture_result").must_say;
  assert.doesNotMatch(m, /قابلِ‌توجه» نیست/);
  assert.match(m, /هم می‌تواند معنادار باشد/);
  const r = f(run([...UA, ...cult("E. coli", "10^4 - 10^5")]).p, "urine_culture_result").must_say;
  assert.doesNotMatch(r, /کمتر از ۱۰۰٬۰۰۰/);
  // بی نشانهٔ عفونت همان متنِ قبلی می‌ماند
  assert.match(f(run(cult("E. coli", "10000")).p, "urine_culture_result").must_say, /قابلِ‌توجه» نیست/);
});

test("P223-2: «Mixed growth of E. coli and Enterococcus» با نام و تعداد نقل می‌شود؛ قابِ آلوده و فوریت می‌مانند", () => {
  const c = f(run([...UA, ...cult("Mixed growth of E. coli and Enterococcus", "> 100000")]).p, "urine_culture_result");
  assert.match(c.must_say, /^کشتِ ادرار «Mixed growth of E\. coli and Enterococcus» با تعدادِ کلنیِ «> 100000 CFU\/mL» گزارش شده؛/);
  assert.match(c.must_say, /آلوده شده/);
  assert.match(c.must_say, /سوند/);
  assert.equal(c.urgency, "routine");
});

test("P223-3: AFP ۳۰۰۰ ng/mL بی‌سابقهٔ سرطان ⇒ soon و بی دلگرمیِ «خوش‌خیم»؛ بی‌واحد، باردار و تیکِ سرطان بی‌تغییر", () => {
  const afp = (v, u, patient) => run([{ name: "AFP", value: v, unit: u, reference: "< 8" }], patient);
  const { e, p } = afp("3000", "ng/mL", { age: 55, sex: "M" });
  assert.equal(p.overall_urgency, "soon");
  const text = `${engineSummary(e, p)} ${f(p, "tumor_markers_result").must_say}`;
  assert.doesNotMatch(text, /در بیماری‌های خوش‌خیم هم دیده می‌شود/);
  assert.match(text, /بالای ۴۰۰ ng\/mL/);
  assert.equal(afp("300", "ng/mL", { age: 55, sex: "M" }).p.overall_urgency, "this_week");
  assert.equal(afp("3000", "", { age: 55, sex: "M" }).p.overall_urgency, "this_week");
  assert.equal(afp("3000", "ng/mL", { age: 55, sex: "M", conditions: ["cancer"] }).p.overall_urgency, "this_week");
});

test("P223-4: جملهٔ بی‌منبعِ «پس از شروعِ شیمی‌درمانی … موقتاً بالا می‌روند» حذف شد", () => {
  assert.doesNotMatch(TM_CANCER_FA, /موقتاً بالا/);
});

test("P223-5: ردیفِ نشناختهٔ خیلی بیرون از بازه ⇒ دستورِ «این هفته»؛ کمی بیرون ⇒ نه", () => {
  const far = unreadOutOfRange(["Trop-Ix HS"], [{ name: "Trop-Ix HS", value: "2.5", unit: "ng/mL", reference: "< 0.04" }]);
  assert.equal(far[0].far, true);
  const recs = withFarUnreadRec(["این برگه را به پزشک نشان دهید تا مقادیرِ تفسیرنشده را بررسی کند."], far);
  assert.match(recs[0], /^این هفته این برگه را به پزشک نشان دهید؛ ردیفِ «Trop-Ix HS» خیلی بیرون/);
  assert.equal(recs.length, 1);
  const near = unreadOutOfRange(["X"], [{ name: "X", value: "5", reference: "1 - 4" }]);
  assert.equal(near[0].far, false);
  assert.deepEqual(withFarUnreadRec(["a"], near), ["a"]);
  // یک دستورِ نهایی
  const two = withFarUnreadRec(["در نوبتِ عادی با پزشک مطرح کنید تا سطح خطر قلبی شما تعیین شود."], far);
  assert.equal(two[1], "با پزشک مطرح کنید تا سطح خطر قلبی شما تعیین شود.");
});

test("P223-7: hs-CRP در ردهٔ خطر در فهرستِ «طبیعی‌اند» نمی‌آید", () => {
  const { e, p } = run([{ name: "hs-CRP", value: "4.6", unit: "mg/L", reference: "< 3" }, { name: "Sodium", value: "141", unit: "mmol/L" }], { age: 54, sex: "M" });
  assert.ok(f(p, "hscrp_ascvd_risk"));
  assert.doesNotMatch(normalRangeParagraph(e, { exclude: p.findings.flatMap((x) => x.not_normal ?? []) }), /CRP/);
});

test("P223-8: CK بزرگسال داخلِ سقفِ چاپی طبیعی است؛ بیرون از آن و بی‌بازه همان موتور", () => {
  const ck = (v, r, patient = { age: 66, sex: "M" }) => run([{ name: "CPK", value: v, unit: "U/L", reference: r }], patient).e.graded.find((g) => g.test === "CK");
  assert.equal(ck("290", "39 - 308").abnormal, false);
  assert.equal(ck("1500", "39 - 308").abnormal, true);
  assert.equal(ck("290", "").abnormal, true);
  assert.equal(ck("250", "M: 39-308 F: 26-192", { age: 50, sex: "F" }).abnormal, true);
  // سقف: بازهٔ چاپیِ غلط‌خواندهٔ «39 - 3080» CKِ ۲۵۰۰ را طبیعی نمی‌کند.
  assert.equal(ck("2500", "39 - 3080", { age: 40, sex: "M" }).abnormal, true);
});

test("P223-9: هموگلوبینِ بارداری زیرِ بازهٔ چاپیِ غیرباردار توضیح می‌گیرد، نه «طبیعی»ِ بی‌توضیح", () => {
  const { e } = run([{ name: "Hemoglobin", value: "11.2", unit: "g/dL", reference: "12 - 16" }], { age: 29, sex: "F", pregnant: true, gestWeeks: 10 });
  const t = normalRangeParagraph(e);
  assert.match(t, /بازه برای زنِ غیرباردار است/);
  assert.doesNotMatch(t, /مواردی که در محدودهٔ طبیعی‌اند:[^.]*هموگلوبین/);
});

test("P223-10: لوپوس با خون و پروتئینِ ادرار ⇒ soon با دستورِ ۲۴ تا ۴۸ ساعت", () => {
  const { e, p } = run([
    { name: "ANA", value: "1/640", reference: "< 1/80" }, { name: "Anti ds-DNA", value: "180", unit: "IU/mL", reference: "< 30" },
    { name: "C3", value: "58", unit: "mg/dL", reference: "90 - 180" }, { name: "C4", value: "6", unit: "mg/dL", reference: "10 - 40" },
    row("Protein", "2+", "", "Negative", "Urine Analysis"), row("RBC", "10-12", "/HPF", "0 - 2", "Urine Analysis"),
    { name: "WBC", value: "3.2", unit: "10*3/µL", reference: "4.0 - 11.0" }, { name: "Platelet", value: "128", unit: "10*3/µL", reference: "150 - 450" },
    { name: "Hemoglobin", value: "10.8", unit: "g/dL", reference: "12 - 16" }, { name: "Creatinine", value: "0.8", unit: "mg/dL", reference: "0.5 - 0.9" },
  ], { age: 26, sex: "F" });
  assert.equal(f(p, "lupus_activity_link").urgency, "soon");
  assert.match(buildEngineRecommendations(p, e)[0], /۲۴ تا ۴۸ ساعت/);
});

test("P223-11: Lp(a) — ≥۵۰ mg/dL یا ≥۱۲۵ nmol/L عاملِ تقویت‌کنندهٔ خطر؛ بی‌واحد حکمی نیست", () => {
  const lpa = (v, u, r = "") => run([{ name: "Lipoprotein (a)", value: v, unit: u, reference: r }], { age: 31, sex: "F" });
  assert.ok(f(lpa("78", "mg/dL", "< 30").p, "lpa_elevated"));
  assert.ok(f(lpa("200", "nmol/L").p, "lpa_elevated"));
  assert.equal(f(lpa("100", "nmol/L").p, "lpa_elevated"), undefined);
  assert.equal(f(lpa("78", "").p, "lpa_elevated"), undefined);
  assert.ok(f(lpa("78 mg/dL", "", "< 30").p, "lpa_elevated"), "واحد در ستونِ نتیجه");
  assert.deepEqual(lpa("78", "mg/dL").e.unmapped, []);
});
