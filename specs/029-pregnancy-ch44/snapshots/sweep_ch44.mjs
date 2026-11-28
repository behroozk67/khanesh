// specs/029 SC-003: random panels. Usage: node sweep_ch44.mjs <old khanesh-server dir> [n]
// (1) non-pregnant output identical to the old tree; (2) pregnant urgency never below the old tree;
// (3) within pregnancy a worse value or an added abnormal row never lowers urgency (weeks unknown/12/24/39).
// (4) an abnormal number the old tree showed is still shown (lost); protein rows rotate spellings; a CRP row is added at random.
import { pathToFileURL } from "node:url";
const NEW = new URL("../../../khanesh-server/rules/", import.meta.url);
const OLD = pathToFileURL((process.argv[2] ?? "").replace(/\\/g, "/") + "/rules/");
const N = Number(process.argv[3] ?? 5000);
const load = async (base) => ({ eng: await import(new URL("adapter.js", base)), pat: await import(new URL("patterns.js", base)) });
const [nw, od] = [await load(NEW), await load(OLD)];
const RANK = { none: 0, routine: 1, this_week: 2, soon: 3, emergency: 4 };
let seed = 29; const rnd = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const ROWS = [
  ["PLT", "/uL", "150000-450000", [40000, 450000], 1], ["Creatinine", "mg/dL", "0.5-1.1", [0.3, 3], -1], ["ALT", "U/L", "5-40", [5, 400], -1],
  ["AST", "U/L", "5-40", [5, 400], -1], ["Bilirubin Total", "mg/dL", "0.2-1.2", [0.2, 9], -1], ["ALP", "U/L", "40-130", [40, 600], -1],
  ["Uric Acid", "mg/dL", "2.6-6.0", [2, 10], -1], ["HCO3", "mmol/L", "22-29", [14, 30], 1], ["Albumin", "g/dL", "3.5-5.2", [2.2, 5], 1],
  ["Total Protein", "g/dL", "6.4-8.3", [4.8, 8], 1], ["Mg", "mg/dL", "1.6-2.6", [1, 2.6], 1], ["CK", "U/L", "26-192", [10, 400], -1],
  ["Hb", "g/dL", "12-16", [7, 15], 1], ["FBS", "mg/dL", "70-100", [40, 250], 0], ["Bile Acids", "umol/L", "0-10", [1, 60], -1],
  ["GGT", "U/L", "5-38", [5, 300], -1], ["PCO2", "mmHg", "35-45", [22, 55], 0], ["K", "mmol/L", "3.5-5.1", [2.8, 7.2], 0],
  ["T3", "ng/dL", "80-200", [60, 260], 0], ["Na", "mmol/L", "136-145", [128, 146], 0], ["Cl", "mmol/L", "98-107", [96, 112], 0],
];
const URINE = ["Negative", "Trace", "1+", "2+", "3+"];
const PROT_NAMES = ["Urine Protein", "U.Protein", "Ur Protein", "U Protein", "Proteinuria", "Protein (Urine)"];
const val = ([, , , [a, b]]) => Math.round((a + rnd() * (b - a)) * 100) / 100;
function panel() {
  const rows = [...ROWS].sort(() => rnd() - 0.5).slice(0, 3 + Math.floor(rnd() * 6)).map((r) => ({ r, v: val(r) }));
  const prot = rnd() < 0.4 ? pick(URINE) : null;
  return { rows, prot, protName: pick(PROT_NAMES), crp: rnd() < 0.2 ? pick(["Negative", "1+", "2+"]) : null };
}
const toTests = ({ rows, prot, protName, crp }) => [...rows.map(({ r, v }) => ({ name: r[0], value: String(v), unit: r[1], reference: r[2] })),
  ...(crp ? [{ name: "C-Reactive Protein", value: crp, section: "Urinalysis" }] : []),
  ...(prot ? [{ name: protName, value: prot, section: "Urinalysis" }] : [])];
const noCrp = (t) => t.filter((x) => x.name !== "C-Reactive Protein");   // درختِ قدیم CRP را پروتئینِ ادرار می‌خواند
// عددهای غیرطبیعیِ برگه که در هیچ متنِ نمایشی نیامده‌اند
const unsaid = (m, patient, tests) => { const e = m.eng.runEngine({ patient, tests }); const p = m.pat.runPatterns(e);
  const text = p.findings.map((f) => `${f.must_say} ${f.supplementary ? "" : f.headline}`).join(" ");
  return e.graded.filter((g) => g.abnormal && !text.includes(String(g.value))).map((g) => g.test); };
