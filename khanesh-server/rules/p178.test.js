// P178–P181 (۲۰۲۶-۱۱-۲۹): چهار یافتهٔ ممیزیِ بیرونی که روی موتور بازتولید شد. هر آزمون روی موتورِ پیش از اصلاح قرمز است.
import { test } from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";

const row = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const go = (patient, tests) => { const e = runEngine({ patient, tests }); return { e, o: runPatterns(e) }; };
const g = (e, k) => e.graded.find((x) => x.test === k);

// ── P178: ALP — بازهٔ چاپ‌شدهٔ برگه در بزرگسال ──
test("P178a: ALP 200 با برگهٔ 40–129 در بزرگسال «بالا» است (پیش‌تر سقفِ ۳۰۰ِ موتور آن را طبیعی می‌خواند)", () => {
  const { e } = go({ age: 50, sex: "F" }, [row("ALP", 200, "U/L", "40-129")]);
  assert.equal(g(e, "ALP")?.abnormal, true);
  assert.equal(g(e, "ALP")?.dir, "high");
});
test("P178b: بی‌بازهٔ چاپی سقفِ ۳۰۰ می‌ماند (تصمیمِ کاربر)؛ کودک هرگز بازهٔ چاپیِ بزرگسال را نمی‌گیرد", () => {
  assert.equal(g(go({ age: 50, sex: "F" }, [row("ALP", 200, "U/L")]).e, "ALP")?.abnormal, false);
  assert.equal(g(go({ age: 10, sex: "M" }, [row("ALP", 250, "U/L", "40-129")]).e, "ALP")?.abnormal, false);
});
test("P178c: بازهٔ جنس‌محورِ برگه با جنسِ بیمار خوانده می‌شود", () => {
  const ref = "M: 40-129 F: 35-104";
  assert.equal(g(go({ age: 50, sex: "F" }, [row("ALP", 115, "U/L", ref)]).e, "ALP")?.abnormal, true);
  assert.equal(g(go({ age: 50, sex: "M" }, [row("ALP", 115, "U/L", ref)]).e, "ALP")?.abnormal, false);
});

// ── P179: TSH در بارداری ──
test("P179a: بارداری، TSH 4.2 با FT4 طبیعی ⇒ کم‌کاریِ تحت‌بالینی، this_week، بازه «در بارداری» نام می‌گیرد", () => {
  const { o } = go({ age: 28, sex: "F", pregnant: true }, [row("TSH", 4.2, "µIU/mL"), row("FT4", 1.1, "ng/dL")]);
  const f = o.findings.find((x) => x.pattern === "thyroid_hypo_subclinical");
  assert.ok(f, o.findings.map((x) => x.pattern).join());
  assert.equal(f.urgency, "this_week");
  assert.match(f.must_say, /حد طبیعی در بارداری 0\.1–4/);
  assert.doesNotMatch(f.must_say, /اغلب فقط پیگیری/);
});
test("P179b: بازهٔ چاپیِ غیربارداری (0.4–4.5) سقفِ بارداری را پس نمی‌گیرد", () => {
  const { e } = go({ age: 28, sex: "F", pregnant: true }, [row("TSH", 4.2, "µIU/mL", "0.4-4.5"), row("FT4", 1.1, "ng/dL")]);
  assert.equal(g(e, "TSH")?.abnormal, true);
});
test("P179c: سه‌ماههٔ اول یا هفتهٔ نامعلوم ⇒ TSH 0.2 پرکاری نیست؛ هفتهٔ ۲۰ ⇒ کفِ بزرگسال", () => {
  assert.equal(g(go({ age: 28, sex: "F", pregnant: true }, [row("TSH", 0.2, "µIU/mL")]).e, "TSH")?.abnormal, false);
  assert.equal(g(go({ age: 28, sex: "F", pregnant: true, gestWeeks: 20 }, [row("TSH", 0.2, "µIU/mL")]).e, "TSH")?.abnormal, true);
});
test("P179d: غیرباردار بی‌تغییر — TSH 4.2 طبیعی", () => {
  assert.equal(g(go({ age: 28, sex: "F" }, [row("TSH", 4.2, "µIU/mL")]).e, "TSH")?.abnormal, false);
});

// ── P180: CBCِ نوجوانِ ۱۲ تا <۱۶ ──
test("P180a: پسرِ ۱۲ ساله، WBC 12 طبیعی است (پیش‌تر با بازهٔ بزرگسال لکوسیتوز)", () => {
  const { e } = go({ age: 12, sex: "M" }, [row("WBC", 12, "K/µL")]);
  assert.equal(g(e, "WBC")?.abnormal, false);
});
// بازبینیِ بالینی (FAIL): ردیفِ MCVِ نوجوان (۷۸) MCHِ ۲۴–۲۶ را بی‌مالک می‌کرد ⇒ برداشته شد. این دو گارد جلوی برگشتنش را می‌گیرند.
test("P180c: فقرِ آهنِ پسرِ ۱۲ ساله (MCV 78.5، MCH 24.5، فریتین ۶) میکروسیتیک است، نه نورموسیتیک", () => {
  const { o } = go({ age: 12, sex: "M" }, [row("Hb", 10.8, "g/dL"), row("MCV", 78.5, "fL"), row("MCH", 24.5, "pg"), row("RDW", 16.5, "%"), row("Ferritin", 6, "ng/mL")]);
  const ids = o.findings.map((f) => f.pattern);
  assert.ok(!ids.includes("normocytic_anemia") && !ids.includes("unmatched_abnormal"), ids.join());
});
test("P180d: نوتروفیلِ ۱۲۰۰ در دخترِ ۱۱ ساله پایین است و در متن می‌آید", () => {
  const { e, o } = go({ age: 11, sex: "F" }, [row("WBC", 3.2, "K/µL"), row("Neutrophil#", 1200, "/µL")]);
  assert.equal(g(e, "NEUT_ABS")?.dir, "low");
  assert.ok(o.findings.some((f) => /1200/.test(f.must_say)));
});
test("P180b: گاردِ مخالف — MCV 74 در ۱۳ سالگی هنوز پایین است؛ ۱۶ سالگی بازهٔ بزرگسال", () => {
  assert.equal(g(go({ age: 13, sex: "F" }, [row("MCV", 74, "fL")]).e, "MCV")?.dir, "low");
  assert.equal(g(go({ age: 16, sex: "F" }, [row("MCV", 79, "fL")]).e, "MCV")?.dir, "low");
});

