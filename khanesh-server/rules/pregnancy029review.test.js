// P177 — بازبینیِ مستقلِ کد و بالینی (۲۰۲۶-۱۱-۲۸) روی P176ِ دلپوی‌شده. هر آزمون روی c63c1f5 قرمز بود (N10).
import { test } from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { buildEngineRecommendations } from "./prompt.js";

const REF = { Bili: ["Bilirubin Total", "mg/dL", "0.2-1.2"], AST: ["AST", "U/L", "5-40"], ALT: ["ALT", "U/L", "5-40"], Cr: ["Creatinine", "mg/dL", "0.5-1.1"],
  PLT: ["PLT", "10^3/uL", "150-450"], BA: ["Bile Acids", "umol/L", "0-10"], CK: ["CK", "U/L", "26-192"], GGT: ["GGT", "U/L", "5-38"], ALP: ["ALP", "U/L", "40-130"],
  K: ["K", "mmol/L", "3.5-5.1"], HB: ["Hb", "g/dL", "12-16"], ALB: ["Albumin", "g/dL", "3.5-5.2"], HCO3: ["HCO3", "mmol/L", "22-29"], PCO2: ["PCO2", "mmHg", "35-45"],
  URIC: ["Uric Acid", "mg/dL", "2.6-6.0"], T3: ["T3", "ng/dL", "80-200"], NA: ["Na", "mmol/L", "136-145"], CL: ["Cl", "mmol/L", "98-107"] };
const U = (name, value) => ({ name, value: String(value), section: "Urinalysis" });
const tests = (o) => Object.entries(o).map(([k, v]) => k === "UP" ? U("Urine Protein", v) : k === "CRP" ? U("C-Reactive Protein", v)
  : k === "UG" ? U("Urine Glucose", v) : k === "P24" ? { name: "Urine Protein 24h", value: String(v), unit: "mg/24h" }
  : { name: REF[k][0], value: String(v), unit: REF[k][1], reference: REF[k][2] });
function run(gestWeeks, o) {
  const e = runEngine({ patient: { sex: "F", age: 29, pregnant: true, gestWeeks }, tests: tests(o) });
  const p = runPatterns(e);
  return { e, p, u: p.overall_urgency, ids: p.findings.map((f) => f.rule_id), text: JSON.stringify(p.findings), f: (id) => p.findings.find((x) => x.rule_id === id),
    rec: buildEngineRecommendations(p, e).join(" || ") };
}
const AFLP = { Bili: 7, AST: 70, ALT: 60 };

test("R1 — کراتینین، پروتئینِ ادرار یا پلاکت کنارِ زردیِ اواخرِ بارداری فوریت را پایین نمی‌آورد", () => {
  for (const extra of [{ Cr: 1.3 }, { UP: "1+" }, { PLT: 95 }, { P24: 450 }]) {
    const r = run(36, { ...AFLP, ...extra });
    assert.equal(r.u, "emergency", JSON.stringify(extra));
    assert.doesNotMatch(r.text, /ژیلبر|تا تکرارِ آزمایش الکل/, JSON.stringify(extra));
  }
});

test("R2 — پروتئینِ ۲۴ساعته: مالکِ کبدِ بارداری می‌ماند و متنِ عضله/ژیلبر برنمی‌گردد", () => {
  assert.ok(run(37, { Bili: 7.2, AST: 180, ALT: 140, P24: 450 }).ids.includes("pregnancy_liver"));
  assert.doesNotMatch(run(34, { Cr: 1.4, P24: 450 }).text, /مصرفِ زیادِ گوشت/);
});

test("R3 — CRP کیفی پروتئینِ ادرار خوانده نمی‌شود", () => {
  for (const o of [{ CRP: "2+", UP: "Negative", Cr: 1.3 }, { CRP: "2+", PLT: 98 }]) {
    const r = run(30, o);
    assert.equal(r.u === "emergency", false, JSON.stringify(o));
    assert.doesNotMatch(r.text, /پروتئینِ ادرار \+/);
  }
});

