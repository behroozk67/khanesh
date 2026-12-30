// ============================================================
// P253 — آزمون‌های رگرسیون کلاسی برای بازبینی ۴۸ ساعته (۲۸ تا ۳۰ دسامبر ۲۰۲۶)
// و قواعد جدید فلوسیتومتری / ایمونوفنوتایپینگ (CD Markers — WHO 5th / ELN 2022 / EuroFlow / Bethesda 2006)
// ============================================================
import { test } from "node:test";
import assert from "node:assert/strict";

import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { unitAllowed } from "./unitGuard.js";
import { stripUnmeasuredClaims } from "./coverage.js";
import { abVerdict, numericCutVerdict } from "./serology.js";
import { qualState } from "./patterns_utils.js";
import { stoolFieldOf } from "./stool.js";
import { analyzeFlowPanel } from "./flow_cytometry.js";
import { GUIDELINE_IDS } from "./guidelines.js";
import { buildEngineFallbackResult } from "./prompt.js";
import { hasInterpretableContent } from "./rowIsolation.js";

test("P253-1: قواعد فلوسیتومتری (df5974c9) — خواندن CD مارکرها، عدم اشتباه با CBC، و یکنواختی فوریت (routine → this_week → soon)", () => {
  // الف) پنل واقعی df5974c9: CD34/CD117/CD10 منفی، CD4/CD8 متعادل (1.39)، B و میلوئید بدون سیگنال بلاست/کلونالیتی
  const e = runEngine({
    patient: { age: 28, sex: "M" },
    tests: [
      { name: "Granulocytes (%)", value: "46", unit: "%" },
      { name: "Monocytes (%)", value: "4", unit: "%" },
      { name: "Lymphocytes (%)", value: "50", unit: "%" },
      { name: "CD34", value: "Neg" },
      { name: "CD117", value: "Neg" },
      { name: "CD10", value: "Neg" },
      { name: "CD4", value: "25", unit: "%" },
      { name: "CD7", value: "45", unit: "%" },
      { name: "CD8", value: "18", unit: "%" },
      { name: "CD19", value: "21", unit: "%" },
      { name: "CD20", value: "21", unit: "%" },
      { name: "CD22", value: "21", unit: "%" },
      { name: "CD11b", value: "20", unit: "%" },
      { name: "CD13", value: "20", unit: "%" },
      { name: "CD14", value: "1", unit: "%" },
      { name: "CD15", value: "40", unit: "%" },
      { name: "CD33", value: "20", unit: "%" },
      { name: "CD64", value: null },
    ],
  });
  assert.ok((e.flow?.markers?.length ?? 0) >= 14, "همهٔ CD مارکرها باید در کانال flow خوانده شوند");
  assert.equal(e.flow.populations.length, 3, "Granulocytes/Monocytes/Lymphocytes روی برگهٔ فلو باید جمعیت فلو باشند نه CBC");
  assert.equal(e.unmapped.length, 0, "هیچ CD مارکری نباید در unread بیفتد");
  assert.equal(e.ungraded.GRAN, undefined, "گرانولوسیت فلوسیتومتری نباید CBC سه‌بخشی شود");
  const p = runPatterns(e);
  assert.equal(hasInterpretableContent(e, p), true);
  assert.ok(!p.findings.some((f) => f.rule_id === "differential_without_wbc"), "فلوسیتومتری هرگز نباید differential_without_wbc بزند");
  const f = p.findings.find((x) => x.rule_id === "flow_cytometry_panel");
  assert.ok(f, "قاعدهٔ flow_cytometry_panel باید فعال شود");
  assert.equal(f.urgency, "routine");
  assert.match(f.must_say, /CD34.*CD117|CD34/);
  assert.match(f.must_say, /1\.39/);
  assert.match(f.must_say, /CD64.*خوانا نبود/);
  assert.match(f.must_say, /WHO|Bethesda/);
  for (const src of f.sources) assert.ok(GUIDELINE_IDS.has(src), `منبع ${src} در guidelines.js ثبت است`);

  // ب) افزایش بلاست ۵–۱۹٪ یا کلونالیتی کاپا/لامبدا یا هم‌بیانی CLL (CD19+CD5+CD23) ⇒ this_week
  const eMid = runEngine({
    patient: { age: 55, sex: "M" },
    tests: [
      { name: "CD34", value: "12", unit: "%" },
      { name: "CD117", value: "10", unit: "%" },
      { name: "CD13", value: "35", unit: "%" },
      { name: "CD33", value: "40", unit: "%" },
    ],
  });
  const pMid = runPatterns(eMid);
  assert.equal(pMid.findings.find((x) => x.rule_id === "flow_cytometry_panel")?.urgency, "this_week");

  const eClonal = runEngine({
    patient: { age: 64, sex: "F" },
    tests: [
      { name: "CD19", value: "68", unit: "%" },
      { name: "CD5", value: "65", unit: "%" },
      { name: "CD23", value: "62", unit: "%" },
      { name: "Kappa", value: "64", unit: "%" },
      { name: "Lambda", value: "2", unit: "%" },
    ],
  });
  const aClonal = analyzeFlowPanel(eClonal.flow);
  assert.equal(aClonal.klRestricted, true);
  assert.equal(aClonal.cllLikeCoexpr, true);
  assert.equal(runPatterns(eClonal).findings.find((x) => x.rule_id === "flow_cytometry_panel")?.urgency, "this_week");

  // ج) بلاست ≥ ۲۰٪ (معیار WHO 5th / ELN 2022) ⇒ soon
  const eHigh = runEngine({
    patient: { age: 40, sex: "M" },
    tests: [
      { name: "CD34", value: "38", unit: "%" },
      { name: "CD117", value: "32", unit: "%" },
      { name: "MPO", value: "Positive" },
      { name: "CD13", value: "45", unit: "%" },
    ],
  });
  const pHigh = runPatterns(eHigh);
  const fHigh = pHigh.findings.find((x) => x.rule_id === "flow_cytometry_panel");
  assert.equal(fHigh?.urgency, "soon");
  assert.ok((fHigh?.warnings?.length ?? 0) > 0);

  // د) گارد N25: MPO روی برگهٔ خودایمنی (بدون CD) و Kappa سرم با mg/L نباید به کانال flow بروند
  const eAnca = runEngine({
    patient: { age: 40, sex: "F" },
    tests: [{ name: "MPO", value: "45", unit: "U/mL", reference: "<20" }],
  });
  assert.equal(eAnca.flow, undefined, "MPO خودایمنی نباید flow شود");
  const eFlc = runEngine({
    patient: { age: 60, sex: "M" },
    tests: [
      { name: "CD34", value: "Neg" },
      { name: "CD19", value: "10", unit: "%" },
      { name: "Kappa", value: "150", unit: "mg/L", reference: "3.3-19.4" },
    ],
  });
  assert.ok(eFlc.graded.some((g) => g.test === "KAPPA_FLC"), "Kappa با واحد mg/L همچنان سرم FLC است");
});

