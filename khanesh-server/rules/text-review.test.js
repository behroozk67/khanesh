// ============================================================
// بازبینیِ متنِ بیمار (۲۰۲۶-۱۲-۲۲)
//
// این آزمون‌ها حکمِ بالینی نمی‌سازند؛ فقط متنِ قطعیِ مسیرهای بدونِ مدل را
// از نظرِ اصطلاحاتِ داخلی و عبارت‌های قدیمیِ «موتور» می‌سنجند. هدف این است
// که اصلاحِ امروز با افزودنِ قاعده یا بازنویسیِ متن دوباره برنگردد.
// ============================================================

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "acorn";
import * as walk from "acorn-walk";

import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { ungradedFa } from "./patterns_utils.js";
import { neonatalContextText } from "./neonatal.js";
import { explain, referenceRow } from "./referenceContext.js";
import {
  ENGINE_SYSTEM_PROMPT,
  buildAllNegativeResult,
  buildEngineFallbackResult,
  buildNormalResult,
  buildUninterpretedResult,
  specimenLine,
} from "./prompt.js";

const row = (name, value, reference = null, unit = null) => ({
  name,
  value: String(value),
  ...(reference ? { reference } : {}),
  ...(unit ? { unit } : {}),
});

const run = (rows, patient = { age: 40, sex: "M" }) =>
  runEngine({ patient, tests: rows });

const patientText = (r) => [
  r.summary,
  r.interpretation,
  ...(r.general_recommendations ?? []),
  ...(r.warnings ?? []),
  ...(r.critical_verbatim ?? []),
].filter((s) => typeof s === "string").join("\n");

// واژه‌هایی که فقط در کد و لاگ معنا دارند و نباید در متنِ بیمار باشند.
const INTERNAL_TERMS = /موتور|must_say|rule_id|\bfinding(s)?\b|\bgroup\b/;
// عبارت‌های قدیمی که با متنِ تازه جایگزین شده‌اند.
const OLD_WORDING = /مقادیری که موتور|توضیح آماده‌ای نداریم|طبیعی» نمی‌گوییم|دربارهٔ آن‌ها حکمی نمی‌دهیم|موتور هنوز/;

const PANELS = [
  ["CBC طبیعی", [row("Hemoglobin", "14", null, "g/dL"), row("WBC", "6.5", null, "10^3/uL"), row("Platelets", "250", null, "10^3/uL")]],
  ["هموگلوبین و هماتوکریت بالا", [row("Hemoglobin", "18", null, "g/dL"), row("Hematocrit", "54", null, "%")]],
  ["لنفوسیت خارج از بازه", [row("Lymph#", "4.2", "1-2.8", "10^3/uL")]],
  ["PCT مبهم", [row("PCT", "4.32")]],
  ["PSA", [row("PSA", "4.2", null, "ng/mL")]],
  ["قند و HbA1c", [row("FBS", "250", null, "mg/dL"), row("HbA1c", "8.5", null, "%")]],
  ["کودک", [row("Hemoglobin", "9", null, "g/dL")], { age: 6, sex: "M" }],
  ["نوزاد", [row("Bilirubin Total", "12", null, "mg/dL")], { age: "2 days", sex: "M" }],
  ["بارداری", [row("Hemoglobin", "10.5", null, "g/dL")], { age: 32, sex: "F", pregnant: true }],
  ["کشتِ ادرارِ مثبت", [row("Nitrite", "Positive"), row("Culture", "E. coli"), row("Colony Count", "> 100000", null, "CFU/mL")]],
  ["واحدِ نامعتبر", [row("T3", "3.2", "0.52 - 2.1", "mmol/L"), row("TSH", "3.0", null, "mIU/L")]],
  ["ردیفِ تفسیرنشده", [row("Retic", "2.0", null, "%")]],
  ["چند یافته هم‌زمان", [row("Hemoglobin", "9.2", null, "g/dL"), row("MCV", "70", null, "fL"), row("Ferritin", "6", null, "ng/mL"), row("FBS", "250", null, "mg/dL")]],
];

for (const [label, tests, patient] of PANELS) {
  test(`متنِ بیمار بدون اصطلاح داخلی — ${label}`, () => {
    const e = run(tests, patient ?? undefined);
    const p = runPatterns(e);
    const r = p.findings.length ? buildEngineFallbackResult(e, p) : buildNormalResult(e);
    const text = patientText(r);
    assert.doesNotMatch(text, INTERNAL_TERMS, `${label}: ${text}`);
    assert.doesNotMatch(text, OLD_WORDING, `${label}: ${text}`);
  });
}

test("مسیرهای بدونِ مدل: normal / all-negative / uninterpreted", () => {
  const normal = buildNormalResult(run([row("Hemoglobin", "14", null, "g/dL")]));
  assert.doesNotMatch(patientText(normal), INTERNAL_TERMS);

  const allNegative = buildAllNegativeResult({ qual: { A: "Negative", B: "Negative" } });
  assert.doesNotMatch(patientText(allNegative), INTERNAL_TERMS);

  const uninterpreted = buildUninterpretedResult(["Zzqx Marker"]);
  assert.doesNotMatch(patientText(uninterpreted), INTERNAL_TERMS);

  const recognized = buildUninterpretedResult([], { recognized: true });
  assert.doesNotMatch(patientText(recognized), INTERNAL_TERMS);

  const partial = buildUninterpretedResult(["Zzqx Marker"], { readNegative: 6 });
  assert.doesNotMatch(patientText(partial), INTERNAL_TERMS);
});

