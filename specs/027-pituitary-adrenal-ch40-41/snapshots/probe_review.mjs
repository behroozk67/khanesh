// Advisor follow-ups: other paediatric hormones on the pediatric route, isNeonate edges, unknown-sex DHEA-S, SIADH vs adrenal insufficiency, voice filters on C1/C2.
import { runEngine } from "../../../khanesh-server/rules/adapter.js";
import { runPatterns } from "../../../khanesh-server/rules/patterns.js";
import { isNeonate } from "../../../khanesh-server/rules/refs.js";
import { childVoice } from "../../../khanesh-server/rules/neonatal.js";
import * as N from "../../../khanesh-server/rules/neonatal.js";
const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
console.log("isNeonate", [0, 1 / 365, 27 / 365, 28 / 365, 29 / 365, 0.5].map((a) => `${a.toFixed(3)}:${isNeonate(a)}`).join(" "));
const P = [
  ["R1 7y DHEA-S 1200", [r("DHEA-S", 1200, "µg/dL")], { age: 7, sex: "F" }],
  ["R2 5y testosterone 300", [r("Testosterone", 300, "ng/dL")], { age: 5, sex: "M" }],
  ["R3 age0 17-OHP 80", [r("17-OHP", 80, "ng/mL")], { age: 0, sex: "M" }],
  ["R4 newborn 17-OHP + testo", [r("17-OHP", 80, "ng/mL"), r("Testosterone", 50, "ng/dL")], { age: 4 / 365, sex: "M" }],
  ["R5 nosex DHEA-S 1200", [r("DHEA-S", 1200, "µg/dL")], { age: 40 }],
  ["R6 SIADH vs AI", [r("Cortisol 8 AM", 2, "µg/dL"), r("Sodium", 125, "mmol/L"), r("Serum Osmolality", 260, "mOsm/kg"), r("Urine Sodium", 35, "mmol/L")], { age: 50, sex: "F" }],
];
for (const [label, tests, patient] of P) {
  const e = runEngine({ tests, patient });
  const res = runPatterns(e);
  console.log(`## ${label} | urgency=${res.overall_urgency} | noRef=${JSON.stringify(e.noRef ?? [])}`);
  for (const g of e.graded) console.log(`   graded ${g.test} ${g.value} [${g.range}] ${g.dir ?? "-"}`);
  for (const [k, u] of Object.entries(e.ungraded ?? {})) console.log(`   ungraded ${k} ${u.value ?? ""} ${u.reason ?? ""}`);
  for (const f of res.findings) console.log(`   > ${f.pattern} ${f.urgency} | ${(f.must_say ?? "").replace(/\s+/g, " ")}`);
}
const C1 = "۱۷-هیدروکسی‌پروژسترونِ نوزاد 80 ng/mL است. این آزمایش در نوزادان برای غربالگریِ «هیپرپلازیِ مادرزادیِ آدرنال» انجام می‌شود و حدِ آن به وزنِ هنگامِ تولد و سنِ نوزاد در زمانِ نمونه‌گیری بستگی دارد؛ پس با بازهٔ بزرگسالان یا کودکانِ بزرگ‌تر سنجیده نمی‌شود. این نتیجه را بدونِ تأخیر به پزشکِ نوزاد یا مرکزِ غربالگری نشان دهید تا با حدِ برنامهٔ غربالگری مقایسه شود. اگر نوزاد خوب شیر نمی‌خورد، استفراغ می‌کند یا بی‌حال و خواب‌آلود است، همان روز به اورژانس مراجعه کنید.";
const C2 = "۱۷-هیدروکسی‌پروژسترونِ فرزندتان 3 ng/mL است. این هورمون از غدهٔ فوق‌کلیه (آدرنال) می‌آید و مثلِ هورمون‌های بلوغ تفسیر نمی‌شود؛ بازهٔ طبیعی‌اش به سن بستگی دارد و پزشکِ کودک آن را با بازهٔ همان سن می‌خواند.";
const nv = N.neonatalVoice ?? null;
console.log("C1 neonatalVoice:", nv ? JSON.stringify(nv(C1)) : "(neonatalVoice not exported)");
console.log("C1 unchanged:", nv ? nv(C1) === C1 : "n/a");
console.log("C2 childVoice unchanged:", childVoice(C2) === C2, JSON.stringify(childVoice(C2)));
