// P233 — سه اصلاحِ متن و نمایش از گزارشِ باتِ بازبینی (۲۰۲۶-۱۲-۰۷):
//   ۱) چربیِ خونِ کودک (<۱۶ سال، غیر از LDL خیلی بالا): بی‌هشدارِ «حملهٔ قلبی/سکته» و بی‌«استاتین»؛
//   ۲) ردیفِ تخفیف‌یافته با بازهٔ برگه (P116 / printedNormal): جدول همان بازهٔ برگه را نشان می‌دهد؛
//   ۳) حذفِ سرواژهٔ انگلیسیِ «IZiNCG» از متنِ رویِ سرمِ بیمار.
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { tableRangeOverride } from "./printed.js";

const row = (name, value, unit = "", reference = "") => ({
  name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}),
});

test("P233-1: کودک ۶ ساله با LDL 117 هشدارِ حملهٔ قلبی/سکته و استاتین نمی‌گیرد", () => {
  const e = runEngine({
    patient: { age: 6, sex: "M" },
    tests: [row("LDL", 117, "mg/dL"), row("Cholesterol", 180, "mg/dL")],
  });
  const p = runPatterns(e);
  const f = p.findings.find((x) => x.pattern === "dyslipidemia");
  assert.ok(f, "یافتهٔ چربی باید ساخته شود");
  assert.match(f.must_say, /مطلوب زیر ۱۱۰ در این سن/);
  assert.doesNotMatch(f.must_say, /حملهٔ قلبی|سکته/);
  assert.doesNotMatch(f.action, /استاتین|سطح خطر قلبی/);
  assert.match(f.action, /پزشکِ اطفال/);
});

test("P233-1b: بزرگسال با LDL 150 همچنان متن و دستورِ بزرگسال را می‌گیرد", () => {
  const e = runEngine({
    patient: { age: 45, sex: "M" },
    tests: [row("LDL", 150, "mg/dL")],
  });
  const f = runPatterns(e).findings.find((x) => x.pattern === "dyslipidemia");
  assert.ok(f);
  assert.match(f.must_say, /حملهٔ قلبی/);
  assert.match(f.action, /استاتین/);
});

test("P233-2: ردیفِ printedNormal در جدول بازهٔ چاپ‌شدهٔ برگه را نشان می‌دهد (نه بازهٔ باریک‌ترِ موتور)", () => {
  // کودک ۷ ساله: بازهٔ موتور MCV 77–95 است؛ برگه 75–96 چاپ کرده ⇒ P116 تخفیف می‌دهد ⇒ جدول باید 75–96 نشان دهد.
  const eKid = runEngine({
    patient: { age: 7, sex: "M" },
    tests: [row("MCV", 76.3, "fL", "75-96")],
  });
  const mcv = eKid.graded.find((x) => x.test === "MCV");
  assert.equal(mcv.printedNormal, true);
  const ovKid = tableRangeOverride(eKid, mcv);
  assert.ok(ovKid, "ردیفِ printedNormal باید بازهٔ جدول را از برگه بگیرد");
  assert.equal(ovKid.range, "75–96");
  assert.equal(ovKid.refSource, "بازهٔ چاپ‌شدهٔ همین برگه");

  // بزرگسال با بازهٔ یک‌طرفه («up to 49» در printedRanges نمی‌آید، ولی روی g.printedRange هست):
  const eGgt = runEngine({
    patient: { age: 44, sex: "M" },
    tests: [row("GGT", 46.2, "U/L", "up to 49")],
  });
  const ggt = eGgt.graded.find((x) => x.test === "GGT");
  assert.equal(ggt.printedNormal, true);
  const ovGgt = tableRangeOverride(eGgt, ggt);
  assert.ok(ovGgt);
  assert.equal(ovGgt.range, "up to 49");
});

test("P233-3: متنِ رویِ سرمِ بیمار سرواژهٔ انگلیسیِ IZiNCG ندارد", () => {
  const ok = runPatterns(runEngine({
    patient: { age: 30, sex: "F" },
    tests: [row("Zinc", 80, "µg/dL")],
  })).findings.find((x) => x.rule_id === "zinc_status");
  assert.ok(ok);
  assert.doesNotMatch(ok.must_say, /IZiNCG/);
  assert.match(ok.must_say, /مرجعِ بین‌المللیِ روی/);

  const low = runPatterns(runEngine({
    patient: { age: 30, sex: "F" },
    tests: [row("Zinc", 55, "µg/dL")],
  })).findings.find((x) => x.rule_id === "zinc_status");
  assert.ok(low);
  assert.doesNotMatch(low.must_say, /IZiNCG/);
  assert.match(low.must_say, /مرجعِ بین‌المللیِ روی/);
});
