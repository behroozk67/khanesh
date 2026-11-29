// ============================================================
// lis1005.test.js — ۹۰ درخواستِ خروجیِ LIS یک بیمارستان (اکسل، بی‌ستونِ واحد)، ۲۰۲۶-۱۰-۰۵. فایلِ جدا تا با engine.test.js تداخل نکند.
// فقط سن/جنس/عدد — هیچ شناسهٔ بیمار در این فایل نیست. 🔴 L1–L9 هر نه روی HEAD (8e0d769) قرمزند (stash اندازه‌گیری شد). L10 روی 77ef435 قرمز است.
// ============================================================
import { test } from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";

const row = (name, value, unit = "") => ({ name, value, unit });
const run = (tests, patient = { sex: "F", age: 40 }) => {
  const e = runEngine({ patient, tests });
  return { e, p: runPatterns(e) };
};
const all = (p) => p.findings.map((f) => `${f.headline} ${f.must_say} ${[].concat(f.suggest ?? []).join(" ")}`).join(" ");
const known = (e, k) => e.graded.some((x) => x.test === k) || !!e.ungraded?.[k];

test("L1 — «Serum Ca/Mg/p» و «CK-MB II/CK MB 1» نگاشت می‌شوند (N2)", () => {
  const cases = [["Serum Ca", "9.1", "CA"], ["serum Mg", "2", "MG"], ["serum p", "4", "PHOS"], ["CK-MB II", "30", "CK_MB"], ["CK MB 1", "30", "CK_MB"]];
  for (const [n, v, k] of cases) {
    const { e } = run([row(n, v)]);
    assert.ok(known(e, k) && !e.unmapped.includes(n), `${n} → ${k} نگاشت نشد؛ unmapped: ${e.unmapped.join(",")}`);
  }
  // «Serum Protein» نباید به‌خاطرِ «serump» فسفر خوانده شود.
  assert.ok(!known(run([row("Serum Protein", "7")]).e, "PHOS"));
});

test("L2 — «PT INR» زیرِ ۸ همان INR است؛ ثانیهٔ PT هرگز INR خوانده نمی‌شود", () => {
  const { e, p } = run([row("PT", "19"), row("PT control", "12.5"), row("PT INR", "1.7"), row("PTT", "42")], { sex: "M", age: 40 });
  assert.equal(e.graded.find((x) => x.test === "INR")?.value, 1.7);
  assert.ok(!e.unmapped.includes("PT INR"));
  assert.ok(p.findings.some((f) => f.rule_id === "coagulation_abnormal"));
  // «PT/INR 13.5» (ثانیه) ⇒ INR 13.5 یعنی اورژانسِ کاذب. باید unmapped بماند.
  const s = run([row("PT/INR", "13.5")]);
  assert.ok(!known(s.e, "INR") && s.e.unmapped.includes("PT/INR"));
  assert.notEqual(s.p.overall_urgency, "emergency");
});

test("L3 — aPTTِ کوتاه کنارِ PTِ بالا گم نمی‌شود (M156، درخواستِ ۷۸)", () => {
  const { p } = run([row("PT", "14"), row("PTT", "22")], { sex: "F", age: 45 });
  const coag = p.findings.find((f) => f.rule_id === "coagulation_abnormal");
  assert.ok(coag, "coagulation_abnormal فعال نشد");
  assert.match(coag.must_say, /APTT شما 22 .*کوتاه‌تر از حد طبیعی/);
  assert.match(coag.brief, /APTT شما 22 .*کوتاه‌تر/);
  // جهتِ بالا دست‌نخورده: جملهٔ «کوتاه‌تر» نمی‌آید.
  const hi = run([row("PT", "19"), row("PTT", "42")]).p.findings.find((f) => f.rule_id === "coagulation_abnormal");
  assert.doesNotMatch(hi.must_say, /کوتاه‌تر/);
});

test("L4 — بیلی‌روبینِ چاپ‌شده با واحدِ نامعلوم «روی برگه نیست» خوانده نمی‌شود و دوباره درخواست نمی‌شود (N4/N8)", () => {
  const { p } = run([row("AST", "35"), row("ALT", "26"), row("LDH", "864"), row("T. Bilirubin(Clot)", "0.41"), row("Direct Bili.", "0.1")], { sex: "F", age: 32 });
  const ldh = p.findings.find((f) => f.rule_id === "isolated_ldh_elevation");
  assert.ok(ldh, "isolated_ldh_elevation فعال نشد");
  assert.doesNotMatch(ldh.must_say, /هیچ‌کدام از این سه روی برگهٔ شما نیست/);
  assert.match(ldh.must_say, /بیلی‌روبین روی برگهٔ شما هست/);
  assert.ok(!ldh.suggest.some((s) => /بیلی‌روبین/.test(s)), `دوباره درخواست شد: ${ldh.suggest.join(" / ")}`);
  // کنترلِ منفی: بی‌بیلی‌روبین همان درخواستِ قبلی می‌ماند.
  const none = run([row("AST", "35"), row("ALT", "26"), row("LDH", "864")]).p.findings.find((f) => f.rule_id === "isolated_ldh_elevation");
  assert.ok(none.suggest.some((s) => /بیلی‌روبین/.test(s)));
});

test("L5 — جملهٔ آمیلازِ بی‌لیپاز کامل است", () => {
  const { p } = run([row("Amylase", "171")]);
  const t = all(p);
  assert.match(t, /آمیلاز/);
  assert.doesNotMatch(t, /چون آنزیم لیپاز می‌تواند/);
});

test("L6 — منیزیمِ چاپ‌شده با واحدِ نامعلوم «اندازه‌گیری نشده» خوانده نمی‌شود (N4، درخواستِ ۶)", () => {
  const { e, p } = run([row("Serum K", "3.2", "mmol/L"), row("serum Mg", "1.91")], { sex: "F", age: 15 });
  assert.ok(e.ungraded?.MG, "پیش‌شرط: منیزیم بی‌واحد باید ungraded باشد");
  const k = p.findings.find((f) => f.rule_id === "potassium_critical");
  assert.ok(k, "potassium_critical فعال نشد");
  assert.doesNotMatch(k.must_say, /منیزیم روی این برگه اندازه‌گیری نشده/);
  assert.match(k.must_say, /منیزیم روی برگهٔ شما چاپ شده/);
  assert.ok(!k.suggest.includes("منیزیم"), "منیزیمِ چاپ‌شده دوباره درخواست شد");
  // کنترلِ منفی: بی‌منیزیم، جمله و درخواست همان قبلی‌اند.
  const none = run([row("Serum K", "3.2", "mmol/L")], { sex: "F", age: 15 }).p.findings.find((f) => f.rule_id === "potassium_critical");
  assert.match(none.must_say, /منیزیم روی این برگه اندازه‌گیری نشده/);
  assert.ok(none.suggest.includes("منیزیم"));
});

test("L7 — کفِ «این هفته»ِ عددِ بی‌واحد فقط برای دو خوانشِ باورپذیرِ هم‌جهت (P88)", () => {
  const uu = (n, v, patient = { sex: "F", age: 31 }) => run([row(n, v)], patient).p.findings.find((f) => f.rule_id === "unit_unknown_values");
  // اورهٔ ۱۱: پایین با mg/dL، بالا با mmol/L ⇒ جمله درست می‌ماند ولی کفِ «این هفته» نه.
  const lo = uu("urea", "11");
  assert.match(lo.must_say, /با هر کدام از دو واحد/);
  assert.equal(lo.urgency, "routine");
  // اورهٔ ۶۰: با هر دو واحد *بالا* ⇒ کف می‌ماند.
  assert.equal(uu("urea", "60").urgency, "this_week");
  // قندِ ۱۴۲: خوانشِ ۲۵۵۸ mg/dL باورپذیر نیست ⇒ کفی از «همه غیرطبیعی» نمی‌آید.
  assert.notEqual(uu("Blood Sugar", "142", { sex: "F", age: 58 }).urgency, "this_week");
});

// ── L8: جاروبِ «چاپ‌شده ولی بی‌نمره» (P88، N4/N8). هر کلیدِ دوواحدی بی‌واحد چاپ می‌شود (⇒ ungraded) کنارِ یک آزمایشِ غیرطبیعیِ
//    دیگر؛ هیچ جمله‌ای نباید آن را «روی برگه نیست / اندازه‌گیری نشده» بخواند و هیچ پیشنهادی نباید دوباره درخواستش کند.
//    روی HEAD هفت یافته داشت: isolated_ldh_elevation، isolated_thrombocytopenia، pth_isolated_abnormal (کلسیم، فسفر)،
//    ckmb_high (تروپونین)، و پیشنهادهای کلسیم/فسفر/منیزیم/ویتامین D/B12.
import { ADULT_REFS } from "./refs.js";
import { faName } from "./names.js";
import { UNIT_PROFILE } from "./units.js";
import { NAME_MAP } from "./adapter.js";
test("L8 — هیچ قاعده‌ای عددِ چاپ‌شدهٔ بی‌واحد را «روی برگه نیست» نمی‌خواند و دوباره درخواستش نمی‌کند", () => {
  // ماشه‌ها: *همهٔ* کلیدهای ADULT_REFS، با اولین نامِ NAME_MAP که به آن می‌رسد — فهرستِ دستی myoglobin_result را جا انداخت.
  const NAME = Object.fromEntries(Object.keys(ADULT_REFS).map((k) => [k, Object.keys(NAME_MAP).find((n) => NAME_MAP[n] === k)]).filter(([, n]) => n));
  const AMB = { UREA: 30, CREAT: 0.9, GLU_RANDOM: 100, BILI_T: 0.6, BILI_D: 0.2, CA: 9.2, MG: 2.0, PHOS: 3.5, ALB: 4.3, TP: 7,
    CHOL: 180, LDL: 100, HDL: 50, TG: 120, IRON: 90, URIC: 5, B12: 400, FOLATE: 10, VIT_D: 30, FT4: 1.2, TROPONIN_I: 2, HGB: 14 };
  const ABS = /(روی (این )?برگه(ٔ شما)? (نیست|نیستند|نیامده)|اندازه‌گیری نشده|روی برگه چاپ نشده)/;
  const bad = new Set(); let probed = 0;
  for (const amb of Object.keys(AMB).filter((k) => UNIT_PROFILE[k])) {
    const fa = faName(amb);
    const named = new RegExp("(^|[\\s(«،])" + fa);   // ⚠️ رشتهٔ معمولی با «\\s»: در template literal «\s» فقط «s» می‌شد و سبزِ بی‌معنا می‌داد (N15)
    for (const [tk, nm] of Object.entries(NAME)) {
      if (tk === amb) continue;
      const b = ADULT_REFS[tk]?.M ?? ADULT_REFS[tk]?.both; if (!b) continue;
      for (const tv of [b[1] != null ? b[1] * 1.6 : null, b[0] > 0 ? b[0] * 0.6 : null].filter((x) => x != null)) {
        const tests = [row(nm, String(+tv.toPrecision(4)), ADULT_REFS[tk].unit ?? ""), row(amb === "TROPONIN_I" ? "Troponin I" : amb, String(AMB[amb]))];
        const { e, p } = run(tests, { sex: "M", age: 45 });
        if (!e.ungraded?.[amb]) continue;
        probed++;
        for (const f of p.findings) {
          const txt = [f.headline, f.must_say, f.brief ?? "", ...[].concat(f.warnings ?? [])].join(" ");
          for (const s of txt.split(/[.؛!]/)) if (named.test(s) && ABS.test(s)) bad.add(`${f.rule_id}::${amb} «${s.trim().slice(0, 90)}»`);
          for (const s of [].concat(f.suggest ?? [])) if (s === fa || s.startsWith(`${fa} `)) bad.add(`${f.rule_id}::${amb} suggest «${s}»`);
        }
      }
    }
  }
  assert.ok(probed > 1500, `جاروب چیزی نسنجید (${probed}) — سبزِ بی‌معنا (N15)`);
  assert.deepEqual([...bad], []);
});

