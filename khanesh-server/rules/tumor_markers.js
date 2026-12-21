// ─── تومورمارکرها (CEA، CA 125، CA 15-3، CA 19-9): خواندنِ بازهٔ چاپ‌شده + ردیفِ `_engine.tests` (specs/019) ───
//
// چرا فایلِ جدا: `units.parseReference`/`serology.abVerdict` برای *همهٔ* آزمایش‌ها یک بازه می‌خوانند و نه «اکید بودنِ <» را
// می‌شناسند و نه بازهٔ برچسب‌دار (سیگاری/غیرسیگاری) را؛ دست‌زدن به آن‌ها تست‌های بایت‌به‌بایتِ بی‌ربط را جابه‌جا می‌کند (N36).
// پس فقط کلیدهای TM_KEYS از این خواننده می‌گذرند (serology.assayRoute).
//
// ⚠️ اینجا هیچ آستانهٔ بالینی نیست و محدودهٔ پیش‌فرضی هم نیست. حکم فقط در برابرِ *بازهٔ چاپ‌شده روی همان ردیف* است (P77)؛
//    «اکید یا غیراکید» خواندنِ همان متنِ چاپ‌شده است، نه تصمیمِ بالینی.
// ⚠️ بازهٔ برچسب‌دار هرگز به نخستین بخشش کوتاه نمی‌شود: `cleanPrintedRef` پیش‌تر روی «/ ; | ،» می‌شکست و نخستین بخشِ قابل‌خواندن
//    (حدِ غیرسیگاری) را برمی‌گرداند ⇒ CEA ۷ بی‌صدا «بالا» می‌شد. اینجا برچسب‌ها روی *کلِ رشته* پیش از هر شکستن پیدا می‌شوند.
import { faName } from "./names.js";
import { parseReference } from "./units.js";
import { thyroidAbState, autoAbState, AI_KEYS } from "./serology.js";

// specs/020 (P132): هفت کلیدِ P77 که پیش‌تر از abVerdict می‌گذشتند — آن خواننده «> N» را مرزِ مثبت‌شدنِ آنتی‌بادی می‌خواند
//   (نسبتِ Free PSA ۱۸٪ در برابرِ «> 25» ⇒ «داخل») و ردیفی در `_engine.tests` نمی‌ساخت. CALPROTECTIN عمداً نیست (تومورمارکر نیست).
export const TM_KEYS = new Set(["CEA", "CA125", "CA153", "CA199", "HE4", "AFP", "B2M", "CALCITONIN", "CGA", "PSA_TOTAL", "PSA_FREE", "PSA_RATIO"]);

const norm = (s) => String(s ?? "")
  .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
  .replace(/٫/g, ".").replace(/‌/g, "")
  .replace(/(\d),(\d{3})(?!\d)/g, "$1$2").replace(/(\d),(\d)/g, "$1.$2")
  .replace(/\r?\n(?=\s*\d+\s*(?:-|–|to)\s*\d+\s*(?:y|yrs?|years?|سال))/gi, ";")
  // Open-ended age bands (e.g. PSA "<40 Years" and ">= 80 Years") are part of
  // the same printed range; a newline before one must not fuse it into the
  // preceding closed band.
  .replace(/\r?\n(?=\s*(?:[<>]=?\s*)\d+\s*(?:y|yrs?|years?|سال))/gi, ";")
  .replace(/\r?\n(?=\s*\d+\s*\+\s*(?:y|yrs?|years?|سال))/gi, ";")
  .toLowerCase().replace(/\s+/g, " ").trim();

