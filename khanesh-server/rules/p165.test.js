// P165 (specs/027، Tietz فصل‌های ۴۰–۴۱ هیپوفیز و قشرِ آدرنال — فقط شکاف‌ها). هر تست جز قفل‌های صریح روی HEAD 031437c قرمز بود (N10).
//   US1: ۱۷-OHPِ نوزاد/کودک دیگر «انتظارِ طبیعیِ همین سن» نمی‌گیرد؛ جملهٔ آرامش‌بخشِ پیش از بلوغ فقط برای ردیفِ پایین‌تر از بازهٔ چاپی
//   US2: آلدوسترون / رنین / نسبتِ ARR
//   US3: هورمونِ رشد و IGF-1
//   US4: تعادلِ آب — دیابتِ بی‌مزه / SIADH / دفعِ اسمزیِ قند
//   US5: DHEA-Sِ خیلی بالا در مرد یا جنسِ نامعلوم
//   US6: ACTH کنارِ یک غربالگریِ مثبتِ کوشینگ
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { buildEngineRecommendations } from "./prompt.js";

const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const F = { age: 40, sex: "F" }, M = { age: 50, sex: "M" };
const NB = (days, sex = "M") => ({ age: days / 365, sex });
const run = (tests, patient = F) => { const e = runEngine({ tests, patient }); return { e, out: runPatterns(e) }; };
const find = (out, id) => out.findings.find((f) => f.pattern === id);
const allText = (out) => out.findings.map((f) => `${f.headline ?? ""} ${f.must_say ?? ""} ${f.brief ?? ""}`).join(" ");
const REASSURE = "انتظارِ طبیعیِ همین سن";
const PREPUB = "هنوز بلوغ شروع نشده";
const OHP = (v) => r("17-OH Progesterone", v, "ng/mL");

// ═══ US1 — ۱۷-OHPِ نوزاد و جملهٔ آرامش‌بخشِ پیش از بلوغ ═══
test("P165-N1a: نوزادِ ۴ روزه، ۱۷-OHP 80 ⇒ ohp17_child_context، soon، مرکزِ غربالگری؛ هیچ «انتظارِ طبیعیِ همین سن»", () => {
  const { out } = run([OHP(80)], NB(4));
  const f = find(out, "ohp17_child_context");
  assert.ok(f, "مالکِ ۱۷-OHPِ نوزاد نیامد");
  assert.equal(f.urgency, "soon");
  assert.match(f.must_say, /مرکزِ غربالگری/);
  assert.match(f.must_say, /80/);
  assert.ok(!allText(out).includes(REASSURE), "آرامش‌بخشی برای غربالگریِ CAH");
  const ctx = find(out, "reproductive_hormone_context");
  assert.ok(!ctx || !/پروژسترون/.test(ctx.must_say), "۱۷-OHP هنوز در خطِ هورمون‌های بلوغ است");
  assert.notEqual(out.overall_urgency, "emergency", "عددِ تنها اورژانس نمی‌سازد (N26)");
});

test("P165-N1b: سنِ صحیحِ ۰ ⇒ متنِ نوزاد شرطی («اگر این نمونه در روزهای اولِ تولد گرفته شده»)", () => {
  const f = find(run([OHP(80)], { age: 0, sex: "M" }).out, "ohp17_child_context");
  assert.ok(f);
  assert.match(f.must_say, /^اگر این نمونه در روزهای اولِ تولد گرفته شده/);
  // کسریِ زیرِ ۲۸ روز شرطی نیست
  assert.doesNotMatch(find(run([OHP(80)], NB(4)).out, "ohp17_child_context").must_say, /^اگر این نمونه/);
});

test("P165-N1c: مرزِ نوزادی ۲۷/۲۸/۲۹ روز ⇒ نوزاد / کودک / کودک", () => {
  const at = (d) => find(run([OHP(80)], NB(d)).out, "ohp17_child_context");
  assert.equal(at(27).urgency, "soon");
  assert.match(at(27).must_say, /مرکزِ غربالگری/);
  for (const d of [28, 29]) {
    const f = at(d);
    assert.equal(f.urgency, "routine", `روزِ ${d}`);
    assert.match(f.must_say, /غدهٔ فوق‌کلیه/);
    assert.doesNotMatch(f.must_say, /مرکزِ غربالگری/);
  }
});

test("P165-N1d: نوزاد ۱۷-OHP + تستوسترون ⇒ خطِ تستوسترون همان است که تستوسترونِ تنها می‌گیرد", () => {
  const both = find(run([OHP(80), r("Testosterone", 50, "ng/dL")], NB(4)).out, "reproductive_hormone_context");
  const alone = find(run([r("Testosterone", 50, "ng/dL")], NB(4)).out, "reproductive_hormone_context");
  assert.ok(both && alone);
  assert.equal(both.must_say, alone.must_say);
});

test("P165-N1e/f: کودکِ ۷ ساله DHEA-S 1200 و پسرِ ۵ ساله تستوسترون 300 ⇒ هیچ جملهٔ آرامش‌بخشِ پیش از بلوغ", () => {
  for (const [tests, p] of [[[r("DHEA-S", 1200, "µg/dL")], { age: 7, sex: "F" }], [[r("Testosterone", 300, "ng/dL")], { age: 5, sex: "M" }]]) {
    const out = run(tests, p).out;
    assert.ok(!allText(out).includes(PREPUB), JSON.stringify(tests));
    assert.ok(!allText(out).includes(REASSURE), JSON.stringify(tests));
    // P165-D14: DHEA-S 1200 در ۷ سالگی حالا مالکِ اختصاصی دارد (dheas_child_high)
    assert.ok(find(out, "reproductive_hormone_context") || find(out, "dheas_child_high"), "ردیف باید هنوز مالک داشته باشد");
  }
});