test("L9 — aPTTِ ۲۶ در کودکِ ۲ تا ۱۲ ساله پایین نیست؛ شیرخوار همان بازهٔ قبلی را دارد (P88)", () => {
  for (const age of [2, 5, 11, 12]) {
    const { e, p } = run([row("PT", "12.4"), row("PTT", "26")], { sex: "M", age });
    const a = e.graded.find((x) => x.test === "APTT");
    assert.ok(a && !a.abnormal, `سنِ ${age}: aPTT 26 ⇒ ${a?.range} ${a?.dir}`);
    assert.ok(!p.findings.some((f) => /aPTT 26/.test(f.must_say)), `سنِ ${age}: هنوز در «توضیح داده نشدند»`);
  }
  // شیرخوارِ ۶ ماهه: ردیفِ ۲۸–۴۵ دست‌نخورده.
  assert.equal(run([row("PTT", "26")], { sex: "M", age: 0.5 }).e.graded.find((x) => x.test === "APTT")?.dir, "low");
  // کرانِ بالا دست‌نخورده: ۴۶ در کودکِ ۵ ساله هنوز طولانی است.
  assert.equal(run([row("PTT", "46")], { sex: "M", age: 5 }).e.graded.find((x) => x.test === "APTT")?.dir, "high");
});


test("L10 — کراتینینِ کودکِ ۳ تا ۱۶ ساله با بازهٔ Jaffe (Ghasemi 2015) سنجیده می‌شود، جنس‌محور از ۹ سالگی (P88)", async () => {
  const { getRefSource } = await import("./refs.js");
  const cr = (v, patient) => run([row("Creatinine", v, "mg/dL")], patient).e.graded.find((x) => x.test === "CREAT");
  // کراتینینِ سالمِ Jaffe که بازهٔ آنزیمیِ قبلی «بالا» می‌زد.
  for (const [v, age, sex] of [["0.7", 4, "F"], ["0.7", 8, "F"], ["0.6", 5, "M"], ["0.8", 11, "M"], ["0.79", 9, "M"]]) {
    const g = cr(v, { sex, age });
    assert.ok(g && !g.abnormal, `${sex} ${age} سال، کراتینین ${v} ⇒ ${g?.range} ${g?.dir}`);
  }
  // مرزِ گروه: کودکِ «۶ ساله» در گروهِ ۶–۹ (۰٫۶–۰٫۹) است، نه ۳–۶.
  assert.equal(cr("0.85", { sex: "F", age: 6 })?.abnormal, false);
  // جنس: ۱۳ سالهٔ پسر با ۱٫۰۵ طبیعی، دختر بالا؛ جنسِ نامعلوم ⇒ اجتماعِ دو بازه ⇒ هشدارِ کاذب نمی‌دهد.
  assert.equal(cr("1.05", { sex: "M", age: 13 })?.abnormal, false);
  assert.equal(cr("1.05", { sex: "F", age: 13 })?.dir, "high");
  assert.equal(cr("1.05", { age: 13 })?.abnormal, false);
  // کرانِ بالا هنوز کار می‌کند: ۱٫۵ در ۸ ساله بالاست.
  assert.equal(cr("1.5", { sex: "M", age: 8 })?.dir, "high");
  // برچسبِ منبع راست می‌گوید (N8/G6): ردیفِ Jaffe ادعای RCPCH نمی‌کند.
  assert.match(getRefSource("CREAT", 8), /Ghasemi/);
  assert.match(getRefSource("CREAT", 1), /RCPCH/);
});

// باگِ ۱ (بازبینیِ ۲۳۶ درخواستِ LIS، ۲۰۲۶-۱۰-۰۵): افتراقیِ بی‌واحدِ < ۲۰ به‌جای درصد ×۱۰۰۰ مطلق می‌شد —
// CBCِ طبیعی «مونوسیتوز/ائوزینوفیلی/بازوفیلی» و لنفوسیتِ ۱۵٪ «لنفوسیتوز» می‌گرفت (۶۸ درخواست). تصمیم از خودِ برگه: جمع ≈ ۱۰۰ یا مطلق > WBC.
test("L11 — افتراقیِ بی‌واحدِ LIS درصد خوانده می‌شود، Sysmex و دوقلوی «NEUT%/NEUT» مطلق می‌ماند (N3/N31)", () => {
  const abs = (e, k) => e.graded.find((x) => x.test === k)?.value;
  const ids = (p) => p.findings.map((f) => f.pattern || f.id);
  // ۱) CBCِ طبیعیِ LIS: جمع = ۱۰۰ ⇒ درصد. هیچ یافتهٔ سلولی.
  {
    const { e, p } = run([row("WBC", "7.8"), row("Neutrophils", "62"), row("Lymphocytes", "28"), row("Monocytes", "7"), row("Eosinophils", "2.5"), row("Basophils", "0.5")]);
    assert.equal(abs(e, "MONO_ABS"), 546);
    assert.equal(abs(e, "EOS_ABS"), 195);
    assert.equal(abs(e, "BASO_ABS"), 39);
    for (const id of ["monocytosis", "eosinophilia", "basophilia", "viral_lymphocytosis", "cll_suspicion_nccn"]) assert.ok(!ids(p).includes(id), `${id} روی CBCِ طبیعی فعال شد`);
  }
  // ۲) WBCِ خام (۷۸۰۰) و ردیفِ Mixed هم شاهدِ جمع‌اند.
  assert.equal(abs(run([row("WBC", "7800"), row("Neutrophils", "70"), row("Lymphocytes", "18"), row("Monocytes", "9"), row("Eosinophils", "3")]).e, "LYMPH_ABS"), 1404);
  assert.equal(abs(run([row("WBC", "6"), row("Neutrophils", "75"), row("Lymphocytes", "15"), row("Mixed", "10")]).e, "LYMPH_ABS"), 900);
  // ۳) ردیفِ تنها: لنفوسیتِ ۱۵ هزار از WBCِ ۷٫۸ هزار بیشتر است ⇒ درصد.
  assert.equal(abs(run([row("WBC", "7.8"), row("Lymphocytes", "15")]).e, "LYMPH_ABS"), 1170);
  // ۴) کنترلِ منفی — Sysmexِ مطلقِ بی‌واحد (جمع ≈ WBC) همان مطلقِ قبلی است.
  {
    const { e } = run([row("WBC", "7.1"), row("NEUT", "4.31"), row("LYMPH", "2.1"), row("MONO", "0.5"), row("BASO", "0.03")]);
    assert.equal(abs(e, "NEUT_ABS"), 4310);
    assert.equal(abs(e, "MONO_ABS"), 500);
  }
  // ۵) کنترلِ منفی — «NEUT%» کنارِ «NEUT»ِ بی‌واحد: دومی دوقلوی مطلق است، حتی وقتی جمعِ درصدها ≈ ۱۰۰.
  assert.equal(abs(run([row("WBC", "7.1"), row("NEUT%", "60.7", "%"), row("LYMPH%", "29.6", "%"), row("MONO%", "7", "%"), row("NEUT", "4.31"), row("LYMPH", "2.1")]).e, "NEUT_ABS"), 4310);
  // ۶) لکوسیتوزِ واقعی با مطلق‌های بی‌واحد (WBC ≥ ۸۰): جمعِ ≈ ۱۰۰ شاهد نیست.
  assert.equal(abs(run([row("WBC", "100"), row("NEUT", "85"), row("LYMPH", "10"), row("MONO", "5")]).e, "LYMPH_ABS"), 10000);
});

// باگِ ۲ (بازبینیِ ۲۳۶ درخواستِ LIS، ۲۰۲۶-۱۰-۰۵، درخواستِ [129]): برگهٔ ترکیبیِ CBC + ادرار — «WBC 68»ِ بی‌واحدِ میکروسکوپیِ ادرار
// جای WBCِ 7.8 ِ CBC را می‌گرفت (آخرین مقدار برنده) ⇒ `extreme_leukocytosis` اورژانسِ کاذب و نوتروفیلِ ۵۲٬۲۲۴. هویتِ ردیف از همسایه‌هایش (N25).
test("L12 — WBC/RBCِ عددیِ ادرار روی برگهٔ ترکیبی جای شمارشِ خون را نمی‌گیرد؛ تعارضِ بی‌شاهد سنجیده نمی‌شود (N25)", () => {
  const val = (e, k) => e.graded.find((x) => x.test === k)?.value;
  const cbc = [row("W.B.C", "7.8"), row("R.B.C", "4.42"), row("Hb", "13.4", "g/dL"), row("Hct", "39.2"), row("M.C.V", "89"), row("Platelet", "221"),
    row("Neut", "76.8"), row("Lymphocyte", "18.3"), row("Mixed", "4.9")];
  // ۱) شکلِ [129]: ادرار بعد از CBC.
  {
    const { e, p } = run([...cbc, row("WBC", "68"), row("RBC", "20-25"), row("Epithelial", "4-6")]);
    assert.equal(val(e, "WBC"), 7.8);
    assert.equal(val(e, "NEUT_ABS"), 5990);
    assert.ok(!p.findings.some((f) => /leukocytosis/.test(f.rule_id ?? f.pattern)), "لکوسیتوزِ کاذب از WBCِ ادرار");
    assert.ok(Object.entries(e.qual).some(([k, v]) => /wbc/i.test(k) && v === "68"), "WBCِ ادرار به qual نرفت (بی‌صدا گم شد، N2)");
  }
  // ۲) ادرار پیش از CBC (ردیفِ مرزی هر دو جور همسایه دارد) — هنوز WBCِ خون همان 7.8 است.
  assert.equal(val(run([row("Color", "Yellow"), row("WBC", "15"), row("RBC", "2-3"), ...cbc]).e, "WBC"), 7.8);
  // ۳) RBCِ عددیِ ادرار جای RBCِ CBC را نمی‌گیرد.
  assert.equal(val(run([...cbc, row("Epithelial", "1-2"), row("RBC", "3"), row("WBC", "1-2")]).e, "RBC"), 4.42);
  // ۴) دو WBCِ متفاوت بی‌هیچ شاهدِ ادرار: نمی‌دانیم کدام خون است ⇒ هیچ‌کدام سنجیده نمی‌شود، هر دو در «تفسیر نشدند».
  {
    const { e } = run([row("WBC", "7.8"), row("Hb", "13", "g/dL"), row("WBC", "15")]);
    assert.equal(val(e, "WBC"), undefined);
    assert.equal(e.unmapped.filter((n) => n === "WBC").length, 2);
  }
  // ۵) کنترلِ منفی — ردیفِ تکراریِ همان مقدار، و ادرارِ بازه‌ای («1-2») رفتارِ قبلی را دارند.
  assert.equal(val(run([row("WBC", "7.8"), row("Hb", "13", "g/dL"), row("WBC", "7.8")]).e, "WBC"), 7.8);
  assert.equal(val(run([...cbc, row("WBC", "1-2"), row("RBC", "0-1")]).e, "WBC"), 7.8);
});