const N = "(\\d+(?:\\.\\d+)?)";
// برچسبِ جمعیت پیش از عدد. «غیر سیگاری» پیش از «سیگاری» و «non smoker» پیش از «smoker» (چپ‌ترین تطابق می‌برد).
const LABEL_RE = /non[\s-]*smokers?|never[\s-]*smokers?|غیر\s*سیگاری(?:\s*ها)?|(?<![a-z])smokers?|سیگاری(?:\s*ها)?/g;
const labelKind = (s) => (/^(non|never|غیر)/.test(s) ? "nonsmoker" : "smoker");
// پیشوندهایی که بازه را به جمعیتِ دیگری می‌بندند (جنس/سن/بارداری/یائسگی): این‌جا خوانده نمی‌شوند.
const OTHER_POP_RE = /male|female|مرد|زن|child|infant|کودک|نوزاد|age|year|سال|post|pre|meno|trimester|pregnan|بارد/;
// برچسبِ جنس روی متنِ نرمال‌شده (حروفِ کوچک): male/female، men/women، «M:»/«F:»، مرد/زن.
const SEX_LABEL_RE = /(?<![a-z])(?:fe)?males?(?![a-z])|(?<![a-z])(?:wo)?men(?![a-z])|(?<![a-z])[mf]\s*:|مرد|زن/;

/** یک قطعهٔ بی‌برچسب → {lo, hi, loStrict, hiStrict} یا null. کلِ قطعه باید مصرف شود؛ عددِ اضافه ⇒ null. */
function parseOneBand(seg) {
  let s = ` ${seg} `.replace(/[()[\]:]/g, " ")
    .replace(/at or below|up to|upto|not more than|no more than|less than or equal to|less than or equal|<=|=<|≤/g, "≤")
    .replace(/at or above|greater than or equal to|more than or equal to|>=|=>|≥/g, "≥")
    .replace(/less than|below|under|کمتر از|</g, "<")
    .replace(/greater than|more than|above|over|بیشتر از|>/g, ">");
  const m = s.match(new RegExp(`^\\s*([a-z\\u0600-\\u06ff ]*?)\\s*(?:([≤<≥>])\\s*${N}|${N}\\s*(?:-|–|—|to|تا)\\s*${N})\\s*([a-zµμ%/ .]*)$`));
  if (!m || OTHER_POP_RE.test(m[1])) return null;
  if (m[2]) {
    const v = +m[3];
    return m[2] === "≤" ? { lo: null, hi: v, loStrict: false, hiStrict: false }
      : m[2] === "<" ? { lo: null, hi: v, loStrict: false, hiStrict: true }
        : m[2] === "≥" ? { lo: v, hi: null, loStrict: false, hiStrict: false }
          : { lo: v, hi: null, loStrict: true, hiStrict: false };
  }
  const lo = +m[4], hi = +m[5];
  return lo < hi ? { lo, hi, loStrict: false, hiStrict: false } : null;
}

/**
 * متنِ بازهٔ چاپ‌شده → { kind: "none"|"single"|"labelled"|"unreadable", bands }.
 *   none      : بازه‌ای چاپ نشده.
 *   single    : یک باند ({lo,hi,loStrict,hiStrict}).
 *   labelled  : دو باندِ سیگاری/غیرسیگاری، هر دو فقط کرانِ بالا، و حدِ غیرسیگاری < حدِ سیگاری.
 *   unreadable: چاپ شده ولی کامل خوانده نمی‌شود (برچسبِ ناقص، عددِ پیش از برچسب، باندِ متناقض) — به نخستین بخش کوتاه نمی‌شود.
 */
