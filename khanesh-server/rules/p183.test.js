// P183 (۲۰۲۶-۱۱-۲۹): یافته‌های آزمونِ ۱۳ برگهٔ ساختگی (docs/test-sheets). هر آزمون روی موتورِ پیش از اصلاح قرمز است.
import { test } from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { engineClosingBlocks } from "./printed.js";
import { buildEngineRecommendations } from "./prompt.js";

const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const go = (patient, tests) => { const e = runEngine({ patient, tests }); return { e, p: runPatterns(e) }; };
const text = (p) => p.findings.filter((f) => !f.hidden).map((f) => `${f.headline} ${f.must_say}`).join(" ");

test("P183a: قندِ تصادفی با املاهای «Blood Sugar (Random)» و «BS (Random)» خوانده می‌شود؛ کتواسیدوز «قند روی برگه نیست» نمی‌گوید", () => {
  for (const n of ["Blood Sugar (Random)", "Blood Sugar Random", "BS (Random)"]) {
    const { e, p } = go({ age: 24, sex: "M" }, [r(n, 468, "mg/dL"), r("HCO3", 9, "mmol/L"), r("BHB", 5.4, "mmol/L")]);
    assert.ok(e.graded.some((g) => g.test === "GLU_RANDOM" && g.value === 468), n);
    assert.doesNotMatch(text(p), /قندِ خون روی این برگه نیست/, n);
    assert.match(text(p), /468/, n);
  }
  assert.ok(go({ age: 30, sex: "M" }, [r("Blood Sugar (Fasting)", 130, "mg/dL")]).e.graded.some((g) => g.test === "GLU_F"));
});

test("P183b: بارداری با پلاکتِ زیرِ ۱۰۰ و آنزیمِ بالا — یک یافته با کراتینین، پروتئین، بیلی‌روبین و کبدِ چربِ حاد؛ «همین حالا»؛ یک هشدار", () => {
  const { p } = go({ age: 30, sex: "F", pregnant: true, gestWeeks: 36 }, [
    r("Platelet", 95, "10*3/µL", "150 - 450"), r("ALT", 96, "U/L", "< 31"), r("AST", 84, "U/L", "< 31"),
    r("Bilirubin Total", 3.4, "mg/dL", "0.1 - 1.2"), r("Creatinine", 1.2, "mg/dL", "0.5 - 0.9"), r("Urine Protein", "2+", "", "Negative"),
    r("Total Bile Acid", 46, "µmol/L", "< 10"), r("CRP", 12, "mg/L", "< 6"),
  ]);
  const h = p.findings.find((f) => f.rule_id === "pregnancy_hellp_severe_features");
  assert.equal(p.overall_urgency, "emergency");
  for (const s of ["کراتینین 1.2", "بیلی‌روبین تام 3.4", "اسیدهای صفراوی 46", "پروتئینِ ادرار +۲", "کبدِ چربِ حادِ بارداری"]) assert.ok(h.must_say.includes(s), s);
  assert.doesNotMatch(h.must_say, /همین امروز/);
  assert.ok(!p.findings.some((f) => ["pregnancy_liver", "pregnancy_preeclampsia_labs", "bile_acids_result", "kidney", "bilirubin_pattern", "proteinuria_pattern"].includes(f.rule_id)));
  assert.equal(buildEngineRecommendations(p, {}).filter((w) => /سردرد/.test(w)).length, 1);
  assert.doesNotMatch(h.must_say, /CRP/);
});

test("P183c: کراتینینِ اندکی بالا کنارِ پروتئینِ ادرار «اگر در ادرار نشانه‌ای نباشد» نمی‌گوید", () => {
  const { p } = go({ age: 40, sex: "M" }, [r("Creatinine", 1.4, "mg/dL", "0.7 - 1.3"), r("Urine Protein", "2+", "", "Negative")]);
  assert.doesNotMatch(text(p), /اگر در آزمایش ادرار نشانه‌ای/);
  const plain = go({ age: 40, sex: "M" }, [r("Creatinine", 1.4, "mg/dL", "0.7 - 1.3")]).p;
  assert.match(text(plain), /اگر در آزمایش ادرار نشانه‌ای/);
});