// باگِ ۴ (بازبینیِ ۲۳۶ درخواستِ LIS، ۲۰۲۶-۱۰-۰۵، درخواستِ [64]): زیرِ اورژانسِ پتاسیم، نسخهٔ کوتاهِ `unit_unknown_values` فقط نام‌ها را داشت —
// «اوره ۱۴۹، کراتینین ۲٫۸» (با هر واحدی خارج از محدوده) هیچ‌جای گزارش نبود (N18/N5).
test("L13 — زیرِ اورژانسِ دیگر، عددهای واحدنامعلوم و جملهٔ «خارج از محدوده»شان دیده می‌شوند (N18)", () => {
  const { p } = run([row("K", "7", "mmol/L"), row("urea", "149"), row("Creatinine", "19"), row("Hb", "15.4")], { sex: "M", age: 60 });   // P96: کراتینینِ ۲٫۸ دیگر مبهم نیست (فقط mg/dL)؛ «۱۹» هنوز هر دو خوانش را ممکن می‌داند
  const uu = p.findings.find((f) => (f.rule_id ?? f.pattern) === "unit_unknown_values");
  assert.ok(p.findings.some((f) => (f.rule_id ?? f.pattern) === "potassium_critical" && f.urgency === "emergency"), "پیش‌شرط: اورژانسِ پتاسیم (وگرنه نسخهٔ کوتاه آزموده نمی‌شود، N15)");
  assert.ok(uu, "unit_unknown_values پنهان شد");
  for (const n of ["149", "19", "15.4"]) assert.ok(uu.must_say.includes(n), `عددِ ${n} در متنِ نمایش‌داده نیست: ${uu.must_say}`);
  assert.match(uu.must_say, /اوره \(149\): [^.]*خارج از محدود/);
  // جهت هرگز گفته نمی‌شود (اصلِ فایل).
  assert.doesNotMatch(uu.must_say, /بالا|پایین/);
});

// باگِ ۳ (بازبینیِ ۲۳۶ درخواستِ LIS، ۲۰۲۶-۱۰-۰۵؛ P89، تصمیمِ کاربر): Hbِ بی‌واحد در ۱۶۹ از ۱۶۹ درخواست `unit_unknown` بود ⇒ ۲۴ بیمارِ میکروسیتیک
// بی‌یافتهٔ کم‌خونی. دستگاه MCHC/MCH را از خودِ Hb حساب می‌کند، پس آن‌ها واحد را تعیین می‌کنند (نه بزرگیِ عدد).
test("L14 — واحدِ Hbِ بی‌واحد از MCHC/Hct یا MCH/RBCِ همان برگه؛ شاخصِ ناممکن یا ناسازگار تعیین نمی‌کند (P89)", async () => {
  const { buildNormalResult } = await import("./prompt.js");
  const hgb = (e) => e.graded.find((x) => x.test === "HGB");
  const ids = (p) => p.findings.map((f) => f.rule_id ?? f.pattern);
  // ۱) کم‌خونیِ میکروسیتیک دیده می‌شود (قبلاً فقط «واحد نامعلوم»).
  {
    const { e, p } = run([row("Hb", "10.1"), row("Hct", "33"), row("MCHC", "30.6"), row("RBC", "5.6"), row("MCH", "18"), row("MCV", "59")]);
    assert.equal(hgb(e)?.value, 10.1);
    assert.equal(e.unitConversions.find((c) => c.test === "HGB")?.basis, "indices");
    assert.ok(ids(p).includes("microcytic_anemia"), ids(p).join(","));
    assert.ok(!ids(p).includes("unit_unknown_values"));
  }
  // ۲) g/L با Hct کسری و MCHCِ g/L — همان سازگاری، سیستمِ دیگر.
  assert.equal(hgb(run([row("Hb", "134"), row("Hct", "0.39"), row("MCHC", "343")]).e)?.value, 13.4);
  // ۳) فقط MCH/RBC (بی‌Hct).
  assert.equal(hgb(run([row("Hb", "13.4"), row("RBC", "4.42"), row("MCH", "30")]).e)?.value, 13.4);
  // ۴) کنترل‌های منفی — خطای ورودِ «Hb = RBC» با MCHC 12 ([3])، شاخصِ ناسازگار، و Hbِ تنها: واحد نامعلوم می‌ماند.
  for (const rows of [
    [row("Hb", "4.38"), row("Hct", "36"), row("MCHC", "12"), row("RBC", "4.38"), row("MCH", "10")],
    [row("Hb", "13.4"), row("Hct", "39"), row("MCHC", "25")],
    [row("Hb", "13.4")],
  ]) {
    const { e } = run(rows);
    assert.equal(hgb(e), undefined, JSON.stringify(rows));
    assert.equal(e.ungraded.HGB?.reason, "unit_unknown");
  }
  // ۵) واحدِ چاپ‌شده همچنان مقدم است (decideUnit پیش از شاخص‌ها).
  assert.equal(e2u(run([row("Hb", "13.4", "g/dL"), row("Hct", "39.2"), row("MCHC", "34")]).e), "printed");
  // ۶) پیامد: برگهٔ «همه طبیعی» با ردیفِ ناشناخته دیگر «نتایج شما طبیعی است» نمی‌گوید (N4).
  {
    const { e } = run([row("Hb", "13"), row("Hct", "38.8"), row("MCHC", "34"), row("Blood", "2+"), row("Leuko estr", "Positive")]);
    assert.ok(e.unmapped.length > 0, "پیش‌شرط: ردیفِ ناشناخته (وگرنه شاخه آزموده نمی‌شود)");
    const r = buildNormalResult(e);
    assert.doesNotMatch(r.summary, /نتایج آزمایش شما در محدوده طبیعی است/);
    assert.match(r.summary, /تفسیر نشدند/);
  }
});
const e2u = (e) => e.unitConversions.find((c) => c.test === "HGB")?.basis ?? (e.graded.some((x) => x.test === "HGB") ? "printed" : null);

// ═══ باگِ ۵ (بازبینیِ ۲۳۶ درخواست، ۲۰۲۶-۱۰-۰۶، N25): نوارِ ادرارِ برگهٔ ترکیبیِ CBC + ادرار ═══
const COMBINED = (extra = []) => [
  row("W.B.C", "6.8"), row("Hb", "12.5"), row("Hct", "37.5"), row("M.C.V", "87"), row("Platelet", "223"),
  row("Color", "Yellow"), row("PH", "Neutral"), row("Protein", "1+"), row("Blood", "3+"), row("Glucose", "3+"),
  row("Urobilinogen", "negative"), row("Bilirubin", "negative"), row("Nitrite", "Negative"), row("Leuko estr", "Positive"),
  row("Yeast pseudo", "Few"), row("Mycelium", "Negative"), row("Sp.Gravity", "1.010"), row("WBC", "1-2"), row("RBC", "1-2"),
  ...extra,
];
test("L15 — نوارِ ادرار روی برگهٔ ترکیبی خوانده می‌شود؛ عدد سرم می‌ماند؛ بی‌شاهدِ نوار حدس نمی‌زند (N25)", () => {
  // ۱) [205]: Blood/Protein/Glucose/Leuko estr/Yeast دیگر «تفسیر نشدند» نیستند و قاعده‌های ادرار آن‌ها را می‌بینند.
  {
    const { e, p } = run(COMBINED(), { sex: "F", age: 62 });
    for (const n of ["Protein", "Blood", "Glucose", "Bilirubin", "Leuko estr", "Yeast pseudo", "Mycelium"]) {
      assert.ok(!e.unmapped.includes(n), `${n} هنوز unmapped است: ${e.unmapped.join(",")}`);
    }
    assert.equal(e.qual["Urine Blood"], "3+");
    assert.equal(e.qual["Urine Glucose"], "3+");
    assert.equal(e.qual["Leukocyte Esterase"], "Positive");
    const ids = p.findings.map((f) => f.rule_id);
    assert.ok(ids.includes("glycosuria_pattern") && ids.includes("proteinuria_pattern"), ids.join(","));
    // شمارشِ خون دست نخورد (N25 در جهتِ دیگر).
    assert.equal(e.graded.find((x) => x.test === "WBC")?.value, 6.8);
    assert.equal(e.graded.find((x) => x.test === "PLT")?.value, 223);
  }
  // ۲) کنترلِ منفی: عددِ قند روی همان صفحه قندِ خون است، نه نوار.
  {
    const rows = COMBINED().map((t) => (t.name === "Glucose" ? row("Glucose", "95", "mg/dL") : t));
    const { e } = run(rows);
    assert.ok(e.graded.some((x) => /^GLU/.test(x.test) && x.value === 95), JSON.stringify(e.graded.map((x) => x.test)));
    assert.equal(e.qual["Urine Glucose"], undefined);
  }
  // ۳) کنترلِ منفی: CBC + «Protein 1+»ِ تنها، بی‌وزنِ مخصوص/نیتریت/استراز/اوروبیلینوژن ⇒ حدس نمی‌زنیم.
  {
    const { e } = run([row("W.B.C", "6.8"), row("Hb", "12.5"), row("Protein", "1+"), row("Blood", "2+")]);
    assert.ok(e.unmapped.includes("Protein") && e.unmapped.includes("Blood"), e.unmapped.join(","));
  }
  // ۴) استراز با املای LIS بیرون از فهرستِ بسته ⇒ «تفسیر نشدند» (N6)، نه مثبت.
  assert.ok(run([row("Leuko estr", "see comment")]).e.unmapped.includes("Leuko estr"));
});

