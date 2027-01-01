// ============================================================
// لایهٔ مرکزی نرمال‌سازی نگارشی و نمایش استاندارد واحدها
//
// تمایز حیاتی:
//   • معادل نگارشی (orthographic equivalence): مقدار عددی ثابت است (مثل g/dl ← g/dL،
//     10^6/uL ← ×10⁶/µL، uIU/mL ← µIU/mL). اینجا هیچ ضرب یا تبدیلی انجام نمی‌شود.
//   • تبدیل واقعی واحد (scale/SI conversion): نیازمند ضریب معتبر در units.js و تبدیل
//     هم‌زمان مقدار و بازه است.
//
// حساسیت به بزرگی/کوچکی حروف:
//   رشته پیش از بررسی الگوهای حساس (مثل Mg در برابر mg، یا M/L در برابر m/L، یا fl
//   خارج از زمینهٔ حجم سلولی) هرگز کورکورانه lowercase نمی‌شود.
// ============================================================

import { getUnit } from "./refs.js";

/** کلیدهایی که در آن‌ها واحد فمتولیتر (fL) از نظر علمی معتبر است. */
export const FL_CONTEXT_KEYS = new Set(["MCV", "MPV", "PDW", "RDW_SD"]);

/** پاکسازی کاراکترهای نامرئی جهت، فاصلهٔ اضافی و قاب‌های OCR بدون تغییر بزرگی/کوچکی حروف. */
export function sanitizeUnitRaw(u) {
  if (u == null) return "";
  return String(u)
    .replace(/⚠️?/g, "")
    .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]+/g, "")
    .trim()
    .replace(/^[()[\]{}]+|[()[\]{}]+$/g, "")
    .replace(/\.+$/, "")
    .replace(/\s+/g, " ")
    .trim();
}

const compact = (s) => s.replace(/\s+/g, "");

/**
 * تشخیص واحدهای حساس به بزرگی/کوچکی حروف که lowercase کردن کورکورانه آن‌ها را
 * به واحد اشتباه تبدیل می‌کرد (مثل Mg/dL ← mg/dL یا M/L ← m/L یا MM/L ← mmol/L).
 */
export function checkCaseSensitiveTrap(raw, testKey = null) {
  const s = compact(sanitizeUnitRaw(raw));
  if (!s) return null;
  // Mg (منیزیم) ≠ mg (میلی‌گرم)
  if (/^Mg(?:\/|%|$)/.test(s)) return "case_sensitive_Mg";
  // M/L یا m/L یا M یا m به‌تنهایی مبهم است (molar vs mega vs milli)
  if (/^[Mm](?:\/[Ll])?$/.test(s)) return "case_sensitive_M_m";
  // MM (مگامولار) ≠ mM (میلی‌مولار)
  if (/^MM(?:\/|$)/.test(s)) return "case_sensitive_MM";
  // ML (مگالیتر) ≠ mL (میلی‌لیتر)
  if (/^ML$/.test(s)) return "case_sensitive_ML";
  // fl / FL / Fl فقط در زمینهٔ معتبر فمتولیتر (یا وقتی دقیقاً fL نوشته شده) مجاز است
  if (/^[Ff][Ll]$/.test(s) && s !== "fL" && !FL_CONTEXT_KEYS.has(testKey)) {
    return "ambiguous_fl_context";
  }
  return null;
}

// املای فارسی واحدها (پس از حذف فاصله و نیم‌فاصله)
const FA_DISPLAY_UNITS = [
  [/میکروگرمدردسیلیتر/, "µg/dL"],
  [/میلیگرمدردسیلیتر/, "mg/dL"],
  [/نانوگرمدردسیلیتر/, "ng/dL"],
  [/نانوگرمدرمیلیلیتر/, "ng/mL"],
  [/پیکوگرمدرمیلیلیتر/, "pg/mL"],
  [/گرمدردسیلیتر/, "g/dL"],
  [/میلیمولدرلیتر/, "mmol/L"],
  [/میکرومولدرلیتر/, "µmol/L"],
  [/نانومولدرلیتر/, "nmol/L"],
  [/پیکومولدرلیتر/, "pmol/L"],
  [/گرمدرلیتر/, "g/L"],
];

