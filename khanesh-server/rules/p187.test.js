// P187 — برگهٔ S05: کفِ هموگلوبین در برابرِ بازهٔ چاپی، درصدِ لنفوسیت، و بازهٔ جدول.
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import * as printed from "./printed.js";

const row = (name, value, unit, reference) => ({ name, value, unit, reference: reference ?? null });
const run = (tests, patient) => { const e = runEngine({ patient, tests }); return { e, p: runPatterns(e) }; };
const g = (r, k) => r.e.graded.find((x) => x.test === k);
const hb = (value, ref, patient) => g(run([row("Hemoglobin", value, "g/dL", ref)], patient), "HGB");

test("P187-1 بازهٔ برگه Hbِ زیرِ مرزِ کم‌خونی را «طبیعی» نمی‌کند", () => {
  for (const [value, ref, patient] of [
    ["11.7", "11.5 - 15.5", { sex: "زن", age: "12" }],
    ["11.7", "11.5 - 15.5", { sex: "زن", age: "30" }],
    ["11.2", "11 - 14", { sex: "زن", age: "8" }],
    ["11.7", "11.5 - 15.5", { sex: "مرد", age: "12" }],
    ["12.7", "12.5 - 16", { sex: "مرد", age: "15" }],
  ]) {
    const x = hb(value, ref, patient);
    assert.equal(x.abnormal, true, `${patient.sex} ${patient.age} ${value}`);
    assert.equal(x.dir, "low");
  }
});

test("P187-1b گروه‌های بیرون از تصمیم و عددِ بالای کف مثلِ قبل", () => {
  // مردِ ۳۰: کفِ موتور ۱۳٫۷ بالاتر از مرزِ WHO — بازهٔ برگه هنوز تخفیف می‌دهد.
  assert.equal(hb("13.4", "13 - 17", { sex: "مرد", age: "30" }).abnormal, false);
  assert.equal(hb("12.0", "11.5 - 15.5", { sex: "زن", age: "12" }).abnormal, false);
  assert.equal(hb("10.8", "10.5 - 14", { sex: "زن", age: "3" }).abnormal, false);
  // P187-R: بارداری و ۷۰ سال به بالا مثلِ قبل.
  assert.equal(hb("10.8", "10.5 - 14", { sex: "زن", age: "30", pregnant: true, gestWeeks: 20 }).abnormal, false);
  assert.equal(hb("11.7", "11.5 - 15.5", { sex: "زن", age: "72" }).abnormal, false);
});

test("P187-4 «تعدادشان کم است» فقط با RBCِ پایین؛ RBCِ بالا عددش گفته می‌شود", () => {
  const card = (rbc) => run([
    row("Hemoglobin", "11.7", "g/dL", "11.5 - 15.5"), row("MCV", "86", "fL", "80 - 100"),
    ...(rbc ? [row("RBC", rbc, "10*6/µL", "4.0 - 5.2")] : []),
  ], { sex: "زن", age: "30" }).p.findings.find((f) => f.pattern === "normocytic_anemia").must_say;
  for (const rbc of [null, "4.2", "5.6"]) {
    assert.match(card(rbc), /ولی هموگلوبین کم است \(کم‌خونیِ نورموسیتیک\)/, String(rbc));
    assert.doesNotMatch(card(rbc), /تعدادشان کم/, String(rbc));
  }
  assert.match(card("3.4"), /تعدادشان کم است/);
  assert.match(card("5.6"), /تعداد گلبول قرمز 5\.6 است \(حد طبیعی [^)]+\) و بالاتر از حد طبیعی است/);
  assert.doesNotMatch(card("4.2"), /بالاتر از حد طبیعی/);
});

test("P187-5 لحنِ والد: جملهٔ درصدی که کارت گفته در بلوکِ پایانی تکرار نمی‌شود", () => {
  const e = run(S05, GIRL).e;
  const shifted = /لنفوسیت ٪58 است و روی برگه/;
  assert.match(printed.normalRangeParagraph(e), shifted);
  for (const who of ["شما", "فرزندتان", "نوزاد"]) assert.doesNotMatch(printed.normalRangeParagraph(e, { said: `لنفوسیت ${who} ٪58 است` }), shifted, who);
});

const S05 = [
  row("WBC", "3.9", "10*3/µL", "4.5 - 13.5"), row("RBC", "4.55", "10*6/µL", "4.0 - 5.2"), row("Hemoglobin", "11.3", "g/dL", "11.5 - 15.5"),
  row("MCV", "77", "fL", "77 - 95"), row("MCH", "24.8", "pg", "25 - 33"), row("Neutrophils", "31", "%", "40 - 70"),
  row("Lymphocytes", "58", "%", "25 - 50"), row("Monocytes", "8", "%", "2 - 10"),
];
const GIRL = { sex: "زن", age: "12" };

test("P187-2 لنفوسیت ٪۵۸ از «طبیعی‌اند» بیرون است و جملهٔ خودش را دارد", () => {
  const r = run(S05, GIRL);
  const closing = printed.engineClosingBlocks(r.e, r.p);
  const list = closing.slice(closing.indexOf("طبیعی‌اند"), closing.indexOf("لنفوسیت"));
  assert.match(list, /مونوسیت/);
  assert.match(closing, /لنفوسیت ٪58 است و روی برگه بالا حساب شده \(بازهٔ برگه ٪25–50\)، ولی شمارشِ واقعیِ آن طبیعی است\. درصدش بالا دیده می‌شود چون سهمِ نوتروفیل کم شده است\./);
  assert.equal(closing.match(/لنفوسیت/g).length, 1);
  assert.equal(printed.pctMismatchFa(r.e, g(r, "LYMPH_ABS")), "درصد بالا، شمارشِ واقعی طبیعی");
  assert.equal(printed.pctMismatchFa(r.e, g(r, "MONO_ABS")), null);
});

test("P187-2b بی نوتروفیلِ پایین جملهٔ «سهمِ نوتروفیل» نمی‌آید", () => {
  const r = run([row("WBC", "5", "10*3/µL", "4 - 11"), row("Neutrophils", "42", "%", "40 - 70"), row("Lymphocytes", "55", "%", "20 - 45"), row("Creatinine", "0.8", "mg/dL", "0.5 - 1.1")], { sex: "زن", age: "30" });
  const closing = printed.engineClosingBlocks(r.e, r.p);
  assert.match(closing, /لنفوسیت ٪55 است و روی برگه بالا حساب شده/);
  assert.doesNotMatch(closing, /سهمِ نوتروفیل/);
});

test("P187-3 بازهٔ جدول: برگه وقتی حکم یکی است و ردیفِ سنی نیست", () => {
  const r = run(S05, GIRL);
  assert.equal(printed.tableRangeOverride(r.e, g(r, "HGB")).range, "11.5–15.5");
  assert.equal(printed.tableRangeOverride(r.e, g(r, "MCH")).range, "25–33");
  assert.equal(printed.tableRangeOverride(r.e, g(r, "MCV")).range, "77–95");
  assert.equal(printed.tableRangeOverride(r.e, g(r, "WBC")), null);
});

test("P187-3b بارداری: بازهٔ برگه جای بازهٔ بارداری نمی‌نشیند", () => {
  const r = run([row("Hemoglobin", "13", "g/dL", "12 - 16"), row("Platelet", "230", "10*3/µL", "150 - 450")], { sex: "زن", age: "30", pregnant: true, gestWeeks: 10 });
  for (const k of ["HGB", "PLT"]) assert.equal(printed.tableRangeOverride(r.e, g(r, k)), null, k);
});
