// P171 (specs/028 US1): متنِ اسید-باز خلافِ pH یا PCO2ِ همان برگه حرف نمی‌زند. فوریت و مالکیت دست نمی‌خورد.
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { inpatientWarning } from "./inpatient.js";

const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const run = ({ ph, pco2, hco3, cl }) => runPatterns(runEngine({
  patient: { age: 55, sex: "M" },
  tests: [
    ph != null && r("pH", ph, "", "7.35-7.45"),
    pco2 != null && r("PCO2", pco2, "mmHg", "35-45"),
    r("HCO3", hco3, "mmol/L", "22-29"),
    cl != null && r("Sodium", 140, "mmol/L"),
    cl != null && r("Chloride", cl, "mmol/L"),
  ].filter(Boolean),
}));
const get = (out, id) => { const f = out.findings.find((x) => x.rule_id === id); assert.ok(f, `${id}: ${out.findings.map((x) => x.rule_id)}`); return f; };
const text = (f) => [f.headline, f.must_say, f.action, ...(f.warnings ?? [])].join(" ");
const count = (s, re) => (s.match(re) ?? []).length;

const ALKALI = /به سمتِ قلیایی|به سمت قلیایی/;
const ACID = /به سمت اسیدی|کمی اسیدی شده|اسیدِ اضافه|اسیدوزِ متابولیک\)/;
const METABOLIC_ONLY_HI = /استفراغ|ادرارآور/;

test("P171-1: pH در محدوده، PCO2 و بی‌کربنات بالا ⇒ «خون قلیایی شده» گفته نمی‌شود", () => {
  const f = get(run({ ph: 7.38, pco2: 60, hco3: 34, cl: 98 }), "metabolic_alkalosis");
  assert.doesNotMatch(text(f), ALKALI);
  assert.doesNotMatch(text(f), METABOLIC_ONLY_HI);
  assert.doesNotMatch(text(f), /پتاسیم/);          // پتاسیم روی برگه نیست
  for (const n of ["34", "60", "7.38"]) assert.ok(f.must_say.includes(n), n);
  assert.match(f.must_say, /تنفسی/);
  assert.equal(f.urgency, "routine");
});

test("P171-2: pH بالا و بی‌کربنات پایین ⇒ «اسیدی شده» گفته نمی‌شود؛ فوریت و کلر می‌ماند", () => {
  const f = get(run({ ph: 7.48, pco2: 25, hco3: 18, cl: 110 }), "normal_ag_acidosis");
  assert.doesNotMatch(text(f), ACID);
  assert.match(f.must_say, /قلیایی‌تر/);
  assert.doesNotMatch(f.must_say, /یا از یک علتِ متابولیک/);   // جبران pH را به سمتِ مخالف نمی‌برد
  assert.match(f.must_say, /از یک نمونهٔ خون/);
  for (const n of ["18", "25", "110", "7.48"]) assert.ok(f.must_say.includes(n), n);
  assert.equal(count(f.must_say, /7\.48/g), 1, "pH یک بار");
  assert.equal(f.urgency, "this_week");
});

test("P171-3: pH در محدوده و بی‌کربنات پایین ⇒ هر دو مالک بی‌ادعای اسیدی‌شدن", () => {
  const a = get(run({ ph: 7.4, pco2: 22, hco3: 18, cl: 114 }), "normal_ag_acidosis");
  assert.doesNotMatch(text(a), ACID);
  assert.equal(a.urgency, "this_week");
  const b = get(run({ ph: 7.4, pco2: 22, hco3: 17 }), "bicarbonate_low_moderate");
  assert.doesNotMatch(text(b), ACID);
  assert.doesNotMatch(b.must_say, /معمولاً pHِ خون/);   // pH روی همین برگه است (N8)
  assert.ok(b.must_say.includes("22") && b.must_say.includes("7.4"));
  assert.equal(b.urgency, "this_week");
});

test("P171-4: pH پایین و PCO2 بالا ⇒ اورژانس می‌ماند، PCO2 نام برده می‌شود، بی‌کربناتِ طبیعی «پایین» خوانده نمی‌شود", () => {
  const out = run({ ph: 7.2, pco2: 75, hco3: 28, cl: 100 });
  const f = get(out, "severe_acidosis");
  assert.equal(f.urgency, "emergency");
  assert.ok(f.must_say.includes("75"));
  assert.match(f.must_say, /تنفسی/);
  assert.doesNotMatch(f.must_say, /بی‌کربنات خیلی پایین|دیابت/);
  assert.equal(count(f.must_say, /pHِ خونِ شما 7\.2/g), 1);
  assert.match(f.action, /اورژانس/);
});

