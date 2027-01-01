// ============================================================
// P254 — آزمون‌های رگرسیون کلاسی برای بازبینی ۴۸ ساعته (۳۰ دسامبر ۲۰۲۶ تا ۱ ژانویه ۲۰۲۷)
// ============================================================
import { test } from "node:test";
import assert from "node:assert/strict";

import { runEngine, splitNonHdl } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { unitAllowed } from "./unitGuard.js";
import { normalizeUnitDisplay } from "./unitDisplay.js";
import { parseReference } from "./units.js";
import { normalRangeParagraph, notNormalKeys } from "./printed.js";
import { engineSummary } from "./prompt.js";
import { reviewNotice } from "./referenceContext.js";

test("P254-1 (67ef9aab): شمارش سلولی کامادار (/mm3) در referenceContext درست مقیاس می‌شود و WBC دو رقم اعشار حفظ می‌کند", () => {
  const e = runEngine({
    patient: { age: 33, sex: "F" },
    tests: [
      { name: "WBC Count", value: "10,040", unit: "/mm3", reference: "4,000 - 10,000" },
      { name: "Platelets", value: "267,000", unit: "/mm3", reference: "140,000 - 450,000" },
      { name: "RBC Count", value: "5.83", unit: "mil/mm3", reference: "4.5 - 6.0" },
      { name: "Pathologist Comments", value: "Normocytic Normochromic RBCs. Adequate platelets present." },
    ],
  });
  const wbc = e.graded.find((g) => g.test === "WBC");
  const plt = e.graded.find((g) => g.test === "PLT");
  assert.equal(wbc?.value, 10.04, "10,040 /mm3 باید 10.04 شود نه 10");
  assert.equal(plt?.value, 267);
  // بازهٔ چاپ‌شده باید 4–10 و 140–450 باشد، هرگز 4000–10000 یا 140000–450000 نباشد
  const wbcRc = e.referenceContext?.WBC;
  assert.equal(wbcRc?.lab, "4–10");
  assert.equal(wbcRc?.labState, "high", "10.04 اندکی بالای سقف 10 است، نه پایین‌تر از 4000!");
  assert.doesNotMatch(wbcRc?.note ?? "", /4000|پایین‌تر/);
  const pltRc = e.referenceContext?.PLT;
  assert.equal(pltRc?.lab, "140–450");
  assert.equal(pltRc?.labState, "within", "267 داخل 140–450 است، نه پایین‌تر از 140000!");
  assert.doesNotMatch(pltRc?.note ?? "", /140000|پایین‌تر/);
  // Pathologist Comments (جمع) باید در labComments بیاید نه unmapped
  assert.equal(e.unmapped.length, 0);
  assert.ok(e.labComments?.some((c) => /Normocytic Normochromic/i.test(c.text)));
});

test("P254-2 (1eb58a56): واحدهای چرخیدهٔ OCR برای شمارش خام («µl/»، «µ/l»، «mm3/») و MIX(MON&ESO* — بدون تداخل با U/L", () => {
  assert.equal(unitAllowed("WBC", "µl/"), true);
  assert.equal(unitAllowed("PLT", "µ/l"), true);
  assert.equal(unitAllowed("WBC", "mm3/"), true);
  assert.equal(normalizeUnitDisplay("µl/", { testKey: "WBC" }).display, "/µL");
  assert.equal(normalizeUnitDisplay("µ/l", { testKey: "PLT" }).display, "/µL");
  // گارد برعکس: U/L لاتین روی شمارش سلولی هرگز نباید مجاز شود!
  assert.equal(unitAllowed("WBC", "U/L"), false);
  assert.equal(unitAllowed("PLT", "u/l"), false);

  const e = runEngine({
    patient: { age: 23, sex: "F" },
    tests: [
      { name: "WBC", value: "8200", unit: "µl/", reference: "4400 - 11300" },
      { name: "PLT", value: "168000", unit: "µ/l", reference: "150000 - 450000" },
      { name: "Hemoglobin", value: "11.9", unit: "g/dl", reference: "12.3 - 15.3" },
      { name: "MCV", value: "91.4", unit: "[fL]", reference: "80 - 96.1" },
      { name: "NEUT *", value: "58.5", unit: "[%]", reference: "37 - 72" },
      { name: "LYMPH *", value: "32.8", unit: "[%]", reference: "20 - 50" },
      { name: "MIX(MON&ESO*", value: "8.7", unit: "[fL]", reference: "5" },
    ],
  });
  assert.equal(e.graded.find((g) => g.test === "WBC")?.value, 8.2);
  assert.equal(e.graded.find((g) => g.test === "PLT")?.value, 168);
  assert.ok(e.graded.some((g) => g.test === "NEUT_ABS"), "با خوانده شدن WBC باید نوتروفیل مطلق محاسبه شود");
  assert.equal(e.ungraded.MIXED?.value, 8.7);
  assert.equal(e.ungraded.MIXED?.unit, "%", "خطای [fL] وقتی جمع NEUT+LYMPH+MIX ≈ 100٪ است به ٪ اصلاح می‌شود");
  assert.equal(e.unmapped.length, 0);
  const p = runPatterns(e);
  assert.ok(!p.findings.some((f) => f.rule_id === "differential_without_wbc"));
});