// جدول معادل‌های نگارشی امن → شکل نمایشی استاندارد.
// همهٔ ورودی‌های اینجا پس از عبور از checkCaseSensitiveTrap و حذف فاصله بررسی می‌شوند.
const DISPLAY_RULES = [
  // شمارش‌های سلولی (هزار و میلیون در میکرولیتر؛ 10^9/L ≡ ×10³/µL و 10^12/L ≡ ×10⁶/µL)
  [/^(?:[×x*]?10(?:\^?3|\*3|e3|³)|[×x*]?(?:1000|k|thousand))\/?(?:[µμu]l|micl|mm\^?3|mm³|cumm|cu\.mm|cmm|cumi)$/i, "×10³/µL"],
  [/^[×x*]?10(?:\^?9|\*9|e9|⁹)\/(?:l|liter|litre)$/i, "×10³/µL"],
  [/^(?:[×x*]?10(?:\^?6|\*6|e6|⁶)|[×x*]?(?:1000000|m|mil|mill|million))\/?(?:[µμu]l|micl|mm\^?3|mm³|cumm|cu\.mm|cmm|cumi)$/i, "×10⁶/µL"],
  [/^[×x*]?10(?:\^?12|\*12|e12|¹²)\/(?:l|liter|litre)$/i, "×10⁶/µL"],
  [/^(?:\/(?:[µμu]l|micl|mm\^?3|mm³|cumm|cu\.mm|cmm|cumi)|cells?\/(?:[µμu]l|mm\^?3|cumm))$/i, "/µL"],
  // P254 (1eb58a56): چرخش اسلش در OCR برای شمارش خام («µl/»، «µ/l»، «mm3/») — «µ/l» فقط با میکروی واقعی (نه U/L).
  [/^[µμ]\/[lL]$/, "/µL"],
  [/^(?:[µμu]l|mm\^?3|mm³|cumm|cu\.?mm|cmm)\/$/i, "/µL"],
  [/^(?:[µμu]l|micl)$/i, "µL"],

  // غلظت‌های جرمی
  [/^(?:g\/dl|g\/di|gdl|gr\/dl|gm\/dl|g%|gr%|gm%|g\/100ml|%g|%gr|%gm)$/i, "g/dL"],
  [/^(?:mg\/dl|mg\/di|mgdl|md\/dl|mgr\/dl|mg%|mgr%|mg\/100ml|mg\/deciliter|%mg|%mgr)$/i, "mg/dL"],
  [/^(?:ng\/ml|ngml)$/i, "ng/mL"],
  [/^(?:ng\/dl|ngdl)$/i, "ng/dL"],
  [/^(?:pg\/ml|pgml)$/i, "pg/mL"],
  [/^(?:(?:[µμu]gr?|mcgr?|micgr?|microgr?(?:am)?s?)\/(?:dl|di)|(?:[µμu]g|mcg)dl|(?:[µμu]g|mcg)%|%(?:[µμu]g|mcg))$/i, "µg/dL"],
  [/^(?:(?:[µμu]g|mcg|micgr|micgm|microgm)\/l)$/i, "µg/L"],
  [/^(?:(?:[µμu]g|mcg)\/ml)$/i, "µg/mL"],
  [/^mg\/l$/i, "mg/L"],
  [/^ng\/l$/i, "ng/L"],
  [/^g\/l$/i, "g/L"],

  // فعالیت‌های آنزیمی و هورمونی
  [/^(?:[µμu]iu\/ml|miciu\/ml|[µμu]u\/ml|micu\/ml)$/i, "µIU/mL"],
  [/^(?:miu\/ml|mlu\/ml)$/i, "mIU/mL"],
  [/^(?:miu\/l|mu\/l|mlu\/l)$/i, "mIU/L"],
  [/^iu\/ml$/i, "IU/mL"],
  [/^iu\/l$/i, "IU/L"],
  [/^u\/(?:l|liter|litre)$/i, "U/L"],
  [/^u\/ml$/i, "U/mL"],
  [/^i?u\/dl$/i, "U/dL"],

  // غلظت‌های مولی و الکترولیت
  [/^(?:m\.?mol\/l|mmoll)$/i, "mmol/L"],
  [/^(?:(?:[µμu]|mic)mol\/l|[µμu]moll)$/i, "µmol/L"],
  [/^(?:nmol\/l|nmoll)$/i, "nmol/L"],
  [/^(?:pmol\/l|pmoll)$/i, "pmol/L"],
  [/^m\.?eq\/l$/i, "mEq/L"],
  [/^mmol\/mol$/i, "mmol/mol"],

  // شاخص‌های هماتولوژی و عمومی
  [/^(?:%|٪|％|percent|pct)$/i, "%"],
  [/^pg(?:m|r)?$/i, "pg"],
  [/^fL$/, "fL"],
  [/^flit$/i, "fL"],
  [/^mm\/(?:h|hr|hour|1h|1hr|1sth|1sthr|firsth|firsthr|firsthour)$/i, "mm/h"],
  [/^(?:s|sec|secs|second|seconds)$/i, "s"],
  [/^ml$/i, "mL"],
  [/^l\/l$/i, "L/L"],
  [/^(?:million|mil|m|10\^?6)\/ml$/i, "×10⁶/mL"],
  [/^mosm\/kg$/i, "mOsm/kg"],
  [/^mosm\/l$/i, "mOsm/L"],
  [/^mmhg$/i, "mmHg"],

  // ادرار و نسبت‌ها
  [/^mg\/g(?:cr|creat|creatinine)?$/i, "mg/g"],
  [/^mg\/mmol$/i, "mg/mmol"],
  [/^mg\/(?:24h|24hr|24hrs|d|day)$/i, "mg/24h"],
  [/^(?:[µμu]g|mcg)\/(?:24h|24hr|24hrs|d|day)$/i, "µg/24h"],
  [/^mmol\/(?:24h|24hr|24hrs|d|day)$/i, "mmol/24h"],
  [/^nmol\/(?:24h|24hr|24hrs|d|day)$/i, "nmol/24h"],
  [/^ng\/ml\/(?:h|hr|hour)$/i, "ng/mL/h"],
  [/^ml\/min\/1\.73m[2²]$/i, "mL/min/1.73m²"],
  [/^ratio$/i, "ratio"],
];

