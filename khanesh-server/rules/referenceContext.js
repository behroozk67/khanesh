// Patient-facing provenance, dual-range comparison, and cited clinical decision thresholds.
// Never replaces clinical urgency or emergency gates.
import { faName } from "./names.js";
import { getRef } from "./refs.js";
import { unitAllowed } from "./unitGuard.js";
import { canonicalUnitForTest, normalizeUnitDisplay, checkCaseSensitiveTrap } from "./unitDisplay.js";
import { sourceList } from "./guidelines.js";
import { protein24mg } from "./patterns_specimen.js";
import { neonatalGlucoseRange } from "./printed.js";
import { parseReference } from "./units.js";

const FA_DIGITS_RE = /[۰-۹]/g;
const AR_DIGITS_RE = /[٠-٩]/g;

function normalizeDigits(raw) {
  return String(raw ?? "")
    .trim()
    .replace(FA_DIGITS_RE, (d) => String(d.charCodeAt(0) - 1776))
    .replace(AR_DIGITS_RE, (d) => String(d.charCodeAt(0) - 1632))
    .replace(/٫/g, ".")
    .replace(/(\d),(\d{3})(?!\d)/g, "$1$2");
}

/**
 * پارس بازهٔ عددی دو‌طرفه یا یک‌طرفه با حفظ دقیق شمول/عدم شمول مرزها.
 * @returns {{ lo: number|null, hi: number|null, lowInclusive: boolean|null, highInclusive: boolean|null, op?: string, label: string }|undefined}
 */
export function bounds(raw, sex, age = null) {
  let s = normalizeDigits(raw);
  if (!s) return undefined;
  const label = s.match(/^(male|female|men|women|مرد|زن)\s*:\s*(.*)$/i);
  if (label) {
    if (sex !== (/^(male|men|مرد)$/i.test(label[1]) ? "M" : "F")) return undefined;
    s = label[2].trim();
  }
  const pair = s.match(/^(-?\d+(?:\.\d+)?)\s*(?:-|–|—|to|تا)\s*(-?\d+(?:\.\d+)?)$/i);
  if (pair && +pair[1] < +pair[2]) {
    return {
      lo: +pair[1],
      hi: +pair[2],
      lowInclusive: true,
      highInclusive: true,
      label: `${pair[1]}–${pair[2]}`,
    };
  }
  // P254 (d2af7eae): زیرباندهای یائسگی (Premenopause / Postmenopausal) توسط parseReference پارس می‌شوند.
  if (/menopaus|یائسگی|یائسه/i.test(s)) {
    const pr = parseReference(raw, sex, age);
    if (pr && pr.lo != null && pr.hi != null && pr.lo < pr.hi) {
      return {
        lo: pr.lo,
        hi: pr.hi,
        lowInclusive: true,
        highInclusive: true,
        label: `${pr.lo}–${pr.hi}`,
      };
    }
  }
  const one = s.match(/^(<=|=<|>=|=>|[<>≤≥]|up\s*to|کمتر\s*از|زیر|تا|حداکثر|بیشتر\s*از|بالای|حداقل)\s*:?\s*(\d+(?:\.\d+)?)$/i);
  if (!one || +one[2] <= 0) return undefined;
  const rawOp = one[1].toLowerCase().replace(/\s+/g, " ").trim();
  const op = /^(?:up to|<=|=<|≤|تا|حداکثر)$/.test(rawOp) ? "≤"
    : /^(?:<|کمتر از|زیر)$/.test(rawOp) ? "<"
    : /^(?:>=|=>|≥|حداقل)$/.test(rawOp) ? "≥"
    : ">";
  const isUpper = op === "<" || op === "≤";
  return {
    lo: isUpper ? null : +one[2],
    hi: isUpper ? +one[2] : null,
    lowInclusive: isUpper ? null : op === "≥",
    highInclusive: isUpper ? op === "≤" : null,
    op,
    label: `${op}${one[2]}`,
  };
}

export function state(x, b) {
  if (!Number.isFinite(x) || !b) return "unknown";
  if (b.lo != null && (x < b.lo || (x === b.lo && (b.lowInclusive === false || b.op === ">")))) return "low";
  if (b.hi != null && (x > b.hi || (x === b.hi && (b.highInclusive === false || b.op === "<")))) return "high";
  return "within";
}

const toStatus = (st) => (st === "within" ? "normal" : st);
const position = { low: "پایین‌تر از", high: "بالاتر از", within: "داخل" };
const labStatusFa = (st) =>
  st === "high" ? "بالاتر از بازهٔ چاپ‌شدهٔ آزمایشگاه"
  : st === "low" ? "پایین‌تر از بازهٔ چاپ‌شدهٔ آزمایشگاه"
  : st === "normal" ? "در محدودهٔ چاپ‌شدهٔ آزمایشگاه"
  : "نامشخص";