const urg = (m, patient, tests) => m.pat.runPatterns(m.eng.runEngine({ patient, tests }));
let diff1 = 0, diff1crp = 0, low2 = 0, low3 = 0, low4 = 0, lost = 0, falseText = 0; const ex = [], ex4 = [], exLost = [];
// added abnormal row (FR-005a): an extra abnormal result never lowers urgency within pregnancy
const BAD = { "PLT": [60000, 15000], "Creatinine": [1.3, 4], "ALT": [90, 600], "AST": [90, 600], "Bilirubin Total": [3, 8], "ALP": [500], "GGT": [200], "Bile Acids": [45, 120], "Uric Acid": [8], "HCO3": [16], "Albumin": [2.6], "Hb": [8], "K": [6.8] };
const WEEKS = [undefined, 12, 24, 39];
for (let i = 0; i < N; i++) {
  const p = panel(), tests = toTests(p);
  const np = { sex: "F", age: 30 };
  const nNew = JSON.stringify(urg(nw, np, tests));
  if (/باردارید/.test(nNew)) falseText++;
  if (nNew !== JSON.stringify(urg(od, np, tests))) { if (p.crp) diff1crp++; else { diff1++; if (ex.length < 3) ex.push(["nonpreg", tests]); } }
  const pp = { sex: "F", age: 30, pregnant: true, gestWeeks: WEEKS[i % 4] };
  const a = urg(nw, pp, tests), b = urg(od, pp, noCrp(tests));
  if (p.prot && /پروتئینِ ادرار روی این برگه|و پروتئینِ ادرار روی/.test(JSON.stringify(a))) falseText++;
  const was = new Set(unsaid(od, pp, noCrp(tests))), gone = unsaid(nw, pp, tests).filter((k) => !was.has(k));
  if (gone.length) { lost++; if (exLost.length < 8) exLost.push(["lost", gone.join("+"), pp.gestWeeks, tests.map((x) => x.name + "=" + x.value).join(",")]); }
  if (RANK[a.overall_urgency] < RANK[b.overall_urgency]) { low2++; if (ex.length < 6) ex.push(["preg<old", a.overall_urgency, b.overall_urgency, tests]); }
  const names = new Set(p.rows.map(({ r }) => r[0]));
  const adds = [...Object.entries(BAD).filter(([n]) => !names.has(n)).map(([n, vs]) => { const r = ROWS.find((x) => x[0] === n); return { name: n, value: String(pick(vs)), unit: r[1], reference: r[2] }; }),
    ...(p.prot ? [] : [{ name: "Urine Protein", value: pick(["1+", "3+"]), section: "Urinalysis" }]), { name: "Urine Protein 24h", value: "450", unit: "mg/24h" }];
  const add = pick(adds), d = urg(nw, pp, [...tests, add]);
  if (RANK[d.overall_urgency] < RANK[a.overall_urgency]) { low4++; if (ex4.length < 8) ex4.push(["add<", add.name, add.value, a.overall_urgency, d.overall_urgency, pp.gestWeeks, tests.map((x) => x.name + "=" + x.value).join(",")]); }
  // worse value: push one monotone row further out of range
  const j = p.rows.findIndex(({ r }) => r[4] !== 0);
  if (j >= 0) {
    const w = structuredClone(p); const { r, v } = w.rows[j];
    w.rows[j].v = r[4] > 0 ? Math.round(v * 0.6 * 100) / 100 : Math.round(v * 1.6 * 100) / 100;
    const c = urg(nw, pp, toTests(w));
    // only regressions this change introduced: the old tree must not show the same drop (generator moves a value one way, which is not always "worse")
    const cOld = urg(od, pp, noCrp(toTests(w)));
    if (RANK[c.overall_urgency] < RANK[a.overall_urgency] && !(RANK[cOld.overall_urgency] < RANK[b.overall_urgency])) { low3++; if (ex.length < 9) ex.push(["worse<", r[0], v, w.rows[j].v, a.overall_urgency, c.overall_urgency, pp.gestWeeks]); }
  }
}
console.log(JSON.stringify({ addedRowLower: low4, N, nonpregChanged: diff1, nonpregChangedWithCrp: diff1crp, pregnantLowerThanOld: low2, worseValueLower: low3, numberLost: lost, falseText }));
for (const x of [...ex, ...ex4, ...exLost]) console.log(JSON.stringify(x));