test("P183d: عددی که یافته غیرطبیعی خوانده در فهرستِ «طبیعی‌اند» نمی‌آید (نوزاد HCO3، قندِ بارداری، MCVِ نوجوان)", () => {
  const nb = go({ age: "4 روز", sex: "M" }, [r("HCO3", 14.5, "mmol/L", "17 - 24"), r("Sodium", 139, "mmol/L")]);
  const nbClose = engineClosingBlocks(nb.e, nb.p);
  assert.doesNotMatch(nbClose, /بی‌کربنات 14.5/);
  assert.doesNotMatch(text(nb.p), /دیابت/);
  const pg = go({ age: 29, sex: "F", pregnant: true, gestWeeks: 10 }, [r("Fasting Blood Sugar", 96, "mg/dL", "70 - 99")]);
  assert.doesNotMatch(engineClosingBlocks(pg.e, pg.p), /قند ناشتا 96/);
  const teen = go({ age: 12, sex: "F" }, [r("Hemoglobin", 11.3, "g/dL"), r("MCV", 77, "fL", "77 - 95"), r("MCH", 24.8, "pg"), r("Ferritin", 6, "ng/mL")]);
  assert.doesNotMatch(text(teen.p), /MCV\) 77 است که کوچک‌تر از حد طبیعی/);
  assert.ok(!buildEngineRecommendations(teen.p, teen.e).some((x) => /بزرگسالان|FOBT/.test(x)));
});

test("P183e: سدیمِ اصلاح‌شده با قند در فهرستِ «طبیعی‌اند» با توضیحِ اصلاح می‌آید؛ کلسترولِ تامِ بالا بی‌LDL از LDL به‌عنوانِ عددِ بیمار حرف نمی‌زند", () => {
  const dka = go({ age: 24, sex: "M" }, [r("Random Blood Sugar", 468, "mg/dL"), r("Sodium", 128, "mmol/L", "136 - 145")]);
  const close = engineClosingBlocks(dka.e, dka.p);
  if (/سدیم 128/.test(close)) assert.match(close, /سدیم 128 \(پس از اصلاح با قندِ خون/);
  const chol = go({ age: 45, sex: "F" }, [r("Cholesterol", 267, "mg/dL", "< 200")]);
  assert.doesNotMatch(text(chol.p), /کلسترول بد \(LDL\) اضافی/);
  assert.match(text(chol.p), /LDL\) روی این برگه نیست/);
});

// ── P183-R (بازبینیِ کد و بالینیِ P183، ۲۰۲۶-۱۱-۳۰) ── هر آزمون روی 8342fc4 قرمز است.
import { stripUnmeasuredClaims } from "./coverage.js";
const recs = (x) => buildEngineRecommendations(x.p, x.e).join(" ");

test("P183-Ra: pHِ خونِ پایین با بی‌کربناتِ طبیعی — بی‌کربنات در فهرستِ «طبیعی‌اند» می‌ماند", () => {
  const x = go({ age: 40, sex: "M" }, [r("Blood pH", 7.15, "", "7.35 - 7.45"), r("pCO2", 38, "mmHg", "35 - 45"), r("HCO3", 25, "mmol/L", "22 - 26")]);
  assert.equal(x.p.overall_urgency, "emergency");
  assert.match(engineClosingBlocks(x.e, x.p), /بی‌کربنات 25/);
});

test("P183-Rb: بی‌کربناتِ 14.5ِ نوزاد با بازهٔ چاپ‌شدهٔ 17–24 «زیرِ بازهٔ چاپ‌شده» است، نه «داخلِ محدودهٔ مرجع»", () => {
  const x = go({ age: "4 روز", sex: "M" }, [r("HCO3", 14.5, "mmol/L", "17 - 24"), r("Sodium", 139, "mmol/L")]);
  assert.match(text(x.p), /زیرِ بازهٔ چاپ‌شدهٔ برگه \(17–24\)/);
  assert.doesNotMatch(text(x.p), /داخلِ محدودهٔ مرجع/);
});

test("P183-Rc: پتاسیمِ بالای نوزاد — نشانهٔ خطر با «همان لحظه به اورژانس»، نه «زودتر مراجعه»", () => {
  const t = recs(go({ age: "4 روز", sex: "M" }, [r("Potassium", 5.7, "mmol/L")]));
  assert.match(t, /خوب شیر نمی‌خورد، همان لحظه به اورژانس بروید/);
  assert.doesNotMatch(t, /زودتر مراجعه/);
});

