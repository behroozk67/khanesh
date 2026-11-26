// specs/028 W3: server response for a lone blood pH and a lone Total CO2; output: ch36_server.txt. Run from khanesh-server/:
// PORT=18799 DB_FILE=<temp> AVALAI_API_KEY=dummy AUTH_REQUIRED=false USE_GRAPH=false ALLOW_LEGACY_PATH=false NODE_ENV=test node ../specs/028-acid-base-ch36/snapshots/probe_ch36_server.mjs
const real = globalThis.fetch;
// مدلِ متن با پاسخِ خالی شبیه‌سازی می‌شود (بخش‌ها از must_sayِ موتور پر می‌شوند)؛ بقیهٔ تماس‌های بیرونی بسته‌اند.
const stub = () => new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ summary: "", sections: [] }) } }] }), { status: 200, headers: { "content-type": "application/json" } });
globalThis.fetch = (u, o) => (String(u).startsWith("http://127.0.0.1") ? real(u, o) : String(u).includes("chat/completions") ? Promise.resolve(stub()) : Promise.reject(new Error("external blocked")));
await import("../../../khanesh-server/server.js");
await new Promise((r) => setTimeout(r, 1500));
const row = (name, value, reference) => ({ name, value, ...(reference ? { reference } : {}) });
for (const tests of [[row("pH", "7.10", "7.35-7.45")], [row("Total CO2", "12", "22-29")]]) {
  const res = await real("http://127.0.0.1:18799/api/analyze", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ testResults: tests.map((t) => `${t.name}: ${t.value}`).join("\n"), tests, patient: { age: 55, sex: "M" } }) });
  const b = await res.json();
  process.stdout.write(JSON.stringify({ in: tests[0].name, status: res.status, summary: b.summary, interpretation: b.interpretation, rec: b.general_recommendations, warn: b.ocr_warnings, has_critical: b.has_critical, unread: b._engine?.unread }, null, 1) + "\n");
}
process.exit(0);