test("R4 — اسیدهای صفراوی کنارِ پره‌اکلامپسی یا HELLP بی‌مالک نمی‌شوند", () => {
  const a = run(37, { BA: 45, UP: "3+" });
  assert.equal(a.u, "soon");
  assert.ok(!a.ids.includes("unexplained_abnormal"));
  const b = run(31, { BA: 80, PLT: 80, AST: 200 });
  // P183: کنارِ HELLP اسیدِ صفراوی در همان یافته گفته می‌شود (مالکِ کبدِ بارداری در HELLP ادغام شد)، نه کارتِ جدا.
  assert.ok(b.ids.includes("pregnancy_hellp_severe_features") && !b.ids.includes("unexplained_abnormal"));
  assert.match(b.f("pregnancy_hellp_severe_features").must_say, /اسیدهای صفراوی 80/);
  assert.doesNotMatch(b.rec, /درمانگاهِ زنان بروید/);   // کنارِ اورژانس دستورِ رقیب نه
});

test("R5 — پلاکتِ خیلی پایین «در بارداریِ سالم هم» نمی‌شنود؛ عنوان هم‌فوریتِ دستور است", () => {
  const r = run(34, { PLT: 15 });
  assert.doesNotMatch(r.text, /در بارداریِ سالم هم/);
  assert.doesNotMatch(r.f("pregnancy_preeclampsia_labs").headline, /همین امروز/);
  assert.ok(!run(34, { PLT: 80, HB: 10.2, UP: "2+" }).ids.includes("thrombocytopenia"));
});

test("R6 — AST از عضله (CK بالا) کبدِ بارداری خوانده نمی‌شود", () => {
  for (const [w, o] of [[30, { AST: 400, CK: 5000 }], [12, { AST: 120, ALT: 20, CK: 3000 }]]) {
    const r = run(w, o);
    assert.ok(r.ids.includes("liver_pattern") && !r.ids.includes("unexplained_abnormal"));
    assert.match(r.f("pregnancy_liver")?.must_say ?? "", /می‌تواند از عضله باشد/);
    assert.doesNotMatch(r.text, /ویارِ شدید/);
  }
});

test("R6-b — بالا رفتنِ CK فوریتِ کبدِ بارداری را پایین نمی‌آورد (جارو)", () => {
  assert.equal(run(39, { AST: 90, CK: 140 }).u, "soon");
  assert.equal(run(39, { AST: 90, CK: 220 }).u, "soon");
});

test("R7 — مقدارِ شدید متنِ خودش را نگه می‌دارد: کراتینینِ ۵، ALT ۱۵۰۰", () => {
  const cr = run(30, { Cr: 5.2 });
  assert.ok(cr.ids.includes("kidney"));
  assert.match(cr.rec, /ضدالتهاب|ایبوپروفن/);
  const alt = run(10, { ALT: 1500, AST: 1200 });
  assert.match(alt.text, /آسیب فعال/);
  assert.doesNotMatch(alt.f("pregnancy_liver")?.must_say ?? "", /ویارِ شدید[^؛]*می‌تواند آنزیم‌های کبد را کمی/);
  assert.match(alt.rec, /استامینوفن|داروها و مکمل/);
});

test("R8 — ALP، GGT و اوره زیرِ مالکِ بارداری گفته می‌شوند", () => {
  const r = run(30, { GGT: 200, Cr: 1.3, ALP: 700, Bili: 7 });
  assert.match(r.text, /700/);
  assert.match(r.text, /200/);
  assert.ok(!r.ids.includes("unexplained_abnormal"));
});

test("R9 — بیلی‌روبینِ تنها در بارداری «ژیلبرِ بی‌خطر» نمی‌شنود؛ متنِ الکل کنارِ مالکِ کبد نمی‌ماند", () => {
  const b = run(36, { Bili: 3 });
  assert.ok(b.ids.includes("pregnancy_liver"));
  assert.doesNotMatch(b.text, /ژیلبر/);
  assert.ok(!run(33, { AST: 200, ALT: 70, GGT: 300 }).ids.includes("alcoholic_liver_pattern"));
});

test("R10 — کنارِ اورژانسِ دیگر دستورِ رقیبِ مالکِ بارداری نمی‌آید و brief دستورِ سرپایی ندارد", () => {
  const r = run(30, { K: 7, AST: 500, Bili: 3 });
  assert.doesNotMatch(r.rec, /درمانگاهِ زنان بروید/);
  assert.doesNotMatch(r.f("pregnancy_liver").brief, /درمانگاه/);
});