test("P253-2: حذف نشدن جملهٔ خلاصهٔ «ذخیره آهن» در stripUnmeasuredClaims وقتی فقط فریتین روی برگه است (fcafd2d0)", () => {
  const e = runEngine({
    patient: { age: 20, sex: "F" },
    tests: [
      { name: "Ferritin", value: "12.9", unit: "ng/mL", reference: "10-100" },
      { name: "TSH", value: "9.5", unit: "uIU/ml", reference: "0.4-5.5" },
      { name: "Free T4", value: "1.2", unit: "ng/dL", reference: "0.7-1.8" },
      { name: "25 OH Vitamin D", value: "29.1", unit: "ng/ml", reference: "30-100" },
    ],
  });
  const p = runPatterns(e);
  const allowedText = p.findings.map((f) => `${f.headline ?? ""} ${f.must_say ?? ""}`).join(" ");
  const measured = e.graded.map((g) => g.test);
  const summary = "ذخیره آهن بدن شما پایین است و غده تیروئید کم‌کارتر از معمول کار می‌کند. همچنین سطح ویتامین D کمی کمتر از حد مطلوب است.";
  const after = stripUnmeasuredClaims(summary, measured, undefined, allowedText);
  assert.match(after, /ذخیره آهن/, "جملهٔ اول خلاصه دربارهٔ کمبود آهن نباید توسط stripUnmeasuredClaims پاک شود");
  assert.match(after, /تیروئید/);
  // گارد برعکس: ادعای واقعی دربارهٔ تستِ غایب و بی‌یافته (مثل کراتینین طبیعی) همچنان حذف می‌شود
  const hall = stripUnmeasuredClaims("کراتینین شما طبیعی است. ذخیره آهن بدن شما پایین است.", measured, undefined, allowedText);
  assert.doesNotMatch(hall, /کراتینین/);
  assert.match(hall, /ذخیره آهن/);
});

