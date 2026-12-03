// node docs/test-sheets/baseline.mjs [S03 ...]  →  خروجیِ مرجع: کلِ مسیرِ سرور با «خواندنِ عکسِ بی‌خطا» و مدلِ متنیِ خاموش.
// هیچ درخواستی بیرون نمی‌رود: fetch به‌طور کامل جایگزین شده است.
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SHEETS, imageName } from "./sheets.mjs";

const DIR = path.dirname(fileURLToPath(import.meta.url));
Object.assign(process.env, {
  NODE_ENV: "test", PORT: "0", AVALAI_API_KEY: "offline", HORMOUZ_API_KEY: "", AUTH_REQUIRED: "false", REQUIRE_PAYMENT: "false",
  USE_GRAPH: "false", ALLOW_LEGACY_PATH: "false", ALLOWED_ORIGINS: "", RATE_LIMIT_MAX: "10000", TRUST_PROXY: "", RECONCILE_MS: "0",
  DB_FILE: path.join(fs.mkdtempSync(path.join(os.tmpdir(), "sheets-db-")), "t.sqlite"),
});
let server;
const createServer = http.createServer;
http.createServer = (...a) => (server = createServer.apply(http, a));

export const ocrOf = (p) => ({
  patient: { age: p.patient.age, sex: p.patient.sex, sample_date: "1405/09/08" },
  tests: p.sections.flatMap(([section, rows]) => rows.map(([name, value, unit, reference, flag]) =>
    ({ name, value, unit: unit || null, reference: reference || null, flag: flag || null, confidence: "high", section }))),
  unreadable_notes: [],
});
const byImage = new Map();
const dataUrl = (s, i) => {
  const u = `data:image/png;base64,${fs.readFileSync(path.join(DIR, imageName(s, i))).toString("base64")}`;
  byImage.set(u, ocrOf(s.pages[i]));
  return u;
};
const realFetch = globalThis.fetch;
const reply = (o) => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(o) } }] }), { headers: { "content-type": "application/json" } });
globalThis.fetch = async (input, init) => {
  const url = String(input?.url ?? input);
  if (url.startsWith("http://127.0.0.1")) return realFetch(input, init);
  if (!url.includes("/chat/completions")) return new Response("", { status: 503 });
  const parts = JSON.parse(init.body).messages.flatMap((m) => (Array.isArray(m.content) ? m.content : []));
  const img = parts.find((x) => x.type === "image_url")?.image_url?.url;
  // پاسخِ متنیِ ثابت و غیرخالی ⇒ مسیرِ اصلی (گروه‌ها از must_say، همهٔ تورها). «{}» از ۲۰۲۶-۱۲-۰۳ به fallbackِ موتور می‌رود (N81).
  if (!img) return reply({ summary: "«خلاصهٔ مدل»" });
  if (!byImage.has(img)) throw new Error("unknown image");
  return reply(byImage.get(img));
};

const log = console.log;
console.log = console.warn = () => {};
await import(pathToFileURL(path.join(DIR, "../../khanesh-server/server.js")).href);
while (!server?.listening) await new Promise((r) => setTimeout(r, 50));

export async function analyze(s) {
  const { age, sex, pregnant, gestWeeks, conditions } = s.profile;
  const res = await realFetch(`http://127.0.0.1:${server.address().port}/api/analyze`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ imageDataUrls: s.pages.map((_, i) => dataUrl(s, i)), patient: { age, sex, pregnant, gestWeeks, conditions } }),
  });
  return { status: res.status, body: await res.json() };
}

const want = process.argv.slice(2);
for (const s of SHEETS.filter((x) => !want.length || want.includes(x.id))) {
  const { status, body: b } = await analyze(s);
  log(`\n######## ${s.id} ${s.title} [${s.profile.label}] http ${status}`);
  if (status !== 200) { log(b.error); continue; }
  const e = b._engine ?? {};
  log("urgency:", e.urgency, "| critical:", b.has_critical, "| banner:", e.critical_banner?.title ?? "-");
  log("rules:", (e.patterns ?? []).join(" "), "| hidden:", (e.suppressed_ids ?? []).join(" ") || "-");
  log("uncovered:", (e.uncovered ?? []).join(" ") || "-", "| unread:", (e.unread ?? []).join(" ؛ ") || "-");
  log("abnormal:", (e.tests ?? []).filter((t) => t.abnormal).map((t) => `${t.name}=${t.value}(${t.dir ?? ""})`).join(" ؛ "));
  log("warnings:", JSON.stringify(b.ocr_warnings));
  log("SUMMARY:", b.summary);
  log("TEXT:", b.interpretation);
  log("RECS:\n- " + (b.general_recommendations ?? []).join("\n- "));
}
setTimeout(() => process.exit(0), 200);