test("P165-N1e2: ردیفِ پایین‌تر از بازهٔ چاپی (Z06) ⇒ آرامش‌بخش می‌ماند و نامِ همان ردیف را می‌برد؛ تستوسترونِ بی‌بازه نه", () => {
  const f = find(run([r("LH", "0.10", "mIU/ml", "0.7 - 7.4"), r("Testosterone", "0.10", "ng/ml", "")], { age: 9, sex: "M" }).out, "reproductive_hormone_context");
  assert.match(f.must_say, new RegExp(PREPUB));
  assert.match(f.must_say, /\(این توضیح دربارهٔ [^)]*LH[^)]*\)/);
  assert.doesNotMatch(f.must_say, /\(این توضیح دربارهٔ [^)]*تستوسترون/);
});

test("P165-N1g: کودکِ ۸ ساله ۱۷-OHP 3 ⇒ متنِ کودک (فوق‌کلیه)، بی‌آرامش‌بخشی", () => {
  const out = run([OHP(3)], { age: 8, sex: "M" }).out;
  const f = find(out, "ohp17_child_context");
  assert.ok(f);
  assert.equal(f.urgency, "routine");
  assert.ok(!allText(out).includes(PREPUB));
});

test("P165-N1h: نوزاد ۱۷-OHP 80 کنارِ K 7.0 ⇒ اورژانس از پتاسیم؛ آخرین دستور از پتاسیم است نه از متنِ ۱۷-OHP (N20)", () => {
  const { e, out } = run([OHP(80), r("Potassium", 7.0, "mmol/L")], NB(4));
  assert.equal(out.overall_urgency, "emergency");
  const recs = buildEngineRecommendations(out, e);
  const last = recs[recs.length - 1] ?? "";
  assert.doesNotMatch(last, /مرکزِ غربالگری|پزشکِ نوزاد نشان دهید/, "دستورِ نهایی از یافتهٔ غیراورژانسی آمد");
});

// ═══ US2 — آلدوسترون / رنین / ARR (حدِ ۳۰ از ES 2016؛ ۲۳٫۶ِ Tietz تعارضِ ثبت‌شده در P165) ═══
const ALDO = (v, unit = "ng/dL", ref) => r("Aldosterone", v, unit, ref);
const PRA = (v, unit = "ng/mL/h", ref) => r("Plasma Renin Activity", v, unit, ref);
const K = (v) => r("Potassium", v, "mmol/L");
const ARR_ID = "aldosterone_renin_result";

test("P165-A2a: آلدوسترون 20 + PRA 0.5 (نسبت ۴۰) + K 4.2 ⇒ غربالگریِ مثبت، this_week، نسبتِ محاسبه‌شده نقل می‌شود", () => {
  const { e, out } = run([ALDO(20), PRA(0.5), K(4.2)]);
  const f = find(out, ARR_ID);
  assert.ok(f, "مالکِ آلدوسترون/رنین نیامد");
  assert.equal(f.urgency, "this_week");
  assert.match(f.must_say, /هیپرآلدوسترونیسمِ اولیه/);
  assert.match(f.must_say, /محاسبه‌شده/);
  for (const n of ["20 ng/dL", "0.5 ng/mL/h", "دو 40 "]) assert.ok(f.must_say.includes(n), n);
  assert.ok(!(e.unmapped ?? []).some((n) => /Aldosterone|Renin/.test(n)));
  assert.ok(!find(out, "unexplained_abnormal"));
});

test("P165-A2b/c: پتاسیم پایین کنارِ نسبتِ منفی ⇒ «کاذب پایین»؛ کنارِ مثبت ⇒ «همسو»؛ نیست ⇒ «روی این برگه نیست»؛ hypokalemia دست‌نخورده", () => {
  assert.match(find(run([ALDO(10), PRA(1.0), K(2.8)]).out, ARR_ID).must_say, /کاذب پایین/);
  const low = run([ALDO(20), PRA(0.5), K(2.8)]).out;
  assert.match(find(low, ARR_ID).must_say, /با هیپرآلدوسترونیسم جور است/);
  assert.ok(find(low, "hypokalemia"));
  assert.equal(find(low, "hypokalemia").must_say, find(run([K(2.8)]).out, "hypokalemia").must_say);
  assert.match(find(run([ALDO(20), PRA(0.5)]).out, ARR_ID).must_say, /پتاسیمِ خون روی این برگه نیست/);
  assert.doesNotMatch(find(run([ALDO(20), PRA(0.5), K(4.2)]).out, ARR_ID).must_say, /پتاسیم/);
});

test("P165-A2d: آلدوسترون 200 pg/mL = 20 ng/dL ⇒ همان حکم، با ردیفِ «واحدها»", () => {
  const { e, out } = run([ALDO(200, "pg/mL"), PRA(0.5)]);
  assert.equal(find(out, ARR_ID).urgency, "this_week");
  assert.ok(e.unitConversions.some((c) => c.test === "ALDO"));
});

test("P165-A2e: مرزِ نسبت ۲۹٫۹ / ۳۰ / ۳۰٫۱ ⇒ منفی / مثبت / مثبت", () => {
  const u = (a) => find(run([ALDO(a), PRA(1.0), K(4.2)]).out, ARR_ID).urgency;
  assert.equal(u(29.9), "routine");
  assert.equal(u(30), "this_week");
  assert.equal(u(30.1), "this_week");
});