test("P171-5: بی‌کربناتِ خیلی پایین با pH بالا ⇒ اورژانس، بی «خون اسیدی شده»", () => {
  const f = get(run({ ph: 7.5, pco2: 18, hco3: 14, cl: 112 }), "severe_acidosis");
  assert.equal(f.urgency, "emergency");
  assert.doesNotMatch(f.must_say, /بیش از حد اسیدی/);
  assert.ok(f.must_say.includes("14"));
  assert.match(f.must_say, /قلیایی‌تر/);
  assert.doesNotMatch(f.must_say, /یا از یک علتِ متابولیک/);
  const g = get(run({ ph: 7.5, pco2: 40, hco3: 18, cl: 112 }), "normal_ag_acidosis");
  assert.match(g.must_say, /جور درنمی‌آیند/);
  assert.doesNotMatch(g.must_say, /جبران/);
});

test("P171-6: بدونِ pH، PCO2ِ هم‌جهت با بی‌کربنات ⇒ ادعای جهت نمی‌شود", () => {
  assert.doesNotMatch(text(get(run({ pco2: 60, hco3: 34 }), "metabolic_alkalosis")), ALKALI);
  assert.doesNotMatch(text(get(run({ pco2: 25, hco3: 18, cl: 112 }), "normal_ag_acidosis")), ACID);
});

test("P171-7: بدونِ pH و PCO2، یا با pHِ تأییدکننده ⇒ متنِ قبلی", () => {
  assert.match(get(run({ hco3: 34 }), "metabolic_alkalosis").must_say, ALKALI);
  assert.match(get(run({ ph: 7.5, pco2: 48, hco3: 34 }), "metabolic_alkalosis").must_say, METABOLIC_ONLY_HI);
  assert.match(get(run({ hco3: 18, cl: 112 }), "normal_ag_acidosis").must_say, /کمی اسیدی شده/);
  assert.match(get(run({ ph: 7.3, pco2: 30, hco3: 18, cl: 112 }), "normal_ag_acidosis").must_say, /کمی اسیدی شده/);
  assert.match(get(run({ hco3: 18 }), "bicarbonate_low_moderate").must_say, /اسیدوزِ متابولیک/);
  assert.match(get(run({ hco3: 12 }), "severe_acidosis").must_say, /بیش از حد اسیدی/);
  assert.match(get(run({ ph: 7.1, pco2: 25, hco3: 10 }), "severe_acidosis").must_say, /دیابت/);
});

// ── P171-ب: جملهٔ پتاسیم و تکرارِ کارتِ گازِ خون ──
const panel = (rows) => runPatterns(runEngine({ patient: { age: 55, sex: "M" }, tests: rows }));
const GAS = (ph, pco2, hco3) => [r("pH", ph, "", "7.35-7.45"), r("PCO2", pco2, "mmHg", "35-45"), r("HCO3", hco3, "mmol/L", "22-29")];
const KSENT = /پتاسیمِ پایین خودش/;
const SAMPLE = /وریدی یا شریانی/;
const shownText = (out) => out.findings.map((f) => text(f)).join(" ");

test("P171-8: جملهٔ پتاسیم فقط با پتاسیمِ پایینِ روی برگه (N4)", () => {
  const al = (extra) => get(panel([r("HCO3", 34, "mmol/L", "22-29"), ...extra]), "metabolic_alkalosis");
  assert.doesNotMatch(al([]).must_say, KSENT);
  assert.doesNotMatch(al([r("Potassium", 4.2, "mmol/L")]).must_say, KSENT);
  assert.match(al([r("Potassium", 3.0, "mmol/L")]).must_say, KSENT);
});

test("P171-9: مالکِ اسید-باز PCO2 را گفته ⇒ کارتِ تکراریِ گازِ خون نیست و هشدارِ نوعِ نمونه در متنِ مالک است", () => {
  for (const [rows, id] of [[GAS(7.38, 60, 34), "metabolic_alkalosis"], [GAS(7.2, 75, 28), "severe_acidosis"], [GAS(7.4, 22, 17), "bicarbonate_low_moderate"]]) {
    const out = panel(rows);
    const f = get(out, id);
    assert.match(f.must_say, SAMPLE, id);
    assert.ok(!out.findings.some((x) => x.rule_id === "blood_gas_printed_only"), id);
    assert.ok(!out.findings.some((x) => x.rule_id === "unexplained_abnormal"), id);
  }
});

