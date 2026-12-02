// node docs/test-sheets/render.mjs  →  عکسِ PNGِ هر صفحه، با Chromeِ بی‌پنجره.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { SHEETS, imageName } from "./sheets.mjs";

const OUT = path.dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "sheets-"));
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const page = (s, p, i) => `<!doctype html><meta charset="utf-8"><style>
body{margin:0;width:1240px;height:1754px;background:#fff;font-family:Tahoma,Arial,sans-serif;color:#111;overflow:hidden}
.sheet{padding:48px 60px;${s.degrade ? "transform:rotate(-3.5deg) scale(.93);filter:blur(.5px) contrast(.85);" : ""}}
header{direction:rtl;border-bottom:3px solid #222;padding-bottom:12px}
h1{margin:0;font-size:32px}header p{margin:8px 0 0;font-size:22px}
table{width:100%;border-collapse:collapse;direction:ltr;margin-top:14px;font-size:21px}
th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #ccc}th{background:#eee;font-size:19px}
td.s{font-weight:bold;background:#f6f6f6;padding-top:10px}td bdi{unicode-bidi:isolate}
.note{direction:ltr;font-size:20px;margin-top:18px}
.shade{position:fixed;inset:0;background:linear-gradient(115deg,rgba(0,0,0,.28),rgba(0,0,0,0) 55%,rgba(0,0,0,.14));pointer-events:none}
</style><div class="sheet"><header><h1>آزمایشگاه نمونه — برگهٔ ساختگی برای آزمودنِ نرم‌افزار</h1>
<p>${esc(p.patientLine ?? `جنسیت: ${p.patient.sex} — سن: ${p.patient.age}`)}</p>
<p>تاریخ پذیرش: <bdi>1405/09/08</bdi> — کد برگه: <bdi>${s.id}</bdi>${s.pages.length > 1 ? ` — صفحهٔ ${i + 1} از ${s.pages.length}` : ""}</p></header>
<table><tr><th style="width:36%">Test</th><th style="width:18%">Result</th><th style="width:14%">Unit</th><th>Normal Range</th></tr>
${p.sections.map(([title, rows]) => `<tr><td class="s" colspan="4">${esc(title)}</td></tr>` + rows.map(([n, v, u, r, f]) =>
  `<tr><td><bdi>${esc(n)}</bdi></td><td>${f ? `<b>${f}</b> ` : ""}<bdi>${esc(v)}</bdi></td><td><bdi dir="ltr">${esc(u)}</bdi></td><td><bdi dir="ltr">${esc(r)}</bdi></td></tr>`).join("")).join("")}
</table>${p.note ? `<div class="note">Comment: ${esc(p.note)}</div>` : ""}</div>${s.degrade ? '<div class="shade"></div>' : ""}`;

const want = process.argv.slice(2);
for (const s of SHEETS.filter((x) => !want.length || want.includes(x.id))) s.pages.forEach((p, i) => {
  const html = path.join(TMP, imageName(s, i).replace(".png", ".html"));
  const png = path.join(OUT, imageName(s, i));
  fs.writeFileSync(html, page(s, p, i));
  fs.rmSync(png, { force: true });
  execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--window-size=1240,1754", `--screenshot=${png}`, pathToFileURL(html).href], { stdio: "ignore", timeout: 60000 });
  console.log(imageName(s, i), fs.statSync(png).size);
});
