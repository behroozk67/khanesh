// ============================================================
// آزمون‌های ویژگی‌محور (Property-Based Invariants) روی کلِ قواعد موتور (P248)
//
// این فایل به‌جای تستِ یک باگِ تکی، چهار حکمِ نشکستنی + نگهبان‌های OCR را
// روی *تمام* کلیدهای refs.js، تومورمارکرها، سرولوژی‌ها و NAME_MAP می‌سنجد:
//   ۱) هیچ تستی با مقدارِ سانسورشدهٔ «<X» / «≤X» / «less than X» هرگز high یا positive نشود.
//   ۲) هیچ تستی که برگه جلویش Negative / Non-Reactive / منفی نوشته هرگز مثبت یا high اعلام نشود.
//   ۳) هیچ برگه‌ای با ردیفِ unread بیرون از بازه (عددی، یک‌طرفهٔ >=60 mL/min/1.73 m²، >X، یا کیفیِ مثبت)
//      تیترِ «همه‌چیز طبیعی است» نگیرد.
//   ۴) هر نامِ تست با نقطه (.)، دونقطه (:)، فاصله یا نویسهٔ نامرئی یا درست نگاشت شود یا امن به unmapped برود.
//   ۵) نگهبان‌های OCR: تشخیص کپی‌شدنِ ردیفِ حساس (Ferritin → Thyroglobulin) و تناقض‌های ریاضیِ ناممکن.
// ============================================================

import test from "node:test";
import assert from "node:assert/strict";
import { runEngine, NAME_MAP, keyForName } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { ADULT_REFS, getRef, getUnit } from "./refs.js";
import { buildNormalResult, unreadOutOfRange, withUnreadOutOfRange, engineSummary, buildEngineRecommendations, granLine } from "./prompt.js";
import { FA_NAMES } from "./names.js";
import { parseReference } from "./units.js";
import { cleanPrintedRef, AI_KEYS } from "./serology.js";
import { reviewNotice, requiresReview, softExcludedSummaryLine } from "./referenceContext.js";
import { isolateUnreliableRows } from "./rowIsolation.js";

// یافتن یک نام چاپی معتبر از NAME_MAP برای هر کلید در ADULT_REFS
const KEY_TO_SAMPLE_NAME = {};
for (const [alias, key] of Object.entries(NAME_MAP)) {
  if (!KEY_TO_SAMPLE_NAME[key] && /^[a-z0-9]+$/i.test(alias) && alias.length >= 3) {
    KEY_TO_SAMPLE_NAME[key] = alias;
  }
}

test("PROP-1: هیچ تستی در کلِ ADULT_REFS، تومورمارکرها، سرولوژی و hCG با «<X / ≤X / less than X» هرگز high یا positive نشود", () => {
  const ltForms = (x) => [`<${x}`, `≤${x}`, `<=${x}`, `less than ${x}`, `L <${x}`, `کمتر از ${x}`];

  // ۱-الف) کلِ کلیدهای عددی در ADULT_REFS
  let testedAdultKeys = 0;
  for (const key of Object.keys(ADULT_REFS)) {
    const ref = getRef(key, "F", 35);
    if (!Array.isArray(ref) || ref[1] == null) continue;
    const sampleName = KEY_TO_SAMPLE_NAME[key] || key;
    const unit = getUnit(key) || "";
    const aboveUln = +(ref[1] * 2 + 1).toFixed(2);
    testedAdultKeys++;

    for (const rawVal of ltForms(aboveUln)) {
      const e = runEngine({
        patient: { age: 35, sex: "F" },
        tests: [{ name: sampleName, value: rawVal, unit, reference: `${ref[0]}-${ref[1]}` }],
      });
      const highRow = e.graded.find((g) => g.test === key && g.dir === "high");
      assert.equal(
        highRow,
        undefined,
        `نقص PROP-1 روی کلید ${key} (${sampleName} = "${rawVal}" ${unit}): نباید dir="high" بگیرد`
      );
      const labHigh = e.referenceContext?.[key]?.labState === "high";
      assert.equal(labHigh, false, `نقص PROP-1 روی referenceContext.${key}: نباید labState="high" بگیرد`);
    }
  }
  assert.ok(testedAdultKeys >= 40, `تعداد کلیدهای آزموده‌شده کم است: ${testedAdultKeys}`);

  // ۱-ب) مسیرهای اختصاصی: CRP (mg/L، mg/dL و hs-CRP)، RF، Troponin (ng/mL و ng/L)، D-dimer (SI)، PCT، HCG (شامل patterns_nephrology)
  const specialLtCases = [
    { name: "CRP", value: "<10", unit: "mg/L", reference: "0-5" },
    { name: "CRP", value: "<1.0", unit: "mg/dL", reference: "<0.5" },
    { name: "hs-CRP", value: "<3.0", unit: "mg/L", reference: "<3.0" },
    { name: "RF", value: "<20", unit: "IU/mL", reference: "<14" },
    { name: "Troponin I", value: "<0.10", unit: "ng/mL", reference: "<0.04" },
    { name: "hs-cTnI", value: "<50", unit: "ng/L", reference: "<14" },
    { name: "D-dimer", value: "<1.0", unit: "mg/L", reference: "<0.5" },
    { name: "Procalcitonin", value: "<1.0", unit: "ng/mL", reference: "<0.5" },
    { name: "Anti-TPO", value: "<50", unit: "IU/mL", reference: "<34" },
    { name: "Beta HCG", value: "<10.0", unit: "mIU/mL", reference: "Non-pregnant: 0-10" },
    { name: "Beta HCG", value: "less than 15", unit: "mIU/mL", reference: "Negative: <15" },
    { name: "Beta HCG", value: "<=10", unit: "mIU/mL", reference: "0-10" },
  ];
  for (const tc of specialLtCases) {
    const e = runEngine({ patient: { age: 35, sex: "F" }, tests: [tc] });
    const p = runPatterns(e);
    assert.ok(!e.graded.some((g) => g.dir === "high"), `${tc.name} = "${tc.value}" نباید high شود`);
    assert.ok(!p.findings.some((f) => /troponin_positive|troponin_hs_above|rf_positive|crp_elevated|hscrp_ascvd|ddimer|sepsis|procalcitonin|anti_tpo/.test(f.pattern)), `${tc.name} = "${tc.value}" نباید الگوی مثبت بزند: ${p.findings.map((f) => f.pattern)}`);
    assert.ok(!p.findings.some((f) => f.pattern === "hcg_result" && /مثبت است/.test(f.headline)), `HCG "${tc.value}" نباید بارداری مثبت شود`);
    assert.notEqual(p.overall_urgency, "emergency", `${tc.name} = "${tc.value}" نباید اورژانس کاذب بدهد`);
  }

  // ۱-ج) HCG سانسورشده کنار کراتینین بالا: patterns_nephrology نباید آن را باردار فرض کند و eGFR را پنهان کند
  const eNeph = runEngine({
    patient: { age: 45, sex: "F" },
    tests: [
      { name: "Creatinine", value: "1.6", unit: "mg/dL", reference: "0.6-1.1" },
      { name: "BHCG", value: "<10.0", unit: "mIU/mL", reference: "0-10" },
    ],
  });
  const pNeph = runPatterns(eNeph);
  const kidney = pNeph.findings.find((f) => f.pattern === "kidney_impairment");
  assert.ok(kidney && /eGFR/.test(kidney.must_say), "BHCG=<10.0 نباید در nephrology بارداری فرض شود و eGFR را مخفی کند");

  // ۱-د) تومورمارکرها و آنتی‌بادی‌های سرولوژی با «<X» بالای سقف
  const seroTmLt = [
    { name: "Total PSA", value: "<10", unit: "ng/mL", reference: "0-4" },
    { name: "CEA", value: "<15", unit: "ng/mL", reference: "<5" },
    { name: "CA 125", value: "<60", unit: "U/mL", reference: "<35" },
    { name: "Anti-Tg", value: "<150", unit: "IU/mL", reference: "<115" },
    { name: "Anti-CCP", value: "<30", unit: "U/mL", reference: "Negative < 17, Positive > 17" },
    { name: "H.pylori IgG", value: "<2.0", unit: "Index", reference: "Negative < 0.8, Positive > 1.2" },
    { name: "Toxoplasma IgM", value: "<2.0", unit: "Index", reference: "Negative < 0.8, Positive > 1.2" },
  ];
  for (const tc of seroTmLt) {
    const e = runEngine({ patient: { age: 45, sex: "M" }, tests: [tc] });
    for (const [k, u] of Object.entries(e.ungraded ?? {})) {
      assert.notEqual(u?.state, "above", `تست ${tc.name} (${k}) با "${tc.value}" نباید state="above" بگیرد`);
      assert.notEqual(u?.state, "pos", `تست ${tc.name} (${k}) با "${tc.value}" نباید state="pos" بگیرد`);
    }
  }
});