const appStatusFa = (st) =>
  st === "high" ? "بالاتر از بازهٔ مرجع آزمایار اپ"
  : st === "low" ? "پایین‌تر از بازهٔ مرجع آزمایار اپ"
  : st === "normal" ? "در محدودهٔ مرجع آزمایار اپ"
  : "نامشخص";

function citeOne(id) {
  const list = sourceList([id]);
  if (!list.length) return null;
  const { id: _drop, ...rest } = list[0];
  return rest;
}

/**
 * آستانه‌های تصمیم‌گیری بالینی مستقل از بازهٔ مرجع.
 * فقط با شرایط معتبر بیمار و منبع رسمی از guidelines.js تولید می‌شوند.
 */
export function clinicalThresholdsFor(key, value, ctx = {}) {
  if (!Number.isFinite(value) || ctx.pregnant || ctx.sexConflict) return [];
  const age = ctx.age;
  const sex = ctx.sex;
  const out = [];

  if (age != null && age >= 18 && !ctx.knownDiabetes) {
    if (key === "GLU_F" && value >= 100 && value < 126) {
      out.push({
        id: "ada_prediabetes_glu_f",
        name: "بازهٔ غربالگری پیش‌دیابت در بزرگسالان",
        valueText: "100–125 mg/dL",
        low: 100,
        high: 126,
        lowInclusive: true,
        highInclusive: false,
        unit: "mg/dL",
        purpose: "غربالگری پیش‌دیابت (به‌تنهایی تشخیص قطعی نیست؛ برای تأیید با پزشک مشورت کنید)",
        appliesWhen: "بزرگسالان ۱۸ سال و بالاتر بدون دیابت شناخته‌شده (نمونهٔ ناشتا)",
        status: "within_band",
        statusFa: "در بازهٔ غربالگری پیش‌دیابت",
        source: citeOne("ADA_SOC"),
      });
    } else if (key === "GLU_F" && value >= 126) {
      out.push({
        id: "ada_diabetes_glu_f",
        name: "آستانهٔ تشخیصی دیابت (قند ناشتا)",
        valueText: "≥126 mg/dL",
        low: 126,
        high: null,
        lowInclusive: true,
        highInclusive: null,
        unit: "mg/dL",
        purpose: "آستانهٔ تشخیصی دیابت؛ تشخیص قطعی معمولاً نیازمند تکرار آزمایش یا بررسی معیار دوم توسط پزشک است",
        appliesWhen: "بزرگسالان ۱۸ سال و بالاتر (نمونهٔ ناشتا)",
        status: "above",
        statusFa: "در حد یا بالاتر از آستانهٔ تشخیصی دیابت",
        source: citeOne("ADA_SOC"),
      });
    }

    if (key === "HBA1C" && value >= 5.7 && value < 6.5) {
      out.push({
        id: "ada_prediabetes_hba1c",
        name: "بازهٔ غربالگری پیش‌دیابت در بزرگسالان",
        valueText: "5.7–6.4%",
        low: 5.7,
        high: 6.5,
        lowInclusive: true,
        highInclusive: false,
        unit: "%",
        purpose: "غربالگری پیش‌دیابت (به‌تنهایی تشخیص قطعی نیست؛ برای تأیید با پزشک مشورت کنید)",
        appliesWhen: "بزرگسالان ۱۸ سال و بالاتر بدون دیابت شناخته‌شده",
        status: "within_band",
        statusFa: "در بازهٔ غربالگری پیش‌دیابت",
        source: citeOne("ADA_SOC"),
      });
    } else if (key === "HBA1C" && value >= 6.5) {
      out.push({
        id: "ada_diabetes_hba1c",
        name: "آستانهٔ تشخیصی دیابت (HbA1c)",
        valueText: "≥6.5%",
        low: 6.5,
        high: null,
        lowInclusive: true,
        highInclusive: null,
        unit: "%",
        purpose: "آستانهٔ تشخیصی دیابت؛ بدون بررسی شرایط بیمار و الزامات تأیید، تشخیص قطعی اعلام نمی‌شود",
        appliesWhen: "بزرگسالان ۱۸ سال و بالاتر با روش استاندارد NGSP/IFCC",
        status: "above",
        statusFa: "در حد یا بالاتر از آستانهٔ تشخیصی دیابت",
        source: citeOne("ADA_SOC"),
      });
    }
  }

  if (age != null && age >= 16 && (sex === "M" || sex === "F")) {
    if (key === "HGB") {
      const cut = sex === "M" ? 16.5 : 16.0;
      if (value >= cut) {
        out.push({
          id: "who_pv_screen_hgb",
          name: "آستانهٔ غربالگری هموگلوبین (سازمان جهانی بهداشت)",
          valueText: `>${cut} g/dL`,
          low: cut,
          high: null,
          lowInclusive: false,
          highInclusive: null,
          unit: "g/dL",
          purpose: "آستانهٔ غربالگری برای ارزیابی افزایش گلبول‌های قرمز؛ به‌تنهایی تشخیص قطعی پلی‌سیتمی ورا نیست",
          appliesWhen: sex === "M" ? "مردان بزرگسال" : "زنان بزرگسال غیرباردار",
          status: value > cut ? "above" : "at_threshold",
          statusFa: value > cut ? "بالاتر از آستانهٔ غربالگری" : "در مرز آستانهٔ غربالگری",
          source: citeOne("WHO_MPN_2016"),
        });
      }
    }
    if (key === "HCT") {
      const cut = sex === "M" ? 49 : 48;
      if (value >= cut) {
        out.push({
          id: "who_pv_screen_hct",
          name: "آستانهٔ غربالگری هماتوکریت (سازمان جهانی بهداشت)",
          valueText: `>${cut}%`,
          low: cut,
          high: null,
          lowInclusive: false,
          highInclusive: null,
          unit: "%",
          purpose: "آستانهٔ غربالگری برای ارزیابی افزایش گلبول‌های قرمز؛ به‌تنهایی تشخیص قطعی نیست",
          appliesWhen: sex === "M" ? "مردان بزرگسال" : "زنان بزرگسال غیرباردار",
          status: value > cut ? "above" : "at_threshold",
          statusFa: value > cut ? "بالاتر از آستانهٔ غربالگری" : "در مرز آستانهٔ غربالگری",
          source: citeOne("WHO_MPN_2016"),
        });
      }
    }
  }

  if (key === "LDL" && age != null && age >= 18 && Array.isArray(ctx.conditions) && ctx.conditions.includes("dm2")) {
    out.push({
      id: "ada_dm2_ldl_target",
      name: "هدف درمانی LDL در دیابت نوع ۲",
      valueText: "<100 mg/dL",
      low: null,
      high: 100,
      lowInclusive: null,
      highInclusive: false,
      unit: "mg/dL",
      purpose: "آستانهٔ هدف کلسترول LDL برای کاهش خطر قلبی‌عروقی در دیابت؛ تصمیم درمانی با پزشک است",
      appliesWhen: "بزرگسالان دارای دیابت نوع ۲",
      status: value < 100 ? "within_target" : "above",
      statusFa: value < 100 ? "در هدف درمانی دیابت" : "بالاتر از هدف درمانی دیابت",
      source: citeOne("ADA_SOC_CVD"),
    });
  }

  return out;
}