test("پیامِ ردیفِ بی‌قاعده با عبارتِ قابل‌فهمِ تازه آمده است", () => {
  const e = run([row("Retic", "2.0", null, "%")], { age: 40, sex: "M" });
  const p = runPatterns(e);
  const f = p.findings.find((x) => x.rule_id === "unmatched_abnormal");
  assert.ok(f, "پیش‌شرط: این پنل باید به تورِ بی‌قاعده برسد");
  assert.match(f.must_say, /توضیح اختصاصی در حال حاضر در دسترس نیست/);
  assert.doesNotMatch(f.must_say, /توضیح آماده‌ای نداریم/);
});

test("پرامپتِ بازنویسی واژهٔ داخلی و نامِ محصول را روشن کرده است", () => {
  assert.match(ENGINE_SYSTEM_PROMPT, /آزمایار اپ/);
  assert.match(ENGINE_SYSTEM_PROMPT, /اصطلاحات داخلیِ پیاده‌سازی/);
  assert.doesNotMatch(ENGINE_SYSTEM_PROMPT, /تو دستیار «آزمایار» هستی/);
});

test("مقایسهٔ بازهٔ چاپی و مرجعِ آزمایار اپ واژهٔ داخلی ندارد", () => {
  const e = run([row("FBS", "104", "70-110", "mg/dL")], { age: 35, sex: "F" });
  const out = { summary: "", interpretation: "" };
  explain(out, e);
  assert.match(out.interpretation, /محدودهٔ مرجعِ آزمایار اپ/);
  assert.doesNotMatch(out.interpretation, /موتور/);
  const g = e.graded.find((x) => x.test === "GLU_F");
  const rr = referenceRow(e, g);
  assert.match(rr.refSource, /مرجع آزمایار اپ/);
  assert.doesNotMatch(rr.refSource, /موتور/);
});

// پرامپتِ سیستم باید برای منع‌کردن، نامِ همین واژه‌ها را بیاورد؛ فقط همان قالب مستثنی است.
// لاگ‌های server.js داخلی‌اند؛ این جارو فقط رشته‌های قاعده‌ها را می‌سنجد که می‌توانند به بیمار برسند.
test("هیچ قاعده‌ای واژهٔ داخلی «موتور» یا «توضیح آماده» را در متن بیمار نمی‌گذارد", () => {
  const dir = path.dirname(fileURLToPath(import.meta.url));
  const hits = [];
  for (const name of fs.readdirSync(dir)) {
    if (!name.endsWith(".js") || name.endsWith(".test.js")) continue;
    const file = path.join(dir, name);
    const src = fs.readFileSync(file, "utf8");
    const ast = parse(src, { ecmaVersion: "latest", sourceType: "module", locations: true });
    walk.simple(ast, {
      Literal(node) {
        if (typeof node.value === "string" && /موتور|توضیح آماده/.test(node.value) && !node.value.includes("تو دستیار «آزمایار اپ» هستی")) {
          hits.push(`${name}:${node.loc.start.line}`);
        }
      },
      TemplateElement(node) {
        if (node.value.cooked && /موتور|توضیح آماده/.test(node.value.cooked) && !node.value.cooked.includes("تو دستیار «آزمایار اپ» هستی")) {
          hits.push(`${name}:${node.loc.start.line}`);
        }
      },
    });
  }
  assert.deepEqual(hits, [], `واژهٔ داخلی در قاعده‌ها: ${hits.join("، ")}`);
});

test("خطِ ردیف‌های ادرار ۲۴ساعته واژهٔ داخلی ندارد", () => {
  const e = run([
    row("Urine Prot/24h", "153", null, "mg/24h"),
    row("Urine Volume/24h", "1700", null, "mL"),
  ], { age: 45, sex: "F" });
  const p = runPatterns(e);
  const line = specimenLine(e.specimen, p.findings);
  assert.ok(line, "پیش‌شرط: ردیفِ ادرارِ ۲۴ساعته باید خطِ specimen بسازد");
  assert.doesNotMatch(line, INTERNAL_TERMS);
  assert.doesNotMatch(line, OLD_WORDING);
});

test("متن‌های جایگزینِ نوزاد و ردیفِ بی‌حکم واژهٔ داخلی ندارند", () => {
  const ungraded = ungradedFa({ ungraded: { X: { reason: "other" } } }, "X", "هموگلوبین");
  assert.equal(ungraded, "هموگلوبین روی برگهٔ شما چاپ شده، ولی این مورد ارزیابی نشده است");

  const neonatal = neonatalContextText({
    age: "2 days",
    graded: [],
    ungraded: { X: { reason: "neonatal_no_range", value: 1 } },
  });
  assert.match(neonatal, /در دسترس نیست/);
  assert.doesNotMatch(neonatal, /موتور/);
});