// P195 (S09): بازهٔ سنیِ PSA («40-49 y: < 2.5 / 50-59 y: < 3.5 / 60-69 y: < 4.5») «خوانده نشد» می‌شد. هر بخش باید برچسبِ سنِ بسته داشته
//   باشد، وگرنه حالتِ سنی نیست و همان مسیرِ قبلی («< 4.0 / 70-90 years: < 4.0»، P114) می‌ماند. سن به سالِ کامل است ⇒ «60-69» تا ۶۹٫۹۹ (N53).
const AGE_SEG_RE = /^(\d+)\s*(?:-|–|to)\s*(\d+)\s*(?:y|yrs?|years?|سال)\.?\s*:?\s*(.+)$/i;
const AGE_OPEN_RE = /^(<=|≤|<|>=|≥|>)\s*(\d+)\s*(?:y|yrs?|years?|سال)\.?\s*:?\s*(.+)$/i;
const AGE_PLUS_RE = /^(\d+)\s*\+\s*(?:y|yrs?|years?|سال)\.?\s*:?\s*(.+)$/i;
function ageBands(s) {
  const parts = s.split(/[/;|،]/).map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return null;
  const out = [];
  for (const p of parts) {
    let m = p.match(AGE_SEG_RE), from, to, seg;
    if (m) {
      from = +m[1]; to = +m[2]; seg = m[3];
      if (!(from < to)) return null;
    } else if ((m = p.match(AGE_OPEN_RE))) {
      const op = m[1], n = +m[2];
      if (op === "<" || op === "≤") { from = 0; to = op === "<" ? n - 1 : n; }
      else { from = op === ">" ? n + 1 : n; to = Infinity; }
      seg = m[3];
    } else if ((m = p.match(AGE_PLUS_RE))) {
      from = +m[1]; to = Infinity; seg = m[2];
    } else return null;
    const b = parseOneBand(seg);
    if (!b) return null;
    out.push({ from, to, seg: p, band: { ...b, label: null } });
  }
  return out;
}
/** بخشِ چاپ‌شدهٔ مالِ این سن («60-69 y: < 4.5») یا null — برای نقل در متن (N53: بازه‌ای که حکم داد). */
const inBand = (age) => (x) => age >= x.from && age < x.to + 1;
export function ageBandSegment(text, age) {
  const ab = age == null ? null : ageBands(norm(text));
  const hits = ab?.filter(inBand(age)) ?? [];
  return hits.length ? hits.map((x) => x.seg).join(" / ") : null;
}
/** بازهٔ چاپ‌شده برحسبِ سن است (همهٔ بخش‌ها برچسبِ سن دارند) — برای جملهٔ «به سن بستگی دارد» وقتی سن نامعلوم است. */
export const isAgeBandedRange = (text) => !!ageBands(norm(text));

