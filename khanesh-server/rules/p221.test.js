// P221 (برگه‌های S31 و S32 روی سرور، ۲۰۲۶-۱۲-۰۳): «اصلاح کن». واژهٔ رشدِ کشت، قابِ آلودگی در الگوی عفونت، توصیه‌های تکراری،
// جای جملهٔ افتاده در پاراگراف، و قاعدهٔ «سرتیتر را جملهٔ جدا نکن» در پرامپت.
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { buildEngineRecommendations, buildEngineFallbackResult, ENGINE_SYSTEM_PROMPT } from "./prompt.js";
import { GroupedText } from "./groups.js";

const row = (name, value, unit, reference, section) => ({ name, value, unit, reference, section });
const U = "Urine Analysis", C = "Urine Culture";
const run = (tests, patient = { age: 35, sex: "F" }) => { const e = runEngine({ tests, patient }); return { e, p: runPatterns(e) }; };
const f = (p, id) => p.findings.find((x) => x.rule_id === id);
const S32 = () => [row("Appearance", "Semi Turbid", "", "Clear", U), row("Nitrite", "Negative", "", "Negative", U), row("Leukocyte Esterase", "1+", "", "Negative", U),
  row("WBC", "8-10", "/HPF", "0 - 5", U), row("RBC", "1-2", "/HPF", "0 - 2", U), row("Bacteria", "Moderate", "", "", U), row("Epithelial Cells", "Many", "/HPF", "", U),
  row("Mucus", "Moderate", "", "", U), row("Crystals", "Ca Oxalate (Few)", "", "", U), row("Culture", "Mixed growth", "", "", C)];

test("P221-1: S31 — «E. coli» ⇒ «باکتری»، نه «باکتری یا قارچی»؛ کاندیدا ⇒ «قارچ»", () => {
  const ua = [row("Nitrite", "Positive", "", "Negative", U), row("Leukocyte Esterase", "2+", "", "Negative", U), row("WBC", "25-30", "/HPF", "0 - 5", U)];
  const { p } = run([...ua, row("Culture", "E. coli", "", "", C), row("Colony Count", "> 100000", "CFU/mL", "", C)]);
  assert.match(f(p, "urine_culture_result").must_say, /یعنی باکتری در نمونه رشد کرده/);
  const { p: q } = run([...ua, row("Culture", "Candida albicans", "", "", C)]);
  assert.match(f(q, "urine_culture_result").must_say, /یعنی قارچ در نمونه رشد کرده/);
});

test("P221-2: S32 — نیتریتِ منفی + کشتِ آلوده ⇒ آلودگی همان اولِ متنِ عفونت، سرتیترِ محتاط؛ فوریت همان", () => {
  const { e, p } = run(S32());
  const u = f(p, "uti_pattern");
  assert.equal(u.urgency, "this_week");
  assert.equal(u.headline, "آزمایش ادرار نشانه‌هایی از عفونت دارد، ولی ممکن است نمونه آلوده بوده باشد");
  const s = u.must_say.split(/(?<=[.])\s+/);
  assert.match(s[1], /^ولی نیتریت منفی است و کشتِ همین برگه «مخلوط\/آلوده» گزارش شده/);
  assert.match(s[2], /سلول‌های سنگفرشیِ زیادی/);
  assert.equal(u.must_say.match(/سنگفرشی/g).length, 1);
  assert.match(buildEngineFallbackResult(e, p).summary, /ممکن است نمونه آلوده بوده باشد/);
  // نیتریتِ مثبت ⇒ همان متنِ قبلی
  const pos = S32().map((r) => (r.name === "Nitrite" ? { ...r, value: "Positive" } : r));
  assert.equal(f(run(pos).p, "uti_pattern").headline, "الگوی آزمایش ادرار به یک عفونت ادراری اشاره دارد");
});

test("P221-3: S32 — یک درخواستِ تکرار برای آزمایش و کشت؛ شرطِ «دردِ پهلو» دو بار نمی‌آید", () => {
  const { e, p } = run(S32());
  const recs = buildEngineRecommendations(p, e);
  const all = recs.join(" | ");
  assert.equal(recs.filter((x) => /تکرار آزمایش و کشت ادرار با نمونهٔ تازهٔ وسطِ ادرار/.test(x)).length, 1, all);
  assert.ok(!/کامل ادرار.{0,12}— تکرار پس از چند روز/.test(all), all);
  assert.ok(!/اگر دردِ پهلو یا خون در ادرار دارید/.test(all), all);
  assert.ok(/اگر سوزش ادرار، تب یا درد پهلو دارید، زودتر مراجعه کنید/.test(all), all);
  // بی‌الگوی عفونت و بی‌کشتِ آلوده ⇒ کریستال همان دستور و همان تکرارِ قبلی
  const { e: e2, p: p2 } = run([row("Crystals", "Ca Oxalate (Few)", "", "", U)]);
  const r2 = buildEngineRecommendations(p2, e2).join(" | ");
  assert.match(r2, /اگر دردِ پهلو یا خون در ادرار دارید/);
  assert.match(r2, /کامل ادرار.{0,12}— تکرار پس از چند روز/);
});

test("P221-4: جملهٔ افتاده کنارِ بقیهٔ جمله‌های همان یافته برمی‌گردد، نه ته‌ِ پاراگراف", () => {
  const { p } = run(S32());
  const cr = f(p, "urine_crystals");
  const [first, ...rest] = cr.must_say.split(/(?<=[.])\s+/);
  const cult = f(p, "urine_culture_result").must_say;
  const gt = new GroupedText(p.findings).fromModel([{ group: "urine", text: `${rest.join(" ")} ${cult}` }]);
  gt.add(cr, first);
  const out = gt.render();
  assert.ok(out.indexOf(first) < out.indexOf(rest[0]), out);
  assert.ok(out.indexOf(first) < out.indexOf(cult.slice(0, 20)), out);
  // هیچ جملهٔ دیگرِ یافته در پاراگراف نیست ⇒ ته‌ِ پاراگراف، مثلِ قبل
  const gt2 = new GroupedText(p.findings).fromModel([{ group: "urine", text: cult }]);
  gt2.add(cr, first);
  assert.ok(gt2.render().indexOf(first) > gt2.render().indexOf(cult.slice(0, 20)));
});

test("P221-5: پرامپت — سرتیتر جملهٔ جدا نمی‌شود وقتی must_say همان را می‌گوید", () => {
  assert.match(ENGINE_SYSTEM_PROMPT, /headline را جملهٔ جدا ننویس/);
});