test("R11 — اطمینان‌بخشی کنارِ شاهدِ مخالف نمی‌آید", () => {
  assert.doesNotMatch(run(34, { ALB: 3.1, UP: "500 mg/dL" }).text, /رقیق‌تر/);
  assert.doesNotMatch(run(34, { HCO3: 21, PCO2: 50 }).text, /بی‌کربنات در بارداری به‌طورِ طبیعی/);
  assert.doesNotMatch(run(34, { UG: "4+" }).text, /کمی قند در ادرار گاهی دیده می‌شود/);
  assert.doesNotMatch(run(34, { T3: 600 }).text, /T3ِ «تام»/);
  assert.doesNotMatch(run(34, { URIC: 12 }).text, /کمی بالاتر می‌رود/);
});

test("R12 — اسیدِ صفراویِ چاپ‌شدهٔ بی‌بازه «روی برگه نیست» خوانده نمی‌شود؛ املای «(TBA)» خوانده می‌شود", () => {
  const e = runEngine({ patient: { sex: "F", age: 29, pregnant: true, gestWeeks: 33 }, tests: [{ name: "Bile Acids", value: "150", unit: "umol/L" }, { name: "ALT", value: "100", unit: "U/L", reference: "5-40" }] });
  assert.doesNotMatch(runPatterns(e).findings.find((f) => f.rule_id === "pregnancy_liver").must_say, /اسیدهای صفراوی (روی این برگه نیست|عددی)|و اسیدهای صفراوی/);
  for (const name of ["Total Bile Acid (TBA)", "Bile Acid (Total)", "S. Bile Acid"]) {
    const r = runEngine({ patient: { sex: "F", age: 29, pregnant: true }, tests: [{ name, value: "60", unit: "umol/L", reference: "0-10" }] });
    assert.ok(r.graded.some((g) => g.test === "BILE_ACID"), name);
  }
});

test("R13 — بی‌کربناتِ بازنویسی‌شده PCO2 را بی‌مالک نمی‌گذارد", () => {
  const r = run(34, { HCO3: 16, NA: 138, CL: 112, PCO2: 28 });
  assert.ok(!r.ids.includes("unexplained_abnormal"));
});

// ── دورِ دومِ بازبینی (کد و بالینی): این آزمون‌ها روی نسخهٔ دورِ اولِ اصلاح قرمز بودند (N10). ──
const raw = (gestWeeks, tests, extra = {}) => {
  const e = runEngine({ patient: { sex: "F", age: 29, pregnant: true, gestWeeks, ...extra }, tests });
  const p = runPatterns(e);
  return { e, p, u: p.overall_urgency, ids: p.findings.map((f) => f.rule_id), text: JSON.stringify(p.findings),
    f: (id) => p.findings.find((x) => x.rule_id === id), rec: buildEngineRecommendations(p, e).join(" || ") };
};

test("R14 — املاهای دیگرِ پروتئینِ ادرار فوریت را پایین نمی‌آورند و «روی برگه نیست» گفته نمی‌شود", () => {
  for (const name of ["U.Protein", "U-Protein", "Ur Protein", "Ur. Protein", "Proteinuria"]) {
    const r = raw(34, [U(name, "3+"), ...tests({ PLT: 90 })]);
    assert.equal(r.u, "emergency", name);
    assert.doesNotMatch(r.text, /پروتئینِ ادرار روی این برگه/, name);
  }
  assert.doesNotMatch(run(34, { Cr: 1.3, P24: 200 }).text, /پروتئینِ ادرار روی این برگه/);
});

test("R15 — به بیمارِ غیرباردار «بگویید باردارید» گفته نمی‌شود", () => {
  const e = runEngine({ patient: { sex: "M", age: 45 }, tests: tests({ BA: 150, Bili: 16 }) });
  const p = runPatterns(e);
  assert.doesNotMatch(JSON.stringify(p.findings) + buildEngineRecommendations(p, e).join(" "), /باردار/);
});

test("R16 — کنارِ اورژانسِ بارداری: «ژیلبرِ بی‌خطر»، «دو سه روز» و دستورِ رقیب نمی‌آید", () => {
  for (const w of [12, 37]) {
    const r = run(w, { AST: 1200, ALT: 1500, Bili: 3 });
    assert.doesNotMatch(r.text, /ژیلبر|دو سه روز/);
    assert.match(r.rec.split(" || ")[0], /اورژانسِ زنان/);
    assert.match(r.rec, /استامینوفن/);
  }
  assert.match(run(30, { Cr: 5.2 }).rec.split(" || ")[0], /اورژانسِ زنان/);
  assert.doesNotMatch(run(30, { Cr: 1.8 }).text, /سه ماه پایدار|بخواهید این آزمایش تکرار شود/);
});