test("P165-A2f: آلدوسترون pmol/L + رنینِ مستقیم mU/L ⇒ نسبت حساب نمی‌شود، فوریت بالاتر از routine نه", () => {
  const { e, out } = run([ALDO(550, "pmol/L"), r("Direct Renin", 5, "mU/L")], M);
  const f = find(out, ARR_ID);
  assert.ok(f);
  assert.match(f.must_say, /نسبت را حساب نکردیم/);
  assert.ok(f.must_say.includes("550 pmol/L"), "واحدِ چاپ‌شده نقل نشد");
  assert.doesNotMatch(f.must_say, /550 ng\/dL/, "واحدی که برگه چاپ نکرده (N5)");
  assert.equal(e.aldoRenin?.arr ?? null, null);
  assert.ok(["routine", "none"].includes(out.overall_urgency));
});

test("P165-A2g: نسبتِ چاپ‌شدهٔ تنها ⇒ نقل می‌شود، بی‌حکم", () => {
  const out = run([r("Aldosterone/Renin Ratio", 35, "")], M).out;
  const f = find(out, ARR_ID);
  assert.ok(f);
  assert.match(f.must_say, /35/);
  assert.equal(f.urgency, "routine");
});

test("P165-A2h: آلدوسترونِ تنها با بازهٔ چاپی، بالا و پایین ⇒ نقل با شریکِ غایب؛ unmatched_abnormal نیست", () => {
  for (const v of [40, 1]) {
    const out = run([ALDO(v, "ng/dL", "3-16")], M).out;
    const f = find(out, ARR_ID);
    assert.ok(f, `آلدوسترون ${v}`);
    assert.match(f.must_say, new RegExp(String(v)));
    assert.match(f.must_say, /روی این برگه نیست/);
    assert.ok(!find(out, "unexplained_abnormal"), `آلدوسترون ${v}`);
  }
});

test("P165-A2i: رنینِ بالا (5 در برابرِ 0.5-3.3) با آلدوسترون 6 ⇒ الگوی ثانویه، نه متنِ اولیه", () => {
  const f = find(run([ALDO(6, "ng/dL", "3-16"), PRA(5, "ng/mL/h", "0.5-3.3")]).out, ARR_ID);
  assert.match(f.must_say, /تحریکِ رنین/);
  assert.doesNotMatch(f.must_say, /هیپرآلدوسترونیسمِ اولیه/);
});

test("P165-A2k: «Renin» برهنه — واحدِ فعالیت ⇒ PRA، واحدِ غلظت ⇒ مستقیم، بی‌واحد ⇒ نسبت نه", () => {
  const key = (unit) => { const e = runEngine({ tests: [r("Renin", 1, unit)], patient: F }); return [...e.graded.map((g) => g.test), ...Object.keys(e.ungraded)]; };
  assert.ok(key("ng/mL/h").includes("RENIN_PRA"));
  assert.ok(key("mU/L").includes("RENIN_DRC"));
  const e = runEngine({ tests: [ALDO(20), r("Renin", 0.5)], patient: F });
  assert.equal(e.aldoRenin?.arr ?? null, null, "رنینِ بی‌واحد نسبت ساخت");
});

test("P165-A2j: نمرهٔ برگهٔ سالم با آلدوسترون و رنینِ طبیعی تغییر نمی‌کند (N46)", async () => {
  const { healthScore } = await import("./score.js");
  const base = [r("Hemoglobin", 14, "g/dL"), r("FBS", 90, "mg/dL"), r("Creatinine", 0.9, "mg/dL"), K(4.2), r("Sodium", 140, "mmol/L")];
  const a = run(base, M), b = run([...base, ALDO(10, "ng/dL", "3-16"), PRA(1.5, "ng/mL/h", "0.5-3.3")], M);
  assert.equal(healthScore(b.e, b.out).value, healthScore(a.e, a.out).value);
});

// ═══ US3 — هورمونِ رشد و IGF-1 ═══
const IGF = (v, ref) => r("IGF-1", v, "ng/mL", ref);
const GH = (v) => r("Growth Hormone", v, "ng/mL");
const GH_ID = "gh_igf1_result";

test("P165-G3a: IGF-1 600 (100-300) + GH 8 ⇒ آکرومگالی محتمل، this_week؛ جملهٔ «GHِ تکی تفسیرپذیر نیست»", () => {
  const out = run([IGF(600, "100-300"), GH(8)], M).out;
  const f = find(out, GH_ID);
  assert.ok(f);
  assert.equal(f.urgency, "this_week");
  assert.match(f.must_say, /آکرومگالی/);
  assert.match(f.must_say, /600/);
  assert.match(f.must_say, /به‌تنهایی قابلِ تفسیر نیست/);
  assert.ok(!find(out, "unexplained_abnormal"));
});

test("P165-G3b: IGF-1 طبیعی + GH پایین (بزرگسال) ⇒ نه «کمبود» ادعا می‌شود نه ردِ آن؛ کاوئاتِ GHDِ بزرگسال", () => {
  const f = find(run([IGF(150, "100-300"), GH(0.05)], M).out, GH_ID);
  assert.ok(f);
  assert.match(f.must_say, /کاملاً رد نمی‌کند/);
  assert.doesNotMatch(f.must_say, /کمبودِ هورمونِ رشد دارید/);
});

test("P165-G3c: IGF-1 80 (100-300) ⇒ علت‌ها با وضعیتِ برگه (TSHِ بالا ⇒ پشتیبانی؛ نبودن ⇒ اندازه‌گیری نشده)", () => {
  const withTsh = find(run([IGF(80, "100-300"), r("TSH", 9, "µIU/mL")], M).out, GH_ID);
  assert.match(withTsh.must_say, /کم‌کاریِ تیروئید/);
  assert.match(withTsh.must_say, /TSH[^.]*9/);
  const bare = find(run([IGF(80, "100-300")], M).out, GH_ID);
  assert.match(bare.must_say, /روی این برگه نیست/);
  assert.equal(bare.urgency, "routine");
});