test("P253-3: شیرخوار ۴۵ روزه (62056345 و 6506dfd5) — بدون توصیهٔ سیگار/ورزش/تحرک/درد قفسهٔ سینه در چربی خون و CK-MB", () => {
  const eLip = runEngine({
    patient: { age: "45 روز", sex: "F" },
    tests: [
      { name: "HDL-c", value: "47", unit: "mg/dL", reference: "No Risk : >55; Low risk : 35 - 55; High risk : < 35" },
      { name: "LDL-c", value: "70", unit: "mg/dL", reference: "Normal : <130" },
      { name: "Bilirubin (Total)", value: "0.10", unit: "mg/dL", reference: "0.1-1.2" },
      { name: "Bilirubin (Direct)", value: "0.05", unit: "mg/dL", reference: "<=0.4" },
      { name: "Bilirubin (Indirect)", value: "0.05", unit: "mg/dL" },
    ],
  });
  const pLip = runPatterns(eLip);
  const fLip = pLip.findings.find((f) => f.rule_id === "lipid_profile");
  assert.ok(fLip, "lipid_profile باید HDL را توضیح دهد");
  const lipTxt = `${fLip.must_say} ${fLip.action}`;
  assert.doesNotMatch(lipTxt, /سیگار|ورزش|تحرک|فعالیتِ بدنی|الکل/, "برای نوزاد ۴۵ روزه نباید توصیهٔ سیگار/ورزش/تحرک داده شود");
  assert.match(lipTxt, /شیرخواران زیر ۲ سال/);

  // کودک ۱۰ ساله با HDL پایین هم نباید توصیهٔ «ترک سیگار» بگیرد
  const eChild = runEngine({
    patient: { age: 10, sex: "M" },
    tests: [{ name: "HDL", value: "32", unit: "mg/dL" }],
  });
  const fChild = runPatterns(eChild).findings.find((f) => f.rule_id === "lipid_profile");
  assert.doesNotMatch(`${fChild?.must_say} ${fChild?.action}`, /سیگار|الکل/);

  // CK-MB برای نوزاد ۴۵ روزه: بدون «درد قفسهٔ سینه» و با یادآوری سطح فیزیولوژیک شیرخوار
  const eCkmb = runEngine({
    patient: { age: "45 روز", sex: "F" },
    tests: [
      { name: "CPK MB", value: "32", unit: "U/L" },
      { name: "Zn", value: "100", unit: "micgr/dl", reference: "Female:70-114" },
    ],
  });
  assert.ok(!eCkmb.unmapped.includes("Zn"), "Zn با واحد micgr/dl باید نگاشت شود");
  const fCkmb = runPatterns(eCkmb).findings.find((f) => f.rule_id === "ckmb_high");
  assert.ok(fCkmb);
  assert.doesNotMatch(fCkmb.action, /درد قفسه/);
  assert.match(fCkmb.must_say, /شیرخواران/);
});

test("P253-4: واحدهای هم‌ارز دوتایی با پرانتز در unitGuard (62056345) — پذیرش mEq/L (mmol/L) و رد مقیاس متعارض", () => {
  assert.equal(unitAllowed("NA", "mEq/L (mmol/L)"), true);
  assert.equal(unitAllowed("K", "mmol/L (mEq/L)"), true);
  assert.equal(unitAllowed("ALT", "U/L (IU/L)"), true);
  assert.equal(unitAllowed("FERRITIN", "ng/mL (µg/L)"), true);
  assert.equal(unitAllowed("GLU_F", "mg/dL (mmol/L)"), false, "دو واحد با مقیاس متفاوت روی قند نباید پذیرفته شود");

  const e = runEngine({
    patient: { age: 30, sex: "M" },
    tests: [{ name: "Sodium", value: "137.5", unit: "mEq/L (mmol/L)", reference: "135.0 - 145.0" }],
  });
  assert.equal(e.graded.find((g) => g.test === "NA")?.value, 137.5);
  assert.equal(e.verification?.length ?? 0, 0);
});