export function parseTmRange(text, sex = null, age = null) {
  const s = norm(text);
  if (!s || s === "undefined" || s === "null") return { kind: "none", bands: [] };
  const ab = ageBands(s);
  if (ab) {
    if (age == null) return { kind: "aged", bands: [], opts: ab.map((x) => ({ kind: "single", bands: [x.band] })) };
    // P195-R: باندهای هم‌پوشان («40-50 / 50-60») ⇒ هر باندِ شاملِ سن سنجیده می‌شود و حکم فقط با توافق (N50).
    const hits = ab.filter(inBand(age));
    return hits.length === 1 ? { kind: "single", bands: [hits[0].band] }
      : hits.length ? { kind: "aged", bands: [], opts: hits.map((x) => ({ kind: "single", bands: [x.band] })) }
      : { kind: "unreadable", bands: [] };
  }
  const labels = [...s.matchAll(LABEL_RE)];
  if (labels.length) {
    const kinds = labels.map((m) => labelKind(m[0]));
    if (labels.length !== 2 || kinds[0] === kinds[1] || /\d/.test(s.slice(0, labels[0].index))) return { kind: "unreadable", bands: [] };
    const bands = labels.map((m, i) => {
      const end = i + 1 < labels.length ? labels[i + 1].index : s.length;
      const seg = s.slice(m.index + m[0].length, end).replace(/^[\s:]+/, "").replace(/[\s/;|،,]+$/, "");
      const b = parseOneBand(seg);
      // «0-5» و «< 5» هر دو «فقط سقف»اند (کفِ صفر برای یک نشانگرِ غیرمنفی معنایی ندارد).
      return b && (b.lo == null || b.lo === 0) && b.hi != null ? { ...b, lo: null, label: kinds[i] } : null;
    });
    if (bands.some((b) => !b)) return { kind: "unreadable", bands: [] };
    const ns = bands.find((b) => b.label === "nonsmoker"), sm = bands.find((b) => b.label === "smoker");
    return ns.hi < sm.hi ? { kind: "labelled", bands: [ns, sm] } : { kind: "unreadable", bands: [] };
  }
  // P132-الف: بازهٔ دارای برچسبِ جنس و جنسِ نامعلوم ⇒ حدس نه (parseReference حدِ مردانه را برمی‌داشت ⇒ زنِ بی‌جنس کم‌خوانده می‌شد).
  //   هر دو باند خوانده می‌شود؛ tmVerdict فقط وقتی حکم می‌دهد که هر دو یکی بگویند (۹ در برابرِ «M < 8.4 F < 5» ⇒ بالا؛ ۶ ⇒ نامعلوم).
  if (!sex && SEX_LABEL_RE.test(s)) return { kind: "sexed", bands: [], m: parseTmRange(text, "M"), f: parseTmRange(text, "F") };
  const one = parseOneBand(s);
  if (one) return { kind: "single", bands: [{ ...one, label: null }] };
  // قالب‌های دیگر که پیش‌تر خوانده می‌شدند (بازهٔ دوجنسی…) همان‌طور و غیراکید.
  const pr = parseReference(String(text), sex);
  if (pr && (pr.lo != null || pr.hi != null)) return { kind: "single", bands: [{ lo: pr.lo, hi: pr.hi, loStrict: false, hiStrict: false, label: null }] };
  // برگشتِ عمدی به رفتارِ `cleanPrintedRef` فقط وقتی هیچ برچسبِ جمعیتی در رشته نیست («0-35 U/mL (CA 125 II)» با جداکنندهٔ «/» در واحد):
  //   نخستین بخشِ قابل‌خواندن. با برچسبِ سیگاری/غیرسیگاری این مسیر هرگز نمی‌رسد (بالاتر unreadable برمی‌گردد).
  for (const part of s.split(/[/;|،]/)) {
    const b = parseOneBand(part.trim());
    if (b) return { kind: "single", bands: [{ ...b, label: null }] };
    const q = parseReference(part.trim(), sex);
    if (q && (q.lo != null || q.hi != null)) return { kind: "single", bands: [{ lo: q.lo, hi: q.hi, loStrict: false, hiStrict: false, label: null }] };
  }
  return { kind: "unreadable", bands: [] };
}

const above = (v, b) => b.hi != null && (b.hiStrict ? v >= b.hi : v > b.hi);
const below = (v, b) => b.lo != null && (b.loStrict ? v <= b.lo : v < b.lo);

/**
 * حکم: below | within | between | above | unknown.
 *   between فقط برای بازهٔ برچسب‌داری است که وضعیتِ سیگار معلوم نیست و عدد بالاتر از حدِ غیرسیگاری و در/زیرِ حدِ سیگاری است.
 *   مقدارِ سانسورشده («<0.5»، «>100»): فقط وقتی قطعی است حکم می‌دهد؛ وگرنه unknown (⇒ noref، بی‌ادعای بالا/پایین).
 */
export function tmVerdict(value, cmp, range) {
  if (range?.kind === "sexed") {
    const a = tmVerdict(value, cmp, range.m), b = tmVerdict(value, cmp, range.f);
    return a === b ? a : "unknown";
  }
  // P195: سنِ نامعلوم ⇒ حکم فقط اگر همهٔ باندهای سنی یکی بگویند (N50).
  if (range?.kind === "aged") {
    const vs = range.opts.map((r) => tmVerdict(value, cmp, r));
    return vs.every((v) => v === vs[0]) ? vs[0] : "unknown";
  }
  if (!range || (range.kind !== "single" && range.kind !== "labelled") || !Number.isFinite(value)) return "unknown";
  const [first, last] = [range.bands[0], range.bands[range.bands.length - 1]];
  if (cmp === "<" || cmp === "≤") return first.hi != null && value <= first.hi ? "within" : "unknown";
  if (cmp === ">" || cmp === "≥") {
    if (last.hi == null) return "unknown";
    return value > last.hi || (cmp === ">" && value >= last.hi) || (last.hiStrict && value >= last.hi) ? "above" : "unknown";
  }
  if (range.kind === "labelled") {
    const [ns, sm] = range.bands;
    return above(value, sm) ? "above" : above(value, ns) ? "between" : "within";
  }
  return above(value, first) ? "above" : below(value, first) ? "below" : "within";
}