test("P165-G3d: کودک — IGF-1 فقط با بازهٔ چاپی؛ بی‌بازه ⇒ بی‌حکم (هرگز بازهٔ بزرگسال)", () => {
  const ch = { age: 8, sex: "M" };
  const { e } = run([r("Somatomedin C", 40, "ng/mL", "88-474")], ch);
  const g = e.graded.find((x) => x.test === "IGF1");
  assert.ok(g);
  assert.equal(g.dir, "low");
  const bare = run([r("Somatomedin C", 40, "ng/mL")], ch);
  assert.ok(!bare.e.graded.some((x) => x.test === "IGF1"));
  assert.ok(bare.e.noRef.includes("IGF1"));
  assert.ok(!find(bare.out, "unexplained_abnormal"));
});

test("P165-G3e: GHِ تنها ⇒ یک جمله، routine، بی‌حکم", () => {
  const { e, out } = run([GH(8)], M);
  assert.ok(!e.graded.some((x) => x.test === "GH"));
  const f = find(out, GH_ID);
  assert.equal(f.urgency, "routine");
  assert.match(f.must_say, /ضربانی/);
});

test("P165-G3f: نمرهٔ برگهٔ سالم با IGF-1ِ طبیعی تغییر نمی‌کند", async () => {
  const { healthScore } = await import("./score.js");
  const base = [r("Hemoglobin", 14, "g/dL"), r("FBS", 90, "mg/dL"), r("Creatinine", 0.9, "mg/dL")];
  const a = run(base, M), b = run([...base, IGF(150, "100-300")], M);
  assert.equal(healthScore(b.e, b.out).value, healthScore(a.e, a.out).value);
});

test("P165-G3g: IGF-1 با nmol/L ⇒ همان واحدِ چاپ‌شده نقل می‌شود، نه ng/mL (N5)", () => {
  const f = find(run([r("IGF-1", 78, "nmol/L", "13-39")], M).out, GH_ID);
  assert.ok(f.must_say.includes("78 nmol/L"));
  assert.doesNotMatch(f.must_say, /78 ng\/mL/);
});

// ═══ US4 — تعادلِ آب: دیابتِ بی‌مزه / SIADH / دفعِ اسمزی ═══
const UOSM = (v) => r("Urine Osmolality", v, "mOsm/kg");
const POSM = (v) => r("Serum Osmolality", v, "mOsm/kg");
const UNA = (v) => r("Urine Sodium", v, "mmol/L");
const NA = (v) => r("Sodium", v, "mmol/L");
const FBS = (v) => r("FBS", v, "mg/dL");
const W_ID = "water_balance_pattern";
const label = (out) => find(out, W_ID)?.water_label ?? null;

test("P165-W4a: ادرارِ رقیق (200) + خونِ غلیظ (310) + قندِ طبیعی ⇒ دیابتِ بی‌مزه محتمل", () => {
  const f = find(run([UOSM(200), POSM(310), NA(150), FBS(90)], M).out, W_ID);
  assert.ok(f);
  assert.equal(f.water_label, "di_possible");
  assert.match(f.must_say, /دیابتِ بی‌مزه/);
  assert.match(f.must_say, /200/);
});

// بازبینیِ پزشکی: دفعِ قند ادرار را غلیظ می‌کند؛ ادرارِ رقیق (< ۳۰۰) با قند توضیح داده نمی‌شود ⇒ DI می‌ماند و قند فقط دم است.
test("P165-W4b/c/d: قندِ بالا برچسبِ DI را برنمی‌دارد؛ از ۱۸۰ به بالا دمِ «قند رقیق بودن را توضیح نمی‌دهد» می‌آید", () => {
  const at = (g) => find(run([UOSM(120), POSM(310), NA(150), FBS(g)], M).out, W_ID);
  for (const g of [105, 179, 180, 181, 400]) assert.equal(at(g).water_label, "di_possible", `قند ${g}`);
  for (const g of [180, 400]) assert.match(at(g).must_say, /رقیق بودنِ ادرار را توضیح نمی‌دهد/, `قند ${g}`);
  assert.doesNotMatch(at(179).must_say, /رقیق بودنِ ادرار را توضیح نمی‌دهد/);
  assert.equal(at(190).urgency, "this_week", "DI زیرِ قند پنهان و routine شد");
});

// ═══ بازبینی (پزشکی + کد) — هر کدام روی درختِ پیش از اصلاح قرمز بود ═══
test("P165-R1: اسمولالیتهٔ 278 با سدیمِ طبیعی ⇒ SIADH نه؛ «اول فوق‌کلیه» بی سدیمِ پایین نه (N4)", () => {
  assert.equal(label(run([POSM(278), NA(138), UNA(60), UOSM(500)], F).out), null);
  assert.equal(label(run([POSM(270), UNA(50), r("Cortisol 8 AM", 2, "µg/dL")], F).out), null, "سدیم روی برگه نیست");
  assert.equal(label(run([POSM(275), NA(137), UNA(50), r("Cortisol 8 AM", 2, "µg/dL")], F).out), null, "سدیم طبیعی است");
  for (const f of run([POSM(260), UNA(35), NA(125)], F).out.findings) assert.doesNotMatch(f.must_say ?? "", /اسمولالیتهٔ خونِ شما [\d.]+ mOsm\/kg پایین است/);
});

test("P165-R2: آلدوسترونِ بی‌بازه ⇒ «خودش بالا نیست» گفته نمی‌شود (سه‌حالته)", () => {
  const f = find(run([ALDO(25), PRA(0.3)], M).out, ARR_ID);
  assert.doesNotMatch(f.must_say, /خودش بالا نیست/);
  assert.match(f.must_say, /بازهٔ آلدوسترون روی برگه نیست/);
});