test("P253-5: پیشوند بخش در مدفوع (be0da353) و نقطهٔ پایانی در ادرار منفی (97d2abc9) و اپی‌تلیال EP (aeced8c0)", () => {
  assert.equal(stoolFieldOf("stoolexaminationconsistency"), "STOOL_CONSISTENCY");
  assert.equal(stoolFieldOf("stoolexaminationcolor"), "STOOL_COLOR");
  assert.equal(stoolFieldOf("stoolexaminationfatdroplets"), "STOOL_UNDIGESTED");
  assert.equal(stoolFieldOf("stoolexaminationwbc"), "STOOL_WBC");
  assert.equal(stoolFieldOf("stoolexaminationrbc"), "STOOL_RBC");
  assert.equal(stoolFieldOf("stoolexaminationyeast"), "STOOL_YEAST");
  assert.equal(stoolFieldOf("stoolexaminationovaofparasites"), "STOOL_OVA");
  assert.equal(stoolFieldOf("stoolexaminationprotozoacyst"), "STOOL_CYST");
  // گارد N25: WBC/RBC/Color برهنه بدون پیشوند مدفوع به STOOL_WBC/RBC/COLOR نگاشت نمی‌شوند
  assert.equal(stoolFieldOf("wbc"), null);
  assert.equal(stoolFieldOf("rbc"), null);
  assert.equal(stoolFieldOf("color"), null);

  const eStool = runEngine({
    patient: { age: 10, sex: "M" },
    tests: [
      { name: "Stool Examination - Consistency", value: "Soft" },
      { name: "Stool Examination - Color", value: "Brown" },
      { name: "Stool Examination - Fat Droplets", value: "Not Seen" },
      { name: "Stool Examination - Mucus", value: "Not Seen" },
      { name: "Stool Examination - Undigested food", value: "Not Seen" },
      { name: "Stool Examination - Yeast", value: "Not Seen" },
      { name: "Stool Examination - R.B.C.", value: "Not Seen" },
      { name: "Stool Examination - W.B.C.", value: "Not Seen" },
      { name: "Stool Examination - Ova of Parasites", value: "Not Seen" },
      { name: "Stool Examination - Protozoa cyst", value: "Not Seen" },
      { name: "Hgb", value: "13.4", unit: "g/dL", reference: "11.5 - 15.5" },
      { name: "M.C.V.", value: "75.2", unit: "fL", reference: "77 - 95" },
      { name: "R.B.C.", value: "5.40", unit: "10*6/µL", reference: "4 - 5.2" },
    ],
  });
  assert.equal(eStool.unmapped.length, 0, `هیچ ردیف مدفوعی نباید در unmapped بماند: ${eStool.unmapped.join(", ")}`);
  // گارد M26: ردیف میکروسکوپی مثبت مدفوع (مثل Stool RBC 5-10 /hpf) همچنان در unmapped می‌ماند و به ادرار نمی‌رود
  const eStoolPos = runEngine({
    patient: { age: 30, sex: "M" },
    tests: [{ name: "Stool Examination - R.B.C.", value: "5-10", unit: "/hpf" }],
  });
  assert.ok(eStoolPos.unmapped.includes("Stool Examination - R.B.C."));
  assert.equal(Object.keys(eStoolPos.qual).length, 0);

  // نقطهٔ انتهایی در مقدار منفی ادرار («Negative.») و Mix در CBC سه‌بخشی
  assert.equal(qualState("Negative.").state, "neg");
  const eUrine = runEngine({
    patient: { age: 35, sex: "F" },
    tests: [
      { name: "WBC", value: "7.9", unit: "10^3/uL" },
      { name: "PLT", value: "224", unit: "10^3/uL" },
      { name: "MPV", value: "11.9", unit: "fL", reference: "6.1-10.4" },
      { name: "Mix", value: "12.8", unit: "%" },
      { name: "Specific Gravity", value: "1.015" },
      { name: "Nitrite", value: "Negative." },
      { name: "Glucose", value: "Negative." },
      { name: "Protein", value: "Negative." },
    ],
  });
  assert.equal(eUrine.ungraded.MIXED?.value, 12.8, "Mix باید به MIXED نگاشت شود");
  assert.ok(!eUrine.unmapped.includes("Mix"));
  assert.equal(eUrine.qual["Urine Glucose"], "Negative.");
  const fb = buildEngineFallbackResult(eUrine, runPatterns(eUrine));
  assert.match(fb.interpretation, /گلوکز/, "Urine Glucose (Negative.) باید در فهرست موارد منفی ادرار بیاید");
});

