// P150 (۲۰۲۶-۱۱-۱۶): برگهٔ «مرد ۴۷ ساله، قند ۴۸۵، کتون ۳+، TG ۱۱۵۰، آمیلاز ۱۴۵»، با نام‌های چاپ‌شدهٔ همان جاب (extracted_tests).
//   زیرِ blockerِ DKA، lipid_profile و pancreas_pattern هر دو حذف می‌شدند و TG ۱۱۵۰ «توضیحِ آماده نداریم» می‌گرفت (N59).
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";

const T = (name, value, reference) => ({ name, value, ...(reference ? { reference } : {}) });
const M47 = { age: 47, sex: "M" };
const SHEET = (tg = "1150 mg/dL") => [
  T("FBS", "485 mg/dL", "70 - 100"), T("HbA1c", "11.8 %", "4.0 - 5.6"), T("Sodium (Na)", "124 mmol/L", "135 - 145"),
  T("Potassium (K)", "5.9 mmol/L", "3.5 - 5.1"), T("Creatinine", "1.6 mg/dL", "0.7 - 1.3"), T("Triglycerides", tg, "< 150"),
  T("Amylase", "145 U/L", "28 - 100"), T("Lipase", "42 U/L", "13 - 60"),
  T("Glucose (Urine)", "4+", "Negative"), T("Ketone (Urine)", "3+", "Negative"),
];
const run = (tests) => { const e = runEngine({ tests, patient: M47 }); return { e, p: runPatterns(e) }; };
const shown = (p) => p.findings.map((f) => f.rule_id);

test("P150-1: زیرِ blockerِ DKA، TG ≥ ۵۰۰ و آمیلازِ بالا کامل می‌مانند و به هم وصل‌اند؛ TG بی‌صاحب نیست", () => {
  const { p } = run(SHEET());
  assert.ok(shown(p).includes("dka_pattern"));
  assert.ok(shown(p).includes("lipid_profile"), shown(p).join());
  assert.ok(shown(p).includes("pancreas_pattern"), shown(p).join());
  assert.ok(!p.suppressed_ids.includes("lipid_profile") && !p.suppressed_ids.includes("pancreas_pattern"), p.suppressed_ids.join());
  const lip = p.findings.find((f) => f.rule_id === "lipid_profile").must_say;
  const pan = p.findings.find((f) => f.rule_id === "pancreas_pattern").must_say;
  for (const s of [lip, pan]) { assert.match(s, /1150/); assert.match(s, /آمیلاز 145/); assert.match(s, /لیپازِ طبیعی/); }
  assert.equal(p.findings[0].rule_id, "dka_pattern", "فوریت و ترتیبِ اورژانس دست‌نخورده");
});

test("P150-2: TG زیرِ ۵۰۰ یا بدونِ آنزیمِ بالا، جمله نمی‌آید و رفتارِ قبلی می‌ماند", () => {
  const low = run(SHEET("450 mg/dL")).p;
  assert.ok(low.suppressed_ids.includes("lipid_profile"), "TG 450 هنوز زیرِ blocker پنهان است: " + low.suppressed_ids.join());
  const noAmy = run(SHEET().filter((t) => !/Amylase/.test(t.name))).p;
  const lip = noAmy.findings.find((f) => f.rule_id === "lipid_profile")?.must_say ?? "";
  assert.doesNotMatch(lip, /هم‌زمان بالاست/);
});