test("P165-R3: مقدارِ سانسورشده — رنینِ «<0.2» ⇒ نسبتِ «بیشتر از»؛ آلدوسترونِ «<3» یا «>100» ⇒ بی‌نسبت", () => {
  const f = find(run([ALDO(20), PRA("<0.2")], M).out, ARR_ID);
  assert.match(f.must_say, /<0\.2 ng\/mL\/h/);
  assert.match(f.must_say, /بیشتر از 100/);
  const both = run([ALDO("<3", "ng/dL", "3-16"), PRA("<0.1", "ng/mL/h", "0.5-3.3")], F).out;
  assert.notEqual(find(both, ARR_ID).urgency, "this_week", "هر دو سرکوب‌شده و «مثبت»");
  assert.equal(run([ALDO(">100"), PRA(2)], M).e.aldoRenin.arr, null);
  // کفِ نسبت زیرِ حد ⇒ حکم نه
  assert.equal(find(run([ALDO(4), PRA("<0.2")], M).out, ARR_ID).urgency, "routine");
});

test("P165-R4: پتاسیمِ پایین کنارِ نسبتِ مثبت ⇒ «همسو»، نه «کاذب پایین / تکرار»", () => {
  const f = find(run([ALDO(25), PRA(0.3), K(3.0)], M).out, ARR_ID);
  assert.match(f.must_say, /با هیپرآلدوسترونیسم جور است/);
  assert.doesNotMatch(f.must_say, /کاذب پایین/);
});

test("P165-R5: IGF-1ِ نوجوان بالاتر از بازهٔ چاپی ⇒ نه آکرومگالی، نه this_week", () => {
  const f = find(run([IGF(450, "100-300")], { age: 14, sex: "M" }).out, GH_ID);
  assert.doesNotMatch(f.must_say, /آکرومگالی/);
  assert.equal(f.urgency, "routine");
  assert.doesNotMatch(find(run([IGF(80, "115-307")], { age: 7, sex: "F" }).out, GH_ID).must_say, /کمبودِ هورمونِ رشد،/);
});

test("P165-R6: ۱۷-OHPِ نوزاد با nmol/L و DHEA-Sِ µmol/L ⇒ عددِ چاپ‌شده نقل می‌شود (N5)", () => {
  assert.match(find(run([r("17-OH Progesterone", 30, "nmol/L")], NB(4)).out, "ohp17_child_context").must_say, /30 nmol/i);
  assert.match(find(run([r("DHEA-S", 25, "µmol/L")], M).out, "dheas_very_high_nonfemale").must_say, /25 µmol/i);
});

test("P165-R7: اسمولالیتهٔ ادرار با Osm/kg یا بی‌واحد ⇒ با ۳۰۰ mOsm/kg مقایسه نمی‌شود (N3)", () => {
  assert.equal(label(run([r("Urine Osmolality", 0.15, "Osm/kg"), POSM(310), NA(150)], M).out), null);
  assert.equal(label(run([r("Urine Osmolality", 200, ""), POSM(310), NA(150)], M).out), null);
});

test("P165-R8: «PRA %» (آنتی‌بادیِ پیوند) رنین نیست (N25)", () => {
  const { e, out } = run([r("PRA", 15, "%"), r("Creatinine", 1.0, "mg/dL")], M);
  assert.ok(!find(out, ARR_ID));
  assert.ok(e.unmapped.includes("PRA"));
});

test("P165-R9: نمرهٔ برگهٔ سالم با GHِ تکی، IGF-1ِ طبیعی و نسبتِ منفی پایین نمی‌آید (N46/N57)", async () => {
  const { healthScore } = await import("./score.js");
  const base = [r("Hemoglobin", 14, "g/dL"), r("WBC", 6, "10^3/µL"), r("Platelets", 250, "10^3/µL"), FBS(90), r("Creatinine", 1.0, "mg/dL"), NA(140), K(4.2)];
  const s = (extra) => { const x = run([...base, ...extra], { age: 40, sex: "M" }); return healthScore(x.e, x.out).value; };
  const s0 = s([]);
  assert.equal(typeof s0, "number", "نمره عدد نیست — مقایسه تهی می‌شد");
  assert.equal(s([GH(1)]), s0, "GH");
  assert.equal(s([IGF(150, "100-300")]), s0, "IGF-1");
  assert.equal(s([ALDO(10, "ng/dL", "3-16"), PRA(1.5, "ng/mL/h", "0.5-3.3")]), s0, "ARR");
});

test("P165-R10: کراتینین/اوره/کلسیمِ «در روز» (برگهٔ ادرارِ ۲۴ساعته) با بازهٔ خون سنجیده نمی‌شوند — اورژانسِ کاذب نه", () => {
  const { e, out } = run([r("24h Urine Volume", 1500, "mL/24h"), r("Creatinine", 1200, "mg/24h"), r("Sodium", 150, "mmol/24h")], M);
  assert.ok(!e.graded.some((g) => g.test === "CREAT"));
  assert.notEqual(out.overall_urgency, "emergency");
});

test("P165-W4e: اسمولالیتهٔ خون 260 + سدیمِ ادرار 35 ⇒ SIADH محتمل با دمِ کورتیزول و TSHِ «روی برگه نیست»", () => {
  const f = find(run([POSM(260), UNA(35), NA(125)], F).out, W_ID);
  assert.equal(f.water_label, "siadh_possible");
  assert.match(f.must_say, /SIADH/);
  assert.match(f.must_say, /کورتیزولِ صبح روی برگه نیست/);
  assert.match(f.must_say, /TSH روی برگه نیست/);
  assert.match(f.must_say, /اسمولالیتهٔ ادرار هم روی برگه نیست/);
});