test("L15b — گلوکوزوری قندِ خونِ همان برگه را می‌خواند؛ آزمایشِ چاپ‌شده دوباره خواسته نمی‌شود (N4/N8)", () => {
  const gly = (extra) => run(COMBINED(extra), { sex: "M", age: 23 }).p.findings.find((f) => f.rule_id === "glycosuria_pattern");
  // چاپ‌شدهٔ بی‌واحد ([140]: Blood Sugar 131)
  const a = gly([row("Blood Sugar", "131")]);
  assert.match(a.must_say, /چاپ شده/);
  assert.doesNotMatch(a.action, /آزمایش قند خون بدهید/);
  // سنجیده‌شده
  const b = gly([row("F.B.S", "180", "mg/dL")]);
  assert.match(b.must_say, /180/);
  assert.match(b.must_say, /بالاتر از حد طبیعی/);
  assert.doesNotMatch(b.action, /آزمایش قند خون بدهید/);
  // غایب: متنِ قبلی بایت‌به‌بایت
  const c = gly([]);
  assert.match(c.must_say, /باید با آزمایش قند خون بررسی شود\.$/);
  assert.equal(c.action, "این هفته با پزشک مطرح کنید و آزمایش قند خون بدهید.");
});

// ═══ باگِ ۶ (بازبینیِ ۲۳۶ درخواست، ۲۰۲۶-۱۰-۰۶): موردهای جدا ═══
const find = (p, id) => p.findings.find((f) => f.rule_id === id);
test("L16 — [66] WBCِ بالا «روی برگه نیست» خوانده نمی‌شود (N4)؛ لنفوسیتِ درجهٔ ۳ CTCAE «موقتی» نیست", () => {
  const rows = [row("W.B.C", "23.9"), row("Hb", "12.5", "g/dL"), row("Platelet", "828"), row("Mixed", "6.4"), row("Neut", "6.6"), row("Lymph", "87")];
  const { p } = run(rows, { sex: "M", age: 38 });
  const mn = find(p, "mild_neutropenia");
  assert.ok(mn, p.findings.map((f) => f.rule_id).join(","));
  assert.doesNotMatch(mn.must_say, /روی این برگه نیست/);
  assert.match(mn.must_say, /23\.9/);
  assert.doesNotMatch(mn.must_say + mn.action, /موقتی|چند هفته|نوبتِ عادی/);
  // P95 (عمداً تغییر کرد): گیتِ ۵۰ سال رفت — لنفوسیتِ ≥ ۵۰۰۰ در هر بزرگسال مالکش cll_suspicion_nccn است (> ۱۰٬۰۰۰ ⇒ this_week).
  const vl = find(p, "cll_suspicion_nccn");
  assert.match(vl.must_say, /20793/);
  assert.doesNotMatch(vl.must_say, /موقتی است/);
  assert.equal(vl.urgency, "this_week");
  assert.ok(!find(p, "viral_lymphocytosis"), "دو یافته برای یک لنفوسیت (N20)");
  // کنترل: لنفوسیتِ ۶۰۰۰ در ۳۸ ساله ⇒ routine با «تکرار پس از ۶–۸ هفته»، بی‌«موقتی است» (P95؛ پیش‌تر viral_lymphocytosis، همان فوریت).
  const v2 = find(run([row("WBC", "9.5"), row("Neut", "30"), row("Lymph", "63"), row("Mixed", "7")], { sex: "M", age: 38 }).p, "cll_suspicion_nccn");
  assert.match(v2.action, /۶ تا ۸ هفته/);
  assert.equal(v2.urgency, "routine");
});

test("L16b — [3] MCHC/MCHِ ناممکن نام برده می‌شوند و «Hb = RBC» گفته می‌شود؛ شاخصِ ممکن یافته نمی‌سازد", () => {
  const rows = [row("W.B.C", "6.4"), row("R.B.C", "4.38"), row("Hb", "4.38"), row("Hct", "35.4"), row("M.C.V", "81"), row("M.C.H", "10"), row("M.C.H.C", "12"), row("Platelet", "339")];
  const { p } = run(rows, { sex: "M", age: 8 });
  const f = find(p, "rbc_indices_impossible");
  assert.ok(f, p.findings.map((x) => x.rule_id).join(","));
  assert.match(f.must_say, /MCHC 12/);
  assert.match(f.must_say, /MCH 10/);
  assert.match(f.must_say, /4\.38/);
  assert.doesNotMatch(f.action, /امروز|این هفته|اورژانس|نوبت/);   // زمانِ رقیب نمی‌گذارد (N20)
  const un = find(p, "unexplained_abnormal");
  assert.ok(!un || !/MCHC|MCH /.test(un.must_say), un?.must_say);
  // کنترل: شاخص‌های ممکن (MCHC 33، MCH 29) هیچ یافتهٔ «ناممکن» نمی‌سازند.
  assert.ok(!find(run([row("Hb", "12", "g/dL"), row("Hct", "36"), row("MCHC", "33"), row("MCH", "29"), row("RBC", "4.1")]).p, "rbc_indices_impossible"));
});

test("L16c — liver_pattern عددِ آنزیم‌ها را می‌گوید ([38])؛ شاخهٔ عضله CK و AST را زیرِ درجهٔ ۳ هم می‌گوید ([22]) (N5)", () => {
  const a = find(run([row("ALT", "96"), row("AST", "147"), row("ALP", "556")], { sex: "M", age: 8 }).p, "liver_pattern");
  assert.match(a.must_say, /96/);
  assert.match(a.must_say, /147/);
  const b = find(run([row("ALT", "24"), row("AST", "73"), row("CPK", "1424")], { sex: "M", age: 6 }).p, "liver_pattern");
  assert.match(b.headline, /عضله/);
  assert.match(b.must_say, /1424/);
  assert.match(b.must_say, /73/);
});