test("PROP-2: هیچ تستی که برگه جلویش Negative / Non-Reactive / منفی نوشته هرگز مثبت یا high اعلام نشود", () => {
  const negValues = [
    "Negative",
    "Non-Reactive",
    "Non Reactive",
    "0.30 (Non-Reactive)",
    "0.30 Non-Reactive",
    "Non-Reactive (0.30)",
    "12.0 (Negative)",
    "12.0 Negative",
    "Negative (12.0)",
    "15.0 (منفی)",
    "0.25 غیرواکنش‌گر",
    "Not Detected",
    "Undetected",
  ];

  const sensitiveTests = [
    { name: "HIV Ab", unit: "Index", reference: "Non-Reactive < 1.0, Reactive >= 1.0" },
    { name: "HBsAg", unit: "S/CO", reference: "Non-Reactive < 1.0, Reactive >= 1.0" },
    { name: "HCV Ab", unit: "Index", reference: "Non-Reactive < 1.0, Reactive >= 1.0" },
    { name: "VDRL", unit: "", reference: "Non-Reactive" },
    { name: "Beta HCG", unit: "mIU/mL", reference: "Negative < 10" },
    { name: "Troponin I", unit: "ng/mL", reference: "<0.04" },
    { name: "CRP", unit: "mg/L", reference: "<5" },
    { name: "RF", unit: "IU/mL", reference: "<14" },
    { name: "Anti-TPO", unit: "IU/mL", reference: "<34" },
    { name: "Anti-Tg", unit: "IU/mL", reference: "<115" },
    { name: "ANA", unit: "", reference: "Negative < 1:80" },
    { name: "H.pylori Stool Ag", unit: "", reference: "Negative" },
    { name: "CMV IgM", unit: "Index", reference: "Negative < 0.8, Positive > 1.2" },
    { name: "Rubella IgG", unit: "IU/mL", reference: "Non-immune < 10, Immune >= 10" },
  ];

  const FORBIDDEN_POS_PATTERNS = /hiv_reactive|hbsag_reactive|hcv_reactive|syphilis_reactive|troponin_positive|rf_positive|crp_elevated|hpylori_positive|cmv_acute|toxo_acute/;

  for (const st of sensitiveTests) {
    for (const val of negValues) {
      const e = runEngine({
        patient: { age: 35, sex: "F" },
        tests: [{ name: st.name, value: val, unit: st.unit, reference: st.reference }],
      });
      const p = runPatterns(e);
      assert.ok(!e.graded.some((g) => g.dir === "high"), `${st.name} = "${val}" نباید graded high شود`);
      for (const f of p.findings) {
        assert.ok(!FORBIDDEN_POS_PATTERNS.test(f.pattern), `${st.name} = "${val}" نباید الگوی مثبت ${f.pattern} بزند`);
        if (f.pattern === "hcg_result") {
          assert.ok(!/مثبت است/.test(f.headline), `HCG "${val}" نباید بارداری مثبت شود`);
        }
        if (/autoimmune|thyroid_ab|anti_tpo/.test(f.pattern)) {
          assert.ok(!/بالاست|مثبت است/.test(f.headline), `${st.name} = "${val}" نباید تیتر مثبت/بالا بگیرد: ${f.headline}`);
        }
      }
    }
  }
});