test("P171-10: PO2ِ غیرطبیعی می‌ماند، بی‌تکرارِ PCO2 و pH", () => {
  for (const rows of [GAS(7.38, 60, 34), GAS(7.2, 75, 28)]) {
    const f = get(panel([...rows, r("PO2", 55, "mmHg", "80-100")]), "blood_gas_printed_only");
    assert.ok(f.must_say.includes("55"));
    assert.doesNotMatch(f.must_say, /PCO2|pH/);
    if (!f.supplementary) assert.match(f.must_say, /این عدد را/);   // کارتِ تکمیلی فقط جملهٔ اول را دارد
  }
  const two = get(panel([...GAS(7.38, 60, 34), r("PO2", 55, "mmHg", "80-100"), r("O2 sat", 80, "%", "95-100")]), "blood_gas_printed_only");
  assert.match(two.must_say, /این اعداد را/);
});

test("P171-11: بی‌مالک (بی‌کربناتِ طبیعی) یا مالکِ پنهان زیرِ اورژانس ⇒ PCO2 گم نمی‌شود", () => {
  const alone = get(panel(GAS(7.4, 60, 24)), "blood_gas_printed_only");
  assert.ok(alone.must_say.includes("60"));
  const hidden = panel([...GAS(7.38, 60, 34), r("Potassium", 7.1, "mmol/L")]);
  assert.ok(hidden.findings.some((f) => f.rule_id === "potassium_critical"));
  assert.match(shownText(hidden), /(^|[^0-9.])60($|[^0-9])/);
});

// ── P171-ج: یافته‌های دو بازبینیِ پیش از استقرار ──
const all = (rows, patient = { age: 55, sex: "M" }) => runPatterns(runEngine({ patient, tests: rows }));
const says = (out) => out.findings.map((f) => f.must_say).join(" ");
const COMPENSATED = /جبران کرده|جبرانش کرده/;

test("P171-12: بی‌کربناتِ طبیعی برای سنِ نوزاد «پایین» خوانده نمی‌شود", () => {
  const f = get(all([r("pH", 7.4, ""), r("HCO3", 14.2, "mmol/L")], { age: 5 / 365, sex: "M" }), "severe_acidosis");
  assert.doesNotMatch(f.must_say, /پایین‌تر از حد طبیعی|خیلی پایین نیاز/);
  // P184-2 (تصمیمِ کاربر ۲۰۲۶-۱۱-۳۰): بی‌کربناتِ ۱۲–۱۵ِ نوزاد با pHِ نه‌پایین «همین امروز»، نه اورژانس.
  assert.equal(f.urgency, "soon");
});

test("P171-13: pHِ غیرپایین ⇒ کارتِ DKA و پتاسیم هم «خون اسیدی شده» نمی‌گویند؛ بی‌pH مثلِ قبل", () => {
  const out = all([r("FBS", 400, "mg/dL"), ...GAS(7.36, 22, 12), r("Potassium", 6.0, "mmol/L")]);
  get(out, "dka_pattern");
  assert.doesNotMatch(says(out), /و اسیدی شدن خون|اسیدی‌شدنِ خون پتاسیم/);
  const noPh = all([r("FBS", 400, "mg/dL"), r("HCO3", 12, "mmol/L", "22-29"), r("Potassium", 6.0, "mmol/L")]);
  assert.match(says(noPh), /و اسیدی شدن خون/);
  assert.match(says(noPh), /اسیدی‌شدنِ خون پتاسیم/);
  const mild = all([r("FBS", 300, "mg/dL"), ...GAS(7.4, 30, 20)]);
  assert.doesNotMatch(says(mild), /خون به سمتِ اسیدی رفته/);
});

test("P171-14: PCO2ِ هم‌جهت‌نشده ⇒ ادعای جبران نیست؛ بی‌PCO2 ⇒ همان لازم گفته می‌شود", () => {
  for (const rows of [GAS(7.4, 40, 18), GAS(7.4, 52, 18), GAS(7.4, 30, 34)]) {
    const s = says(all(rows));
    assert.doesNotMatch(s, COMPENSATED);
    assert.match(s, /جبرانِ بدن این ترکیب را توضیح نمی‌دهد/);
  }
  const noP = says(all([r("pH", 7.4, "", "7.35-7.45"), r("HCO3", 18, "mmol/L", "22-29")]));
  assert.match(noP, /فشارِ دی‌اکسیدِ کربنِ همان نمونه/);
  assert.doesNotMatch(noP, /می‌تواند یعنی/);
});