// ═══ P91 (تصمیمِ کاربر ۲۰۲۶-۱۰-۰۶): پاسخِ منابع به پرسش‌های P90 ═══
// P95 (۲۰۲۶-۱۰-۰۶، عمداً تغییر کرد — منابعِ کاربر، ISTH 2020/PLASMIC): L17، L17b و L17c تصمیم‌های P91 را قفل می‌کردند؛ این‌ها حکمِ تازه‌اند.
//   روی کدِ پیش از P95 قرمزند (بازپایهٔ عمدی، نه سبزِ بی‌معنا).
test("L17 / L28 — [199] maha_ttp_suspicion فقط با نشانهٔ همولیز؛ بی‌آن severe_thrombocytopenia همان اورژانس با Hb و لام/LDH", () => {
  const base = [row("Hb", "8.6", "g/dL"), row("Platelet", "42"), row("WBC", "4.8")];
  const none = run(base, { sex: "F", age: 57 }).p;
  assert.ok(!find(none, "maha_ttp_suspicion"), "بی‌نشانگرِ MAHA، شکِ TTP منبع ندارد");
  const st = find(none, "severe_thrombocytopenia");
  assert.equal(st.urgency, "emergency");
  assert.match(st.must_say, /هموگلوبین هم پایین است \(8\.6/);
  assert.match(st.must_say, /لامِ خون/); assert.match(st.must_say, /LDH باید فوراً/);
  assert.equal(st.action, "بدون اتلاف وقت فوراً به اورژانس مراجعه کنید.", "دستورِ نهایی ضعیف‌تر نشود (M188)");
  const ldhHiP = run([...base, row("LDH", "900", "U/L")], { sex: "F", age: 57 }).p;
  const ldhHi = find(ldhHiP, "maha_ttp_suspicion");
  assert.match(ldhHi.must_say, /TTP/); assert.match(ldhHi.must_say, /LDH 900/);
  assert.doesNotMatch(find(ldhHiP, "severe_thrombocytopenia").must_say, /معلوم نیست|LDH باید/, "تناقض با یافتهٔ TTP / درخواستِ LDHِ سنجیده");
  const ldhOk = run([...base, row("LDH", "180", "U/L")], { sex: "F", age: 57 }).p;
  assert.ok(!find(ldhOk, "maha_ttp_suspicion"));
  const st2 = find(ldhOk, "severe_thrombocytopenia").must_say;
  assert.match(st2, /LDH 180 \(طبیعی\)/);   // نشانگرِ سنجیده‌شده در هر جهت نام برده می‌شود (N21)
  assert.doesNotMatch(st2, /و LDH باید/, "LDHِ روی برگه دوباره خواسته شد (N8)");
});

test("L17b / L27 — CK ِ کودک ≥ ۱۰۰۰ یا ≥ ۵×سقف ⇒ کفِ this_week (نه soon) + تکرار پس از ۳–۷ روز استراحت؛ بزرگسال دست نمی‌خورد", () => {
  const solo = find(run([row("CPK", "2000")], { sex: "M", age: 8 }).p, "ck_elevated_alone");
  assert.equal(solo.urgency, "this_week");
  assert.match(solo.action, /۳ تا ۷ روز بدونِ ورزشِ سنگین/);
  assert.match(solo.action, /همان روز به اورژانس/);
  assert.match(solo.must_say, /نباید فقط به ورزش نسبت داد/);
  const mus = find(run([row("CPK", "2000"), row("AST", "90"), row("ALT", "20")], { sex: "M", age: 8 }).p, "liver_pattern");
  assert.match(mus.headline, /عضله/);
  assert.equal(mus.urgency, "this_week");
  // [22]: CK ۱۴۲۴ (۴٫۷۵×) در کودکِ ۶ ساله ⇒ this_week (پیش‌تر routine)
  const k22 = find(run([row("CPK", "1424"), row("AST", "73"), row("ALT", "24")], { sex: "M", age: 6 }).p, "liver_pattern");
  assert.equal(k22.urgency, "this_week"); assert.match(k22.action, /۳ تا ۷ روز/);
  // کنترل: بزرگسال متنِ کودک نمی‌گیرد؛ هیچ‌جا soon نیست
  const adult = find(run([row("CPK", "2000")], { sex: "M", age: 30 }).p, "ck_elevated_alone");
  assert.doesNotMatch(adult.action, /۳ تا ۷ روز/);
  assert.notEqual(solo.urgency, "soon");
});

test("L17c — لنفوسیتوز + Hb < ۱۱ یا پلاکت < ۱۰۰ (Rai) در هر بزرگسال ⇒ soon؛ کنارش «موقتی» گفته نمی‌شود (N20)", () => {
  const cyto = run([row("WBC", "30"), row("Lymph", "80"), row("Neut", "15"), row("Mixed", "5"), row("Hb", "9.5", "g/dL"), row("Platelet", "250")], { sex: "M", age: 35 });
  const c = find(cyto.p, "cll_suspicion_nccn");
  assert.equal(c?.urgency, "soon", cyto.p.findings.map((f) => f.rule_id).join(","));
  assert.match(c.must_say, /هموگلوبین 9\.5/);
  assert.ok(!find(cyto.p, "viral_lymphocytosis"));
  // ≥ ۵۰ بی‌سیتوپنی: همان this_week، و viral_lymphocytosis دیگر کنارش «موقتی» نمی‌گوید.
  const old = run([row("WBC", "12"), row("Lymph", "70"), row("Neut", "25"), row("Mixed", "5"), row("Hb", "14", "g/dL"), row("Platelet", "250")], { sex: "M", age: 60 });
  assert.equal(find(old.p, "cll_suspicion_nccn")?.urgency, "this_week");
  assert.ok(!find(old.p, "viral_lymphocytosis"));
  // P95 / L30 (عمداً تغییر کرد): گیتِ ۵۰ سال معیارِ NCCN نیست — جوانِ بی‌سیتوپنی با لنفوسیتِ ۸۴۰۰ ⇒ cll_suspicion_nccn routine
  //   («تکرار پس از ۶–۸ هفته، اگر ماند فلوسیتومتری»)؛ همان فوریتِ قبلیِ viral_lymphocytosis. > ۱۰٬۰۰۰ ⇒ this_week.
  const young = run([row("WBC", "12"), row("Lymph", "70"), row("Neut", "25"), row("Mixed", "5"), row("Hb", "14", "g/dL"), row("Platelet", "250")], { sex: "M", age: 30 });
  const y = find(young.p, "cll_suspicion_nccn");
  assert.equal(y?.urgency, "routine"); assert.match(y.action, /فلوسیتومتری/); assert.match(y.must_say, /سیاه‌سرفه/);
  assert.ok(!find(young.p, "viral_lymphocytosis"));
  const y2 = run([row("WBC", "16"), row("Lymph", "70"), row("Neut", "25"), row("Mixed", "5"), row("Hb", "14", "g/dL"), row("Platelet", "250")], { sex: "M", age: 30 });
  assert.equal(find(y2.p, "cll_suspicion_nccn")?.urgency, "this_week");
  // کودک دست نمی‌خورد (NCCN مالِ بزرگسال است)
  const kid = run([row("WBC", "12"), row("Lymph", "70"), row("Neut", "25"), row("Mixed", "5"), row("Hb", "13", "g/dL"), row("Platelet", "250")], { sex: "M", age: 10 });
  assert.ok(!find(kid.p, "cll_suspicion_nccn"));
});

test("L29 / L31 — اسفروسیت به برچسبِ AIHA نمی‌رسد، DAT خواسته می‌شود؛ ملنا: Hbِ اول ممکن است کم‌برآورد باشد؛ EDTA: هپارین هم", () => {
  const sph = find(run([row("Hb", "10.5", "g/dL"), row("MCV", "88"), row("MCH", "30"), row("MCHC", "37"), row("RDW-CV", "16.5")], { sex: "F", age: 30 }).p, "spherocytosis_likely");
  assert.match(sph.must_say, /کومبسِ مستقیم \(DAT\)/);
  assert.doesNotMatch(sph.must_say, /خودایمن/);
  assert.ok(sph.suggest.some((s) => /DAT/.test(s)));
  const mel = find(run([row("Stool Color", "Black"), row("Hb", "10", "g/dL"), row("MCV", "65")], { sex: "M", age: 40 }).p, "melena_microcytic_anemia");
  assert.match(mel.must_say, /کمتر از واقع/);
  assert.equal(mel.urgency, "soon");
  const plt = find(run([row("PLT", "80"), row("Hb", "13", "g/dL"), row("WBC", "6")]).p, "isolated_thrombocytopenia");
  assert.ok(plt.warnings.some((w) => /سیترات یا هپارین/.test(w)));
});

test("L17d — [38] مدفوعِ سیاه + کم‌خونیِ میکروسیتیک ⇒ soon و explains؛ «Dark brown» یا Hbِ طبیعی ⇒ نه", () => {
  const { e, p } = run([row("Stool Color", "Black"), row("Hb", "10", "g/dL"), row("MCV", "65")], { sex: "M", age: 40 });
  const f = find(p, "melena_microcytic_anemia");
  assert.equal(f?.urgency, "soon");
  assert.deepEqual(f.explains, ["STOOL_COLOR"]);
  assert.ok(!e.unmapped.includes("Stool Color"));
  assert.ok(!find(run([row("Stool Color", "Dark brown"), row("Hb", "10", "g/dL"), row("MCV", "65")], { sex: "M", age: 40 }).p, "melena_microcytic_anemia"));
  const ok = run([row("Stool Color", "Black"), row("Hb", "15", "g/dL"), row("MCV", "88")], { sex: "M", age: 40 });
  assert.ok(!find(ok.p, "melena_microcytic_anemia"));
  assert.ok(ok.e.noRef.includes("STOOL_COLOR"), "بی‌یافته، رنگِ مدفوع باید در خطِ «تفسیر نشدند» بماند");
});

// ═══ بندِ ۵ (بازبینیِ ۲۳۶ درخواست، غیربالینی): واژهٔ انگلیسیِ نقل‌شده در متنِ بیمار معنای فارسی می‌گیرد ═══
test("L18 — «Negative/Many/Weakly Positive» ِ نقل‌شده کنارش معنای فارسی می‌آید؛ تکرار نمی‌شود؛ فهرستِ بسته", async () => {
  const { glossQualText } = await import("./patterns_utils.js");
  const hcg = find(run([row("Beta HCG", "Negative")], { sex: "F", age: 30 }).p, "hcg_result");
  assert.match(hcg.must_say, /«Negative» \(منفی\)/);
  const crp = find(run([row("CRP", "Weakly Positive")], { sex: "M", age: 8 }).p, "crp_elevated");
  assert.match(crp.must_say, /«Weakly Positive» \(مثبتِ ضعیف\)/);
  // معنای همان‌جا گفته‌شده تکرار نمی‌شود؛ مقدارِ بیرون از فهرست («Positive (S/CO 12.4)») و عدد دست نمی‌خورند.
  assert.equal(glossQualText("روی برگهٔ شما «Positive» است (مثبت)."), "روی برگهٔ شما «Positive» است (مثبت).");
  assert.equal(glossQualText("«Positive (S/CO 12.4)» و «250»"), "«Positive (S/CO 12.4)» و «250»");
  assert.equal(glossQualText("«many»"), "«many» (زیاد)");
});

// ── ۲۰۲۶-۱۰-۰۶ (N2، اندازه‌گیری‌شده): «Random Glucose» و «RBS» unmapped بودند ⇒ برگهٔ تک‌ردیفی بی‌یافته ──
test("RG1 — قندِ تصادفی با هر املایی GLU_RANDOM است و یافته می‌گیرد؛ «Random Urine Glucose» سرم نمی‌شود", () => {
  for (const n of ["Random Glucose", "RBS", "R.B.S", "Random Blood Glucose", "Glucose (Random)", "Glucose, Random", "Random Plasma Glucose", "قند خون تصادفی"]) {
    const { e } = run([row(n, "300", "mg/dL")], { sex: "M", age: 50 });
    assert.deepEqual(e.graded.map((g) => g.test), ["GLU_RANDOM"], n);
    assert.deepEqual(e.unmapped, [], n);
  }
  assert.equal(run([row("Random Glucose", "45", "mg/dL")]).p.overall_urgency, "emergency");
  assert.ok(run([row("RBS", "300", "mg/dL")]).p.findings.some((f) => f.pattern === "diabetes_range"));
  const urine = run([row("Random Urine Glucose", "300", "mg/dL")]).e;
  assert.ok(!urine.graded.some((g) => g.test.startsWith("GLU")), "قندِ ادرار به قندِ خون رفت");
});

// ── ۲۰۲۶-۱۰-۰۶ (N1): قندِ تصادفیِ بالای محدوده ولی < ۲۰۰ مالک نداشت ⇒ unmatched_abnormal ──
test("RG2 — RBS 141–199 ⇒ random_glucose_above_range (routine)، بی‌«دیابت دارید»؛ ۲۰۰ مالِ glycemia؛ قندِ ناشتا/HbA1c سه‌حالته", () => {
  const ids = (rows) => run(rows, { sex: "M", age: 50 }).p.findings.map((f) => f.pattern);
  const only = (rows) => run(rows, { sex: "M", age: 50 }).p.findings.find((f) => f.pattern === "random_glucose_above_range");
  for (const v of ["141", "150", "199"]) {
    assert.deepEqual(ids([row("RBS", v, "mg/dL")]), ["random_glucose_above_range"], v);
    assert.equal(only([row("RBS", v, "mg/dL")]).urgency, "routine");
  }
  assert.deepEqual(ids([row("RBS", "200", "mg/dL")]), ["diabetes_range"]);   // یک یافته برای یک عدد (N20)
  assert.deepEqual(ids([row("RBS", "140", "mg/dL")]), []);
  const t = only([row("RBS", "150", "mg/dL")]).must_say;
  assert.match(t, /نه دیابت را نشان می‌دهد نه پیش‌دیابت را/);
  assert.match(t, /قندِ ناشتا و HbA1c روی این برگه نیست/);
  assert.match(only([row("RBS", "150", "mg/dL"), row("FBS", "110", "mg/dL")]).must_say, /قندِ ناشتای شما روی همین برگه 110 است/);
  const printed = only([row("RBS", "150", "mg/dL"), row("FBS", "95", "")]).must_say;   // N4: چاپ‌شده ولی بی‌واحد ≠ «روی برگه نیست»
  assert.doesNotMatch(printed, /قندِ ناشتا و HbA1c روی این برگه نیست|قندِ ناشتا روی این برگه نیست/);
});

// ── ۲۰۲۶-۱۰-۰۶ (تصمیمِ کاربر، N25): دو ردیفِ هم‌کلید با دو عددِ متفاوت — «آخری برنده» بی‌صدا بود ──
test("VC1 — «Potassium 7.0» + «K 4.2» ⇒ ۷ سنجیده می‌شود (هر ترتیبی)، ۴٫۲ «تفسیر نشدند» + هشدار؛ دو واحدِ یک عدد تعارض نیست", async () => {
  const { valueConflictLines } = await import("./prompt.js");
  for (const order of [[row("Potassium", "7.0", "mmol/L"), row("K", "4.2", "mmol/L")], [row("K", "4.2", "mmol/L"), row("Potassium", "7.0", "mmol/L")]]) {
    const { e, p } = run(order, { sex: "M", age: 50 });
    assert.equal(e.graded.find((g) => g.test === "K").value, 7);
    assert.equal(p.overall_urgency, "emergency");
    // P183: ردیفِ کنارگذاشته دیگر «موتور تفسیرش نمی‌کند» نیست؛ هشدارِ تعارض آن را با عددش نام می‌برد.
    assert.deepEqual(e.unmapped, []);
    assert.match(valueConflictLines(e.valueConflicts ?? [])[0], /4.2/);
    const [line] = valueConflictLines(e.valueConflicts ?? []);
    assert.match(line, /برای پتاسیم دو عددِ متفاوت روی برگه آمده است/);
    assert.match(line, /دورتر است \(7\) تفسیر شد/);
  }
  // هر دو داخلِ محدوده ⇒ اولی، بی‌ادعای «دورتر»
  const na = run([row("Na", "140", "mmol/L"), row("Sodium", "137", "mmol/L")], { sex: "M", age: 50 }).e;
  assert.equal(na.graded.find((g) => g.test === "NA").value, 140);
  assert.doesNotMatch(valueConflictLines(na.valueConflicts)[0], /دورتر/);
  // عددِ ناممکن برنده نمی‌شود
  assert.equal(run([row("K", "55", "mmol/L"), row("Potassium", "4.2", "mmol/L")]).e.graded.find((g) => g.test === "K").value, 4.2);
  // کنترلِ منفی: دو واحدِ یک عدد، و تکرارِ یکسان
  for (const rows of [[row("Creatinine", "1.2", "mg/dL"), row("Creatinine", "106", "µmol/L")], [row("HbA1c", "6.5", "%"), row("HbA1c", "48", "mmol/mol")], [row("Hb", "13", "g/dL"), row("Hemoglobin", "13.0", "g/dL")]]) {
    const { e } = run(rows, { sex: "M", age: 50 });
    assert.deepEqual(e.valueConflicts ?? [], [], JSON.stringify(rows));
    assert.deepEqual(e.unmapped, [], JSON.stringify(rows));
  }
});

// ── بند ۵ (۲۰۲۶-۱۰-۰۶، تصمیم‌های کاربر روی ۲۳۶ درخواست؛ بی‌هیچ تغییرِ فوریت) ──
test("L19 — CK-MB: «CH MB II»/«CPK-MB(CHEMICAL)» شناخته؛ بی‌واحد بی‌حکم (unit_unknown)، U/L سنجیده، واحدِ جرمی بی‌بازه (N3)", () => {
  for (const n of ["CH MB II", "CPK-MB(CHEMICAL)", "CK MB 1", "CK-MB"]) {
    const { e, p } = run([row(n, "13"), row("Troponin", "Negative")], { sex: "M", age: 49 });
    assert.deepEqual(e.unmapped, [], n);
    assert.ok(!e.graded.some((g) => g.test === "CK_MB"), `${n}: بی‌واحد نمره گرفت`);
    assert.equal(e.ungraded.CK_MB?.reason, "unit_unknown", n);
    const f = find(p, "unit_unknown_values");
    assert.match(f.must_say, /CK-MB \(13\): واحد روی برگه خوانده نشد و این آزمایش با دو واحدِ رایج/, n);
    assert.equal(f.urgency, "routine", n);
  }
  const ul = run([row("CK-MB", "45", "U/L")], { sex: "M", age: 58 });
  assert.ok(ul.e.graded.some((g) => g.test === "CK_MB" && g.abnormal), "U/L باید همان سنجشِ قبلی بماند");
  const mass = run([row("CK-MB", "13", "ng/mL")], { sex: "M", age: 58 }).e;
  assert.ok(!mass.graded.some((g) => g.test === "CK_MB") && mass.noRef.includes("CK_MB"), "جرمی با بازهٔ U/L سنجیده شد");
});

test("L20 — کودکِ زیرِ ۱۲: «اگر تب دارید/کردید» ⇒ «اگر کودک تب دارد/کرد»؛ شرطِ غیرعلامتی دست نمی‌خورد", async () => {
  const { childVoice } = await import("./neonatal.js");
  const f = find(run([row("WBC", "1.9")], { sex: "F", age: 9 }).p, "leukopenia");
  // P103 (۲۰۲۶-۱۰-۱۳): WBC < 2 در کودکِ زیر ۱۲ ⇒ لحنِ والد («فرزندتان») و تب ⇒ مستقیم اورژانس (تصمیمِ کاربر).
  assert.match(f.action, /فرزندتان را همین امروز به اورژانس ببرید، حتی اگر تب ندارد/);
  assert.ok(!/تب دارید|تب کردید/.test(JSON.stringify([f.action, f.warnings])), JSON.stringify([f.action, f.warnings]));
  assert.equal(childVoice("اگر تب یا درد پهلو دارید، زودتر مراجعه کنید."), "اگر کودک تب یا درد پهلو دارد، زودتر مراجعه کنید.");
  // P172 (درخواستِ کاربر ۲۰۲۶-۱۱-۲۵): پیش‌تر برای نشکستنِ دستورِ زبان دست‌نخورده می‌ماند؛ حالا فاعل پیش از فعلِ خودش می‌آید.
  assert.equal(childVoice("اگر تکرار شد یا علامت دارید، بگویید."), "اگر تکرار شد یا کودک علامت دارد، بگویید.");
  // بزرگسال دست نمی‌خورد
  const adult = find(run([row("WBC", "1.9")], { sex: "F", age: 40 }).p, "leukopenia");
  assert.equal(adult.action, "بدون اتلاف وقت فوراً به اورژانس مراجعه کنید.");
});

test("L21 — یک جملهٔ «تکرارِ CBC»، دقیق‌ترینش؛ بقیهٔ همان action می‌ماند", async () => {
  const { tidyRecommendations } = await import("./prompt.js");
  assert.deepEqual(tidyRecommendations([
    "درخواست تکرار CBC از پزشک", "تکرارِ CBC چند هفته بعد روندِ آن را نشان می‌دهد.", "تکرارِ CBC روندِ آن را نشان می‌دهد.",
  ]), ["تکرارِ CBC چند هفته بعد روندِ آن را نشان می‌دهد."]);
  assert.deepEqual(tidyRecommendations([
    "از پزشک یا آزمایشگاه بخواهید شمارش خون (CBC) روی نمونهٔ تازه تکرار شود.", "درخواست تکرار CBC از پزشک",
  ]), ["از پزشک یا آزمایشگاه بخواهید شمارش خون (CBC) روی نمونهٔ تازه تکرار شود."]);
  assert.deepEqual(tidyRecommendations(["فهرستِ داروها را همراه ببرید. تکرارِ CBC روندِ آن را نشان می‌دهد.", "درخواست تکرار CBC از پزشک"]),
    ["فهرستِ داروها را همراه ببرید. تکرارِ CBC روندِ آن را نشان می‌دهد."]);
  assert.deepEqual(tidyRecommendations(["درخواست تکرار CBC از پزشک"]), ["درخواست تکرار CBC از پزشک"]);
});

test("L22 — Mixedِ کنارِ CBC شناخته و بی‌حکم؛ رنگ/ظاهرِ ادرار در qual، معمولی بی‌صدا", async () => {
  const { mixedLine } = await import("./prompt.js");
  const cbc = run([row("WBC", "6.1"), row("Neut", "60"), row("Lymph", "30"), row("Mixed", "10")]);
  assert.deepEqual(cbc.e.unmapped, []);
  assert.equal(cbc.e.ungraded.MIXED?.reason, "diff_mixed");
  assert.match(mixedLine(cbc.e), /^ردیفِ «Mixed» \(10\) در شمارشِ افتراقیِ گلبول‌های سفید، جمعِ مونوسیت، ائوزینوفیل و بازوفیل است/);
  assert.deepEqual(run([row("Mixed", "10")]).e.unmapped, ["Mixed"], "بی‌CBC همان «تفسیر نشدند»");
  const urine = [row("Color", "Yellow"), row("Appearance", "Turbid"), row("Nitrite", "Negative"), row("Leuko estr", "negative"), row("Sp.Gravity", "1.020"), row("Hb", "13", "g/dL")];
  const u = run(urine);
  assert.ok(!u.e.unmapped.some((n) => /color|appearance/i.test(n)), JSON.stringify(u.e.unmapped));
  assert.equal(u.e.qual["Urine Appearance"], "Turbid");
  // نام بردنِ «Turbid» در ocr_warnings: L22b در api-contract.test.js (وارد کردنِ server.js اینجا اجرا را باز نگه می‌دارد).
});

// ── P93 (۲۰۲۶-۱۰-۰۶، تصمیمِ کاربر): دیابتِ بارداری — IADPSG 2010 (ناشتا ۹۲، ۱ساعته ۱۸۰، ۲ساعته ۱۵۳؛ یکی کافی) ──
const preg = { sex: "F", age: 30, pregnant: true };
const gdm = (rows, pt = preg) => run(rows, pt).p.findings.find((f) => f.pattern === "gestational_diabetes_range");
test("GD1 — نام‌های GTT/OGTTِ دوساعته و یک‌ساعته شناخته می‌شوند؛ GCT و ۳ساعته و ادرار نه", () => {
  for (const n of ["GTT 2h", "OGTT 2 hr", "2-hour glucose", "Glucose 2 hr", "PPBS", "Postprandial glucose", "قند خون ۲ ساعته"]) {
    const { e } = run([row(n, "120", "mg/dL")]);
    assert.deepEqual(e.graded.map((g) => g.test), ["GLU_2H"], n);
  }
  for (const n of ["GTT 1h", "OGTT 1 hr", "Glucose 1h"]) assert.deepEqual(run([row(n, "150", "mg/dL")]).e.noRef, ["GLU_1H"], n);
  // P93-ب (عمداً تغییر کرد): GCT و ۳ساعته حالا کلید دارند (noRef بیرونِ بارداری)؛ قندِ ادرار همچنان نه.
  assert.deepEqual(run([row("GCT", "150", "mg/dL")]).e.noRef, ["GLU_GCT"]);
  assert.deepEqual(run([row("GTT 3h", "150", "mg/dL")]).e.noRef, ["GLU_3H"]);
  assert.deepEqual(run([row("Random Urine Glucose", "150", "mg/dL")]).e.unmapped, ["Random Urine Glucose"]);
});
test("GD2 — بارداری: یک عدد به معیار ⇒ this_week؛ «بعد از غذا»/«Glucose»ِ برهنه ⇒ شرطی؛ همه زیرِ معیار ⇒ routine؛ بی‌«پیش‌دیابت»", () => {
  const ogtt = gdm([row("GTT fasting", "85", "mg/dL"), row("GTT 1h", "190", "mg/dL"), row("GTT 2h", "140", "mg/dL")]);
  assert.equal(ogtt.urgency, "this_week");
  assert.match(ogtt.headline, /در محدودهٔ دیابتِ بارداری است/);
  assert.match(ogtt.must_say, /قند یک‌ساعتهٔ آزمون 190 است؛ به معیارِ ۱۸۰ رسیده است/);
  assert.deepEqual(ogtt.explains, ["GLU_1H"]);
  const pp = gdm([row("2hpp", "160", "mg/dL")]);
  assert.match(pp.headline, /ممکن است/);
  assert.match(pp.must_say, /اگر دو ساعت بعد از غذا گرفته شده، این معیار به آن نمی‌خورد/);
  assert.match(gdm([row("Glucose", "95", "mg/dL")]).headline, /ممکن است/);
  // P93-ب (عمداً تغییر کرد): انجمنِ غددِ ایران — ناشتای ابتدای بارداری از ۱۰۰؛ «FBS 95» بی‌نشانِ OGTT ⇒ شرطی، همان this_week.
  const fbs95 = gdm([row("FBS", "95", "mg/dL")]);
  // P93-ج (عمداً تغییر کرد): پروتکلِ کشوری + انجمنِ غدد هر دو گفته می‌شوند؛ ۱۰۵ دیگر «قطعی» نیست (GD9).
  assert.match(fbs95.headline, /بالاتر از حدِ طبیعی/); assert.equal(fbs95.urgency, "this_week");
  assert.match(fbs95.must_say, /طبقِ راهنمای انجمنِ غددِ ایران به معیارِ ۱۰۰ برای دیابتِ بارداری نرسیده است/);
  assert.match(gdm([row("FBS", "105", "mg/dL")]).headline, /بالاتر از حدِ طبیعی/);
  assert.match(gdm([row("GTT fasting", "95", "mg/dL"), row("GTT 2h", "120", "mg/dL")]).headline, /در محدودهٔ دیابتِ بارداری است/);
  assert.equal(gdm([row("FBS", "90", "mg/dL")]), undefined);
  const neg = gdm([row("GTT fasting", "80", "mg/dL"), row("GTT 1h", "150", "mg/dL"), row("GTT 2h", "120", "mg/dL")]);
  assert.equal(neg.urgency, "routine");
  for (const rows of [[row("2hpp", "160", "mg/dL")], [row("OGTT 2h", "145", "mg/dL"), row("GTT 1h", "150", "mg/dL")], [row("FBS", "110", "mg/dL")]]) {
    const ids = run(rows, preg).p.findings.map((f) => f.pattern);
    assert.ok(!ids.includes("prediabetes_range") && !ids.includes("diabetes_range"), ids.join());
    assert.ok(!ids.includes("unexplained_abnormal"), ids.join());
  }
  assert.match(gdm([row("FBS", "130", "mg/dL")]).headline, /نه فقط دیابتِ بارداری/);
});
test("GD3 — بی‌بارداری همان قبلی؛ ۳ساعته‌ای که نامش شناخته نشد بی‌حکم؛ قندِ ≥ ۲۵۰ زمان را از مالکِ خودش می‌گیرد", () => {
  const notPreg = run([row("OGTT 2h", "160", "mg/dL")], { sex: "F", age: 30 }).p.findings.map((f) => f.pattern);
  assert.deepEqual(notPreg, ["prediabetes_range"]);
  // P93-ب (عمداً تغییر کرد): «GTT 3h» حالا Carpenter-Coustan می‌گیرد (GD5)؛ نامِ ۳ساعتهٔ ناشناخته همان «بی‌حکم» می‌ماند.
  const g100 = gdm([row("GTT fasting", "90", "mg/dL"), row("GTT 1h", "190", "mg/dL"), row("GTT 2h", "160", "mg/dL"), row("Glucose 3 hours after load", "140", "mg/dL")]);
  assert.equal(g100.urgency, "routine");
  assert.match(g100.must_say, /آزمونِ ۱۰۰ گرمی/);
  assert.doesNotMatch(g100.must_say, /به معیارِ/);
  assert.match(gdm([row("FBS", "300", "mg/dL")]).action, /یافتهٔ «قندِ بسیار بالا»/);
});

// ── بندِ ۴، بخشِ فنی (۲۰۲۶-۱۰-۰۶، بی‌تصمیمِ بالینی؛ هر چهار روی کدِ پیش از رفع قرمز) ──
test("L23 — [17] «R.B.C = 4..81» (نقطهٔ دوتایی) بی‌صدا در qual نمی‌ماند ⇒ «تفسیر نشدند»", () => {
  const { e } = run([row("R.B.C", "4..81"), row("Hb", "16.1", "g/dL"), row("Hct", "45.7")], { sex: "M", age: 43 });
  assert.deepEqual(e.unmapped, ["R.B.C"]);
  assert.equal(e.qual["R.B.C"], undefined);
  assert.deepEqual(run([row("RBC", "4.81")], { sex: "M", age: 43 }).e.graded.map((g) => g.test), ["RBC"], "عددِ سالم دست نخورد");
});

test("L24 — [57] وزنِ مخصوصِ «1.0» (کمتر از سه رقمِ اعشار، دو دسته) «خیلی رقیق» نمی‌شود؛ «1.02» و «1.030» همان", async () => {
  const { sgValue } = await import("./patterns_utils.js");
  for (const v of ["1.0", "1", "1.03"]) assert.equal(sgValue(v), null, v);
  assert.equal(sgValue("1.02"), 1.02); assert.equal(sgValue("1.030"), 1.03); assert.equal(sgValue("1030"), 1.03); assert.equal(sgValue("1.000"), 1);
  const { e, p } = run([row("Sp.Gravity", "1.0"), row("Nitrite", "Negative"), row("Leuko estr", "negative")], { sex: "F", age: 7 });
  assert.deepEqual(e.unmapped, ["Sp.Gravity"]);
  assert.ok(!p.findings.some((f) => f.rule_id === "urine_specific_gravity"), "«ادرارِ رقیق» از عددِ بریده");
});

test("L25 — crp_pos_esr_normal: فوریتِ this_week و جملهٔ «این هفته» یکی‌اند (N20)", () => {
  const f = find(run([row("CRP", "Positive"), row("ESR", "10")], { sex: "F", age: 40 }).p, "crp_pos_esr_normal");
  assert.equal(f.urgency, "this_week");
  assert.match(f.action, /این هفته/);
});

test("L26 — PLT ۵۰–۱۰۰: یک یافته، با عدد؛ «ایزوله» فقط بی‌RBC/HCTِ پایین؛ «خفیف» فقط در سطحِ خفیف (N20، N5، N21)", () => {
  const ids = (rows) => run(rows, { sex: "F", age: 40 }).p.findings.map((f) => f.rule_id).filter((i) => /thrombocytopenia/.test(i));
  const base = [row("Hb", "13", "g/dL"), row("WBC", "6")];
  for (const v of ["60", "70", "100"]) assert.deepEqual(ids([row("PLT", v), ...base]), ["isolated_thrombocytopenia"], v);
  const p100 = find(run([row("PLT", "100"), ...base]).p, "isolated_thrombocytopenia");
  assert.doesNotMatch(p100.must_say, /زیر ۱۰۰ هزار/); assert.match(p100.must_say, /پلاکت شما 100 است/);
  assert.ok(p100.warnings.some((w) => /EDTA/.test(w)) && p100.warnings.some((w) => /کبودی/.test(w)), "محتوای thrombocytopenia گم شد");
  const red = find(run([row("PLT", "70"), ...base, row("RBC", "3.5"), row("HCT", "33")]).p, "isolated_thrombocytopenia");
  assert.doesNotMatch(red.headline + red.must_say, /ایزوله|سایر رده‌های خونی طبیعی/);
  assert.match(red.must_say, /هماتوکریت \(33\)/);
  // با Hbِ پایین مالک همان thrombocytopenia است، و ۷۰ «خفیف» نیست؛ ۱۳۰ هنوز خفیف است.
  const anem = find(run([row("PLT", "70"), row("Hb", "9", "g/dL"), row("WBC", "6")]).p, "thrombocytopenia");
  assert.doesNotMatch(anem.must_say, /کاهش خفیف/);
  assert.match(find(run([row("PLT", "130")]).p, "thrombocytopenia").must_say, /کاهش خفیف/);
});

// ── P93-ب (۲۰۲۶-۱۰-۰۶): راهنمای انجمنِ غددِ ایران ۲۰۲۱ (IES_GDM_2021) — دومرحله‌ای، ۱۰۰ گرمی، و عددهای بی‌معیار در بارداری ──
test("GD4 — چالشِ ۵۰ گرمی: < ۱۴۰ منفی (routine)، ۱۴۰–۱۹۹ مثبت ⇒ آزمونِ ۱۰۰ گرمی (this_week)، ≥ ۲۰۰ دیابتِ بارداری؛ بیرونِ بارداری بی‌حکم", () => {
  const neg = gdm([row("GCT", "120", "mg/dL")]);
  assert.equal(neg.urgency, "routine"); assert.match(neg.must_say, /غربالگریِ منفی/);
  for (const v of ["140", "199"]) {
    const pos = gdm([row("Glucose Challenge Test", v, "mg/dL")]);
    assert.equal(pos.urgency, "this_week", v); assert.match(pos.headline, /آزمونِ تکمیلی لازم است/, v);
    assert.match(pos.must_say, /به‌تنهایی دیابتِ بارداری را تشخیص نمی‌دهد/, v); assert.deepEqual(pos.suggest, ["تست تحمل قند ۱۰۰ گرمی"]);
  }
  assert.match(gdm([row("GCT", "210", "mg/dL")]).headline, /در محدودهٔ دیابتِ بارداری است/);
  const np = run([row("GCT", "150", "mg/dL")], { sex: "F", age: 30 });
  assert.deepEqual(np.p.findings.map((f) => f.pattern), []); assert.deepEqual(np.e.noRef, ["GLU_GCT"]);
});
test("GD5 — آزمونِ ۱۰۰ گرمی (Carpenter-Coustan ۹۵/۱۸۰/۱۵۵/۱۴۰): دو عدد قطعی، یک عدد شرطی، صفر منفی؛ بی‌«تفسیر نشدند»", () => {
  const r = (a, b, c, d) => [row("GTT fasting", a, "mg/dL"), row("GTT 1h", b, "mg/dL"), row("GTT 2h", c, "mg/dL"), row("GTT 3h", d, "mg/dL")];
  const two = gdm(r("90", "190", "160", "130"));
  assert.match(two.headline, /در محدودهٔ دیابتِ بارداری است/); assert.equal(two.urgency, "this_week");
  assert.match(two.must_say, /قند سه‌ساعتهٔ آزمون 130 است؛ به معیارِ ۱۴۰ نرسیده است/);
  assert.deepEqual(two.explains, ["GLU_1H", "GLU_3H"]);
  const one = gdm(r("90", "190", "150", "130"));
  // P93-ج (عمداً تغییر کرد): یک عدد ⇒ «تأیید نشده، پیگیری لازم»، نه «ممکن است»؛ فوریت همان (GD8).
  assert.match(one.headline, /تأیید نشده/); assert.equal(one.urgency, "this_week"); assert.match(one.must_say, /دست‌کم دو عدد/);
  const zero = gdm(r("80", "150", "130", "110"));
  assert.equal(zero.urgency, "routine"); assert.match(zero.headline, /نیست/);
  const ids = run(r("90", "190", "160", "130"), preg).p.findings.map((f) => f.pattern);
  assert.ok(!ids.some((i) => /prediabetes|diabetes_range$|unexplained/.test(i) && i !== "gestational_diabetes_range"), ids.join());
});
test("GD6 — در بارداری «پیش‌دیابت» نه: ۲ساعتهٔ بعد از غذا ۱۴۰–۱۵۲ و HbA1c ۵٫۷–۶٫۴ ⇒ «معیارِ تشخیص نیست» (routine)؛ قندِ تصادفیِ ≥ ۲۰۰ مالکِ خودش", () => {
  for (const rows of [[row("2hpp", "145", "mg/dL")], [row("HbA1c", "5.9", "%")]]) {
    const ids = run(rows, preg).p.findings.map((f) => f.pattern);
    assert.deepEqual(ids, ["gestational_diabetes_range"], JSON.stringify(rows));
    const g = gdm(rows);
    assert.equal(g.urgency, "routine"); assert.match(g.headline, /معیارِ تشخیصِ دیابتِ بارداری نیست/);
  }
  assert.match(gdm([row("HbA1c", "5.9", "%")]).must_say, /HbA1c برای تشخیصِ دیابتِ بارداری به کار نمی‌رود/);
  assert.equal(gdm([row("2hpp", "130", "mg/dL")]), undefined, "زیرِ ۱۴۰ بی‌یافته، مثلِ قبل");
  assert.deepEqual(run([row("2hpp", "145", "mg/dL")], { sex: "F", age: 30 }).p.findings.map((f) => f.pattern), ["prediabetes_range"], "بیرونِ بارداری دست نخورد");
  assert.ok(run([row("HbA1c", "5.9", "%"), row("Random Glucose", "220", "mg/dL")], preg).p.findings.some((f) => f.pattern === "diabetes_range"));
});
test("GD7 — N3: «GTT 1h 10.5 mmol/L» (= ۱۸۹) به معیار رسیده؛ بی‌واحد ⇒ سنجیده نمی‌شود و «منفی» هم گفته نمی‌شود", () => {
  const mm = gdm([row("GTT 1h", "10.5", "mmol/L")]);
  assert.match(mm.must_say, /10\.5 mmol\/L \(برابرِ 189 mg\/dL\) است؛ به معیارِ ۱۸۰ رسیده است/); assert.equal(mm.urgency, "this_week");
  const ul = gdm([row("GTT fasting", "85", "mg/dL"), row("GTT 1h", "10.5")]);
  // P93-ج (عمداً تغییر کرد، تصمیمِ کاربر): this_week فقط اگر هر خوانشِ ممکن به معیار برسد (GD10).
  assert.equal(ul.urgency, "routine"); assert.match(ul.must_say, /اگر mmol\/L باشد \(برابرِ 189 mg\/dL\) به معیارِ ۱۸۰ رسیده است/);
  assert.doesNotMatch(ul.headline, /نیست$/);
});
test("GD8 — P93-ج: یک عددِ آزمونِ ۱۰۰ گرمی ⇒ «تأیید نشده، پیگیری لازم»، بی‌«قابلِ مدیریت»؛ فوریت this_week؛ ۷۵ گرمیِ شرطی دست نخورد", () => {
  const r = (a, b, c, d) => [row("GTT fasting", a, "mg/dL"), row("GTT 1h", b, "mg/dL"), row("GTT 2h", c, "mg/dL"), row("GTT 3h", d, "mg/dL")];
  const one = gdm(r("90", "190", "150", "130"));
  assert.equal(one.headline, "دیابتِ بارداری با این آزمون تأیید نشده، ولی پیگیری لازم است");
  assert.doesNotMatch(one.must_say, /قابلِ مدیریت/);
  assert.equal(one.urgency, "this_week");
  const two = gdm(r("90", "190", "160", "130"));
  assert.match(two.must_say, /قابلِ مدیریت/, "دو عدد (قطعی) جمله را نگه می‌دارد");
  const pp = gdm([row("2hpp", "160", "mg/dL")]);
  assert.match(pp.headline, /ممکن است/); assert.match(pp.must_say, /قابلِ مدیریت/);
});
test("GD9 — P93-ج: ناشتای ۹۳–۱۲۵ِ بی‌نشانِ OGTT ⇒ پروتکلِ کشوری («پره‌دیابتیک»، تکرار در ۲ هفته) و انجمنِ غدد هر دو؛ قطعی نه؛ this_week", () => {
  for (const [v, ies] of [["95", /به معیارِ ۱۰۰ برای دیابتِ بارداری نرسیده است/], ["105", /طبقِ راهنمای انجمنِ غددِ ایران در محدودهٔ دیابتِ بارداری است/], ["125", /در محدودهٔ دیابتِ بارداری است/]]) {
    const g = gdm([row("FBS", v, "mg/dL")]);
    assert.equal(g.urgency, "this_week", v);
    assert.equal(g.headline, "قندِ ناشتای شما در بارداری بالاتر از حدِ طبیعی است و پیگیری لازم است", v);
    assert.match(g.must_say, /طبقِ پروتکلِ کشوریِ وزارتِ بهداشت در محدودهٔ «پره‌دیابتیک» است و دو هفته بعد/, v);
    assert.match(g.must_say, ies, v);
    assert.doesNotMatch(g.must_say, /قابلِ مدیریت/, v);
    assert.ok(g.sources.includes("IR_MOH_GDM"), v);
    assert.deepEqual(g.suggest, ["تکرار قند ناشتا"], v);
  }
  const g92 = gdm([row("FBS", "92", "mg/dL")]);
  assert.match(g92.must_say, /هنوز در محدودهٔ طبیعی است/);
  assert.match(gdm([row("FBS", "126", "mg/dL")]).headline, /نه فقط دیابتِ بارداری/, "دیابتِ آشکار دست نخورد");
  // ناشتای آزمونِ ۷۵ گرمی همان قطعی (IADPSG)
  assert.match(gdm([row("GTT fasting", "95", "mg/dL"), row("GTT 2h", "120", "mg/dL")]).headline, /در محدودهٔ دیابتِ بارداری است/);
});
test("GD10 — P93-ج: عددِ بی‌واحدِ آزمونِ قندِ بارداری ⇒ this_week فقط اگر هر خوانشِ ممکن (SURVIVAL_LIMITS) به معیار برسد؛ وگرنه routine + تأییدِ واحد", () => {
  const one = (rows) => gdm(rows);
  const mixed = one([row("GCT", "9")]);   // 9 mg/dL یا 162 mg/dL
  assert.equal(mixed.urgency, "routine"); assert.match(mixed.action, /واحدِ عدد را از آزمایشگاه بپرسید/);
  assert.match(mixed.must_say, /اگر mg\/dL باشد به معیارِ ۱۴۰ نرسیده است، و اگر mmol\/L باشد \(برابرِ 162 mg\/dL\) به معیارِ ۱۴۰ رسیده است/);
  const high = one([row("GTT fasting", "85", "mg/dL"), row("GTT 1h", "190")]);   // 190 mmol/L ناممکن ⇒ فقط mg/dL
  assert.equal(high.urgency, "this_week"); assert.match(high.must_say, /با هر واحدِ ممکن به معیارِ ۱۸۰ رسیده است/);
  const low = one([row("GCT", "6")]);   // 6 یا 108 — هر دو زیرِ ۱۴۰
  assert.equal(low.urgency, "routine"); assert.match(low.must_say, /با هر واحدِ ممکن به معیارِ ۱۴۰ نرسیده است/);
  assert.doesNotMatch(low.must_say, /نمی‌توان گفت این آزمون منفی است/);
  // ۱۰۰ گرمی با ۳ساعتهٔ بی‌واحد (۸ یا ۱۴۴) ⇒ همان قاعده
  const g100 = one([row("GTT fasting", "80", "mg/dL"), row("GTT 1h", "150", "mg/dL"), row("GTT 2h", "130", "mg/dL"), row("GTT 3h", "8")]);
  assert.equal(g100.urgency, "routine");
});
test("GD11 — سنِ بارداری: فقط از ورودیِ کاربر، فقط برای زنِ باردار، ۱–۴۲؛ جملهٔ هفته در یافتهٔ قند؛ فوریت دست نخورد", () => {
  const pt = (gestWeeks, extra = {}) => ({ ...preg, gestWeeks, ...extra });
  assert.equal(run([row("FBS", "95", "mg/dL")], pt(12)).e.gestWeeks, 12);
  assert.equal(run([row("FBS", "95", "mg/dL")], pt("۱۲")).e.gestWeeks, 12, "رقمِ فارسی");
  for (const bad of [0, 43, "12.5", "abc", null]) assert.equal(run([row("FBS", "95", "mg/dL")], pt(bad)).e.gestWeeks, undefined, String(bad));
  assert.equal(run([row("FBS", "95", "mg/dL")], { sex: "F", age: 30, gestWeeks: 12 }).e.gestWeeks, undefined, "بی‌بارداری");
  assert.equal(run([row("FBS", "95", "mg/dL")], { sex: "M", age: 30, pregnant: true, gestWeeks: 12 }).e.gestWeeks, undefined, "مرد");
  const g = (w, rows = [row("FBS", "105", "mg/dL")]) => run(rows, pt(w)).p.findings.find((f) => f.pattern === "gestational_diabetes_range");
  const early = g(12);
  assert.match(early.must_say, /شما در هفتهٔ ۱۲ بارداری هستید؛ آزمونِ تحملِ قندِ ۷۵ گرمی طبقِ پروتکلِ کشوری در هفتهٔ ۲۴ تا ۲۸ انجام می‌شود\./);
  assert.equal(early.urgency, g(null).urgency);
  assert.match(g(26).must_say, /این همان بازهٔ هفتهٔ ۲۴ تا ۲۸/);
  assert.match(g(32).must_say, /گذشته است/);
  assert.doesNotMatch(g(null).must_say, /شما در هفتهٔ/, "بی‌هفته همان متنِ قبلی");
  const nd = g(20, [row("2hpp", "145", "mg/dL")]);
  assert.equal(nd.urgency, "routine"); assert.match(nd.must_say, /شما در هفتهٔ ۲۰ بارداری هستید/);
  assert.doesNotMatch(nd.must_say, /اگر هنوز انجام نشده/);
});