test("R17 — هشدارِ مسکن و استامینوفن در فهرستِ توصیه‌ها می‌ماند", () => {
  assert.match(run(30, { Cr: 1.3 }).rec, /ایبوپروفن/);
  assert.match(run(30, { ALT: 90 }).rec, /استامینوفن/);
});

test("R18 — بیلی‌روبینِ تنها: ویار و آنزیم نه؛ جهتِ غیرمستقیم همولیز را می‌گوید؛ تب و لرز می‌ماند", () => {
  const early = run(12, { Bili: 1.8 });
  assert.doesNotMatch(early.text, /ویار|آنزیم‌های کبد را کمی/);
  const ind = raw(30, [...tests({ Bili: 4, HB: 8.8 }), { name: "Bilirubin Direct", value: "0.3", unit: "mg/dL", reference: "0-0.3" }]);
  assert.match(ind.f("pregnancy_liver").must_say, /غیرمستقیم[^]*همولیز/);
  assert.match(ind.rec, /رتیکولوسیت/);
  const dir = raw(36, [...tests({ Bili: 5, ALT: 90 }), { name: "Bilirubin Direct", value: "3.5", unit: "mg/dL", reference: "0-0.3" }]);
  assert.match(dir.rec, /تب و لرز/);
});

test("R19 — CKِ پایین زیرِ مالکِ کبد گم نمی‌شود", () => {
  assert.match(run(12, { CK: 20, AST: 90 }).text, /CK[^.]*20/);
});

test("R20 — زیرِ پروتئینِ ۲۴ساعته اوره و نوارِ ادرار گفته می‌شوند", () => {
  const r = run(30, { UP: "4+", P24: 400, Cr: 1.3, Bili: 3, URIC: 9 });
  const full = raw(30, [...tests({ UP: "4+", P24: 400, Cr: 1.3 }), { name: "Urea", value: "90", unit: "mg/dL", reference: "15-45" }]);
  assert.match(full.f("pregnancy_proteinuria_24h").must_say, /90/);
  assert.match(full.f("pregnancy_proteinuria_24h").must_say, /\+۴/);
  assert.ok(!r.ids.includes("unexplained_abnormal"));
});

test("R21 — PCO2 یک بار گفته می‌شود", () => {
  const r = run(30, { HCO3: 19, NA: 138, CL: 110, PCO2: 50 });
  assert.equal(r.p.findings.filter((f) => /PCO2/.test(f.must_say)).length, 1);
});

test("R22 — پیش از هفتهٔ ۲۰ از حرکتِ جنین حرفی نیست؛ پتاسیمِ پایین توضیحِ «طبیعیِ بارداری» را می‌بندد", () => {
  assert.doesNotMatch(raw(8, [{ name: "Bile Acids", value: "30", unit: "umol/L" }]).text, /حرکتِ جنین/);
  assert.doesNotMatch(run(34, { HCO3: 21, K: 2.8 }).text, /بی‌کربنات در بارداری به‌طورِ طبیعی/);
});

test("R23 — ALPِ پایین زیرِ مالک‌های بارداری گم نمی‌شود", () => {
  for (const [w, o] of [[12, { ALT: 90 }], [39, { Cr: 1.3 }], [12, { Cr: 1.9 }], [30, { BA: 45 }]])
    assert.match(run(w, { ...o, ALP: 31 }).text, /31/, JSON.stringify([w, o]));
});

test("R24 — پیش از هفتهٔ ۲۰ HELLP و کلستازِ بارداری نام برده نمی‌شوند؛ ردیفِ ناخوانده «روی برگه نیست» خوانده نمی‌شود", () => {
  for (const d of ["0.3", "3"]) {
    const r = raw(12, [...tests({ Bili: 4 }), { name: "Bilirubin Direct", value: d, unit: "mg/dL", reference: "0-0.3" }]);
    assert.doesNotMatch(r.f("pregnancy_liver").must_say, /HELLP|کلستازِ بارداری/, d);
  }
  const u = raw(30, [...tests({ Bili: 3 }), { name: "AST", value: "hemolyzed" }, { name: "ALT", value: "Normal" }]);
  assert.doesNotMatch(u.text, /روی این برگه نیست/);
  assert.match(u.f("pregnancy_liver").must_say, /خوانده نشد/);
});