const FA = {
  above: "بالاتر از محدودهٔ چاپ‌شده",
  below: "پایین‌تر از محدودهٔ چاپ‌شده",
  within: "داخلِ محدودهٔ چاپ‌شده",
  between: "بین حدِ غیرسیگاری و حدِ سیگاری — بسته به سیگاری بودن",
  noref: "محدودهٔ مرجع روی برگه چاپ نشده",
  unreadable: "محدودهٔ چاپ‌شده خوانده نشد",
};
// P195-R2: بازهٔ سنیِ خوانده‌شده با سنِ نامعلوم/بیرون از باندها/باندهای ناهمخوان — حکم همان unreadable (resultStates.js آن را می‌شناسد)،
//   ولی برچسب همان دلیلی را می‌گوید که متنِ psa_result می‌گوید، نه «خوانده نشد».
const faOf = (verdict, u) => (verdict === "unreadable" && isAgeBandedRange(u?.reference) ? "بازهٔ چاپ‌شده برحسبِ سن است؛ بی سنِ مشخص حکم داده نمی‌شود" : FA[verdict]);
const printed = (r) => !!r && String(r).trim() && String(r) !== "undefined";

/** حکمِ نمایشیِ یک ورودیِ ungraded: above|below|within|between|noref|unreadable، یا null اگر تومورمارکرِ چاپی نیست. */
export function tmVerdictOf(key, u) {
  if (!TM_KEYS.has(key) || u?.reason !== "assay_printed") return null;
  const verdict = u.state === "noref" ? (printed(u.reference) ? "unreadable" : "noref") : u.state;
  return verdict in FA ? verdict : null;
}
/** برچسبِ فارسیِ حکم + بازهٔ چاپ‌شده — نمای تخصصی (expert.js) همین را می‌خواند تا با نمای ساده دو روایت نشود. */
export function tmDisplay(key, u) {
  const verdict = tmVerdictOf(key, u);
  return verdict ? { verdict, fa: faOf(verdict, u), range: printed(u.reference) ? String(u.reference).trim() : null } : null;
}

const AB_FA = { above: FA.above, within: FA.within, below: FA.within, pos: "مثبت", neg: "منفی" };
/**
 * P208 (برگهٔ S22): Anti-Tg/TRAb در متن توضیح داده می‌شد ولی در «نتایج شما» و شمارشِ غیرطبیعی‌ها نبود (ungraded).
 * همان حکمِ thyroidAbState (متنِ کارت)، تا دو روایت نشود. فقط نمایش. source همان تومورمارکر: کلاینت آن را «قرمزِ امروز» نمی‌کند.
 */
export function thyroidAbRows(engineOut) {
  return ["ANTI_TG", "TRAB"].flatMap((key) => {
    const a = thyroidAbState(engineOut, key);
    const fa = AB_FA[a.state];
    if (!fa) return [];
    const high = a.state === "above" || a.state === "pos";
    return [{ key, name: faName(key), value: a.state === "pos" || a.state === "neg" ? a.raw : a.cmp ? a.shown : a.value, unit: a.unit ?? null,
      range: printed(a.reference) ? String(a.reference).trim() : null, refSource: "printed", abnormal: high, dir: high ? "high" : null,
      fa, level: null, ctcaeGrade: null, nearLimit: false, source: "tumor_marker_printed" }];
  });
}