// P151 (ایرادِ ۲ همان برگه): پتاسیمِ ۵٫۹ کنارِ DKA «شاید همولیز» و «۲۴ تا ۴۸ ساعت» می‌گرفت، زیرِ «همین حالا اورژانس».
import { buildEngineRecommendations } from "./prompt.js";
test("P151-1: پتاسیمِ بالای غیربحرانی کنارِ DKA همولیز را ادعا نمی‌کند و زمانِ ۲۴–۴۸ ساعت نمی‌دهد", () => {
  const { e, p } = run(SHEET());
  const k = p.findings.find((f) => f.rule_id === "potassium_critical");
  const txt = [k.must_say, k.brief, ...(k.warnings ?? [])].join(" ");
  assert.match(k.must_say, /کاذب فرض نکنید/);
  assert.doesNotMatch(txt, /همولیز/);
  const recs = buildEngineRecommendations(p, e).join(" | ");
  assert.doesNotMatch(recs, /همولیز|۲۴ تا ۴۸/);
  assert.match(recs, /همین حالا به اورژانس/);
});
test("P151-2: همان پتاسیم بی‌DKA رفتارِ قبلی (همولیز + ۲۴–۴۸ ساعت) را می‌گیرد", () => {
  const { e, p } = run([T("Potassium (K)", "5.9 mmol/L", "3.5 - 5.1")]);
  const recs = buildEngineRecommendations(p, e).join(" | ");
  assert.match(recs, /همولیز/);
  assert.match(recs, /۲۴ تا ۴۸/);
});

// P152 (ایرادِ ۳ همان برگه): summary برگهٔ اورژانسی «برخی مقادیر خارج از محدوده‌اند…» بود و از اورژانس چیزی نمی‌گفت.
import { engineSummary } from "./prompt.js";
test("P152-1: خلاصهٔ برگهٔ اورژانسی از موتور می‌آید و دستورِ اورژانس را می‌گوید", () => {
  const { e, p } = run(SHEET());
  const s = engineSummary(e, p);
  assert.match(s, /کتواسیدوز دیابتی/);
  assert.match(s, /همین حالا به اورژانس/);
  assert.doesNotMatch(s, /برخی مقادیر|توضیح داده نشدند/);
});
test("P152-2: برگهٔ this_week خلاصهٔ مدل را نگه می‌دارد (null)؛ از P198-۲ برگهٔ soon هم خلاصهٔ موتور دارد", () => {
  const soon = run([T("Potassium (K)", "5.9 mmol/L", "3.5 - 5.1")]);
  assert.equal(soon.p.overall_urgency, "soon");
  assert.match(engineSummary(soon.e, soon.p), /پتاسیم خون شما بالاست.*۲۴ تا ۴۸ ساعت/);
  const week = run([T("Hemoglobin", "9.5 g/dL", "13.5 - 17.5")]);
  assert.equal(week.p.overall_urgency, "this_week");
  assert.equal(engineSummary(week.e, week.p), null);
});

// P153 (ایرادِ ۴): کتونِ ادرار کنارِ قندِ ۴۸۵ «روزه‌داری، رژیم، استفراغ» و «اگر دیابت دارید» می‌گرفت (در بندِ «موارد دیگرِ این برگه»).
//   خودِ قاعده مستقیم ساخته می‌شود، چون زیرِ DKA فقط گاهی به‌صورتِ یافتهٔ تکمیلی دیده می‌شود.
import { RULES } from "./patterns.js";
test("P153-1: کتونِ ادرار + قندِ خونِ ≥ ۲۵۰ علتِ بی‌خطر نمی‌گوید؛ بی‌قندِ بالا متنِ قبلی می‌ماند", () => {
  const rule = RULES.find((r) => r.id === "ketonuria_pattern");
  const hi = runEngine({ tests: SHEET(), patient: M47 });
  assert.ok(rule.match(hi));
  const a = rule.build(hi);
  assert.match(a.must_say, /این ترکیب را روزه‌داری یا رژیم توضیح نمی‌دهد/);
  assert.doesNotMatch(a.must_say + a.headline + a.action, /روزه‌داری، گرسنگی|اگر دیابت دارید|استفراغ/);
  assert.ok(a.headline.includes("+۳"), a.headline);
  const lo = runEngine({ tests: [T("Ketone (Urine)", "3+", "Negative"), T("FBS", "110 mg/dL", "70 - 100")], patient: M47 });
  assert.match(rule.build(lo).must_say, /روزه‌داری، گرسنگی/);
});