const CELL_COUNT_SCALE_KEYS = new Set(["WBC", "PLT", "RBC", "NEUT_ABS", "LYMPH_ABS", "MONO_ABS", "EOS_ABS", "BASO_ABS", "BAND_ABS", "RETIC_ABS"]);

// P254 (67ef9aab): مقدار چاپ‌شده روی برگه ممکن است کامای هزارگان یا رقم فارسی داشته باشد («10,040»، «267,000»).
// Number("10,040") خروجی NaN می‌داد و باعث می‌شد بازهٔ 4000–10000 بدون تقسیم بر 1000 با عدد 10 مقایسه شود.
function parseRawCountNumber(rawVal) {
  if (typeof rawVal === "number") return Number.isFinite(rawVal) ? rawVal : NaN;
  if (rawVal == null) return NaN;
  const s = String(rawVal)
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/٬/g, ",")
    .replace(/٫/g, ".")
    .trim()
    .replace(/(?<=\d),(?=\d{3}(?:\b|\.|,))/g, "");
  if (!/^[+\-]?\d+(?:\.\d+)?$/.test(s)) return NaN;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

function scalePrintedBounds(key, lab, rawVal, gradedVal, engineBounds) {
  if (!lab || !Number.isFinite(gradedVal)) return null;
  const rv = parseRawCountNumber(rawVal);
  if (!Number.isFinite(rv)) {
    // اگر rawVal عددی پارس نشد، هرگز بازهٔ ۱۰۰۰برابریِ خام (مثل 4000–10000) را در برابر عدد مقیاس‌شده (10) برنگردان.
    if (CELL_COUNT_SCALE_KEYS.has(key) && engineBounds?.hi > 0 && (lab.hi ?? lab.lo ?? 0) > engineBounds.hi * 20) return null;
    return { lab, scaled: false };
  }
  if (rv === gradedVal) return { lab, scaled: false };
  // فقط تبدیلِ مقیاسِ توانِ ۱۰ برای شمارش‌های سلولی (مثل WBC 4000 /µL → 4 ×10³/µL و PLT 248000 → 248).
  // اصلاح‌های جمعی (کلسیمِ اصلاح‌شده با آلبومین، سدیمِ اصلاح‌شده با قند) و تبدیل‌های SI↔متعارف (mmol/L)
  // هرگز نباید بازهٔ چاپ‌شده را ضرب کنند.
  if (!CELL_COUNT_SCALE_KEYS.has(key) || rv <= 0 || gradedVal <= 0) return null;
  // P254: تحمل گردکردن تا ۱ رقم اعشار (مثلاً 10,040 → 10.04 یا 10.0) و استفاده از ضریب دقیق توان ۱۰.
  const matchedPow = [1e-3, 1e3, 1e-6, 1e6].find((p) => {
    const expected = rv * p;
    return Math.abs(expected - gradedVal) <= Math.max(0.06, Math.abs(gradedVal) * 0.015);
  });
  if (matchedPow == null) return null;
  const round2 = (n) => +Number(n).toFixed(2);
  const lo = lab.lo != null ? round2(lab.lo * matchedPow) : null;
  const hi = lab.hi != null ? round2(lab.hi * matchedPow) : null;
  if (lo != null && hi != null && !(hi > lo)) return null;
  // گارد هم‌مقیاس: بازهٔ مقیاس‌شده باید در حدود منطقیِ بازهٔ مرجع موتور باشد (از ۰٫۰۵ تا ۲۰ برابر)،
  // تا اگر برگه بازه را از قبل در واحد مقصد چاپ کرده باشد اشتباهی دوباره ضرب نشود.
  if (engineBounds && Number.isFinite(engineBounds.hi) && engineBounds.hi > 0) {
    const refHi = hi ?? lo;
    const refLo = lo ?? hi;
    if (refHi == null || refLo == null) return null;
    if (refHi > engineBounds.hi * 20 || refHi < engineBounds.hi * 0.05) return null;
    if (engineBounds.lo > 0 && (refLo > engineBounds.hi * 20 || refLo < engineBounds.lo * 0.05)) return null;
  }
  const label = lo != null && hi != null ? `${lo}–${hi}` : `${lab.op ?? (hi != null ? "≤" : "≥")}${hi ?? lo}`;
  return {
    lab: { ...lab, lo, hi, label },
    scaled: true,
    rawLabel: lab.label,
  };
}