test("P253-6: برچسب Normal<12 در سرولوژی سلیاک (7babd884)، شمارش مطلق افتراقی، الیاس‌های OCR، و RDW-SD پایین", () => {
  assert.equal(abVerdict(0.81, null, "Normal<12; Equivocal 12-18; Positive >18"), "within");
  assert.equal(numericCutVerdict("0.81", "Normal<12; Equivocal 12-18; Positive >18"), "neg");

  const e = runEngine({
    patient: { age: 2, sex: "F" },
    tests: [
      { name: "Appeerance", value: "Semi clear" },
      { name: "Specific Gravity", value: "1.025" },
      { name: "Nitrite", value: "Neg" },
      { name: "Tissue Transglutaminase(IgG)", value: "0.81", unit: "U/mL", reference: "Normal<12; Equivocal 12-18; Positive >18" },
      { name: "Tissue Transglutaminase(IgA)", value: "2.61", unit: "U/mL", reference: "Negative : < 12; Equivocal : 12-18; Positive : > 18" },
      { name: "IgA", value: "95", unit: "mg/dL", reference: "70 - 400" },
      { name: "W.B.C", value: "7200", unit: "/ul", reference: "4000 - 10500" },
      { name: "Absolute NocotrophilsCount", value: "2664", unit: "mm3", reference: "1800-7500" },
      { name: "Absolute lymph Count", value: "4320", unit: "mm3", reference: "1500-4000" },
      { name: "Absolute Mono Count", value: "72", unit: "mm3", reference: "200-950" },
      { name: "Absolute Eosin count", value: "144", unit: "mm3", reference: "50-700" },
      { name: "RDW-SD", value: "30.5", unit: "fl", reference: "36-42" },
    ],
  });
  assert.equal(e.ungraded.TTG_IGG?.state, "within", "tTG-IgG با Normal<12 باید within باشد نه noref");
  assert.ok(!e.unmapped.includes("Absolute Mono Count"), "Absolute Mono Count نباید در unmapped بماند");
  assert.ok(!e.unmapped.includes("Absolute NocotrophilsCount"));
  assert.ok(!e.unmapped.includes("Absolute Eosin count"));
  assert.ok(!e.unmapped.includes("Appeerance"));
  // گارد بحرانی ممیزی یکپارچگی: Absolute Mono Count = 72 mm3 (بازه 200-950) باید 72 (مونوسیتوپنی) بماند، نه 72000 (مونوسیتوز)!
  assert.equal(e.graded.find((g) => g.test === "MONO_ABS")?.value, 72, "MONO_ABS با واحد mm3 نباید ×۱۰۰۰ شود");
  assert.equal(e.graded.find((g) => g.test === "MONO_ABS")?.dir, "low");
  assert.equal(e.graded.find((g) => g.test === "WBC")?.value, 7.2, "W.B.C 7200 /ul باید WBC خونی 7.2 شود نه Urine W.B.C");
  const p = runPatterns(e);
  assert.ok(!p.findings.some((f) => f.rule_id === "urine_pyuria_alone"), "W.B.C 7200 /ul خونی نباید urine_pyuria_alone بزند");
  assert.ok(!p.findings.some((f) => f.rule_id === "monocytosis"), "MONO_ABS=72 هرگز نباید monocytosis بزند");
  const celiac = p.findings.find((f) => f.rule_id === "celiac_serology_result");
  assert.ok(celiac);
  assert.doesNotMatch(celiac.headline, /نیازمند بررسی با برگه/, "وقتی همهٔ مارکرهای سلیاک داخل محدوده‌اند نباید «نیازمند بررسی با برگه» باشد");
  assert.match(celiac.must_say, /فرزندتان هنوز گلوتن/, "یادداشت گلوتن برای کودک ۲ ساله باید لحن کودک داشته باشد");

  // الیاس‌های کلاسی دیگر (aeced8c0، 62056345، 5320f8fd)
  const eAliases = runEngine({
    patient: { age: 25, sex: "M" },
    tests: [
      { name: "Alkalan phosphatase", value: "314", unit: "U/L" },
      { name: "Lactat Dehydrogenase (LDH)", value: "385", unit: "U/L" },
      { name: "Bs (120 min) after breakfast", value: "80", unit: "mg/dL" },
      { name: "Rheumatoid Factor (Quantitative)", value: "8.0", unit: "IU/mL" },
      { name: "Plasma Direct Renin (Upright)", value: "120.2", unit: "pg/mL", reference: "2.72 - 61.83" },
      { name: "WBC", value: "7.7", unit: "*1000/µl" },
      { name: "LUC #", value: "0", unit: "*1000/µl" },
      { name: "LUC %", value: "0", unit: "%" },
      { name: "IIDL", value: "31", unit: "mg/dl", reference: "29-80" },
    ],
  });
  assert.equal(eAliases.graded.find((g) => g.test === "ALP")?.value, 314);
  assert.equal(eAliases.graded.find((g) => g.test === "LDH")?.value, 385);
  assert.equal(eAliases.graded.find((g) => g.test === "GLU_2H")?.value, 80);
  assert.equal(eAliases.graded.find((g) => g.test === "RF")?.value, 8);
  assert.equal(eAliases.graded.find((g) => g.test === "HDL")?.value, 31);
  assert.equal(eAliases.ungraded.RENIN_DRC?.value, 120.2);
  assert.equal(eAliases.unmapped.length, 0, `هیچ‌یک از الیاس‌ها نباید در unmapped بماند: ${eAliases.unmapped.join(", ")}`);
});