test("P165-W4f: سدیمِ 118 (اورژانس) ⇒ hyponatremia همان؛ یافتهٔ آب زیرِ بلاکر دیده می‌شود", () => {
  const withW = run([POSM(250), UNA(35), NA(118)], F).out;
  const bare = run([POSM(250), NA(118)], F).out;
  assert.equal(withW.overall_urgency, "emergency");
  assert.equal(find(withW, "hyponatremia").must_say, find(bare, "hyponatremia").must_say);
  assert.equal(find(withW, "hyponatremia").urgency, find(bare, "hyponatremia").urgency);
  assert.ok(find(withW, W_ID), "یافتهٔ تعادلِ آب زیرِ اورژانس پنهان شد");
});

test("P165-W4g: کورتیزولِ صبح پایین کنارِ معیارهای SIADH ⇒ «اول فوق‌کلیه»؛ adrenal_insufficiency_likely دست‌نخورده", () => {
  const tests = [r("Cortisol 8 AM", 2, "µg/dL"), NA(125), POSM(260), UNA(35)];
  const out = run(tests, F).out;
  const f = find(out, W_ID);
  assert.equal(f.water_label, "adrenal_first");
  assert.match(f.must_say, /فوق‌کلیه/);
  assert.doesNotMatch(f.must_say, /SIADH/);
  const ai = find(out, "adrenal_insufficiency_likely");
  assert.equal(ai.must_say, find(run([r("Cortisol 8 AM", 2, "µg/dL"), NA(125), POSM(260)], F).out, "adrenal_insufficiency_likely").must_say);
});

test("P165-W4h: مرزهای ۲۹۹/۳۰۰/۳۰۱ (ادرار)، ۲۹۹/۳۰۰/۳۰۱ (خون، DI) و ۲۷۹/۲۸۰/۲۸۱ (خون، SIADH)", () => {
  // سدیمِ طبیعی (۱۴۰): مرزِ اسمولالیتهٔ خون جدا از بازوی «سدیمِ بالا» سنجیده می‌شود
  const di = (u, p) => label(run([UOSM(u), POSM(p), NA(140), FBS(90)], M).out);
  assert.equal(di(299, 310), "di_possible");
  assert.notEqual(di(300, 310), "di_possible");
  assert.notEqual(di(301, 310), "di_possible");
  assert.notEqual(di(200, 299), "di_possible");
  assert.notEqual(di(200, 300), "di_possible");
  assert.equal(di(200, 301), "di_possible");
  const si = (p) => label(run([POSM(p), UNA(35), NA(130)], F).out);
  assert.equal(si(279), "siadh_possible");
  assert.notEqual(si(280), "siadh_possible");
  assert.notEqual(si(281), "siadh_possible");
  // سدیمِ ادرار ۳۰ / ۳۱ (ESE 2014: > ۳۰)
  const una = (v) => label(run([POSM(260), UNA(v), NA(128)], F).out);
  assert.notEqual(una(30), "siadh_possible");
  assert.equal(una(31), "siadh_possible");
});

test("P165-W4i/G8: «Sodium 40 mEq/d» دیگر سدیمِ خون و اورژانس نیست؛ «Urine Sodium … /24h» به‌جای سدیمِ نقطه‌ای نمی‌رود", () => {
  const { e, out } = run([r("Sodium", 40, "mEq/d")], F);
  assert.ok(!e.graded.some((g) => g.test === "NA"), "واحدِ روزانه با بازهٔ خون سنجیده شد (N3)");
  assert.notEqual(out.overall_urgency, "emergency");
  assert.ok(e.unmapped.includes("Sodium"), "ردیف باید «تفسیر نشد» بماند، نه گم");
  const e2 = run([r("Urine Sodium", 140, "mEq/24h")], F).e;
  assert.ok(!e2.ungraded?.U_NA, "ادرارِ ۲۴ساعته سدیمِ نقطه‌ای خوانده شد");
  // «Osmolality»ِ برهنه همان رفتارِ امروز را دارد (بی‌نگاشت)
  assert.ok(run([r("Osmolality", 290, "mOsm/kg")], F).e.unmapped.includes("Osmolality"));
});

test("P165-W4j: اسمولالیتهٔ ادرارِ تنها ⇒ بی‌یافته، «تفسیر نشدند»؛ unmatched_abnormal نیست", () => {
  const { e, out } = run([UOSM(400)], F);
  assert.ok(!find(out, W_ID));
  assert.ok(e.noRef.includes("U_OSM"));
  assert.ok(!find(out, "unexplained_abnormal"));
});

// ═══ US5 — DHEA-Sِ خیلی بالا در مرد یا جنسِ نامعلوم ═══
const DHEAS = (v) => r("DHEA-S", v, "µg/dL");
const D5 = "dheas_very_high_nonfemale";

test("P165-D5a/b: مرد و جنسِ نامعلوم با DHEA-S 1200 ⇒ یافتهٔ فوق‌کلیه، this_week؛ reproductive_hormone_context از DHEA-S نمی‌گوید", () => {
  for (const p of [M, { age: 40 }]) {
    const out = run([DHEAS(1200)], p).out;
    const f = find(out, D5);
    assert.ok(f, JSON.stringify(p));
    assert.equal(f.urgency, "this_week");
    assert.match(f.must_say, /1200/);
    const ctx = find(out, "reproductive_hormone_context");
    assert.ok(!ctx || !/DHEA-S/.test(ctx.must_say), "دو مالک برای یک عدد");
  }
});

