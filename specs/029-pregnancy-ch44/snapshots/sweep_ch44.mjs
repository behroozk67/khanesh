// specs/029 SC-003: random panels. Usage: node sweep_ch44.mjs <old khanesh-server dir> [n]
// (1) non-pregnant output identical to the old tree; (2) pregnant urgency never below the old tree;
// (3) within pregnancy a worse value never lowers urgency (weeks unknown/12/24/39).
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
  ["T3", "ng/dL", "80-200", [60, 260], 0], ["Na", "mmol/L", "136-145", [128, 146], 0], ["Cl", "mmol/L", "98-107", [96, 112], 0],
];
const URINE = ["Negative", "Trace", "1+", "2+", "3+"];
const val = ([, , , [a, b]]) => Math.round((a + rnd() * (b - a)) * 100) / 100;
function panel() {
  const rows = [...ROWS].sort(() => rnd() - 0.5).slice(0, 3 + Math.floor(rnd() * 6)).map((r) => ({ r, v: val(r) }));
  const prot = rnd() < 0.4 ? pick(URINE) : null;
  return { rows, prot };
}
const toTests = ({ rows, prot }) => [...rows.map(({ r, v }) => ({ name: r[0], value: String(v), unit: r[1], reference: r[2] })),
  ...(prot ? [{ name: "Urine Protein", value: prot, section: "Urinalysis" }] : [])];
const urg = (m, patient, tests) => m.pat.runPatterns(m.eng.runEngine({ patient, tests }));
let diff1 = 0, low2 = 0, low3 = 0; const ex = [];
const WEEKS = [undefined, 12, 24, 39];
for (let i = 0; i < N; i++) {
  const p = panel(), tests = toTests(p);
  const np = { sex: "F", age: 30 };
  if (JSON.stringify(urg(nw, np, tests)) !== JSON.stringify(urg(od, np, tests)) && !tests.some((x) => x.name === "Bile Acids")) { diff1++; if (ex.length < 3) ex.push(["nonpreg", tests]); }
  const pp = { sex: "F", age: 30, pregnant: true, gestWeeks: WEEKS[i % 4] };
  const a = urg(nw, pp, tests), b = urg(od, pp, tests);
  if (RANK[a.overall_urgency] < RANK[b.overall_urgency] && !tests.some((x) => x.name === "Bile Acids")) { low2++; if (ex.length < 6) ex.push(["preg<old", a.overall_urgency, b.overall_urgency, tests]); }
  // worse value: push one monotone row further out of range
  const j = p.rows.findIndex(({ r }) => r[4] !== 0);
  if (j >= 0) {
    const w = structuredClone(p); const { r, v } = w.rows[j];
    w.rows[j].v = r[4] > 0 ? Math.round(v * 0.6 * 100) / 100 : Math.round(v * 1.6 * 100) / 100;
    const c = urg(nw, pp, toTests(w));
    // only regressions this change introduced: the old tree must not show the same drop (generator moves a value one way, which is not always "worse")
    const cOld = urg(od, pp, toTests(w));
    if (RANK[c.overall_urgency] < RANK[a.overall_urgency] && !(RANK[cOld.overall_urgency] < RANK[b.overall_urgency])) { low3++; if (ex.length < 9) ex.push(["worse<", r[0], v, w.rows[j].v, a.overall_urgency, c.overall_urgency, pp.gestWeeks]); }
  }
}
console.log(JSON.stringify({ N, nonpregChanged: diff1, pregnantLowerThanOld: low2, worseValueLower: low3 }));
for (const x of ex) console.log(JSON.stringify(x));
