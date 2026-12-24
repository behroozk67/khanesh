// P216 (برگهٔ S29، ۲۰۲۶-۱۲-۰۳): تومورمارکرِ بالا — جمع‌بندیِ موتور، دستورِ مشخص، هشدارِ قاعدگیِ CA 125؛ و ردیفِ نشناختهٔ بیرون از بازه.
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { engineSummary, buildEngineRecommendations, unreadOutOfRange, withUnreadOutOfRange } from "./prompt.js";

const r = (name, value, unit, reference) => ({ name, value, unit, reference });
const S29 = [r("CA 125", "52", "U/mL", "< 35"), r("CA 19-9", "44", "U/mL", "< 37"), r("CEA", "2.4", "ng/mL", "< 5"), r("AFP", "2.1", "ng/mL", "< 8.5"),
  r("Hemoglobin", "12.6", "g/dL", "12 - 16"), r("Platelet", "260", "10*3/µL", "150 - 450")];
const run = (tests, patient = { age: 39, sex: "F" }) => { const e = runEngine({ tests, patient }); return { e, p: runPatterns(e) }; };
const MENSES = "اگر نمونه در روزهای قاعدگی گرفته شده، این را به پزشک بگویید؛ CA 125 در قاعدگی هم می‌تواند بالا برود.";
const ACT = "این هفته برگه را به پزشک نشان دهید. پزشک با علائم و معاینه تصمیم می‌گیرد که آزمایش تکرار شود یا تصویربرداری لازم است.";

test("P216-1: S29 — جمع‌بندی از موتور با نام‌ها و «تشخیصِ سرطان نیست»؛ دستورِ مشخص؛ هشدارِ قاعدگی", () => {
  const { e, p } = run(S29);
  assert.equal(p.overall_urgency, "this_week");
  assert.equal(engineSummary(e, p), "CA 125 و CA 19-9 روی برگهٔ شما بالاتر از محدودهٔ چاپ‌شده هستند. یک عددِ بالا در تومورمارکر تشخیصِ سرطان نیست و در بیماری‌های خوش‌خیم هم دیده می‌شود.");
  assert.deepEqual(buildEngineRecommendations(p, e), [ACT, MENSES]);
});

test("P216-2: هشدارِ قاعدگی فقط برای CA 125ِ بالا در زنِ زیرِ ۵۵ و غیرباردار", () => {
  const recs = (tests, pt) => { const { e, p } = run(tests, pt); return buildEngineRecommendations(p, e); };
  assert.ok(!recs(S29, { age: 60, sex: "F" }).includes(MENSES));
  assert.ok(!recs(S29, { age: 39, sex: "F", pregnant: true }).includes(MENSES));
  assert.ok(!recs(S29.filter((t) => t.name !== "CA 125"), { age: 39, sex: "F" }).includes(MENSES));
  assert.equal(engineSummary(...Object.values(run(S29.filter((t) => t.name !== "CA 125")))), "CA 19-9 روی برگهٔ شما بالاتر از محدودهٔ چاپ‌شده است. یک عددِ بالا در تومورمارکر تشخیصِ سرطان نیست و در بیماری‌های خوش‌خیم هم دیده می‌شود.");
});

test("P216-3: برگهٔ مخلوط (کم‌خونیِ فقرِ آهن + تومورمارکرِ بالا) ⇒ جمع‌بندی با مدل؛ زمان‌بندیِ «این هفته» تکرار نمی‌شود و جملهٔ محتوا می‌ماند", () => {
  const { e, p } = run([...S29.filter((t) => t.name !== "Hemoglobin"), r("Hemoglobin", "9.1", "g/dL", "12 - 16"), r("MCV", "70", "fL", "80-100"), r("Ferritin", "5", "ng/mL", "13-150")]);
  assert.equal(engineSummary(e, p), null);
  const recs = buildEngineRecommendations(p, e);
  assert.ok(!recs.includes(ACT), recs.join(" | "));
  assert.ok(recs.includes("پزشک با علائم و معاینه تصمیم می‌گیرد که آزمایش تکرار شود یا تصویربرداری لازم است."), recs.join(" | "));
});

test("P216-4: unreadOutOfRange فقط با عددِ ساده، بازهٔ پارس‌شدنی و ردیفِ بی‌تعارض ادعا می‌کند", () => {
  // P249: ردیفِ تکراریِ هم‌جهت بیرون از بازه («D=9 و D=9» یا «130 و 132») نباید گم شود؛ فقط تعارض («D=9 و D=2») سکوت می‌گیرد.
  const rows = [r("CA 12S", "52", "U/mL", "< 35"), r("X", "۶٫۸", "", "3.5 - 5.1"), r("Y", "4.2", "", "3.5 - 5.1"), r("Z", "1,200", "", "< 35"),
    r("W", "52", "", "Negative"), r("D", "9", "", "< 5"), r("D", "2", "", "< 5"), r("L", "2", "", "> 10")];
  assert.deepEqual(unreadOutOfRange(["CA 12S", "X", "Y", "Z", "W", "D", "L"], rows).map((o) => o.name), ["CA 12S", "X", "L"]);
  assert.equal(withUnreadOutOfRange("الف.", [], false), "الف.");
  assert.match(withUnreadOutOfRange("الف.", unreadOutOfRange(["CA 12S"], rows), true), /^الف\. ردیفِ «CA 12S»/);
});

test("P216-5: AFPِ بالا در بارداری قالبِ «تومورمارکرِ بالا … تصویربرداری» نمی‌گیرد؛ CA 125ِ کنارش می‌گیرد", () => {
  const PREG = { age: 30, sex: "F", pregnant: true };
  const afp = r("AFP", "35", "ng/mL", "< 8.5");
  const only = run([afp], PREG);
  assert.equal(engineSummary(only.e, only.p), null);
  assert.ok(!buildEngineRecommendations(only.p, only.e).includes(ACT));
  const both = run([afp, r("CA 125", "52", "U/mL", "< 35")], PREG);
  assert.match(engineSummary(both.e, both.p), /^CA 125 روی برگهٔ شما بالاتر از محدودهٔ چاپ‌شده است\./);
});

test("P216-6: سه نشانگرِ بالا با «،» و «و» پیش از آخری", () => {
  const { e, p } = run([r("CA 125", "52", "U/mL", "< 35"), r("CA 19-9", "44", "U/mL", "< 37"), r("CEA", "7", "ng/mL", "< 5")], { age: 60, sex: "F" });
  assert.match(engineSummary(e, p), /^CEA، CA 125 و CA 19-9 روی برگهٔ شما بالاتر از محدودهٔ چاپ‌شده هستند\./);
});