test("PROP-3: هیچ برگه‌ای با ردیف unread بیرون از بازه تیتر «همه‌چیز طبیعی است» نگیرد (و موارد عادی آلارم کاذب ندهند)", () => {
  const normalCbc = [
    { name: "Hemoglobin", value: "13.5", unit: "g/dL", reference: "12-16" },
    { name: "WBC", value: "6.5", unit: "10^3/uL", reference: "4-10" },
  ];

  const outOfRangeUnread = [
    { name: "CustomMarkerA", value: "85", unit: "U/L", reference: "10-50" },
    { name: "CustomGFR", value: "58.8", unit: "mL/min/1.73 m²", reference: ">=60 mL/min/1.73 m²" },
    { name: "CustomFlagged", value: "58.8 L", unit: "mL/min", reference: ">=60" },
    { name: "CustomGt", value: ">500", unit: "pg/mL", reference: "<100" },
    { name: "CustomLtLow", value: "<20", unit: "ng/mL", reference: "30-100" },
    { name: "CustomPosQual", value: "Positive", unit: "", reference: "Negative" },
    { name: "CustomReactive", value: "Reactive", unit: "", reference: "Non-Reactive" },
    { name: "CustomDetected", value: "Detected", unit: "", reference: "" },
  ];

  for (const row of outOfRangeUnread) {
    const rows = [...normalCbc, row];
    const e = runEngine({ patient: { age: 40, sex: "F" }, tests: rows });
    const oor = unreadOutOfRange(e.unmapped, rows, e.sex, e.age);
    assert.ok(oor.some((o) => o.name === row.name), `ردیفِ unread بیرون از بازه (${row.name} = "${row.value}", ref="${row.reference}") باید در unreadOutOfRange بیفتد`);
    const normalSum = buildNormalResult(e).summary;
    const finalSum = withUnreadOutOfRange(normalSum, oor, false);
    assert.doesNotMatch(finalSum, /همهٔ نتایج.*در محدودهٔ طبیعی/, `نباید کنارِ unread بیرون از بازه (${row.name}) بگوید همه‌چیز طبیعی است`);
    assert.match(finalSum, new RegExp(row.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }

  // کنترل منفی: ردیف‌های unreadِ داخل بازه، `<10` بالای سقف `0-5`، و Rh Positive نباید آلارم کاذب بدهند
  const benignUnread = [
    { name: "CustomNormal", value: "25", unit: "U/L", reference: "10-50" },
    { name: "CustomCensoredLt", value: "<10", unit: "mg/L", reference: "0-5" },
    { name: "Rh Factor", value: "Positive", unit: "", reference: "" },
    { name: "CustomNegQual", value: "Negative", unit: "", reference: "Negative" },
  ];
  for (const row of benignUnread) {
    const oor = unreadOutOfRange([row.name], [row], "F", 40);
    assert.equal(oor.length, 0, `ردیفِ بی‌خطر (${row.name} = "${row.value}") نباید آلارم کاذب بدهد`);
  }
});

test("PROP-4: نام‌های تست با نقطه، دونقطه، فاصله، نویسهٔ نامرئی یا املای مخدوش هرگز کرش نمی‌کنند یا کلید خام نشت نمی‌دهند", () => {
  const canonicalSamples = [
    ["Hemoglobin", "HGB"],
    ["WBC", "WBC"],
    ["Platelets (PLT)", "PLT"],
    ["Fasting Blood Sugar", "GLU_F"],
    ["Creatinine", "CREAT"],
    ["Sodium", "NA"],
    ["Potassium", "K"],
    ["TSH", "TSH"],
    ["Vitamin D3", "VIT_D"],
    ["Ferritin", "FERRITIN"],
    ["Triglycerides", "TG"],
    ["Cholesterol", "CHOL"],
    ["AST", "AST"],
    ["ALT", "ALT"],
    ["Calcium", "CA"],
  ];

  // الف) اعوجاج‌های نشانه‌گذاری و فاصله باید به همان کلیدِ درست نگاشت شوند
  for (const [name, expected] of canonicalSamples) {
    const variants = [
      `${name}:`,
      `${name} :`,
      ` ${name}  `,
      `${name}.`,
      `\u200f${name}\u200e`,
      name.toUpperCase(),
      name.toLowerCase(),
    ];
    for (const v of variants) {
      assert.equal(keyForName(v), expected, `نام «${v}» باید به ${expected} نگاشت شود`);
    }
  }

  // ب) نام‌های مخدوش/ناموجود نباید کرش کنند یا به کلید خام زیرخط‌دار نشت بدهند
  const corruptedNames = [
    "X.Y.Z... :",
    "   ...   ",
    "F.B.S.Z.999",
    "Glucooosee (XYZ):",
    "Unknown.Test : 1",
    "آزمایش..ناشناخته:",
    "123.456...",
    "A / B / C :",
  ];
  const rawInternalKeyRe = new RegExp(`\\b(${Object.keys(FA_NAMES).filter((k) => /^[A-Z][A-Z0-9]*_[A-Z0-9_]+$/.test(k)).join("|")})\\b`);
  for (const bad of corruptedNames) {
    const e = runEngine({
      patient: { age: 40, sex: "M" },
      tests: [
        { name: "Hemoglobin", value: "14.5", unit: "g/dL", reference: "13-17" },
        { name: bad, value: "42", unit: "U/L", reference: "0-50" },
      ],
    });
    const p = runPatterns(e);
    const cleanedBad = bad.replace(/\s*:+\s*$/, "").trim();
    assert.ok(e.unmapped.some((u) => u === bad || u === cleanedBad), `نام مخدوش «${bad}» باید امن به unmapped برود (${JSON.stringify(e.unmapped)})`);
    for (const f of p.findings) {
      assert.doesNotMatch(`${f.headline} ${f.must_say}`, rawInternalKeyRe, `کلید خام داخلی نباید برای «${bad}» نشت کند`);
    }
  }
});

test("PROP-5: نگهبان‌های OCR — کپی‌شدنِ ردیفِ حساس (Ferritin → Thyroglobulin) و تناقض‌های ریاضیِ غیرممکن (بدون آلارم کاذب روی برگهٔ سالم)", () => {
  // الف) بازتولید دقیق کد 0bf1ec1d: کپی ردیف Ferritin 15 ng/ml [7-140] روی Thyroglobulin در کودک ۹ ساله
  const eCopy = runEngine({
    patient: { age: 9, sex: "F" },
    tests: [
      { name: "Ferritin", value: "15", unit: "ng/ml", reference: "7-140", _page: 1 },
      { name: "Thyroglobulin", value: "15", unit: "ng/ml", reference: "7-140", _page: 1 },
      { name: "Hemoglobin", value: "12.8", unit: "g/dL", reference: "11.5-14.5", _page: 1 },
    ],
  });
  const pCopy = runPatterns(eCopy);
  assert.ok(!eCopy.ungraded?.THYROGLOBULIN, "Thyroglobulin کپی‌شده از Ferritin باید مهار شود");
  assert.ok(!pCopy.findings.some((f) => /thyroglobulin/i.test(f.pattern)), "نباید پاراگراف سرطان تیروئید برای کودک ۹ ساله بسازد");
  assert.ok((eCopy.ocrInvariantWarnings ?? []).some((w) => /Thyroglobulin.*Ferritin|خطای خواندن/.test(w)), "باید هشدار شفاف کپی ردیف بدهد");

  // ب) کنترل منفی: AST=22 و ALT=22 با واحد و بازهٔ یکسان طبیعی‌اند و نباید هشدار کپی بدهند
  const eLegit = runEngine({
    patient: { age: 35, sex: "M" },
    tests: [
      { name: "AST", value: "22", unit: "U/L", reference: "0-40", _page: 1 },
      { name: "ALT", value: "22", unit: "U/L", reference: "0-40", _page: 1 },
    ],
  });
  assert.equal((eLegit.ocrInvariantWarnings ?? []).length, 0, "AST و ALT هم‌عدد نباید هشدار کپی بدهند");

  // ج) تناقض‌های ریاضی غیرممکن
  const eMath = runEngine({
    patient: { age: 50, sex: "M" },
    tests: [
      { name: "Total Bilirubin", value: "1.0", unit: "mg/dL", reference: "0.2-1.2" },
      { name: "Direct Bilirubin", value: "3.5", unit: "mg/dL", reference: "0-0.3" },
      { name: "Total Protein", value: "4.0", unit: "g/dL", reference: "6.4-8.3" },
      { name: "Albumin", value: "6.0", unit: "g/dL", reference: "3.5-5.2" },
      { name: "Cholesterol", value: "120", unit: "mg/dL", reference: "<200" },
      { name: "HDL", value: "60", unit: "mg/dL", reference: ">40" },
      { name: "LDL", value: "150", unit: "mg/dL", reference: "<100" },
      { name: "Hemoglobin", value: "14.0", unit: "g/dL", reference: "13-17" },
      { name: "Hematocrit", value: "15.0", unit: "%", reference: "40-50" },
    ],
  });
  const mw = (eMath.ocrInvariantWarnings ?? []).join("\n");
  assert.match(mw, /بیلی‌روبین مستقیم/);
  assert.match(mw, /آلبومین/);
  assert.match(mw, /HDL.*LDL/);
  assert.match(mw, /هموگلوبین.*هماتوکریت/);

  // د) کنترل منفی: برگهٔ کاملاً سالم بدون هیچ هشدار اینواریانت
  const eOk = runEngine({
    patient: { age: 40, sex: "M" },
    tests: [
      { name: "Total Bilirubin", value: "0.9", unit: "mg/dL", reference: "0.2-1.2" },
      { name: "Direct Bilirubin", value: "0.2", unit: "mg/dL", reference: "0-0.3" },
      { name: "Total Protein", value: "7.2", unit: "g/dL", reference: "6.4-8.3" },
      { name: "Albumin", value: "4.4", unit: "g/dL", reference: "3.5-5.2" },
      { name: "Cholesterol", value: "180", unit: "mg/dL", reference: "<200" },
      { name: "HDL", value: "50", unit: "mg/dL", reference: ">40" },
      { name: "LDL", value: "105", unit: "mg/dL", reference: "<130" },
      { name: "Hemoglobin", value: "14.5", unit: "g/dL", reference: "13-17" },
      { name: "Hematocrit", value: "43.5", unit: "%", reference: "40-50" },
      { name: "RBC", value: "4.9", unit: "10^6/uL", reference: "4.5-5.9" },
      { name: "MCV", value: "88.8", unit: "fL", reference: "80-100" },
    ],
  });
  assert.equal((eOk.ocrInvariantWarnings ?? []).length, 0, "برگهٔ سالم نباید هیچ هشدار اینواریانت بدهد");
});

test("PROP-6 (P249): هر کلیدِ قانونی در NAME_MAP، AI_KEYS و درصدهای افتراقی باید نام فارسی در FA_NAMES داشته باشد", () => {
  const keys = new Set([
    ...Object.values(NAME_MAP),
    ...AI_KEYS,
    "NEUT_PCT", "LYMPH_PCT", "MONO_PCT", "EOS_PCT", "BASO_PCT", "BAND_PCT",
  ]);
  const missing = [...keys].filter((k) => !FA_NAMES[k]);
  assert.deepEqual(missing, [], `کلیدهای بدون نام فارسی در FA_NAMES: ${missing.join(", ")}`);
  // کنترل مستقیم reviewNotice با conflict روی MONO_PCT / EOS_PCT / BASO_PCT
  const msg = reviewNotice({ valueConflicts: [{ key: "MONO_PCT" }, { key: "EOS_PCT" }, { key: "BASO_PCT" }] });
  assert.doesNotMatch(msg, /\b(MONO_PCT|EOS_PCT|BASO_PCT)\b/);
  assert.equal(reviewNotice({ valueConflicts: [{ key: "MONO_PCT" }] }, { skipValueConflicts: true }), "");
});

test("PROP-7 (P249): unreadOutOfRange روی مرجع‌های چندبخشیِ برچسب‌دار و ردیف‌های چندصفحه‌ایِ هم‌جهت", () => {
  // الف) مرجع چندبخشی با سمی‌کالن
  assert.deepEqual(parseReference("Normal value: 5-50; Positive value: >50; Median value in patients with symptomat"), { lo: 5, hi: 50 });
  assert.deepEqual(parseReference("Negative: <20; Positive: >=20"), { lo: null, hi: 20 });
  assert.deepEqual(parseReference("Nonreactive < 1; Reactive >= 1"), { lo: null, hi: 1 });
  assert.deepEqual(parseReference("Normal: <50; Borderline: 50-100; Positive: >100"), { lo: null, hi: 50 });
  const oorMulti = unreadOutOfRange(
    ["UnknownCalproLike"],
    [{ name: "UnknownCalproLike", value: ">1000", unit: "ug/g", reference: "Normal value: 5-50; Positive value: >50; Median value in patients with symptomat" }],
    "M", 36,
  );
  assert.equal(oorMulti.length, 1);
  assert.equal(oorMulti[0].far, true);

  // ب) ردیف چندصفحه‌ایِ هم‌جهت بیرون از بازه ⇒ یک گزارش با بدترین مقدار
  const oorDup = unreadOutOfRange(
    ["DupLowMarker", "DupLowMarker"],
    [
      { name: "DupLowMarker", value: "130", unit: "m Eq/L", reference: "136 - 145" },
      { name: "DupLowMarker", value: "132", unit: "m Eq/L", reference: "136 - 145" },
    ],
    "M", 62,
  );
  assert.equal(oorDup.length, 1);
  assert.match(oorDup[0].value, /130/);

  // پ) کنترل منفی: اگر یک ردیف داخل بازه و دیگری بیرون باشد، ادعای قطعی نکن
  const oorSplit = unreadOutOfRange(
    ["SplitMarker"],
    [
      { name: "SplitMarker", value: "130", unit: "mEq/L", reference: "136 - 145" },
      { name: "SplitMarker", value: "140", unit: "mEq/L", reference: "136 - 145" },
    ],
    "M", 62,
  );
  assert.equal(oorSplit.length, 0);
});

test("PROP-8 (P249): NRBC و IMG (حتی با # یا بدون %) وقتی واحدشان درصد است به _PCT می‌روند و VERIFY_REPORT نمی‌سازند", () => {
  for (const name of ["NRBC", "NRBC#", "NRBC%", "IMG", "IMG#", "IMG%"]) {
    for (const unit of ["%", "٪", "percent", "/100 WBC"]) {
      const e = runEngine({
        patient: { age: 30, sex: "F" },
        tests: [
          { name: "WBC", value: "7.5", unit: "10^3/uL", reference: "4.0-10.0" },
          { name, value: "0.0", unit, reference: "0-0.5" },
        ],
      });
      assert.equal((e.verification ?? []).length, 0, `${name} با واحد «${unit}» نباید verification بسازد (${e.verification})`);
      assert.ok(!e.unmapped.includes(name), `${name} با واحد «${unit}» نباید unmapped شود`);
    }
  }
});

test("PROP-9 (P249): سرولوژیِ عددی کنارِ مرجعِ Nonreactive/Reactive و حفظِ دو سرِ مرجع در cleanPrintedRef", () => {
  assert.equal(cleanPrintedRef("Positive: >=20; Negative: <20"), "Positive: >=20; Negative: <20");
  assert.equal(cleanPrintedRef("Nonreactive < 1; Reactive >= 1"), "Nonreactive < 1; Reactive >= 1");

  const eTtg = runEngine({
    patient: { age: 36, sex: "M" },
    tests: [{ name: "Anti TTG(IgA)", value: "0.7", unit: "U/ml", reference: "Positive: >=20; Negative: <20" }],
  });
  assert.equal(eTtg.ungraded?.TTG_IGA?.reference, "Positive: >=20; Negative: <20");
  assert.equal(eTtg.ungraded?.TTG_IGA?.state, "within");

  const eHbc = runEngine({
    patient: { age: 40, sex: "M" },
    tests: [{ name: "HBc Ab (IgM)", value: "0.06", unit: "Index", reference: "Nonreactive < 1; Reactive >= 1" }],
  });
  const hbcF = runPatterns(eHbc).findings.find((f) => f.pattern === "anti_hbc_result");
  assert.ok(hbcF, "باید anti_hbc_result فعال شود");
  assert.match(hbcF.must_say, /منفی است/);
  assert.doesNotMatch(hbcF.must_say, /به‌روشنی مثبت یا منفی نیست/);

  const eHbs = runEngine({
    patient: { age: 40, sex: "M" },
    tests: [{ name: "Anti-HBs", value: "0.2", unit: "Index", reference: "Nonreactive < 1; Reactive >= 1" }],
  });
  const hbsF = runPatterns(eHbs).findings.find((f) => f.pattern === "anti_hbs_result");
  assert.ok(hbsF && /محافظتی.*دیده نمی‌شود/.test(hbsF.must_say), "Anti-HBs 0.2 Index باید منفی/غیرمحافظتی خوانده شود");

  const eAso = runEngine({
    patient: {},
    tests: [{ name: "ASO", value: "50", unit: "IU/mL", reference: "Negative: < 200; Positive: >= 200" }],
  });
  const asoF = runPatterns(eAso).findings.find((f) => f.pattern === "aso_result");
  assert.ok(asoF && /داخلِ محدودهٔ چاپ‌شده/.test(asoF.must_say), "ASO 50 بی‌سن با مرجع چاپی باید داخل محدوده خوانده شود");
});

test("PROP-10 (P249): بازتولید موارد واقعی ۲۴ ساعت اخیر — Calprotectin >1000، سدیم Naterium، Counte، Poly، Urine Proteins، ALP، Absolute و PSA Index", () => {
  // ۱) Calprotectin Ag (Fecal) >1000 + Helico Stool Ag Negative
  const eGi = runEngine({
    patient: { age: 36, sex: "M" },
    tests: [
      { name: "Anti TTG(IgA)", value: "0.7", unit: "U/ml", reference: "Positive: >=20; Negative: <20" },
      { name: "Helico Stool Ag", value: "Negative", unit: "", reference: "Negative" },
      { name: "Calprotectin Ag (Fecal)", value: ">1000", unit: "ug/g", reference: "Normal value: 5-50; Positive value: >50; Median value in patients with symptomat" },
    ],
  });
  assert.equal(eGi.unmapped.length, 0, `نباید unmapped داشته باشد: ${eGi.unmapped}`);
  assert.equal(eGi.ungraded?.CALPROTECTIN?.state, "above", "کالپروتکتین >1000 باید above شود");
  const pGi = runPatterns(eGi);
  assert.ok(pGi.findings.some((f) => f.pattern === "gi_stool_result" && /کالپروتکتین/.test(f.must_say)));
  assert.notEqual(pGi.overall_urgency, "routine", "کالپروتکتین >1000 نباید routine شود");

  // ۲) الکترولیت/CBC/ادرار با املای آزمایشگاه ایرانی
  const ePanel = runEngine({
    patient: { age: 62, sex: "M" },
    tests: [
      { name: "Sodium(Naterium),Na", value: "130", unit: "m Eq/L", reference: "136 - 145" },
      { name: "Potassium(Kalium),K", value: "4.2", unit: "m Eq/L", reference: "3.5 - 5.0" },
      { name: "WBC Counte", value: "7.4", unit: "X10^3/ul", reference: "3.9-11.0" },
      { name: "#Poly", value: "4.6", unit: "X10^3/ul", reference: "2.2-6.3" },
      { name: "%Poly", value: "62.2", unit: "%", reference: "50.0-70.0" },
      { name: "%Total Lymph", value: "29.9", unit: "%", reference: "11.0 - 49.0" },
      { name: "RBC Counte", value: "3.53", unit: "x10^6/µL", reference: "3.7-5.4" },
      { name: "Alkaline P (Al.P) total", value: "182", unit: "U/L", reference: "80 - 306" },
      { name: "Absolute Neutrophils Count", value: "2.80", unit: "10^3/mm^3", reference: "1.7 - 7.5" },
      { name: "Absolute Monocyte Count", value: "0.64", unit: "10^3/mm^3", reference: "0.13 - 0.86" },
      { name: "Absolute Eosinophil Count", value: "0.11", unit: "10^3/mm^3", reference: "0.04 - 0.39" },
      { name: "Absolute Basophili Count", value: "0.01", unit: "10^3/mm^3", reference: "0.01 - 0.136" },
      { name: "Urine Proteins", value: "1+", unit: "", reference: "Normal" },
      { name: "Free/Total PSA Index", value: "37", unit: "Ratio", reference: "Normal >25" },
    ],
  });
  assert.equal(ePanel.unmapped.length, 0, `همهٔ aliasهای جدید باید نگاشت شوند، ولی ماندند: ${ePanel.unmapped}`);
  assert.equal(ePanel.graded.find((x) => x.test === "NA")?.dir, "low");
  assert.equal(ePanel.graded.find((x) => x.test === "RBC")?.dir, "low");
  assert.ok(ePanel.graded.find((x) => x.test === "ALP"));
  assert.ok(Object.keys(ePanel.qual).some((k) => /urine proteins/i.test(k)));
});

test("PROP-11 (P250): ردیف‌های verificationSoft در verificationSoftNames ثبت می‌شوند، TSH mIU/ml توضیح روشن دارد و PRL واحدش در verificationUnits می‌آید", () => {
  const e = runEngine({
    patient: { age: 15, sex: "M" },
    tests: [
      { name: "PDW", value: "16.4", unit: "µl/ml", reference: "10 - 18.7" },
      { name: "MPV", value: "11.6", unit: "µl/ml", reference: "6.5 - 13.5" },
      // P254: TSH mIU/ml بدون بازهٔ تأییدکنندهٔ mIU/L همچنان در verificationSoft با پیام هزاربرابری رد می‌شود.
      { name: "T.S.H (ELISA)", value: "3.62", unit: "mIU/ml", reference: "" },
    ],
  });
  for (const name of ["PDW", "MPV", "T.S.H (ELISA)"]) {
    assert.ok((e.verificationSoftNames ?? []).includes(name), `${name} باید در verificationSoftNames باشد`);
  }
  const notice = reviewNotice(e);
  assert.match(notice, /TSH \(mIU\/ml\).*هزار برابر/);

  const ePrl = runEngine({
    patient: { age: 30, sex: "F" },
    tests: [{ name: "Prolactin", value: "152.2", unit: "ng/mL", reference: "33-413" }],
  });
  assert.equal(ePrl.verificationUnits?.PRL, "ng/mL");
  assert.equal(requiresReview(ePrl, runPatterns(ePrl)), true, "برگهٔ تک‌ردیفی پرولاکتین مبهم باید همچنان blocking باشد");

  const ePrlMulti = runEngine({
    patient: { age: 30, sex: "F" },
    tests: [
      { name: "FBS", value: "92", unit: "mg/dL", reference: "70-99" },
      { name: "Prolactin", value: "152.2", unit: "ng/mL", reference: "33-413" },
    ],
  });
  assert.equal(requiresReview(ePrlMulti, runPatterns(ePrlMulti)), false, "برگهٔ چندآزمایشی نباید به‌خاطر تعارض واحد پرولاکتین کل تفسیر را متوقف کند");
  assert.ok((ePrlMulti.verificationSoft ?? []).includes("PRL"));
  assert.ok((ePrlMulti.verificationSoftNames ?? []).includes("Prolactin"));
  assert.ok(!ePrlMulti.graded.some((g) => g.test === "PRL"), "پرولاکتین مبهم نباید درجه‌بندی شود");
  assert.ok(ePrlMulti.graded.some((g) => g.test === "GLU_F"), "سایر آزمایش‌های برگه باید عادی تفسیر شوند");
  assert.match(reviewNotice(ePrlMulti), /پرولاکتین.*تفسیر نشد/);
});

test("PROP-12 (P250): ردیف‌های تبدیل‌مقیاس‌شده (WBC 4000 /µl کنار 3900-11500) در referenceContext مقایسه می‌شوند و leukopenia روی داخل‌بازهٔ برگه مغز استخوان نمی‌گوید", () => {
  const e = runEngine({
    patient: { age: 15, sex: "M" },
    tests: [
      { name: "W.B.C", value: "4000", unit: "/µl", reference: "3900 - 11500" },
      { name: "Neutrophils", value: "32.7", unit: "%" },
      { name: "Lymphocyte", value: "57.5", unit: "%" },
    ],
  });
  assert.equal(e.referenceContext?.WBC?.labState, "within");
  assert.equal(e.referenceContext?.WBC?.lab, "3.9–11.5");
  assert.equal(e.referenceContext?.WBC?.engineState, "low");
  const p = runPatterns(e);
  const lk = p.findings.find((f) => f.pattern === "leukopenia");
  assert.ok(lk, "باید leukopenia فعال شود");
  assert.doesNotMatch(lk.must_say, /مغز استخوان/, "روی WBC داخل بازهٔ آزمایشگاه نباید بررسی مغز استخوان گفته شود");
  assert.match(lk.must_say, /داخل محدودهٔ چاپ‌شدهٔ آزمایشگاه/);
});

test("PROP-13 (P250): در نوجوان/کودک وقتی بازهٔ چاپی آزمایشگاه هم‌جهت است، متن RBC با جدول تناقض نمی‌سازد", () => {
  const e = runEngine({
    patient: { age: 15, sex: "M" },
    tests: [
      { name: "Hemoglobin", value: "10.3", unit: "g/dL", reference: "12.8 - 16" },
      { name: "Hematocrit", value: "31.5", unit: "%", reference: "37 - 46" },
      { name: "R.B.C", value: "3.2", unit: "million/ul", reference: "3.9 - 5.4" },
      { name: "M.C.V", value: "98.4", unit: "fL", reference: "77 - 92" },
    ],
  });
  const p = runPatterns(e);
  const an = p.findings.find((f) => f.pattern === "normocytic_anemia");
  assert.ok(an);
  assert.match(an.must_say, /3\.9–5\.4/);
  assert.doesNotMatch(an.must_say, /بازهٔ بزرگسالان سنجیده شد|4\.5–5\.9/);
});

test("PROP-14 (P250): Gran%/Gran# سه‌بخشی CBC، ABO group و Acetone ادرار بدون unmapped مدیریت می‌شوند (و Rh factor = RF دست‌نخورده می‌ماند)", () => {
  const eCbc = runEngine({
    patient: { age: 30, sex: "F" },
    tests: [
      { name: "WBC", value: "6.5", unit: "10^3/uL", reference: "3.5-11.0" },
      { name: "Gran%", value: "61.8", unit: "%", reference: "normal: 50.0 - 70.0" },
      { name: "Gran#", value: "4.0", unit: "10^3/uL", reference: "normal: 2.0 - 7.0" },
      { name: "Mid%", value: "6.4", unit: "%", reference: "normal: 3.0 - 15.0" },
      { name: "Lymphocyte %", value: "31.8", unit: "%", reference: "normal: 20.0 - 40.0" },
      { name: "ABO group", value: "B", unit: "" },
      { name: "RH", value: "Positive", unit: "" },
    ],
  });
  assert.equal(eCbc.unmapped.length, 0, `نباید unmapped داشته باشد: ${eCbc.unmapped}`);
  assert.equal(eCbc.ungraded?.GRAN?.reason, "diff_gran");
  assert.equal(eCbc.ungraded?.GRAN?.items?.length, 2);
  assert.match(granLine(eCbc) ?? "", /گرانولوسیت.*Gran%.*Gran#/);

  // کنترل P218-3: Rh factor همچنان باید RF باشد
  const eRf = runEngine({
    patient: { age: 40, sex: "F" },
    tests: [{ name: "Rh factor", value: "45", unit: "IU/mL", reference: "<14" }],
  });
  assert.ok(eRf.graded.some((g) => g.test === "RF"), "Rh factor باید همچنان RF باشد");

  // Acetone در برگهٔ ادرار
  const eUa = runEngine({
    patient: { age: 15, sex: "M" },
    tests: [
      { name: "Color", value: "Yellow", unit: "" },
      { name: "Specific gravity", value: "1.010", unit: "" },
      { name: "Protein", value: "Negative", unit: "" },
      { name: "Sugar", value: "3+", unit: "" },
      { name: "Acetone", value: "Negative", unit: "" },
      { name: "Ketones", value: "Negative", unit: "" },
    ],
  });
  assert.equal(eUa.unmapped.length, 0, `Acetone نباید unmapped شود: ${eUa.unmapped}`);
});

test("PROP-15 (P250): خلاصهٔ قند بالا تیتر تکراری ندارد، پیشنهاد HbA1c یکتاست و بازهٔ قند ناشتای کودک عدد صحیح است", () => {
  // ۱) خلاصهٔ قند ۳۳۶ تیتر تکراری نسازد
  const eHighGlu = runEngine({
    patient: { age: 15, sex: "M", conditions: ["dm2"] },
    tests: [{ name: "Glucose ( 2 hrs.p.p )", value: "336", unit: "mg/dl" }],
  });
  const pHighGlu = runPatterns(eHighGlu);
  const sum = engineSummary(eHighGlu, pHighGlu) ?? "";
  assert.equal((sum.match(/قند خون شما/g) ?? []).length, 1, `خلاصه نباید دو بار تیتر قند را تکرار کند: ${sum}`);

  // ۲) پیشنهاد HbA1c در کنار glycosuria + glycemia فقط یک بار بیاید + بازهٔ قند ناشتای کودک 54–108 باشد
  const eGly = runEngine({
    patient: { age: 15, sex: "M", conditions: ["dm2"] },
    tests: [
      { name: "FBS", value: "155", unit: "mg/dL", reference: "70-99" },
      { name: "Color", value: "Yellow", unit: "" },
      { name: "Sugar", value: "3+", unit: "" },
    ],
  });
  assert.equal(eGly.graded.find((g) => g.test === "GLU_F")?.range, "54–108");
  const pGly = runPatterns(eGly);
  const recs = buildEngineRecommendations(pGly, eGly);
  const a1cRecs = recs.filter((r) => /HbA1c/.test(r));
  assert.equal(a1cRecs.length, 1, `HbA1c نباید دو بار پیشنهاد شود: ${JSON.stringify(a1cRecs)}`);
});

test("PROP-16 (P251): ایزوله‌سازیِ سراسریِ ردیف‌های نامطمئن/ناسازگار — هرگز کل برگه را متوقف نمی‌کند مگر هیچ ردیف قابل‌تفسیری نماند", () => {
  const validPair = [
    { name: "Hemoglobin", value: "13.5", unit: "g/dL", reference: "12-16" },
    { name: "FBS", value: "92", unit: "mg/dL", reference: "70-99" },
  ];
  const runIso = (tests, patient = { age: 40, sex: "F" }) => {
    const input = { patient, tests };
    const e = runEngine(input, { diagnostics: true });
    const p = runPatterns(e);
    return isolateUnreliableRows(input, e, p);
  };

  // ۱) واحد ناسازگار روی نشانگرِ EMERGENCY_TRACKED_KEYS غیراورژانسی (مثل پلاکت در کد 6dc3006b)
  const pltIso = runIso([...validPair, { name: "Platelets", value: "250", unit: "mg/dL", reference: "150-450" }]);
  assert.equal(pltIso?.blocked, false);
  assert.ok(!pltIso.engine.graded.some((g) => g.test === "PLT"), "پلاکت با واحد ناسازگار نباید درجه‌بندی شود");
  assert.ok(pltIso.engine.graded.some((g) => g.test === "HGB") && pltIso.engine.graded.some((g) => g.test === "GLU_F"));
  assert.ok(pltIso.engine.unmapped.includes("Platelets"), "نام چاپ‌شدهٔ پلاکت باید در unmapped (شمارش unread) بیاید");
  assert.ok(pltIso.engine.verificationSoftNames.includes("Platelets"));
  assert.equal(requiresReview(pltIso.engine, pltIso.patterns), false);
  assert.match(reviewNotice(pltIso.engine, { skipValueConflicts: true }), /پلاکت.*تفسیر نشد/);
  assert.match(softExcludedSummaryLine(pltIso.engine), /پلاکت.*تفسیر نشد/);

  // ۲) تعارضِ چند مقدارِ متفاوت (مثل پرولاکتین در کد 6bdf0ac2 و LDL 68/156) در کنار واحد ناسازگار ESR
  const multiIso = runIso([
    ...validPair,
    { name: "ESR", value: "12", unit: "mg/dL", reference: "0-20" },
    { name: "Prolactin", value: "15", unit: "ng/mL", reference: "2-25" },
    { name: "Prolactin", value: "45", unit: "ng/mL", reference: "2-25" },
  ]);
  assert.equal(multiIso?.blocked, false);
  assert.ok(!multiIso.engine.graded.some((g) => g.test === "PRL" || g.test === "ESR"));
  assert.ok(multiIso.engine.unmapped.includes("Prolactin"));
  assert.ok(multiIso.engine.unmapped.includes("ESR"));
  const multiNotice = reviewNotice(multiIso.engine, { skipValueConflicts: true });
  assert.match(multiNotice, /پرولاکتین.*چند مقدار متفاوت.*تفسیر نشد/);
  assert.match(multiNotice, /ESR.*تفسیر نشد/);

  // ۳) چند ردیفِ نامطمئنِ هم‌زمان (پلاکت + پرولاکتین متعارض + منیزیم بازه معکوس + پروتئین ۲۴ساعته + زینک)
  const kitchenSink = runIso([
    ...validPair,
    { name: "Platelets", value: "250", unit: "mg/dL", reference: "150-450" },
    { name: "Prolactin", value: "15", unit: "ng/mL", reference: "2-25" },
    { name: "Prolactin", value: "45", unit: "ng/mL", reference: "2-25" },
    { name: "Magnesium", value: "2.3", unit: "mg/dL", reference: "6 - 2.5", confidence: "low" },
    { name: "Urine Protein 24 h", value: "3545.4", unit: "mg/dL" },
    { name: "Zinc", value: "97", unit: "mL/12 hrs", reference: "70-114" },
  ]);
  assert.equal(kitchenSink?.blocked, false);
  assert.deepEqual(kitchenSink.engine.graded.map((g) => g.test).sort(), ["GLU_F", "HGB"]);
  for (const raw of ["Platelets", "Prolactin", "Magnesium", "Urine Protein 24 h", "Zinc"]) {
    assert.ok(kitchenSink.engine.unmapped.includes(raw), `${raw} باید در unmapped (unread) باشد`);
  }
  const ksSummary = softExcludedSummaryLine(kitchenSink.engine);
  assert.doesNotMatch(ksSummary, /U24_PROT/, "کلید خام U24_PROT هرگز نباید نشت کند");
  assert.match(ksSummary, /پروتئین ادرار ۲۴ساعته/);

  // ۴) برگهٔ فقط-ردیف‌های نامطمئن (هیچ ردیف قابل‌تفسیری باقی نمی‌ماند) → blocked: true
  for (const onlyBad of [
    [{ name: "PT", value: "13.0", unit: "mg/dL", reference: "11-14" }],
    [{ name: "LDL", value: "68", unit: "mg/dL" }, { name: "LDL", value: "156", unit: "mg/dL" }],
    [{ name: "Magnesium", value: "2.3", unit: "mg/dL", reference: "6 - 2.5", confidence: "low" }],
    [{ name: "PCT", value: "4.32" }],
    [{ name: "Urine Protein 24 h", value: "3545.4", unit: "mg/dL" }],
    [{ name: "PT", value: "13.0", unit: "mg/dL" }, { name: "LDL", value: "68", unit: "mg/dL" }, { name: "LDL", value: "156", unit: "mg/dL" }],
  ]) {
    const res = runIso(onlyBad);
    assert.equal(res?.blocked, true, `وقتی هیچ ردیف قابل‌تفسیری نمانده باید blocked شود: ${JSON.stringify(onlyBad)}`);
  }

  // ۵) تعارضِ اورژانس‌ساز (Potassium 7.0 + K 4.2 در کنار HGB) هرگز نباید اورژانس را حذف کند (VC1)
  const kConflict = runIso([
    ...validPair,
    { name: "Potassium", value: "7.0", unit: "mmol/L" },
    { name: "K", value: "4.2", unit: "mmol/L" },
  ], { age: 50, sex: "M" });
  assert.equal(kConflict, null, "تعارضِ اورژانس‌ساز (پتاسیم ۷٫۰ در برابر ۴٫۲) نباید کنار گذاشته شود");

  // ۶) اورژانسِ تأییدشده کنارِ واحدِ ناسازگارِ غیراورژانسی: پتاسیم ۷٫۸ حفظ و پلاکتِ بدواحد حذف می‌شود
  const emergPlusPlt = runIso([
    { name: "Potassium", value: "7.8", unit: "mmol/L", reference: "3.5-5.1" },
    { name: "Platelets", value: "250", unit: "mg/dL", reference: "150-450" },
  ], { age: 50, sex: "M" });
  assert.equal(emergPlusPlt?.blocked, false);
  assert.equal(emergPlusPlt.patterns.overall_urgency, "emergency");
  assert.ok(!emergPlusPlt.engine.graded.some((g) => g.test === "PLT"));
  assert.ok(emergPlusPlt.engine.unmapped.includes("Platelets"));
});

test("PROP-17 (P251): اصلاحِ کلاسیِ بازبینی ۲۴ ساعته — پیشوندهای میکروگرم، کلاس VIT_D، نسبت‌های مشتق، و ادرار منفی (b6b4715e و 97c6e14a)", () => {
  // ۱) کلاس پیشوندهای میکروگرم روی روی/مس + کلاس نام‌های 25-OH Vitamin D + نسبت‌های مشتق با غلط املایی
  const eB6 = runEngine({
    patient: { age: 17, sex: "F" },
    tests: [
      { name: "Cholesterol Total", value: "159", unit: "mg/dL", reference: "<200" },
      { name: "HDLcholestrol", value: "46", unit: "mg/dL", reference: "35-55" },
      { name: "LDL cholestrol", value: "103", unit: "mg/dL", reference: "<130" },
      { name: "Cholestrol/HDL Ratio", value: "3.5", unit: "", reference: "<4.4" },
      { name: "LDL Cholesterol / HDL Cholesterol", value: "2.2", unit: "Ratio", reference: "0.5-3" },
      { name: "Total Cholesterol / HDL Cholesterol", value: "3.5", unit: "Ratio", reference: "<4.4" },
      { name: "Zinc", value: "97", unit: "Micogr/dl", reference: "70 - 114" },
      { name: "Copper", value: "95", unit: "Microgr/dl", reference: "70 - 140" },
      { name: "D3(25OH Vitamin)", value: "28.2", unit: "ng/ml", reference: "Sufficient: 30-100" },
    ],
  });
  assert.equal(eB6.unmapped.length, 0, `هیچ ردیفی نباید unmapped شود: ${eB6.unmapped}`);
  assert.ok(!(eB6.verification ?? []).includes("ZINC"), "Micogr/dl برای روی باید معتبر باشد");
  assert.ok(!(eB6.verification ?? []).includes("COPPER"), "Microgr/dl برای مس باید معتبر باشد");
  assert.ok(eB6.graded.some((g) => g.test === "VIT_D" && g.value === 28.2), "D3(25OH Vitamin) باید به VIT_D نگاشت شود");
  const pB6 = runPatterns(eB6);
  assert.ok(pB6.findings.some((f) => f.rule_id === "zinc_status" && f.pattern === "zinc_ok"), "روی با Micogr/dl باید در zinc_status تفسیر شود");
  // گارد منفی: 1,25-(OH)2 Vitamin D نباید به VIT_D برود
  assert.equal(keyForName("1,25-Dihydroxy Vitamin D"), null);
  assert.equal(keyForName("Vitamin D Binding Protein"), null);

  // ۲) بازتولید 97c6e14a: Billirubin (دو l)، Others Negative، Urine protein منفی، Nitrite منفی و خلاصهٔ قطعی ادرار منفی
  const eUrine = runEngine({
    patient: { age: 62, sex: "M" },
    tests: [
      { name: "Color", value: "Yellow", unit: "" },
      { name: "Appearance", value: "Clear", unit: "" },
      { name: "PH", value: "5", unit: "" },
      { name: "Specific gravity", value: "1.025", unit: "" },
      { name: "Urine protein", value: "Negative", unit: "" },
      { name: "Glucose", value: "Negative", unit: "" },
      { name: "Billirubin", value: "Negative", unit: "" },
      { name: "Urobilinogen", value: "Negative", unit: "" },
      { name: "Keton", value: "Negative", unit: "" },
      { name: "Nitrite", value: "Negative", unit: "" },
      { name: "Blood", value: "Negative", unit: "" },
      { name: "W.B.C", value: "0-1", unit: "" },
      { name: "R.B.C", value: "0-1", unit: "" },
      { name: "Mucous", value: "Not seen", unit: "" },
      { name: "Others", value: "Negative", unit: "" },
      { name: "Culture", value: "No growth", unit: "" },
    ],
  });
  assert.equal(eUrine.unmapped.length, 0, `Billirubin و Others منفی نباید unmapped شوند: ${eUrine.unmapped}`);
  const pUrine = runPatterns(eUrine);
  const sumUrine = engineSummary(eUrine, pUrine) ?? "";
  assert.match(sumUrine, /آزمایش و کشتِ ادرار.*غیرطبیعی نشان نداد/);
  // گارد منفی: Others با مقدار مثبت نباید پنهان شود
  const eOthersPos = runEngine({
    patient: { age: 40, sex: "F" },
    tests: [
      { name: "Color", value: "Yellow", unit: "" },
      { name: "Protein", value: "Negative", unit: "" },
      { name: "Others", value: "Trichomonas seen", unit: "" },
    ],
  });
  assert.ok(eOthersPos.unmapped.includes("Others"), "Others با یافتهٔ غیرمنفی باید در unmapped بماند");
});