/**
 * نرمال‌سازی نگارشی یک واحد خام OCR/ورودی به شکل استاندارد نمایشی.
 * مقدار عددی هرگز تغییر نمی‌کند.
 *
 * @param {string|null|undefined} raw
 * @param {{ testKey?: string|null }} [opts]
 * @returns {{
 *   raw: string|null,
 *   display: string|null,
 *   known: boolean,
 *   ambiguous: boolean,
 *   reason: string|null
 * }}
 */
export function normalizeUnitDisplay(raw, { testKey = null } = {}) {
  const cleaned = sanitizeUnitRaw(raw);
  if (!cleaned) return { raw: null, display: null, known: false, ambiguous: false, reason: null };

  const trap = checkCaseSensitiveTrap(cleaned, testKey);
  if (trap) {
    return { raw: cleaned, display: cleaned, known: false, ambiguous: true, reason: trap };
  }

  const c = compact(cleaned);
  // فارسی
  for (const [re, std] of FA_DISPLAY_UNITS) {
    if (re.test(c)) return { raw: cleaned, display: std, known: true, ambiguous: false, reason: null };
  }
  // فمتولیتر در زمینهٔ معتبر
  if (/^fl$/i.test(c) && FL_CONTEXT_KEYS.has(testKey)) {
    return { raw: cleaned, display: "fL", known: true, ambiguous: false, reason: null };
  }
  // جدول استاندارد
  const strippedLeadStar = c.replace(/^\*/, "");
  for (const [re, std] of DISPLAY_RULES) {
    if (re.test(strippedLeadStar)) {
      return { raw: cleaned, display: std, known: true, ambiguous: false, reason: null };
    }
  }

  return { raw: cleaned, display: cleaned, known: false, ambiguous: false, reason: "unrecognized" };
}

/**
 * واحد استاندارد نمایشی برای یک کلید موتور (با در نظر گرفتن واحد خام چاپ‌شده در صورت نبود واحد در refs.js).
 */
export function canonicalUnitForTest(testKey, rawUnit = null) {
  const fromRef = testKey ? getUnit(testKey) : null;
  if (fromRef) {
    const res = normalizeUnitDisplay(fromRef, { testKey });
    return res.display ?? fromRef;
  }
  if (rawUnit) {
    const res = normalizeUnitDisplay(rawUnit, { testKey });
    return res.ambiguous ? null : res.display;
  }
  return null;
}

/** آیا دو واحد فقط معادل نگارشی یکدیگرند (بدون تفاوت مقیاس و بدون نیاز به تبدیل عددی)؟ */
export function unitsOrthographicallyEquivalent(a, b, testKey = null) {
  const na = normalizeUnitDisplay(a, { testKey });
  const nb = normalizeUnitDisplay(b, { testKey });
  if (!na.display || !nb.display || na.ambiguous || nb.ambiguous) return false;
  return na.display === nb.display;
}