/**
 * مقایسهٔ بازهٔ چاپ‌شدهٔ آزمایشگاه با بازهٔ مرجع آزمایار اپ برای تمام آزمایش‌های عددی واجد شرایط.
 */
export function references(graded, rows, ctx) {
  const result = {};
  if (ctx.pregnant || ctx.sexConflict || ctx.age == null || ctx.age < 1) return result;
  for (const g of graded) {
    const k = g.test, t = rows?.[k];
    if (!t || t.confidence === "low" || !Number.isFinite(g.value)) continue;
    const unitDisplay = canonicalUnitForTest(k, t.unit);
    if (!unitDisplay) continue;
    if (checkCaseSensitiveTrap(t.unit, k)) continue;
    if (unitAllowed(k, t.unit) !== true) continue;

    const rawLab = bounds(t.reference, ctx.sex, ctx.age);
    const ref = getRef(k, ctx.sex, ctx.age);
    if (!rawLab || !Array.isArray(ref) || !ref.every(Number.isFinite) || ref.length !== 2) continue;
    const [lo, hi] = ref;
    if (!(hi > lo)) continue;

    const scaledInfo = scalePrintedBounds(k, rawLab, t.value, g.value, { lo, hi });
    if (!scaledInfo) continue;
    const lab = scaledInfo.lab;

    const engine = `${lo}–${hi}`;
    const labState = state(g.value, lab);
    const engineState = state(g.value, { lo, hi, lowInclusive: true, highInclusive: true });

    // ADA adult screening bands. Do not infer a diagnosis or a treatment target.
    let decision = null;
    if (ctx.age >= 18 && !ctx.knownDiabetes) {
      if (k === "GLU_F" && g.value >= 100 && g.value < 126) decision = "۱۰۰ تا ۱۲۵ میلی‌گرم در دسی‌لیتر";
      if (k === "HBA1C" && g.value >= 5.7 && g.value < 6.5) decision = "۵٫۷ تا ۶٫۴ درصد";
    }
    if (!decision && lab.lo === lo && lab.hi === hi && lab.lowInclusive !== false && lab.highInclusive !== false) continue;

    const note =
      `${faName(k)} با مقدار ${g.value} ${position[labState]} محدودهٔ چاپ‌شدهٔ آزمایشگاه (${lab.label}) ` +
      `و ${position[engineState]} محدودهٔ مرجعِ آزمایار اپ (${engine}) است.` +
      (decision ? ` در غربالگری بزرگسالان، ${decision} بازهٔ پیش‌دیابت است. برای تأیید نتیجه با پزشک مشورت کنید.` : "");
    result[k] = {
      lab: lab.label,
      labBounds: { lo: lab.lo, hi: lab.hi, lowInclusive: lab.lowInclusive, highInclusive: lab.highInclusive },
      engine,
      engineBounds: { lo, hi, lowInclusive: true, highInclusive: true },
      unit: unitDisplay,
      rawUnit: normalizeUnitDisplay(t.unit, { testKey: k }).raw,
      labState,
      engineState,
      decision,
      note,
    };
  }
  return result;
}