test("P183-Rd: سدیمِ 128 کنارِ قندِ 468 در فهرستِ «طبیعی‌اند» نیست؛ جملهٔ جدا می‌گوید محاسبه است نه عددِ برگه", () => {
  const x = go({ age: 24, sex: "M" }, [r("Random Blood Sugar", 468, "mg/dL"), r("Sodium", 128, "mmol/L", "136 - 145")]);
  const close = engineClosingBlocks(x.e, x.p);
  assert.doesNotMatch(close, /طبیعی‌اند:[^.]*سدیم/);
  assert.match(close, /سدیمِ چاپ‌شده 128 پایین است.*محاسبه، نه عددِ برگه/);
});

test("P183-Re: کتواسیدوز pH و بی‌کربنات را با حدِ طبیعی می‌گوید", () => {
  const x = go({ age: 24, sex: "M" }, [r("Random Blood Sugar", 468, "mg/dL"), r("Blood pH", 7.1, "", "7.35 - 7.45"), r("HCO3", 9, "mmol/L", "22 - 26"), r("BHB", 5.4, "mmol/L")]);
  const d = x.p.findings.find((f) => f.rule_id === "dka_pattern");
  assert.match(d.must_say, /pHِ خون 7\.1 \(حد طبیعی 7\.35–7\.45\)/);
  assert.match(d.must_say, /بی‌کربنات 9/);
});

test("P183-Rf: کراتینین کنارِ پروتئینِ ادرارِ نواری — جملهٔ «پروتئین در ادرار» از تورِ ادعای اندازه‌نگرفته رد می‌شود", () => {
  const x = go({ age: 40, sex: "M" }, [r("Creatinine", 1.45, "mg/dL", "0.7 - 1.3"), r("Urine Protein", "1+", "", "Negative")]);
  const measured = [...x.e.graded.map((g) => g.test), ...Object.keys(x.e.ungraded ?? {}), ...(x.e.noRef ?? [])];
  assert.match(stripUnmeasuredClaims(text(x.p), measured), /در همین برگه پروتئین در ادرار هم دیده شده است/);
});

test("P183-Rg: گلبولِ کوچک با فریتینِ 8 — نامِ تالاسمی مینور شرطی است و سنجش پس از جبرانِ آهن", () => {
  const x = go({ age: 30, sex: "F" }, [r("Hemoglobin", 12.2, "g/dL"), r("MCV", 66, "fL"), r("RBC", 5.6, "10*6/µL"), r("MCH", 21, "pg"), r("Ferritin", 8, "ng/mL")]);
  const f = x.p.findings.find((y) => y.rule_id === "thal_trait_no_anemia");
  assert.match(f.headline, /هم کمبودِ آهن و هم تالاسمی مینور/);
  assert.match(f.must_say, /پس از جبرانِ آهن با الکتروفورز/);
  assert.doesNotMatch(f.must_say, /احتمالاً به «تالاسمی مینور»/);
});

test("P183-Rh: کودکِ ۲ ساله با MCVِ 74 داخلِ بازهٔ چاپ‌شدهٔ 70–86 — نه مرزِ ۸۰ و نه بازه‌ای که 74 را بیرون می‌گذارد", () => {
  const x = go({ age: 2, sex: "M" }, [r("Hemoglobin", 10.1, "g/dL"), r("MCV", 74, "fL", "70 - 86"), r("Ferritin", 5, "ng/mL")]);
  const t = text(x.p);
  assert.doesNotMatch(t, /۸۰|80/);
  assert.match(t, /MCV\) 74 است که داخلِ بازهٔ چاپ‌شدهٔ برگه \(70–86\)/);
});

test("P183-Ri: HELLP در هفتهٔ ۳۶ با قندِ 50 و بی بیلی‌روبین — کبدِ چربِ حاد نام برده می‌شود؛ هشدارِ حرکتِ جنین", () => {
  const x = go({ age: 30, sex: "F", pregnant: true, gestWeeks: 36 }, [r("Platelet", 80, "10*3/µL", "150 - 450"), r("ALT", 120, "U/L", "< 31"), r("AST", 110, "U/L", "< 31"), r("Glucose", 50, "mg/dL", "70 - 100")]);
  const h = x.p.findings.find((f) => f.rule_id === "pregnancy_hellp_severe_features");
  assert.match(h.must_say, /کبدِ چربِ حادِ بارداری/);
  assert.match(recs(x), /حرکتِ جنین کم شده/);
});

