// P186 — برگهٔ S05: MCVِ مرزی «طبیعی» هم نامیده می‌شد، تیتر «گلبول‌ها کم‌اند» با RBCِ طبیعی، و نوتروفیلِ محاسبه‌شده بی‌واژهٔ «پایین».
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { engineClosingBlocks, notNormalKeys } from "./printed.js";

const ROWS = (o = {}) => [
  ["WBC", "3.9", "10*3/µL", "4.5 - 13.5"], ["RBC", o.rbc ?? "4.55", "10*6/µL", "4.0 - 5.2"],
  ["Hemoglobin", "11.3", "g/dL", "11.5 - 15.5"], ["MCV", o.mcv ?? "77.0", "fL", "77 - 95"], ["MCH", "24.8", "pg", "25 - 33"],
  o.neut ?? ["Neutrophils", "31", "%", "40 - 70"], ["Ferritin", "6", "ng/mL", "13 - 150"],
];
const run = (rows, age = "12") => {
  const e = runEngine({ patient: { sex: "زن", age }, tests: rows.map(([name, value, unit, reference]) => ({ name, value, unit, reference })) });
  return { e, p: runPatterns(e) };
};
const find = (r, re) => r.p.findings.find((f) => re.test(f.pattern));

test("P186-1 MCVِ ۷۷ی که متن «مرزی» می‌خواند در فهرستِ «طبیعی‌اند» نیست", () => {
  const r = run(ROWS());
  assert.deepEqual(notNormalKeys(r.p), ["MCV"]);
  const closing = engineClosingBlocks(r.e, r.p);
  assert.match(closing, /مواردی که در محدودهٔ طبیعی‌اند/);
  assert.doesNotMatch(closing, /MCV/);
});

test("P186-1b MCVِ آشکارا پایین یا طبیعی not_normal نمی‌سازد", () => {
  assert.deepEqual(notNormalKeys(run(ROWS({ mcv: "68" })).p), []);
});

test("P186-2 تیتر: «کم» فقط با RBCِ پایین؛ MCVِ داخلِ بازه «رو به کوچکی»", () => {
  assert.equal(find(run(ROWS()), /^microcytic/).headline, "خون شما کم‌خونی نشان می‌دهد و گلبول‌های قرمز آن رو به کوچکی هستند");
  assert.equal(find(run(ROWS({ rbc: "3.5", mcv: "68" })), /^microcytic/).headline, "گلبول‌های قرمز شما کم و کوچک‌تر از حد معمول هستند");
  assert.equal(find(run(ROWS({ mcv: "68" })), /^microcytic/).headline, "خون شما کم‌خونی نشان می‌دهد و گلبول‌های قرمز آن کوچک‌تر از حد معمول هستند");
});

test("P186-3 نوتروفیلِ درصدی: درصدِ چاپ‌شده، سپس شمارشِ محاسبه‌شده با برچسب و «پایین‌تر»", () => {
  const t = find(run(ROWS()), /^leukopenia/).must_say;
  assert.match(t, /نوتروفیل شما ٪31 است \(حد طبیعی روی برگه ٪40–70\)\. شمارشِ مطلقِ آن \(محاسبه‌شده از همین درصد و تعدادِ گلبول‌های سفید\) 1209 است \(حد طبیعی [^)]+\)، که پایین‌تر از حد طبیعی است\./);
});

test("P186-3b نوتروفیلِ مطلقِ چاپ‌شده: عدد و «پایین‌تر»", () => {
  const t = find(run(ROWS({ neut: ["Neutrophils Absolute", "900", "/µL", "1500 - 8000"] })), /^leukopenia/).must_say;
  assert.match(t, /نوتروفیل شما 900 است .*که آن هم پایین‌تر از حد طبیعی است\./);
});

test("P186-3c درصدِ داخلِ بازهٔ چاپی ولی شمارشِ مطلقِ پایین: «پایین» فقط دربارهٔ شمارش", () => {
  const t = find(run(ROWS({ neut: ["Neutrophils", "45", "%", "40 - 70"] }).map((r) => (r[0] === "WBC" ? ["WBC", "2.5", "10*3/µL", "4.5 - 13.5"] : r))), /^leukopenia/).must_say;
  assert.match(t, /٪45 است \(حد طبیعی روی برگه ٪40–70\)\. شمارشِ مطلقِ آن [^.]*1125 است[^.]*پایین‌تر از حد طبیعی است\./);
  assert.doesNotMatch(t, /که آن هم پایین‌تر/);
});

test("P186-3d درصدِ بی بازهٔ چاپی «پایین» خوانده نمی‌شود و شمارشِ مطلق در متن می‌ماند", () => {
  const rows = (wbc, pct) => [["WBC", wbc, "10^3/uL", "4.0 - 10.0"], ["Neutrophils", pct, "%", null]];
  for (const [wbc, pct, anc] of [["2.2", "75", "1650"], ["1.2", "60", "720"]]) {
    const e = runEngine({ patient: { sex: "مرد", age: "30" }, tests: rows(wbc, pct).map(([name, value, unit, reference]) => ({ name, value, unit, reference })) });
    const t = find({ p: runPatterns(e) }, /^leukopenia/).must_say;
    assert.match(t, new RegExp(`نوتروفیل شما ٪${pct} است\\. شمارشِ مطلقِ آن [^.]*${anc} است`));
    assert.doesNotMatch(t, new RegExp(`٪${pct} است، که`));
  }
});

test("P186-4 لحنِ والد: تیتر جمله‌ای درست دربارهٔ فرزند است", () => {
  const t = find(run(ROWS({ mcv: "65" }), "4"), /^microcytic/).headline;
  assert.equal(t, "خون فرزندتان کم‌خونی نشان می‌دهد و گلبول‌های قرمز آن کوچک‌تر از حد معمول هستند");
});