test("P253-7: ایزوله‌سازی صفحه‌ای فلوسیتومتری (عدم سرقت CBC/PBS/MPO-ANCA از صفحهٔ ۱ وقتی صفحهٔ ۲ فلوسیتومتری است)", () => {
  const e = runEngine({
    patient: { age: 45, sex: "M" },
    tests: [
      // صفحهٔ ۱: CBC + لام + ANCA MPO
      { name: "WBC", value: "15.2", unit: "10^3/uL", _page: 1 },
      { name: "HGB", value: "10.1", unit: "g/dL", _page: 1 },
      { name: "PLT", value: "90", unit: "10^3/uL", _page: 1 },
      { name: "Lymphocytes", value: "40", unit: "%", _page: 1 },
      { name: "Monocytes", value: "8", unit: "%", _page: 1 },
      { name: "Blasts", value: "30", unit: "%", _page: 1 },
      { name: "MPO", value: "85", unit: "U/mL", reference: "<20", _page: 1 },
      // صفحهٔ ۲: فلوسیتومتری واقعی
      { name: "CD34", value: "28", unit: "%", _page: 2 },
      { name: "CD117", value: "22", unit: "%", _page: 2 },
      { name: "CD13", value: "45", unit: "%", _page: 2 },
    ],
  });
  assert.equal(e.flow?.markers?.some((m) => m.id === "MPO"), false, "MPO خودایمنی با واحد U/mL از صفحهٔ ۱ نباید به flow برود");
  assert.equal(e.flow?.populations?.length ?? 0, 0, "Lymphocytes/Monocytes/Blasts صفحهٔ CBC نباید به flow بروند");
  assert.ok(e.graded.some((g) => g.test === "LYMPH_ABS"), "لنفوسیت صفحهٔ CBC باید همچنان در CBC محاسبه شود");
  assert.ok(e.smear?.some((x) => x.kind === "blasts"), "Blasts 30% صفحهٔ ۱ باید در کانال smear بماند");
  assert.ok(e.ungraded?.MPO != null, "MPO U/mL باید به کانال ANCA (e.ungraded.MPO) برود");
  assert.ok(e.flow?.markers?.some((m) => m.id === "CD34"), "CD34 صفحهٔ ۲ باید در کانال flow خوانده شود");

  // گارد هم‌صفحه: حتی روی همان صفحه، MPO با واحد U/mL و Lymphocytes در کنار CBC نباید به flow بروند
  const eSame = runEngine({
    patient: { age: 50, sex: "F" },
    tests: [
      { name: "WBC", value: "12", unit: "10^3/uL", _page: 1 },
      { name: "HGB", value: "11.5", unit: "g/dL", _page: 1 },
      { name: "Lymphocytes", value: "35", unit: "%", _page: 1 },
      { name: "MPO", value: "60", unit: "U/mL", reference: "Negative < 20", _page: 1 },
      { name: "CD34", value: "Neg", _page: 1 },
      { name: "CD19", value: "18", unit: "%", _page: 1 },
    ],
  });
  assert.equal(eSame.flow?.markers?.some((m) => m.id === "MPO"), false);
  assert.equal(eSame.flow?.populations?.length ?? 0, 0);
  assert.ok(eSame.graded.some((g) => g.test === "LYMPH_ABS"));
});