// ── P181: GGT/ALPِ «بحرانی» به‌تنهایی اورژانس نیست ──
test("P181a: GGT 1000 تنها ⇒ this_week، نه اورژانس و has_critical", () => {
  const { o } = go({ age: 45, sex: "M" }, [row("GGT", 1000, "U/L")]);
  assert.equal(o.overall_urgency, "this_week");
  assert.equal(o.has_critical, false);
});
test("P181b: ALP 6500 تنها ⇒ this_week؛ گاردِ مخالف: ALT 900 هنوز اورژانس است", () => {
  assert.equal(go({ age: 45, sex: "M" }, [row("ALP", 6500, "U/L")]).o.overall_urgency, "this_week");
  assert.equal(go({ age: 45, sex: "M" }, [row("ALT", 900, "U/L")]).o.overall_urgency, "emergency");
});
test("P181c: یرقانِ انسدادی (ALP 3000، GGT 1200، ALT/AST، بیلی‌روبین ۶) اورژانس می‌ماند؛ GGT کنارِ لیپاز هم سقف دارد", () => {
  const chol = go({ age: 50, sex: "M" }, [row("ALP", 3000, "U/L", "40-129"), row("GGT", 1200, "U/L"), row("ALT", 150, "U/L"), row("AST", 120, "U/L"), row("Total Bilirubin", 6, "mg/dL")]);
  assert.equal(chol.o.overall_urgency, "emergency");
  assert.equal(go({ age: 45, sex: "M" }, [row("GGT", 1000, "U/L"), row("Lipase", 400, "U/L")]).o.overall_urgency, "this_week");
});

// ── بازبینیِ کد/بالینی روی P178/P179 ──
test("P178d: R-ratio با سقفِ همان بازه‌ای ساخته می‌شود که ALP با آن درجه‌بندی شد؛ ۱۷ ساله بازهٔ چاپیِ بزرگسال نمی‌گیرد", () => {
  const { e } = go({ age: 50, sex: "M" }, [row("ALT", 300, "U/L"), row("ALP", 400, "U/L", "40-129")]);
  assert.equal(e.indices.r_ratio, 2.4);
  assert.equal(g(go({ age: 17, sex: "M" }, [row("ALP", 250, "U/L", "40-129")]).e, "ALP")?.abnormal, false);
});
test("P179e: بارداری، TSH 0.15 با FT4 بالا «خطای آزمایش / نوبتِ عادی» نیست", () => {
  const { o } = go({ age: 28, sex: "F", pregnant: true }, [row("TSH", 0.15, "µIU/mL"), row("FT4", 2.6, "ng/dL", "0.8-1.8")]);
  assert.equal(o.overall_urgency, "this_week");
  assert.ok(!o.findings.some((f) => /خطای آزمایشگاهی/.test(f.must_say)));
});
test("P179h: بارداری، TSH 1.5 با FT4 بالا جملهٔ hCG/گریوز را نمی‌گیرد (TSH سرکوب نشده)؛ TSH 0.15 می‌گیرد", () => {
  const P = { age: 28, sex: "F", pregnant: true };
  const mid = go(P, [row("TSH", 1.5, "µIU/mL"), row("FT4", 2.6, "ng/dL", "0.8-1.8")]).o;
  assert.equal(mid.overall_urgency, "this_week");
  assert.ok(!mid.findings.some((f) => /گریوز|هورمونِ بارداری خودش/.test(f.must_say)));
  const low = go(P, [row("TSH", 0.15, "µIU/mL"), row("FT4", 2.6, "ng/dL", "0.8-1.8")]).o;
  assert.ok(low.findings.some((f) => /گریوز/.test(f.must_say)));
});
test("P179f: بارداری، «TSH <0.2» با کفِ ۰٫۱ نامعین است ⇒ «تفسیر نشدند»، نه «طبیعی»", () => {
  const { e } = go({ age: 28, sex: "F", pregnant: true }, [row("TSH", "<0.2", "µIU/mL")]);
  assert.ok(e.unmapped.includes("TSH"), JSON.stringify(e.graded));
});
test("P179g: بارداری، TSH 12 با FT4 طبیعی «چند هفته بعد تکرار» نمی‌گیرد؛ TPOِ روی برگه دوباره خواسته نمی‌شود", () => {
  const P = { age: 28, sex: "F", pregnant: true };
  const f = go(P, [row("TSH", 12, "µIU/mL"), row("FT4", 1.1, "ng/dL")]).o.findings.find((x) => x.pattern === "thyroid_hypo_subclinical");
  assert.doesNotMatch(f.must_say + f.action, /چند هفته بعد تکرار|برای تأیید تکرار/);
  const t = go(P, [row("TSH", 4.2, "µIU/mL"), row("FT4", 1.1, "ng/dL"), row("Anti-TPO", 10, "IU/mL", "<35")]).o.findings.find((x) => x.pattern === "thyroid_hypo_subclinical");
  assert.doesNotMatch(t.must_say, /آنتی‌بادی TPO را هم می‌خواهد/);
});