// P210 (برگهٔ S25): Anti-CCP و ANA در متن توضیح داده می‌شدند ولی در «نتایج شما» نبودند. همان autoAbState ِ متنِ کارت‌ها، پس دو روایت نمی‌شود.
//   below برای غلظت‌ها (C3/C4/IG) غیرطبیعی است؛ noref/equiv و ژنِ HLA-B27 «بی‌حکم» (abnormal:null)، نه «طبیعی». فقط نمایش.
const AUTO_VERDICT = {
  above: ["above", true, "high"], below: ["below", true, "low"], within: ["within", false, null],
  pos: ["مثبت", true, "high"], neg: ["منفی", false, null],
  noref: ["noref", null, null], equiv: ["مرزی یا نامشخص", null, null],
};
const TITRE_TEXT = /[1۱١]\s*[:\/]\s*[\d۰-۹٠-٩]/;
export function autoAbRows(engineOut) {
  return AI_KEYS.filter((key) => !TM_KEYS.has(key)).flatMap((key) => {
    const a = autoAbState(engineOut, key);
    if (!AUTO_VERDICT[a.state]) return [];
    const [label, abn, d] = AUTO_VERDICT[a.state];
    const unreadable = a.state === "noref" && printed(a.reference);
    const gene = key === "HLA_B27" && a.state === "pos";   // ژن است، نه یافتهٔ غیرطبیعی
    const abnormal = gene ? null : abn;
    const verdict = abnormal === null ? (unreadable ? "unreadable" : gene ? "gene" : a.state) : null;
    const quoted = !a.assay || a.titreRow || a.value == null;
    const value = quoted ? a.raw : a.cmp ? a.shown : a.value;
    const ref = a.reference ?? engineOut?.serologyRef?.[a.name];   // ردیفِ واژه‌ای بازه‌اش در serologyRef است
    // سایت از value فقط عدد رسم می‌کند: تیترِ «1/640» می‌شد «1». تیتر در برچسب می‌آید.
    const titre = TITRE_TEXT.test(String(value));
    const word = unreadable ? FA.unreadable : FA[label] ?? label;
    return [{ key, name: faName(key), value: titre ? "—" : value, ...(titre ? { titreText: String(value) } : {}), unit: a.unit ?? null,
      range: printed(ref) ? String(ref).trim() : null, refSource: "printed", abnormal, dir: gene ? null : d,
      fa: titre ? `${word} (${value})` : word, level: null, ctcaeGrade: null, nearLimit: false,
      source: "tumor_marker_printed", ...(verdict ? { verdict } : {}) }];
  });
}

/**
 * ردیف‌های تومورمارکر به شکلِ اعضای `_engine.tests` (contracts/engine-tests-tumor-rows.md). فقط نمای نمایشی:
 * engineOut دست نمی‌خورد، پس score/phenoAge/urgency/has_critical همان می‌ماند. `abnormal: null` ⇒ «بی‌حکم»، نه «طبیعی» (Principle II).
 * @param {object} engineOut خروجی runEngine
 */
export function tumorMarkerRows(engineOut) {
  const rows = [];
  for (const [key, u] of Object.entries(engineOut?.ungraded ?? {})) {
    const verdict = tmVerdictOf(key, u);
    if (!verdict) continue;
    rows.push({
      key,
      name: faName(key),
      value: u.cmp ? u.shown : u.value,
      unit: u.unit ?? null,
      range: printed(u.reference) ? String(u.reference).trim() : null,
      refSource: "printed",
      abnormal: verdict === "above" || verdict === "below" ? true : verdict === "within" ? false : null,
      dir: verdict === "above" ? "high" : verdict === "below" ? "low" : null,
      fa: faOf(verdict, u),
      level: null,
      ctcaeGrade: null,
      nearLimit: false,
      source: "tumor_marker_printed",
      verdict,
      // specs/020 (P132): فقط پرچم؛ abnormal/dir/fa/verdict دست نمی‌خورند. جمله در psa_result است.
      ...(key.startsWith("PSA_") && engineOut?.sex === "F" ? { sexMismatch: true } : {}),
    });
  }
  return rows;
}