test("P165-D5c: زن با DHEA-S 1200 ⇒ فقط female_androgen_excess (قفل)", () => {
  const out = run([DHEAS(1200)], F).out;
  assert.ok(find(out, "female_androgen_excess"));
  assert.ok(!find(out, D5));
});

test("P165-D5d: مرد ۶۹۹/۷۰۰/۷۰۱ ⇒ نه/نه/بله (همان «>»ِ female_androgen_excess)", () => {
  const fires = (v) => !!find(run([DHEAS(v)], M).out, D5);
  assert.equal(fires(699), false);
  assert.equal(fires(700), false);
  assert.equal(fires(701), true);
});

test("P165-D5e/f: DHEA-Sِ پایینِ مرد و ۱۷-OHPِ زنِ بالغ ⇒ همان «تفسیر نشد» (قفل)", () => {
  assert.ok(run([DHEAS(20)], M).e.noRef.includes("DHEAS"));
  assert.ok(!find(run([DHEAS(20)], M).out, D5));
  assert.ok(run([r("17-OHP", 6, "ng/mL")], F).e.noRef.includes("OHP17"));
});

test("P165-D5g: جنسِ نامعلوم با واحدِ ناشناخته ⇒ حکم نمی‌گیرد (N3)", () => {
  assert.ok(!find(run([r("DHEA-S", 1200, "")], { age: 40 }).out, D5));
});

// ═══ US6 — ACTH کنارِ یک غربالگریِ مثبت ═══
test("P165-C6a: DST 8 + ACTH 5 ⇒ cushing_screen_positive، ACTH را نقل می‌کند بی ادعای منشأ؛ ACTH در «تفسیر نشدند» نیست", async () => {
  const { unexplainedNoRef } = await import("./prompt.js");
  const { e, out } = run([r("Cortisol post DST", 8, "µg/dL"), r("ACTH", 5, "pg/mL")], F);
  const f = find(out, "cushing_screen_positive");
  assert.match(f.must_say, /ACTH شما 5 pg\/mL/);
  assert.match(f.must_say, /آزمونِ دوم تأیید شده باشد/);
  assert.doesNotMatch(f.must_say, /خودِ غدهٔ فوق‌کلیوی اشاره|هیپوفیز یا یک منبعِ نابجا/);
  assert.ok(!unexplainedNoRef(e.noRef, out.findings).includes("ACTH"));
});

test("P165-C6b/c: غربالگری بی ACTH و cushing_likely ⇒ متن دست‌نخورده (قفل)", () => {
  const f = find(run([r("Cortisol post DST", 8, "µg/dL")], F).out, "cushing_screen_positive");
  assert.doesNotMatch(f.must_say, /ACTH/);
  const l = find(run([r("Cortisol post DST", 8, "µg/dL"), r("24h Urine Free Cortisol", 300, "µg/24h"), r("ACTH", 35, "pg/mL")], F).out, "cushing_likely");
  assert.match(l.must_say, /ACTH شما 35 pg\/mL و بالاست/);
});

test("P165-W4k (G7): سدیم 118 + اسمولالیتهٔ سرم 250 ⇒ ۲۵۰ یک‌بار، با توضیحِ خودش (تکمیلی)، نه زیرِ «توضیح داده نشد»", () => {
  const { out } = run([r("Sodium", 118, "mmol/L"), r("Serum Osmolality", 250, "mOsm/kg")]);
  assert.ok(!find(out, "unexplained_abnormal"), "اسمولالیتهٔ دارای‌توضیح به تورِ «بی‌توضیح» رفت");
  assert.ok((out.supplementary_ids ?? []).includes("serum_osmolality_abnormal"));
  const shown = out.findings.filter((f) => !(out.suppressed_ids ?? []).includes(f.rule_id ?? f.pattern) || f.supplementary);
  assert.equal(shown.filter((f) => /\b250\b/.test(f.must_say ?? "")).length, 1);
});