test("P171-15: بی‌pH روی برگه ⇒ pHِ خون خواسته می‌شود", () => {
  const f = get(all([r("PCO2", 30, "mmHg", "35-45"), r("HCO3", 18, "mmol/L", "22-29")]), "bicarbonate_low_moderate");
  assert.match(f.must_say, /pHِ خونِ همین نمونه هم لازم است/);
});

test("P171-16: متنِ تازهٔ severe_acidosis کارت‌های زیرِ اورژانس (شکافِ آنیونی، کتون) را حذف نمی‌کند", () => {
  const ag = all([...GAS(7.2, 75, 18), r("Sodium", 140, "mmol/L"), r("Chloride", 100, "mmol/L")]);
  assert.match(says(ag), /شکاف آنیونی/);
  const glu = all([...GAS(7.2, 60, 18), r("FBS", 450, "mg/dL")]);
  get(glu, "severe_hyperglycemia_uncertain_ketosis");
});

test("P171-17: علت‌ها و جهتِ بی‌کربنات، هشدارِ علامت، جمعِ فارسی", () => {
  assert.match(get(all(GAS(6.95, 60, 8)), "severe_acidosis").must_say, /دیابت/);
  assert.match(get(all(GAS(7.4, 22, 12)), "severe_acidosis").must_say, /دیابت/);
  assert.match(get(all(GAS(7.2, 90, 34)), "severe_acidosis").must_say, /34[^.]*بالاتر از حد طبیعی/);
  for (const [rows, id] of [[GAS(7.38, 75, 36), "metabolic_alkalosis"], [[...GAS(7.4, 22, 18), r("Sodium", 140, "mmol/L"), r("Chloride", 114, "mmol/L")], "normal_ag_acidosis"]]) {
    assert.match(get(all(rows), id).warnings.join(" "), /گیجی[^.]*همان لحظه به اورژانس/, id);
  }
  assert.match(get(all([...GAS(7.4, 50, 34), r("Chloride", 88, "mmol/L"), r("Potassium", 3.0, "mmol/L")]), "metabolic_alkalosis").must_say, /پایین‌اند/);
});

// ── P171-د: لحنِ بستری و کودک برای هشدارهای اسید-باز ──
const OWNER_PANELS = [GAS(7.38, 60, 34), [...GAS(7.38, 60, 34), r("Potassium", 3.0, "mmol/L")], GAS(7.4, 40, 17), [r("HCO3", 17, "mmol/L", "22-29")],
  [...GAS(7.48, 25, 18), r("Sodium", 140, "mmol/L"), r("Chloride", 112, "mmol/L")], [r("HCO3", 34, "mmol/L", "22-29"), r("Potassium", 3.0, "mmol/L")]];
const ownerWarnings = (rows, patient) => all(rows, patient).findings
  .filter((f) => /metabolic_alkalosis|normal_ag_acidosis|bicarbonate_low_moderate/.test(f.rule_id)).flatMap((f) => f.warnings ?? []);

test("P171-18: بستری ⇒ جملهٔ هشدار سالم است («به، همین حالا» نیست)", () => {
  for (const rows of OWNER_PANELS) {
    const w = ownerWarnings(rows, { age: 55, sex: "M", conditions: ["hospitalized"] });
    assert.ok(w.length);
    assert.doesNotMatch(w.join(" "), /(به|و|در)، همین حالا|اورژانس/);
    assert.match(w.join(" "), /پیدا شد، همین حالا به پرستارِ بخش اطلاع دهید\./);
  }
});

test("P171-19: inpatientWarning حرفِ اضافه و زمانِ آویزان را برمی‌دارد", () => {
  for (const s of ["اگر تب دارید، به اورژانس بروید.", "اگر گیجی دارید، همان لحظه به اورژانس بروید.", "اگر درد دارید، همان موقع به اورژانس بروید.",
    "اگر تب دارید، دیر نکنید و همین حالا مراجعه کنید.", "اگر تب دارید، در اسرع وقت مراجعه کنید."]) {
    assert.match(inpatientWarning(s), /^اگر (تب|گیجی|درد) دارید، همین حالا به پرستارِ بخش اطلاع دهید\.$/, s);
  }
});

test("P171-20: کودک و نوزاد ⇒ هشدارِ علامت خطابِ «دارید» به والد نیست", () => {
  for (const patient of [{ age: 6, sex: "M" }, { age: 5 / 365, sex: "M" }, { age: 55, sex: "M" }]) {
    for (const rows of OWNER_PANELS) {
      const w = ownerWarnings(rows, patient).filter((x) => /گیجی|تپش قلب/.test(x));
      assert.doesNotMatch(w.join(" "), /دارید/, String(patient.age));
    }
  }
});
