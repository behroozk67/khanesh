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
import { buildNormalResult, unreadOutOfRange, withUnreadOutOfRange } from "./prompt.js";
import { FA_NAMES } from "./names.js";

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
