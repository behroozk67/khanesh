// ============================================================
// ارجاعِ «علت ← پیامد» بینِ بخش‌ها (docs/CAUSE_LINKS_PROPOSAL.md)
//
// فقط ردیف‌هایی که منبعِ خوانده‌شده دارند (جلسهٔ پژوهشِ ۲۰۲۶-۱۱-۲۴):
//   L1/L2 کم‌کاریِ آشکار ← کلسترول/LDL/TG بالا — PMC11076307 (اثرِ TSH بالای ۱۰ برجسته‌تر؛ در همهٔ مطالعات یکدست نیست)
//   L3    کم‌کاریِ آشکار ← CK بالا — PMC11490197 («غربالِ کم‌کاری در CK بالا»؛ بزرگیِ CK بیان نشده)
//   L7    کم‌کاریِ آشکار ← کم‌خونی (معمولاً نورموسیتیک-نورموکروم) — MSD Manual «Hypothyroidism» (ثانویه، نه راهنما)
// ردیف‌های بی‌منبع (L4 AST عضلانی، دیابت، کلیه، سیروز…) عمداً اینجا نیستند.
//
// جمله فقط «از علت‌های شناخته‌شده» می‌گوید، نه «علتِ این عدد». فوریت و has_critical را عوض نمی‌کند؛
// متن به must_sayِ یافتهٔ بخشِ پیامد اضافه می‌شود تا در پاراگرافِ همان بخش بیاید.
// ============================================================
import { faName } from "./names.js";
import { groupOf } from "./groups.js";

// «الف، ب و ج»
const fa = (a) => (a.length > 1 ? `${a.slice(0, -1).join("، ")} و ${a.at(-1)}` : a[0]);
const high = (g) => g?.abnormal && g.dir === "high";
const low = (g) => g?.abnormal && g.dir === "low";

/** کم‌کاریِ آشکار = TSH بالا و FT4 پایین، هر دو روی همین برگه. */
export function overtHypothyroid(graded = []) {
  const tsh = graded.find((g) => g.test === "TSH");
  const ft4 = graded.find((g) => g.test === "FT4");
  return high(tsh) && low(ft4) ? { tsh, ft4 } : null;
}

export function applyCauseLinks(findings, engineOut) {
  const graded = engineOut?.graded ?? [];
  const hypo = overtHypothyroid(graded);
  if (!hypo) return findings;
  const ctx = `(TSH ${hypo.tsh.value}، FT4 ${hypo.ft4.value})`;
  const add = (f, s) => { if (f && !String(f.must_say).includes(s)) f.must_say = `${String(f.must_say).trim()} ${s}`; };

  // L1/L2 — فقط آزمایش‌هایی که واقعاً بالایند نام برده می‌شوند.
  const lipids = ["CHOL", "LDL", "TG"].filter((k) => high(graded.find((g) => g.test === k)));
  const lipidFinding = findings.find((f) => groupOf(f) === "lipid" && !f.supplementary && !f.minor && f.must_say);
  if (lipids.length && lipidFinding) {
    add(lipidFinding, `کم‌کاریِ تیروئیدِ همین برگه ${ctx} خودش یکی از علت‌های شناخته‌شدهٔ بالا رفتنِ ${fa(lipids.map(faName))} است؛ پس بخشی از این عدد ممکن است از همان باشد و پزشک آن را پس از کنترلِ تیروئید دوباره می‌سنجد.`);
  }

  // L3 — نه زیرِ اورژانس/رابدومیولیز، که علتِ دیگری اولویت دارد.
  const ck = graded.find((g) => g.test === "CK");
  const ckFinding = findings.find((f) => f.rule_id === "ck_elevated_alone");
  if (high(ck) && ckFinding && ckFinding.urgency !== "emergency" && !findings.some((f) => f.rule_id === "rhabdomyolysis_pattern")) {
    add(ckFinding, `کم‌کاریِ تیروئیدِ همین برگه ${ctx} هم از علت‌های شناخته‌شدهٔ بالا رفتنِ CK است؛ پزشک آن را کنارِ علت‌های دیگر می‌سنجد.`);
  }

  // L7 — جمله نوعِ کم‌خونی را ادعا نمی‌کند؛ فقط می‌گوید بررسیِ آهن/B12 را کنار نمی‌گذارد (منبع: هیپوکروم با فقرِ آهنِ قاعدگی، ماکروسیتیک با B12/فولات هم دیده می‌شود).
  const hb = graded.find((g) => g.test === "HGB");
  const hbFinding = findings.find((f) => groupOf(f) === "anemia" && !f.supplementary && !f.minor && f.must_say);
  if (low(hb) && hbFinding) {
    add(hbFinding, `کم‌کاریِ تیروئیدِ همین برگه ${ctx} هم از علت‌های شناخته‌شدهٔ کم‌خونی است؛ ولی این نباید جای بررسیِ آهن و B12 را بگیرد.`);
  }
  return findings;
}