test("P183-Rj: نوزاد با pHِ پایین و بی‌کربناتِ زیرِ بازهٔ چاپ‌شده — بی‌کربنات «طبیعی» گفته نمی‌شود و در کارت نقل می‌شود", () => {
  for (const h of [14.5, 16]) {
    const x = go({ age: "4 روز", sex: "M" }, [r("HCO3", h, "mmol/L", "17 - 24"), r("Blood pH", 7.2, "", "7.35 - 7.45"), r("pCO2", 40, "mmHg", "35 - 45")]);
    assert.doesNotMatch(engineClosingBlocks(x.e, x.p), /بی‌کربنات/, String(h));
    assert.match(text(x.p), new RegExp(`بی‌کربناتِ خون نوزاد ${h} است و زیرِ بازهٔ چاپ‌شدهٔ برگه \\(17–24\\)`), String(h));
  }
  const ok = go({ age: "4 روز", sex: "M" }, [r("HCO3", 20, "mmol/L", "17 - 24"), r("Blood pH", 7.2, "", "7.35 - 7.45"), r("pCO2", 40, "mmHg", "35 - 45")]);
  assert.match(engineClosingBlocks(ok.e, ok.p), /بی‌کربنات 20/);
});

test("P183-Rk: نوزاد با pHِ پایین و بی‌کربناتِ 14.5 بی بازهٔ چاپی — «طبیعی» گفته نمی‌شود؛ HbA2ِ روی برگه دوباره خواسته نمی‌شود", () => {
  const x = go({ age: "4 روز", sex: "M" }, [r("HCO3", 14.5, "mmol/L"), r("Blood pH", 7.2, "", "7.35 - 7.45")]);
  assert.doesNotMatch(engineClosingBlocks(x.e, x.p), /بی‌کربنات/);
  assert.match(text(x.p), /بی‌کربناتِ خون نوزاد 14\.5 است و پایین است/);
  const t = go({ age: 30, sex: "F" }, [r("Hemoglobin", 12.2, "g/dL"), r("MCV", 66, "fL"), r("RBC", 5.6, "10*6/µL"), r("MCH", 21, "pg"), r("Ferritin", 8, "ng/mL"), r("HbA2", 5.5, "%")]);
  const f = t.p.findings.find((y) => y.rule_id === "thal_trait_no_anemia");
  assert.match(f.must_say, /5\.5/);
  assert.doesNotMatch(f.must_say, /پس از جبرانِ آهن با الکتروفورز/);
});

// ── P183-R موارد باز (۲۰۲۶-۱۱-۳۰) ── هر آزمون روی a836553 قرمز است.
test("P183-Rl: pHِ پایین با بی‌کربناتِ طبیعی در بزرگسال — علتِ متابولیک (دیابت، کلیه) نام برده نمی‌شود", () => {
  const x = go({ age: 40, sex: "M" }, [r("Blood pH", 7.2, "", "7.35 - 7.45"), r("HCO3", 24, "mmol/L", "22 - 26")]);
  const t = text(x.p);
  assert.equal(x.p.overall_urgency, "emergency");
  assert.doesNotMatch(t, /دیابت|کلیه/);
  assert.match(t, /پایین نیست، پس علتِ این اسیدی‌شدن از این عدد روشن نمی‌شود/);
  assert.doesNotMatch(t, /برنمی‌آید/);   // بازبینیِ P184 (B3): علتِ متابولیک رد هم نمی‌شود
});

test("P183-Rm: نوزاد با بی‌کربناتِ 12 بی pH عدد را می‌گوید و «اسیدی شده» ادعا نمی‌کند؛ pHِ بالا «بالا» گفته می‌شود", () => {
  const a = text(go({ age: "4 روز", sex: "M" }, [r("HCO3", 12, "mmol/L")]).p);
  assert.match(a, /بی‌کربناتِ خون نوزاد 12/);
  assert.doesNotMatch(a, /بیش از حد اسیدی شده/);
  const b = text(go({ age: "4 روز", sex: "M" }, [r("HCO3", 14.5, "mmol/L"), r("Blood pH", 7.5, "", "7.35 - 7.45")]).p);
  assert.match(b, /بالاتر از حد طبیعی است، یعنی خون به سمتِ قلیایی/);
  assert.doesNotMatch(b, /پایین نیست/);
});