/**
 * ساختار واحد و کامل بازه‌ها، واحدها و آستانه‌های تصمیم‌گیری برای هر ردیفِ graded.
 * منبع واحد برای جدول، نمودار، خلاصه، نمای تخصصی، موبایل و PDF.
 */
export function buildRowRangeMeta(graded, rows, ctx) {
  const out = {};
  for (const g of graded ?? []) {
    const k = g.test;
    const t = rows?.[k] ?? null;
    const rawUnitInfo = normalizeUnitDisplay(t?.unit, { testKey: k });
    const unit = canonicalUnitForTest(k, t?.unit);
    const numVal = Number.isFinite(g.value);

    // ۱) بازهٔ مرجع آزمایار اپ
    const hideNeo = neonatalGlucoseRange({ age: ctx.age }, g);
    const engineParsed = !hideNeo ? bounds(g.range, ctx.sex) : null;
    const engineValid = Boolean(engineParsed && numVal);
    const engineRawState = engineValid ? state(g.value, engineParsed) : "unknown";
    const engineStatus = engineValid ? toStatus(engineRawState) : "unknown";
    const engineObj = {
      source: "azmayar",
      sourceLabel: "بازهٔ مرجع آزمایار اپ",
      unit,
      low: engineParsed?.lo ?? null,
      high: engineParsed?.hi ?? null,
      lowInclusive: engineParsed?.lowInclusive ?? null,
      highInclusive: engineParsed?.highInclusive ?? null,
      label: engineParsed?.label ?? (hideNeo ? hideNeo.range : null),
      valid: engineValid,
      status: engineStatus,
      statusFa: engineValid ? appStatusFa(engineStatus) : (hideNeo ? hideNeo.range : "بازهٔ مرجع آزمایار اپ در دسترس نیست"),
      reason: engineValid ? null : (hideNeo ? hideNeo.range : "بازهٔ مرجع معتبر برای این شرایط تعریف نشده است"),
    };

    // ۲) بازهٔ چاپ‌شدهٔ آزمایشگاه
    let labObj;
    const rawRef = t?.reference ?? ctx.printedRanges?.[k] ?? g.printedRange ?? null;
    const hasRawRef = Boolean(rawRef && String(rawRef).trim() && !/^[\s—–-]+$/.test(String(rawRef)));
    if (!hasRawRef) {
      labObj = {
        source: "printed",
        sourceLabel: "بازهٔ چاپ‌شدهٔ آزمایشگاه",
        unit,
        rawUnit: rawUnitInfo.raw,
        low: null,
        high: null,
        lowInclusive: null,
        highInclusive: null,
        label: null,
        valid: false,
        status: "unknown",
        statusFa: "بازهٔ آزمایشگاه ثبت نشده است",
        reason: "بازهٔ مرجع چاپ‌شدهٔ آزمایشگاه در ورودی وجود ندارد",
      };
    } else if (ctx.pregnant) {
      labObj = {
        source: "printed",
        sourceLabel: "بازهٔ چاپ‌شدهٔ آزمایشگاه",
        unit,
        rawUnit: rawUnitInfo.raw,
        low: null,
        high: null,
        lowInclusive: null,
        highInclusive: null,
        label: String(rawRef).trim(),
        valid: false,
        status: "not_evaluable",
        statusFa: "در بارداری معیار آزمایار اپ مبناست",
        reason: "بازهٔ چاپ‌شدهٔ عمومی معمولاً ویژهٔ غیربارداری است",
      };
    } else if (ctx.sexConflict) {
      labObj = {
        source: "printed",
        sourceLabel: "بازهٔ چاپ‌شدهٔ آزمایشگاه",
        unit,
        rawUnit: rawUnitInfo.raw,
        low: null,
        high: null,
        lowInclusive: null,
        highInclusive: null,
        label: String(rawRef).trim(),
        valid: false,
        status: "not_evaluable",
        statusFa: "تعارض جنسیت برگه و پروفایل",
        reason: "به‌دلیل تفاوت جنسیت برگه و پروفایل، مقایسه با بازهٔ چاپ‌شده انجام نشد",
      };
    } else if (t && (checkCaseSensitiveTrap(t.unit, k) || (t.unit && unitAllowed(k, t.unit) === false))) {
      labObj = {
        source: "printed",
        sourceLabel: "بازهٔ چاپ‌شدهٔ آزمایشگاه",
        unit: rawUnitInfo.display,
        rawUnit: rawUnitInfo.raw,
        low: null,
        high: null,
        lowInclusive: null,
        highInclusive: null,
        label: String(rawRef).trim(),
        valid: false,
        status: "not_evaluable",
        statusFa: "واحد چاپ‌شده قابل مقایسه نیست",
        reason: "واحد چاپ‌شده مبهم یا ناسازگار با آزمایش است",
      };
    } else if (t && t.value != null && Number.isFinite(Number(t.value)) && Number(t.value) !== g.value) {
      const rawParsed = bounds(rawRef, ctx.sex);
      const scaledInfo = rawParsed && numVal
        ? scalePrintedBounds(k, rawParsed, t.value, g.value, engineValid ? { lo: engineObj.low, hi: engineObj.high } : null)
        : null;
      if (scaledInfo?.lab) {
        const labRawState = state(g.value, scaledInfo.lab);
        const labStatus = toStatus(labRawState);
        labObj = {
          source: "printed",
          sourceLabel: "بازهٔ چاپ‌شدهٔ آزمایشگاه",
          unit,
          rawUnit: rawUnitInfo.raw,
          low: scaledInfo.lab.lo,
          high: scaledInfo.lab.hi,
          lowInclusive: scaledInfo.lab.lowInclusive,
          highInclusive: scaledInfo.lab.highInclusive,
          label: scaledInfo.lab.label,
          valid: true,
          status: labStatus,
          statusFa: labStatusFa(labStatus),
          reason: null,
        };
      } else {
        labObj = {
          source: "printed",
          sourceLabel: "بازهٔ چاپ‌شدهٔ آزمایشگاه",
          unit: rawUnitInfo.display,
          rawUnit: rawUnitInfo.raw,
          low: null,
          high: null,
          lowInclusive: null,
          highInclusive: null,
          label: String(rawRef).trim(),
          valid: false,
          status: "not_evaluable",
          statusFa: "تفاوت واحد چاپ‌شده و واحد ارزیابی",
          reason: "مقدار به واحد استاندارد تبدیل شده و بازهٔ چاپ‌شده در واحد دیگری است",
        };
      }
    } else if (t?.confidence === "low") {
      labObj = {
        source: "printed",
        sourceLabel: "بازهٔ چاپ‌شدهٔ آزمایشگاه",
        unit,
        rawUnit: rawUnitInfo.raw,
        low: null,
        high: null,
        lowInclusive: null,
        highInclusive: null,
        label: String(rawRef).trim(),
        valid: false,
        status: "not_evaluable",
        statusFa: "خوانش با اطمینان پایین",
        reason: "به‌دلیل اطمینان پایین خوانش، مقایسه با بازهٔ چاپ‌شده انجام نشد",
      };
    } else {
      const labParsed = bounds(rawRef, ctx.sex);
      if (labParsed && numVal) {
        const labRawState = state(g.value, labParsed);
        const labStatus = toStatus(labRawState);
        labObj = {
          source: "printed",
          sourceLabel: "بازهٔ چاپ‌شدهٔ آزمایشگاه",
          unit,
          rawUnit: rawUnitInfo.raw,
          low: labParsed.lo,
          high: labParsed.hi,
          lowInclusive: labParsed.lowInclusive,
          highInclusive: labParsed.highInclusive,
          label: labParsed.label,
          valid: true,
          status: labStatus,
          statusFa: labStatusFa(labStatus),
          reason: null,
        };
      } else {
        labObj = {
          source: "printed",
          sourceLabel: "بازهٔ چاپ‌شدهٔ آزمایشگاه",
          unit,
          rawUnit: rawUnitInfo.raw,
          low: null,
          high: null,
          lowInclusive: null,
          highInclusive: null,
          label: String(rawRef).trim(),
          valid: false,
          status: "not_evaluable",
          statusFa: "بازهٔ چاپ‌شده قابل استخراج نیست",
          reason: "بازهٔ چاپ‌شده روی برگه ساختار عددی معتبر ندارد",
        };
      }
    }

    const discordant = Boolean(labObj.valid && engineObj.valid && labObj.status !== engineObj.status);
    const chartable = Boolean(numVal && (labObj.valid || engineObj.valid));
    const chartReason = chartable
      ? null
      : !numVal
        ? "این نتیجه عددی نیست و نمودار عددی ندارد"
        : "بازهٔ مرجع قابل مقایسه‌ای برای رسم نمودار موجود نیست";

    const clinicalThresholds = numVal ? clinicalThresholdsFor(k, g.value, ctx) : [];

    out[k] = {
      unit,
      rawUnit: rawUnitInfo.raw,
      ranges: {
        lab: labObj,
        engine: engineObj,
        discordant,
        chartable,
        chartReason,
      },
      clinicalThresholds,
    };
  }
  return out;
}