test("P254-3 (1b0d2996 & 245cb10c): نجاتِ امن TSH mIU/mL و Beta-HCG ng/mL با بازهٔ چاپ‌شدهٔ تأییدکننده؛ بدون بازه همچنان رد می‌شوند", () => {
  // الف) TSH 2.17 mIU/mL با بازهٔ 0.5-5.0 ⇒ نجات با basis='reference'
  const eTsh = runEngine({
    patient: { age: 12, sex: "F" },
    tests: [{ name: "TSH", value: "2.17", unit: "mIU/mL", reference: "0.5 - 5.0" }],
  });
  const tsh = eTsh.graded.find((g) => g.test === "TSH");
  assert.equal(tsh?.value, 2.17);
  assert.equal(tsh?.abnormal, false);
  assert.ok(!(eTsh.verificationSoft ?? []).includes("TSH"));
  assert.ok(eTsh.unitConversions.some((c) => c.test === "TSH" && c.basis === "reference"));

  // ب) TSH mIU/mL بدون بازه یا با بازهٔ نامتناسب (0.0004-0.004) ⇒ همچنان verificationSoft + پیام هزاربرابری
  for (const badRef of ["", "0.0004 - 0.004"]) {
    const eBad = runEngine({
      patient: { age: 30, sex: "F" },
      tests: [{ name: "TSH", value: "2.17", unit: "mIU/mL", reference: badRef }],
    });
    assert.ok(!eBad.graded.some((g) => g.test === "TSH"), `TSH با مرجع «${badRef}» نباید نجات یابد`);
    assert.ok((eBad.verificationSoft ?? []).includes("TSH"));
    assert.match(reviewNotice(eBad), /هزار برابر/);
  }

  // ج) Beta-HCG 0 ng/mL با بازهٔ صریح mIU/mL (<10 Negative) ⇒ نجات و hcg_result منفی
  const eHcg = runEngine({
    patient: { age: 40, sex: "F" },
    tests: [{ name: "Beta-HCG", value: "0", unit: "ng/mL", reference: "<10 : Negative; 10 - 25 : Equivocal; >25 : Positive" }],
  });
  assert.equal(eHcg.ungraded.HCG?.value, 0);
  assert.ok(!(eHcg.verificationSoft ?? []).includes("HCG"));
  const pHcg = runPatterns(eHcg);
  assert.ok(pHcg.findings.some((f) => f.rule_id === "hcg_result"));

  // د) Beta-HCG ng/mL بدون بازهٔ تأییدکننده ⇒ همچنان verificationSoft
  const eHcgBad = runEngine({
    patient: { age: 40, sex: "F" },
    tests: [{ name: "Beta-HCG", value: "15", unit: "ng/mL", reference: "" }],
  });
  assert.equal(eHcgBad.ungraded.HCG, undefined);
  assert.ok((eHcgBad.verificationSoft ?? []).includes("HCG"));
});