// ═══ P165-D (تصمیم‌های کاربر روی پرسش‌های بازبین، ۲۰۲۶-۱۱-۲۰) ═══
const ALDO_D = (v, ref) => r("Aldosterone", v, "ng/dL", ref), PRA_D = (v, ref) => r("Plasma Renin Activity", v, "ng/mL/h", ref);
const DHS = (v, ref) => r("DHEA-S", v, "µg/dL", ref);
test("P165-D2: نسبتِ مثبت با آلدوسترونِ ۸ ng/dL ⇒ هنوز مثبت (کف شرط نیست) + جملهٔ «خودش مقدارِ پایینی است»", () => {
  const f = find(run([ALDO_D(8), PRA_D(0.2)]).out, "aldosterone_renin_result");
  assert.equal(f?.urgency, "this_week");
  assert.match(f.must_say, /آلدوسترونِ شما خودش مقدارِ پایینی است/);
  const f2 = find(run([ALDO_D(25), PRA_D(0.5)]).out, "aldosterone_renin_result");
  assert.doesNotMatch(f2.must_say, /خودش مقدارِ پایینی است/);
});
test("P165-D15: رنینِ بالا با نسبتِ پایین ⇒ تنگیِ شریانِ کلیه هم نام برده می‌شود", () => {
  const f = find(run([ALDO_D(20, "4-31"), PRA_D(8, "0.5-3.3")]).out, "aldosterone_renin_result");
  assert.match(f.must_say, /تنگیِ شریانِ کلیه/);
});
test("P165-D13: ۱۷-OHPِ کودکِ ۸ ساله بالاتر از بازهٔ چاپی ⇒ جهت گفته می‌شود، this_week (D-R2)؛ بی‌بازه یا داخلِ بازه ⇒ متنِ قبلی", () => {
  const f = find(run([r("17-OH Progesterone", 5, "ng/mL", "0.1-1.5")], { age: 8, sex: "F" }).out, "ohp17_child_context");
  assert.match(f.headline, /بالاتر است/);
  assert.match(f.must_say, /غددِ کودکان/);
  assert.equal(f.urgency, "this_week");
  assert.match(f.action, /این هفته/);
  for (const t of [r("17-OH Progesterone", 5, "ng/mL"), r("17-OH Progesterone", 1, "ng/mL", "0.1-1.5")]) {
    const g = find(run([t], { age: 8, sex: "F" }).out, "ohp17_child_context");
    assert.doesNotMatch(g.headline, /بالاتر/);
  }
  // نوزاد مسیرِ غربالگری را نگه می‌دارد، حتی با بازهٔ چاپی
  assert.equal(find(run([r("17-OH Progesterone", 80, "ng/mL", "0.1-1.5")], NB(4)).out, "ohp17_child_context").urgency, "soon");
});
test("P165-D14: DHEA-S کودکِ پیش از آدرنارک: بالاتر از بازهٔ چاپی یا > ۷۰۰ ⇒ this_week؛ ۱۰ ساله و عددِ پایین نه", () => {
  const a = run([DHS(150, "5-60")], { age: 6, sex: "F" }).out;
  assert.equal(find(a, "dheas_child_high")?.urgency, "this_week");
  assert.ok(!allText(a).includes(REASSURE));
  const b = find(run([DHS(1200)], { age: 6, sex: "M" }).out, "dheas_child_high");
  assert.match(b?.must_say ?? "", /تودهٔ ترشح‌کنندهٔ هورمون/);
  assert.match(b.must_say, /1200 µg\/dL/);
  assert.ok(!find(run([DHS(150, "5-60")], { age: 10, sex: "F" }).out, "dheas_child_high"), "۱۰ ساله سنِ آدرنارکِ طبیعی است");
  assert.ok(!find(run([DHS(150, "5-60")], { age: 8, sex: undefined }).out, "dheas_child_high"), "جنسِ نامعلوم: مرزِ ۸ (هر دو جنس)");
  assert.ok(find(run([DHS(150, "5-60")], { age: 8, sex: "M" }).out, "dheas_child_high"), "پسرِ ۸ ساله زیرِ ۹");
  const low = run([DHS(10, "35-430")], { age: 6, sex: "F" }).out;
  assert.ok(!find(low, "dheas_child_high"));
  assert.ok(allText(low).includes(REASSURE), "آرامش‌بخشِ ردیفِ پایین (P119) سرِ جایش");
});

test("P165-D14b (بازبینیِ کد): نوزاد/شیرخوار با DHEA-S یا ۱۷-OHPِ بالاتر از بازهٔ چاپی ⇒ حکمِ آدرنارکِ زودرس/CAHِ دیررس نه", () => {
  for (const p of [NB(5), { age: 0, sex: "M" }, { age: 0.5, sex: "F" }]) {
    assert.ok(!find(run([DHS(300, "5-60")], p).out, "dheas_child_high"), JSON.stringify(p));
    assert.ok(!find(run([DHS(800)], p).out, "dheas_child_high"), JSON.stringify(p));
  }
  const f = find(run([r("17-OH Progesterone", 5, "ng/mL", "0.1-1.5")], { age: 0.25, sex: "F" }).out, "ohp17_child_context");
  assert.doesNotMatch(f?.headline ?? "", /بالاتر/);
  assert.ok(find(run([DHS(300, "5-60")], { age: 1, sex: "F" }).out, "dheas_child_high"), "۱ سالگی به بعد حکم می‌گیرد");
});
test("P165-D14c (بازبینیِ کد): DHEA-Sِ «>1000» با همان علامت نقل می‌شود", () => {
  const f = find(run([DHS(">1000")], { age: 6, sex: "F" }).out, "dheas_child_high");
  assert.match(f?.must_say ?? "", />1000 µg\/dL/);
});
test("P165-D2b (بازبینیِ کد): آلدوسترونِ ۸ که برگه «بالا» زده ⇒ جملهٔ «خودش مقدارِ پایینی است» نه", () => {
  const f = find(run([ALDO_D(8, "1-6"), PRA_D(0.2)]).out, "aldosterone_renin_result");
  assert.equal(f?.urgency, "this_week");
  assert.doesNotMatch(f.must_say, /خودش مقدارِ پایینی است/);
});
test("P165-D2c (بازبینیِ پزشکی): آلدوسترونِ ۸ داخلِ بازهٔ چاپیِ 4-31 ⇒ «پایین» گفته نمی‌شود؛ بی‌بازه می‌شود", () => {
  const f = find(run([ALDO_D(8, "4-31"), PRA_D(0.2)]).out, "aldosterone_renin_result");
  assert.doesNotMatch(f.must_say, /خودش مقدارِ پایینی است/);
  assert.match(f.must_say, /داخلِ بازهٔ چاپ‌شده/);
});
test("P165-D13b (بازبینیِ پزشکی): علت‌های ۱۷-OHPِ بالا به سن بسته‌اند", () => {
  const ohp = (v, ref, p) => find(run([r("17-OH Progesterone", v, "ng/mL", ref)], p).out, "ohp17_child_context").must_say;
  const t15 = ohp(3, "0.1-2.9", { age: 15, sex: "F" });
  assert.doesNotMatch(t15, /فعال‌شدنِ زودرس/);
  assert.match(t15, /مرحلهٔ چرخه/);
  const t2 = ohp(60, "0.1-1.5", { age: 2, sex: "M" });
  assert.match(t2, /فعال‌شدنِ زودرس/);
  assert.doesNotMatch(t2, /دیررس|مرحلهٔ چرخه/);
});