const ROW_META_CACHE = new WeakMap();

export function attachRowRangeMeta(engineOut, meta) {
  if (engineOut && meta) ROW_META_CACHE.set(engineOut, meta);
  return engineOut;
}

export function getRowRangeMeta(engineOut, key) {
  return engineOut ? (ROW_META_CACHE.get(engineOut)?.[key] ?? engineOut.rowRangeMeta?.[key] ?? null) : null;
}

export function referenceRow(e, g) {
  const meta = getRowRangeMeta(e, g.test);
  const c = e?.referenceContext?.[g.test] ?? null;
  const row = {};
  if (meta) {
    if (meta.unit) row.unit = meta.unit;
    if (meta.rawUnit) row.rawUnit = meta.rawUnit;
    row.ranges = meta.ranges;
    if (meta.clinicalThresholds?.length) row.clinicalThresholds = meta.clinicalThresholds;
  } else {
    const u = canonicalUnitForTest(g.test, null);
    if (u) row.unit = u;
  }
  if (!c) return row;

  row.referenceContext = c;
  row.refSource =
    `آزمایشگاه (${c.lab})، مرجع آزمایار اپ (${c.engine})` +
    (c.decision ? `، معیار غربالگری پیش‌دیابت (${c.decision})` : "");
  if (!g.abnormal && c.labState !== "within") {
    Object.assign(row, {
      abnormal: null,
      verdict: "context",
      nearLimit: false,
      fa: c.labState === "high"
        ? "بالاتر از بازهٔ چاپ‌شدهٔ آزمایشگاه (در محدودهٔ آزمایار اپ)"
        : "پایین‌تر از بازهٔ چاپ‌شدهٔ آزمایشگاه (در محدودهٔ آزمایار اپ)",
    });
  }
  return row;
}