test("P183-Rn: کتواسیدوز با بی‌کربناتِ بالا می‌گوید با اسیدی‌شدن جور نیست؛ شکافِ آنیونی همان بازهٔ برگه را می‌گوید", () => {
  const d = go({ age: 30, sex: "M" }, [r("Random Blood Sugar", 468, "mg/dL"), r("HCO3", 30, "mmol/L", "22 - 26"), r("Urine Ketone", "3+", "", "Negative")]);
  const f = d.p.findings.find((y) => y.rule_id === "dka_pattern");
  assert.match(f.must_say, /با اسیدی‌شدنِ خون جور نیست/);
  assert.match(f.must_say, /قند خون بسیار بالا و وجود کتون/);
  const ag = go({ age: 30, sex: "M" }, [r("Random Blood Sugar", 468, "mg/dL"), r("HCO3", 9, "mmol/L", "22 - 26"), r("Sodium", 135, "mmol/L"), r("Chloride", 98, "mmol/L"), r("BHB", 5.4, "mmol/L")]);
  const all = `${text(ag.p)} ${engineClosingBlocks(ag.e, ag.p)}`;
  assert.doesNotMatch(all, /22–29/);
});

test("P183-Ro: بارداری با ALT بالا و قندِ 55 — جملهٔ کبدِ چربِ حاد قند را نقل می‌کند و کارتِ قند آن را بی‌اهمیت نمی‌خواند؛ HELLP هشدارِ زردی و اسیدِ صفراویِ بی‌بازه", () => {
  const x = go({ age: 30, sex: "F", pregnant: true, gestWeeks: 30 }, [r("ALT", 80, "U/L", "< 31"), r("Glucose", 55, "mg/dL", "70 - 100")]);
  assert.match(x.p.findings.find((f) => f.rule_id === "pregnancy_liver").must_say, /قندِ همین برگه 55/);
  assert.doesNotMatch(x.p.findings.find((f) => f.rule_id === "hypoglycemia").must_say, /اهمیت زیادی ندارد/);
  const h = go({ age: 30, sex: "F", pregnant: true, gestWeeks: 36 }, [r("Platelet", 80, "10*3/µL", "150 - 450"), r("ALT", 120, "U/L", "< 31"), r("AST", 110, "U/L", "< 31"), r("Total Bile Acid", 46, "µmol/L")]);
  assert.match(h.p.findings.find((f) => f.rule_id === "pregnancy_hellp_severe_features").must_say, /اسیدهای صفراوی 46 روی برگه هست/);
  assert.match(recs(h), /زردیِ چشم یا پوست یا استفراغِ مکرر/);
});

test("P183-Rp: کلسترولِ تامِ بالا با HDLِ 95 و LDLِ 110 — سهمِ HDL گفته می‌شود؛ الکتروفورزِ پیشنهادی آلفا را رد نمی‌کند؛ «Sugar»ِ ادرار خوانده می‌شود", () => {
  const l = go({ age: 50, sex: "F" }, [r("Cholesterol", 230, "mg/dL", "< 200"), r("LDL", 110, "mg/dL", "< 130"), r("HDL", 95, "mg/dL", "> 50")]);
  assert.match(text(l.p), /بخشی از این کلسترولِ تام از HDL 95 است/);
  const t = go({ age: 4, sex: "M" }, [r("Hemoglobin", 11.9, "g/dL"), r("MCV", 63, "fL"), r("RBC", 5.95, "10*6/µL"), r("MCH", 20, "pg"), r("Ferritin", 42, "ng/mL")]);
  assert.match(recs(t), /اگر الکتروفورز طبیعی بود، صفتِ تالاسمیِ آلفا را رد نمی‌کند/);
  const u = runEngine({ patient: { age: 40, sex: "M" }, tests: [r("Color", "Yellow"), r("Specific Gravity", "1.020"), r("Sugar", "1+"), r("Ketone", "Negative")] });
  assert.equal(u.qual["Urine Glucose"], "1+");
  assert.ok(!u.unmapped.includes("Sugar"));
});

test("P183-Rq: پیشنهادِ هم‌کلید — نامِ ساده بر برچسبِ جمله‌وار می‌برد", async () => {
  const { dropSubsumedTests } = await import("./prompt.js");
  assert.deepEqual(dropSubsumedTests(["تروپونین — دقیق‌ترین آزمایش برای عضله‌ی قلب", "تروپونین"]), ["تروپونین"]);
  assert.deepEqual(dropSubsumedTests(["آلبومین (برای تصحیح کلسیم)", "آلبومین خون"]), ["آلبومین خون"]);
});
