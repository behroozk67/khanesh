// P188 — برگهٔ S06 (زردیِ انسدادی، مرد ۵۵): «مشکلِ مزمنِ کبد» روی انسداد، GGT و بیلی‌روبینِ مستقیم بی‌عدد، علتِ ویتامین K جا افتاده.
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";

const S06 = [
  ["Bilirubin Total", "6.2", "mg/dL", "0.1 - 1.2"], ["Bilirubin Direct", "4.4", "mg/dL", "< 0.3"], ["Alkaline Phosphatase", "640", "U/L", "80 - 306"],
  ["Gamma GT", "610", "U/L", "< 55"], ["ALT (SGPT)", "118", "U/L", "< 41"], ["AST (SGOT)", "92", "U/L", "< 40"],
  ["Albumin", "3.4", "g/dL", "3.5 - 5.2"], ["Fasting Blood Sugar", "112", "mg/dL", "70 - 99"], ["PT", "15.8", "sec", "11 - 13.5"], ["INR", "1.4", "", "0.9 - 1.1"],
];
const run = (rows) => runPatterns(runEngine({ patient: { sex: "مرد", age: "55" }, tests: rows.map(([name, value, unit, reference]) => ({ name, value, unit, reference })) }));
const text = (p) => p.findings.map((f) => `${f.headline} ${f.must_say} ${(f.warnings ?? []).join(" ")}`).join("\n");

test("P188-1 زردیِ انسدادی بی‌پلاکتِ پایین: کارت می‌ماند، «مشکل مزمن کبد» و «پلاکت پایین» نمی‌گوید؛ هر دو توضیح گفته می‌شود", () => {
  const p = run(S06);
  const c = p.findings.find((f) => f.pattern === "chronic_liver_disease_pattern");
  assert.ok(c, p.findings.map((f) => f.pattern).join());
  assert.doesNotMatch(`${c.headline} ${c.must_say}`, /مشکل مزمن کبد|پلاکت پایین/);
  assert.match(c.must_say, /ویتامین K/);
  assert.match(c.must_say, /کاهشِ عملکردِ کبد در طولِ زمان/);
  assert.equal(p.overall_urgency, "this_week");
});

test("P188-1b سیروز با پلاکتِ پایین کنارِ زردیِ انسدادی همان متنِ «مشکل مزمن کبد» را می‌گیرد", () => {
  const c = run([...S06, ["Platelet", "88", "10^3/uL", "150 - 450"]]).findings.find((f) => f.pattern === "chronic_liver_disease_pattern");
  assert.match(c.headline, /مشکل مزمن کبد/);
});

test("P188-1c زردیِ کبدیِ الکلی (ALPِ طبیعی، GGTِ بالا) انسدادی خوانده نمی‌شود", () => {
  const rows = [["AST", "110", "U/L", "< 40"], ["ALT", "45", "U/L", "< 41"], ["GGT", "350", "U/L", "< 55"], ["Alkaline Phosphatase", "200", "U/L", "80 - 306"],
    ["Bilirubin Total", "5", "mg/dL", "0.1 - 1.2"], ["Bilirubin Direct", "3", "mg/dL", "< 0.3"], ["Albumin", "2.4", "g/dL", "3.5 - 5.2"], ["INR", "2.1", "", "0.9 - 1.1"]];
  const p = run(rows);
  assert.match(p.findings.find((f) => f.pattern === "chronic_liver_disease_pattern")?.headline ?? "", /مشکل مزمن کبد/);
  assert.doesNotMatch(p.findings.find((f) => f.pattern === "coagulation_abnormal")?.must_say ?? "", /وقتی خروجِ صفرا مختل است/);
});

test("P188-1d کارتِ توانِ ساختِ کبد زیرِ بیلی‌روبینِ بالا می‌ماند و فقط «اگر زردی» را از هشدارِ اورژانس برمی‌دارد", () => {
  const rows = [["Bilirubin Total", "4", "mg/dL", "0.1 - 1.2"], ["Bilirubin Direct", "3", "mg/dL", "< 0.3"], ["Alkaline Phosphatase", "640", "U/L", "80 - 306"],
    ["ALT", "118", "U/L", "< 41"], ["Albumin", "3.0", "g/dL", "3.5 - 5.2"], ["PT", "16", "sec", "11 - 13.5"]];
  const f = run(rows).findings.find((x) => x.pattern === "liver_synthetic_dysfunction");
  assert.ok(f);
  const w = f.warnings.join(" ");
  assert.match(w, /گیجی یا خواب‌آلودگی/);
  assert.doesNotMatch(w, /اگر زردی/);
});

test("P188-2 GGT ِ ۶۱۰ و بیلی‌روبینِ مستقیمِ ۴٫۴ با عدد نقل می‌شوند", () => {
  const t = text(run(S06));
  assert.match(t, /GGT 610/);
  assert.match(t, /بیلی‌روبینِ مستقیم 4\.4/);
});

test("P188-3 کم‌جذبیِ ویتامین K فقط کنارِ زردیِ انسدادی", () => {
  const coag = (p) => p.findings.find((f) => f.pattern === "coagulation_abnormal")?.must_say ?? "";
  assert.match(coag(run(S06)), /ویتامین K/);
  const noBili = S06.filter((r) => !/Bilirubin/.test(r[0]));
  assert.doesNotMatch(coag(run(noBili)), /ویتامین K/);
});

test("P188-5 بازهٔ بیلی‌روبینِ تام در متن همان بازهٔ چاپیِ برگه (۰٫۱–۱٫۲) است، نه بازهٔ موتور (۰–۱٫۴)", () => {
  const t = text(run(S06));
  assert.match(t, /0\.1–1\.2/);
  assert.doesNotMatch(t, /0–1\.4/);
});

test("P188-6 «بیشتر به انسداد» فقط با ALPِ انسدادیِ همین برگه؛ زردیِ الکلی (ALPِ طبیعی) هر دو علت را می‌گوید", () => {
  const dd = (p) => p.findings.find((f) => f.pattern === "bilirubin_direct_dominant")?.must_say ?? "";
  assert.match(dd(run(S06)), /بیشتر به انسداد/);
  const alc = dd(run([["AST", "110", "U/L", "< 40"], ["ALT", "45", "U/L", "< 41"], ["GGT", "350", "U/L", "< 55"], ["Alkaline Phosphatase", "200", "U/L", "80 - 306"],
    ["Bilirubin Total", "5", "mg/dL", "0.1 - 1.2"], ["Bilirubin Direct", "3", "mg/dL", "< 0.3"]]));
  assert.ok(alc, "bilirubin_direct_dominant باید روشن باشد");
  assert.doesNotMatch(alc, /بیشتر به انسداد/);
  assert.match(alc, /مجاری صفراست یا از خودِ سلول‌های کبد/);
});

test("P188-7 «لیستِ کاملِ داروها» در فهرستِ نهاییِ S06 فقط یک بار (کامل‌ترینش) می‌آید", async () => {
  const { buildEngineRecommendations, condenseRecommendations } = await import("./prompt.js");
  const e = runEngine({ patient: { sex: "مرد", age: "55" }, tests: S06.map(([name, value, unit, reference]) => ({ name, value, unit, reference })) });
  const recs = condenseRecommendations(buildEngineRecommendations(runPatterns(e), e));
  const meds = recs.filter((r) => /لیست کامل داروها/.test(r));
  assert.deepEqual(meds, ["لیست کامل داروها، مکمل‌ها و سابقه مصرف الکل را همراه ببرید."]);
});