export function explain(out, e) {
  const list = Object.entries(e?.referenceContext ?? {});
  const differences = list.filter(([, c]) => c.labState !== c.engineState || c.decision);
  if (!differences.length) return;
  const currentInterp = String(out.interpretation ?? "");
  // اگر متن تفسیر دقیقاً همان مقایسهٔ بازهٔ آزمایشگاه و آزمایار اپ را برای این آزمایش گفته باشد، تکرار نشود.
  const missing = differences
    .filter(([k, c]) => {
      if (currentInterp.includes(c.note)) return false;
      const name = faName(k);
      if (!c.decision && currentInterp.includes(name) && currentInterp.includes(c.lab) && currentInterp.includes(c.engine) && currentInterp.includes("محدودهٔ مرجع")) {
        return false;
      }
      return true;
    })
    .map(([, c]) => c.note);
  if (missing.length) {
    const paragraph = missing.join("\n");
    out.interpretation = [out.interpretation, paragraph].filter(Boolean).join("\n\n");
  }
  const caution = "محدودهٔ آزمایشگاه و معیار تفسیر بعضی نتایج متفاوت‌اند. توضیح هر مورد در ادامه آمده است.";
  if (!out.summary?.includes(caution)) out.summary = [out.summary, caution].filter(Boolean).join(" ");
}