test("P254-5 (e6c32024 & 1b0d2996): گارد شیرخوار زیر ۲ سال در glycemia + عدم برچسب پیش‌دیابت به HbA1c طبیعی 5.3٪ + حذف تناقض از لیست طبیعی‌ها", () => {
  // الف) شیرخوار ۳۷ روزه با FBS 103 (طبیعی در CALIPER 54-108) و HbA1c 5.3٪ ⇒ هیچ الگوی پیش‌دیابت یا رژیم/تحرک نزند
  const eInfant = runEngine({
    patient: { age: "37 روز", sex: "F" },
    tests: [
      { name: "Fasting Blood Sugar", value: "103", unit: "mg/dl" },
      { name: "Hb A1 c", value: "5.3", unit: "%" },
    ],
  });
  const pInfant = runPatterns(eInfant);
  assert.ok(!pInfant.findings.some((f) => f.rule_id === "glycemia"), "شیرخوار ۳۷ روزه با قند ۱۰۳ نباید پیش‌دیابت بگیرد");
  const infTxt = pInfant.findings.map((f) => f.must_say).join(" ");
  assert.doesNotMatch(infTxt, /رژیم غذایی|تحرک|پیش‌دیابت/);

  // ب) کودک ۱۲ ساله با FBS 103 و HbA1c 5.3٪ ⇒ HbA1c 5.3٪ طبیعی اعلام شود (نه «این عددها در محدوده پیش‌دیابت هستند») و قند 103 در لیست طبیعی‌ها نیاید
  const e12 = runEngine({
    patient: { age: 12, sex: "F" },
    tests: [
      { name: "Fasting Blood Sugar", value: "103", unit: "mg/dl" },
      { name: "Hb A1 c", value: "5.3", unit: "%" },
      { name: "BUN", value: "11", unit: "mg/dl" },
    ],
  });
  const p12 = runPatterns(e12);
  const gf = p12.findings.find((f) => f.rule_id === "glycemia");
  assert.ok(gf);
  assert.match(gf.must_say, /HbA1c.*5\.3.*طبیعی/);
  assert.doesNotMatch(gf.must_say, /این عددها در محدودهٔ «پیش‌دیابت» هستند/);
  assert.ok(notNormalKeys(p12).includes("GLU_F"));
  assert.ok(!notNormalKeys(p12).includes("HBA1C"));
  const normP = normalRangeParagraph(e12, { exclude: notNormalKeys(p12) });
  assert.doesNotMatch(normP, /قند ناشتا/, "قند ناشتای پیش‌دیابتی نباید در لیست طبیعی‌ها تکرار شود");
  assert.match(normP, /HbA1c/, "HbA1c 5.3٪ طبیعی است و می‌تواند در لیست طبیعی‌ها بماند");
});

test("P254-6 (42b7e6e2): نبود تناقض MCV/MCH در smear_rbc_size، هم‌خوانی ضمیر ۱۲ سال، و توضیح printedNormal در engineSummary", () => {
  const e = runEngine({
    patient: { age: 12, sex: "F" },
    sheetSex: "M",
    tests: [
      { name: "WBC", value: "5.76", unit: "10*3/µL", reference: "3.90 - 11.50" },
      { name: "RBC", value: "5.40", unit: "10*6/uL", reference: "3.90 - 5.40" },
      { name: "Hgb", value: "14.3", unit: "g/dL", reference: "12.8 - 16" },
      { name: "HCT", value: "42.1", unit: "%", reference: "37.0 - 46.0" },
      { name: "MCV", value: "78.0", unit: "fl", reference: "77.0 - 92.0" },
      { name: "MCH", value: "26.5", unit: "pg", reference: "25.0 - 34.0" },
      { name: "MCHC", value: "34.0", unit: "g/dL", reference: "34.2 - 35.7" },
      { name: "RDW-CV", value: "14.7", unit: "%", reference: "Up to 15.7" },
      { name: "RDW-SD", value: "40.5", unit: "fl", reference: "Up to 55.0" },
      { name: "Platelets", value: "296", unit: "10*3/µL", reference: "150 - 450" },
      { name: "MPV", value: "10.7", unit: "fl", reference: "7.0 - 12.0" },
      { name: "Neutrophil#", value: "2.32", unit: "10*3/µL", reference: "1.70 - 8.00" },
      { name: "Lymphocyte#", value: "3.06", unit: "10*3/µL", reference: "1.40 - 5.50" },
      { name: "Monocytes#", value: "0.17", unit: "10*3/µL", reference: "0.10 - 1.20" },
      { name: "Eosinophils#", value: "0.20", unit: "10*3/µL", reference: "Up to 0.6" },
      { name: "Basophils#", value: "0.01", unit: "10*3/µL", reference: "Up to 0.3" },
      { name: "Microcytosis", value: "1+" },
      { name: "Hypochromia", value: "1+" },
    ],
  });
  const p = runPatterns(e);
  const rbcF = p.findings.find((f) => f.rule_id === "hct_rbc_high");
  assert.ok(rbcF);
  assert.doesNotMatch(rbcF.must_say, /در کودک/, "در سن ۱۲ سال با لحن «شما» نباید واژهٔ «در کودک» بیاید");
  assert.doesNotMatch(rbcF.action, /اگر کودک/, "در سن ۱۲ سال نباید «اگر کودک کم‌آب بوده» بیاید");
  const smF = p.findings.find((f) => f.rule_id === "smear_rbc_size");
  assert.ok(smF);
  assert.doesNotMatch(smF.must_say, /MCV.*78 طبیعی است/, "وقتی MCV فقط printedNormal است نباید «طبیعی است» بنویسد");
  assert.match(smF.must_say, /بازهٔ چاپ‌شدهٔ برگه/);
  const sum = engineSummary(e, p);
  assert.ok(sum && /داخل محدودهٔ چاپ‌شدهٔ آزمایشگاه/.test(sum), `خلاصه باید ردیف‌های printedNormal را توضیح دهد: ${sum}`);
});