// P150 باقیمانده (کشفِ حینِ P153): hiddenِ تورِ «توضیح داده نشدند» به keep_under_blocker توجه نمی‌کرد؛ TG با وجودِ متنِ کاملش هنوز «بی‌توضیح» خوانده می‌شد.
import { buildEngineFallbackResult as _fb } from "./prompt.js";
test("P150-3: TG ≥ ۵۰۰ زیرِ DKA در «توضیحِ آماده نداریم» نمی‌آید", () => {
  const { e, p } = run(SHEET());
  assert.ok(!p.findings.some((f) => f.rule_id === "unexplained_abnormal" && /1150/.test(f.must_say)), "TG هنوز بی‌توضیح");
  assert.doesNotMatch(_fb(e, p).interpretation, /توضیحِ آمادهٔ اختصاصی نداریم/);
});

// P154 (ایرادِ ۵): کراتینین ۱.۶ و گلبول سفید ۱۷.۴ کنارِ DKA فقط عدد بودند؛ حالا DKA مالکِ توضیحشان است.
test("P154-1: کراتینین و WBC بالا کنارِ DKA در متنِ DKA با عدد و علتِ محتمل می‌آیند؛ بی‌آن‌ها جمله نمی‌آید", () => {
  const withAll = SHEET().concat([T("WBC", "17.4 10^3/uL", "4.5 - 11")]);
  const d = run(withAll).p.findings.find((f) => f.rule_id === "dka_pattern").must_say;
  assert.match(d, /کم‌آبیِ بدن.*کراتینین 1\.6/);
  assert.match(d, /گلبول سفید 17\.4/);
  assert.match(d, /عفونت یکی از محرک‌های رایجِ کتواسیدوز/);
  const plain = run([T("FBS", "485 mg/dL", "70 - 100"), T("Ketone (Urine)", "3+", "Negative")]).p.findings.find((f) => f.rule_id === "dka_pattern").must_say;
  assert.doesNotMatch(plain, /کم‌آبی|کراتینین|گلبول سفید/);
});

// P157 (جاب 8dae657f): نوتروفیلِ مطلقِ ۱۳۷۷۶ کنارِ DKA به «توضیح داده نشدند» می‌رفت — leukocytosis زیرِ blocker پنهان بود و متنِ DKA نوتروفیل را نمی‌نامید.
test("P157-1: نوتروفیلِ مطلقِ بالا کنارِ DKA در متنِ DKA می‌آید و «توضیح داده نشدند» نمی‌شود", () => {
  const rows = [T("F.B.S (Blood Sugar)", "485 mg/dL", "70 - 100"), T("W.B.C", "16.8 10^3/uL", "4.0 - 11.0"), T("Neutrophil %", "82.0 %", "45 - 75"),
    T("Glucose (Urine)", "4+", "Negative"), T("Ketone (Urine)", "3+", "Negative")];
  const { e, p } = run(rows);
  assert.ok(e.graded.some((g) => g.test === "NEUT_ABS" && g.abnormal));
  // P163: برگه درصد چاپ کرده؛ همان درصد نقل می‌شود، نه عددِ ساخته‌شدهٔ ۱۳۷۷۶ (N5، absQuoteFa).
  const dkaText = p.findings.find((f) => f.rule_id === "dka_pattern").must_say;
  assert.match(dkaText, /نوتروفیل مطلق شما ٪82/);
  assert.doesNotMatch(dkaText, /13776/);
  assert.ok(!p.findings.some((f) => f.rule_id === "unexplained_abnormal"), "نوتروفیل هنوز بی‌توضیح");
});