// Do not suppress another urgent finding while asking for source verification.
export function reviewNotice(e, { blocking = false, skipValueConflicts = false } = {}) {
  const messages = [];
  const soft = new Set(e.verificationSoft ?? []);
  for (const row of e.specimen?.u24 ?? []) {
    // A plain result with no unit is already reported as uninterpreted by
    // specimenLine. Do not reject the rest of that report (API T54/T56).
    if (!row.unit && !row.conflict && row.confidence !== "low" &&
        /^[0-9۰-۹٠-٩]+(?:[.٫][0-9۰-۹٠-٩]+)?$/.test(row.raw)) continue;
    if (row.id === "U24_PROT" && protein24mg(row) == null) {
      messages.push("مقدار یا واحد پروتئین ادرار ۲۴ساعته نیازمند تأیید است؛ از روی این ردیف نمی‌توان میزان دفع را تعیین کرد. چون ممکن است نتیجه مهم باشد، اصل برگه را با پزشک یا آزمایشگاه بررسی کنید.");
    }
  }
  for (const k of e.suspectIntervals ?? []) {
    messages.push("عدد " + faName(k) + " با اطمینان پایین خوانده شده و بازهٔ روی برگه نامعتبر به نظر می‌رسد. عدد، واحد و دو حد بازه را با اصل برگه یا آزمایشگاه بررسی کنید.");
  }
  for (const k of e.verification ?? []) {
    const isSoft = soft.has(k);
    if (blocking && isSoft) continue;
    const reasonInfo = e.verificationReasons?.[k];
    if (isSoft) {
      if (reasonInfo?.reason === "conflict") {
        const vals = Array.isArray(reasonInfo.values) && reasonInfo.values.length
          ? ` (${reasonInfo.values.join("، ")})` : "";
        messages.push(`برای ${faName(k)} چند مقدار متفاوت روی برگه آمده است${vals}. این ردیف تفسیر نشد؛ تاریخ، مشخصات و مقدار آن را با اصل برگه یا آزمایشگاه بررسی کنید.`);
        continue;
      }
      if (reasonInfo?.reason === "suspect_interval") {
        messages.push("عدد " + faName(k) + " با اطمینان پایین خوانده شده و بازهٔ روی برگه نامعتبر به نظر می‌رسد. این ردیف تفسیر نشد؛ عدد، واحد و دو حد بازه را با اصل برگه یا آزمایشگاه بررسی کنید.");
        continue;
      }
      if (reasonInfo?.reason === "pct_ambiguous") {
        messages.push("PCT نیازمند تأیید نام و واحد آزمایش است. این مخفف می‌تواند به پلاکت‌کریت یا پروکلسی‌تونین اشاره کند و از روی عدد به‌تنهایی نمی‌توان نوع آزمایش را تعیین کرد؛ این ردیف تفسیر نشد. چون ممکن است نتیجه مهم باشد، همین حالا نام کامل و واحد را با آزمایشگاه یا پزشک بررسی کنید.");
        continue;
      }
      if (reasonInfo?.reason === "u24_unverified") {
        messages.push("مقدار یا واحد پروتئین ادرار ۲۴ساعته نیازمند تأیید است؛ این ردیف تفسیر نشد و از روی آن نمی‌توان میزان دفع را تعیین کرد. چون ممکن است نتیجه مهم باشد، اصل برگه را با پزشک یا آزمایشگاه بررسی کنید.");
        continue;
      }
      const tshMiuMl = k === "TSH" && /^m[il]u\/ml$/i.test(String(e.verificationUnits?.TSH ?? "").replace(/\s+/g, ""));
      messages.push(k === "PCT"
        ? "ردیف PCT با واحدی دیده شد که با پروکلسی‌تونین سازگار نیست و ممکن است هماتوکریت پلاکتی باشد؛ این ردیف تفسیر نشد. مقدار و واحد آن را با آزمایشگاه یا پزشک بررسی کنید."
        : k === "PRL"
          ? "واحد چاپ‌شدهٔ پرولاکتین با مقیاس بازهٔ مرجع سازگار نیست. ممکن است ng/mL یا mIU/L باشد؛ این ردیف تفسیر نشد. برای جلوگیری از تفسیر اشتباه، عدد و واحد و بازه را با آزمایشگاه بررسی کنید."
          : tshMiuMl
            ? "واحد چاپ‌شدهٔ TSH (mIU/ml) با واحد استاندارد آن (mIU/L یا µIU/mL) هزار برابر تفاوت نمادین دارد و ممکن است خطای چاپی یا خوانشِ علامت µ باشد؛ این ردیف تفسیر نشد. عدد و واحد آن را با اصل برگه یا آزمایشگاه بررسی کنید."
            : "واحد " + faName(k) + " با نوع آزمایش سازگار نیست. این ردیف تفسیر نشد؛ مقدار و واحد آن را با آزمایشگاه یا پزشک بررسی کنید.");
      continue;
    }
    messages.push(k === "PCT" ? "PCT نیازمند تأیید نام و واحد آزمایش است. این مخفف می‌تواند به پلاکت‌کریت یا پروکلسی‌تونین اشاره کند. از روی عدد به‌تنهایی نمی‌توان نوع آزمایش را تعیین کرد. چون ممکن است نتیجه مهم باشد، همین حالا نام کامل و واحد را با آزمایشگاه یا پزشک بررسی کنید." :
      k === "PRL" ? "واحد چاپ‌شدهٔ پرولاکتین با مقیاس بازهٔ مرجع سازگار نیست. ممکن است ng/mL یا mIU/L باشد؛ برای جلوگیری از تفسیر اشتباه، عدد و واحد و بازه را با آزمایشگاه بررسی کنید." :
      "واحد " + faName(k) + " با نوع آزمایش سازگار نیست. پیش از تفسیر، عدد و واحد را با آزمایشگاه بررسی کنید.");
  }
  if (!skipValueConflicts) {
    const conflicts = new Set([...(e.unitlessConflicts ?? []), ...(e.valueConflicts ?? []).map((c) => c.key)]);
    for (const key of conflicts) {
      messages.push("برای " + faName(key) + " چند مقدار متفاوت وجود دارد. تاریخ و مشخصات برگه‌ها را بررسی و هر نوبت را جداگانه ارسال کنید.");
    }
  }
  return messages.join(" ");
}

/** جملهٔ کوتاهِ خلاصه برای ردیف‌هایی که به‌علت ناسازگار یا نامشخص بودن واحد/مقدار کنار گذاشته شده‌اند (P251). */
export function softExcludedSummaryLine(e) {
  const keys = [...new Set(e?.verificationSoft ?? [])];
  if (!keys.length) return "";
  const names = keys.map((k) => faName(k));
  const list = names.length === 1
    ? names[0]
    : `${names.slice(0, -1).join("، ")} و ${names[names.length - 1]}`;
  return names.length === 1
    ? `${list} به‌دلیل نامشخص یا ناسازگار بودن واحد یا مقدار تفسیر نشد.`
    : `${list} به‌دلیل نامشخص یا ناسازگار بودن واحد یا مقدار تفسیر نشدند.`;
}

export function requiresReview(e, patterns) {
  return Boolean(reviewNotice(e, { blocking: true })) && !patterns.has_critical && !["emergency", "soon"].includes(patterns.overall_urgency);
}