test("P253-8: محافظت W.B.C خونی (/ul) روی صفحهٔ ادرار، صفحهٔ ترکیبی مدفوع-اول + ادرار، و Rh factor کنار گروه خونی", () => {
  // الف) W.B.C 7200 /ul روی صفحه‌ای که فقط Specific Gravity + Nitrite دارد (بدون HGB/PLT) ⇒ WBC خونی، هرگز Urine W.B.C
  const eWbc = runEngine({
    patient: { age: 30, sex: "M" },
    tests: [
      { name: "Specific Gravity", value: "1.020" },
      { name: "Nitrite", value: "Negative" },
      { name: "W.B.C", value: "7200", unit: "/ul" },
    ],
  });
  assert.equal(eWbc.graded.find((g) => g.test === "WBC")?.value, 7.2);
  assert.equal(eWbc.qual["Urine W.B.C"], undefined);
  assert.ok(!runPatterns(eWbc).findings.some((f) => f.rule_id === "urine_pyuria_alone"));

  // ب) صفحهٔ ترکیبی وقتی بخش مدفوع پیش از بخش ادرار آمده است: Color: Yellow باید Urine Color شود نه STOOL_COLOR
  const eCombo = runEngine({
    patient: { age: 30, sex: "F" },
    tests: [
      { name: "Stool Examination - Color", value: "Brown" },
      { name: "Stool Examination - Consistency", value: "Soft" },
      { name: "Stool Examination - R.B.C.", value: "Not Seen" },
      { name: "Color", value: "Yellow" },
      { name: "Appearance", value: "Clear" },
      { name: "Specific Gravity", value: "1.015" },
      { name: "Nitrite", value: "Negative" },
      { name: "W.B.C.", value: "1-2", unit: "/hpf" },
    ],
  });
  assert.equal(eCombo.ungraded.STOOL_COLOR?.value, "Brown");
  assert.equal(eCombo.qual["Urine Color"], "Yellow");
  assert.equal(eCombo.qual["Urine Appearance"], "Clear");
  assert.equal(eCombo.qual["Urine W.B.C."], "1-2");

  // ج) Blood Group + Rh factor: Positive ⇒ گروه خونی Rh(D)، نه فاکتور روماتوئید (RF) و نه هشدار unreadQual
  const eRh = runEngine({
    patient: { age: 28, sex: "F" },
    tests: [
      { name: "Blood Group", value: "O" },
      { name: "Rh factor", value: "Positive" },
      { name: "HGB", value: "13.2", unit: "g/dL" },
    ],
  });
  assert.equal(eRh.qual["Rh factor"], undefined, "Rh factor کنار Blood Group نباید در qual بیفتد");
  assert.ok(!eRh.graded.some((g) => g.test === "RF"), "Rh factor کنار Blood Group نباید RF شود");
  assert.equal(eRh.unmapped.length, 0);
});