// P158 (بازبینِ P150–P157، یافتهٔ ۱ و ۲ و ۴): متنِ پتاسیمِ DKA فقط به dkaOwns بسته بود و به HHS/K بحرانی نمی‌رسید؛ شمارِ «هر دو عدد» با سه جمله غلط بود.
test("P158-1: پتاسیمِ بالا کنارِ HHS (بی‌کتون) و کنارِ DKA با K ۶٫۲ همولیز/۲۴–۴۸ نمی‌گیرد؛ متنِ HHS «کتواسیدوز» نمی‌گوید", () => {
  const hhs = run([T("FBS", "720 mg/dL", "70 - 100"), T("Potassium (K)", "5.9 mmol/L", "3.5 - 5.1")]);
  const k = hhs.p.findings.find((f) => f.rule_id === "potassium_critical");
  assert.ok(k, shown(hhs.p).join());
  assert.match(k.must_say, /کاذب فرض نکنید/);
  assert.doesNotMatch(k.must_say + k.brief, /کتواسیدوز|همولیز/);
  assert.doesNotMatch(buildEngineRecommendations(hhs.p, hhs.e).join(" | "), /همولیز|۲۴ تا ۴۸/);
  const dka = run(SHEET().map((t) => (/Potassium/.test(t.name) ? T("Potassium (K)", "6.2 mmol/L", "3.5 - 5.1") : t)));
  const k2 = dka.p.findings.find((f) => f.rule_id === "potassium_critical");
  assert.match(k2.must_say, /کاذب فرض نکنید/);
  assert.doesNotMatch(k2.must_say + k2.brief, /همولیز/);
});
test("P158-2: شمارِ جملهٔ همراهِ DKA — یک عدد «این عدد»، دو «هر دو عدد»، سه «این اعداد»", () => {
  const base = [T("FBS", "485 mg/dL", "70 - 100"), T("Ketone (Urine)", "3+", "Negative")];
  const d = (extra) => run(base.concat(extra)).p.findings.find((f) => f.rule_id === "dka_pattern").must_say;
  assert.match(d([T("Creatinine", "1.6 mg/dL", "0.7 - 1.3")]), /این عدد را بعد از درمان/);
  assert.match(d([T("Creatinine", "1.6 mg/dL", "0.7 - 1.3"), T("WBC", "17.4 10^3/uL", "4.5 - 11")]), /هر دو عدد را/);
  assert.match(d([T("Creatinine", "1.6 mg/dL", "0.7 - 1.3"), T("WBC", "17.4 10^3/uL", "4.5 - 11"), T("Neutrophil %", "82.0 %", "45 - 75")]), /این اعداد را/);
});

// P159 (بازبین #۳ و #۵): برچسبِ نمای تخصصیِ K زیرِ اورژانسِ قند، خلاصهٔ DKA با نام، و نرم‌کردنِ جمله‌های بالینی.
import { buildExpertView } from "./expert.js";
test("P159-1: نمای تخصصی برچسبِ «۲۴–۴۸» را برای K کنارِ DKA نشان نمی‌دهد", () => {
  const { e, p } = run(SHEET());
  const v = buildExpertView(e, p, null);
  const k = v.findings.find((f) => /پتاسیم/.test(f.label));
  assert.equal(k.urgency, "emergency");
  assert.doesNotMatch(String(k.urgency_fa), /۲۴|۴۸/);
  const alone = run([T("Potassium (K)", "5.9 mmol/L", "3.5 - 5.1")]);
  assert.equal(buildExpertView(alone.e, alone.p, null).findings.find((f) => /پتاسیم/.test(f.label)).urgency, "soon", "بی‌قندِ بالا دست‌نخورده");
});
test("P159-2: خلاصهٔ DKA نامِ کتواسیدوز را می‌آورد؛ متنِ بالینی نرم‌شده", () => {
  const { e, p } = run(SHEET());
  assert.match(engineSummary(e, p), /قند خون بسیار بالا همراه با کتون؛ این ترکیب می‌تواند کتواسیدوز دیابتی باشد/);
  const dka = p.findings.find((f) => f.rule_id === "dka_pattern").must_say;
  assert.match(dka, /اگر بعد از رفع کم‌آبی بالا ماند/);
  const k = p.findings.find((f) => f.rule_id === "potassium_critical").must_say;
  assert.doesNotMatch(k, /ذخیرهٔ کلِ بدن/);
  assert.match(p.findings.find((f) => f.rule_id === "lipid_profile").must_say, /کنارش نمی‌گذارد/);   // آیتم ۱ بازبین: متنِ فعلی می‌ماند
});