test("P254-7 (d2af7eae): پارس بازهٔ Premenopause / Postmenopausal در پرولاکتین", () => {
  const ref = "Women:; Premenopause: 4.6 - 29.5; Postmenopausal: 1.5 - 18.5";
  assert.deepEqual(parseReference(ref, "F", 40), { lo: 4.6, hi: 29.5 });
  assert.deepEqual(parseReference(ref, "F", 62), { lo: 1.5, hi: 18.5 });
  assert.equal(parseReference(ref, "F", 50), null, "سن ۵۰ در محدودهٔ گذار یائسگی مبهم است و نباید حدس زده شود");
  assert.equal(parseReference(ref, "M", 40), null, "باند یائسگی هرگز نباید برای مرد انتخاب شود");

  const e = runEngine({
    patient: { age: 40, sex: "F" },
    tests: [{ name: "Prolactin", value: "28.86", unit: "ng/mL", reference: ref }],
  });
  const prl = e.graded.find((g) => g.test === "PRL");
  assert.equal(prl?.printedNormal, true, "پرولاکتین 28.86 داخل بازهٔ 4.6–29.5 پیش از یائسگی آزمایشگاه است");
  assert.equal(e.referenceContext?.PRL?.lab, "4.6–29.5");
  assert.equal(e.referenceContext?.PRL?.labState, "within");
});

test("P254-8 (e6c32024 & 1b0d2996): حذف ردیف‌های مشتقِ هم‌خوان/طبیعی (Non-HDL طبیعی، Risk Factor، FIB-4 کم‌خطر) از unread و حفظ موارد غیرطبیعی", () => {
  const e = runEngine({
    patient: { age: 12, sex: "F" },
    tests: [
      { name: "Cholesterol", value: "157", unit: "mg/dl" },
      { name: "H.D.L", value: "39", unit: "mg/dl" },
      { name: "L.D.L", value: "92", unit: "mg/dl" },
      { name: "Risk Factor", value: "4.0", reference: "Up to 5.0" },
      { name: "Non HDL Cholestrol", value: "118", unit: "mg/dl", reference: "< 130" },
      { name: "SGOT(AST)", value: "21", unit: "IU/L" },
      { name: "SGPT(ALT)", value: "15", unit: "u/l" },
      { name: "Platelets", value: "315", unit: "10^3/uL" },
      { name: "Fibrosis-4 (FIB-4)", value: "0.21", reference: "<1.45: Low risk" },
    ],
  });
  const p = runPatterns(e);
  const left = splitNonHdl(e.unmapped, e, p.findings);
  assert.deepEqual(left, [], "Risk Factor هم‌خوان، Non-HDL طبیعی و FIB-4 کم‌خطر نباید در unread بمانند");

  // گارد برعکس: FIB-4 بالای حد (≥1.3) و Risk Factor ناهم‌خوان نباید پنهان شوند
  const eHigh = runEngine({
    patient: { age: 55, sex: "M" },
    tests: [
      { name: "Cholesterol", value: "157", unit: "mg/dl" },
      { name: "H.D.L", value: "39", unit: "mg/dl" },
      { name: "Risk Factor", value: "9.5" },
      { name: "SGOT(AST)", value: "60", unit: "IU/L" },
      { name: "SGPT(ALT)", value: "45", unit: "u/l" },
      { name: "Platelets", value: "140", unit: "10^3/uL" },
      { name: "Fibrosis-4 (FIB-4)", value: "2.80" },
    ],
  });
  assert.ok(eHigh.unmapped.includes("Fibrosis-4 (FIB-4)"), "FIB-4 بالا باید در unmapped باقی بماند");
  assert.ok(eHigh.unmapped.includes("Risk Factor"), "Risk Factor ناهم‌خوان باید در unmapped باقی بماند");
});
