// ============================================================
// LabMate — ارزیابی یکپارچه نتیجه
//
// سه مسیر، بر اساس ماهیت خودِ تست:
//
//   1. severity   — CTCAE v5 پوشش دارد → درجه‌بندی شدت (G1..G4)
//                   Hb, PLT, WBC, Neut, Lymph, Na, K, Ca, Mg, Glu,
//                   Alb, AST, ALT, ALP, GGT, Bili, Cr, CK, TG, Chol
//
//   2. classifier — تست دسته‌بند است، نه شدت‌سنج → برچسب معنایی
//                   MCV (میکرو/نورمو/ماکرو), MCH, Iron, ESR,
//                   Ferritin, TSAT, TSH
//
//   3. binary     — نه شدت دارد نه دسته → فقط داخل/خارج محدوده
//                   الگو تصمیم می‌گیرد، نه تک‌تست.
//                   HCT, RBC, PT, aPTT, Fib, D-dimer, ...
//
// اصل: هیچ عددی از خودمان درنمی‌آوریم.
// ============================================================

import { ctcaeGrade, CTCAE_MAP } from './ctcae.js';
import { classify, CLASSIFIERS } from './interpret.js';

export const MODE = { SEVERITY: 'severity', CLASSIFIER: 'classifier', BINARY: 'binary', UNKNOWN: 'unknown' };

const CTCAE_LEVEL = ['normal', 'mild', 'moderate', 'marked', 'critical'];
// mg/dL: از این عدد برچسبِ جدول «بالا» است. CHOL/TG: NCEP ATP III (P200) · قند ناشتا: حدِ دیابتِ ADA (P201)
const LABEL_HIGH = { CHOL: 240, TG: 200, GLU_F: 126 };

const FA = {
  normal:          'طبیعی',
  normal_high_end: 'طبیعی (نزدیک حد بالا)',
  normal_low_end:  'طبیعی (نزدیک حد پایین)',
  mild_high:       'کمی بالاتر از حد طبیعی',
  mild_low:        'کمی پایین‌تر از حد طبیعی',
  moderate_high:   'بالاتر از حد طبیعی',
  moderate_low:    'پایین‌تر از حد طبیعی',
  marked_high:     'خیلی بالاتر از حد طبیعی',
  marked_low:      'خیلی پایین‌تر از حد طبیعی',
  critical_high:   'بحرانی — خیلی بالا',
  critical_low:    'بحرانی — خیلی پایین',
  unknown:         'نامشخص',
};

/**
 * ارزیابی یک نتیجه.
 * @returns {{
 *   mode: 'severity'|'classifier'|'binary'|'unknown',
 *   abnormal: boolean,
 *   dir: 'high'|'low'|null,
 *   fa: string,             // آنچه در جدول نشان داده می‌شود
 *   tag: string|null,       // برچسب معنایی برای موتور قواعد
 *   patient: string|null,   // جمله‌ی بیمار-محور، اگر داشته باشد
 *   level: string|null,     // فقط در حالت severity
 *   ctcaeGrade: number|null,
 *   ctcaeTerm: string|null,
 *   source: string,
 *   note: string|null
 * }}
 */
export function evaluate(testKey, value, lln, uln, isCancer = false) {
  // بازهٔ یک‌طرفه (فقط حدِ پایین) — برای شاخص‌هایی که «بالای حد» ندارند، مثلِ غلظت و تحرکِ
  // اسپرم (P47). فقط «پایین» سنجیده می‌شود و «نزدیکِ حد» محاسبه نمی‌شود، چون عرضِ بازه تعریف
  // ندارد. هیچ کلیدِ پیش از فصل ۲۶ بازهٔ یک‌طرفه ندارد، پس رفتارِ آن‌ها دست‌نخورده است.
  if (value != null && lln != null && uln == null) {
    if (value < lln) {
      return { mode: MODE.BINARY, abnormal: true, dir: 'low', fa: 'پایین‌تر از حد طبیعی',
               tag: 'out_of_range_low', patient: null, level: null,
               ctcaeGrade: null, ctcaeTerm: null, source: 'محدوده مرجع', note: null };
    }
    return { mode: MODE.BINARY, abnormal: false, dir: null, fa: FA.normal,
             tag: 'normal', nearLimit: false, patient: null, level: null,
             ctcaeGrade: null, ctcaeTerm: null, source: 'محدوده مرجع', note: null };
  }
  if (value == null || lln == null || uln == null) {
    return { mode: MODE.UNKNOWN, abnormal: false, dir: null, fa: FA.unknown,
             tag: null, patient: null, level: null,
             ctcaeGrade: null, ctcaeTerm: null, source: '—', note: null };
  }

  const dir = value > uln ? 'high' : (value < lln ? 'low' : null);

  // ---------- مسیر ۱: CTCAE ----------
  const hasCtcae = CTCAE_MAP[testKey]?.[dir];
  if (hasCtcae) {
    if (!dir) {
      const range = uln - lln, m = 0.1 * range;
      const key = value > uln - m ? 'normal_high_end' : (value < lln + m ? 'normal_low_end' : 'normal');
      return { mode: MODE.SEVERITY, abnormal: false, dir: null, fa: FA[key],
               tag: 'normal', nearLimit: key !== 'normal', patient: null, level: 'normal',
               ctcaeGrade: isCancer ? 0 : null, ctcaeTerm: null, source: isCancer ? 'CTCAE v5' : 'ارزیابی شدت', note: null };
    }
    const c = ctcaeGrade(testKey, value, lln, uln);
    if (c && c.grade != null) {
      // A zero severity grade does not override an out-of-range count.
      if (testKey === "LYMPH_ABS" && dir === "high" && c.grade === 0) {
        return { mode: MODE.BINARY, abnormal: true, dir, fa: "بالاتر از محدودهٔ مرجع",
          tag: "out_of_range_high", patient: null, level: null, rangeOnly: true,
          ctcaeGrade: isCancer ? 0 : null, ctcaeTerm: isCancer ? c.term : null,
          source: "محدوده مرجع", note: null };
      }
      const level = CTCAE_LEVEL[c.grade];
      let key = c.grade === 0 ? 'normal' : `${level}_${dir}`;
      // P200/P201: G1ِ CTCAE عددِ بالای این آستانه‌ها را «کمی» می‌خواند (S11: کلسترول ۲۶۷؛ S14: قند ناشتا ۱۳۸).
      // فقط برچسبِ جدول عوض می‌شود؛ level/tag و فوریت دست نمی‌خورد.
      if (key === 'mild_high' && !isCancer && value >= LABEL_HIGH[testKey]) key = 'moderate_high';
      return { mode: MODE.SEVERITY, abnormal: c.grade > 0, dir, fa: FA[key],
               tag: c.grade > 0 ? level : 'normal', patient: null, level,
               ctcaeGrade: isCancer ? c.grade : null, ctcaeTerm: isCancer ? c.term : null,
               source: isCancer ? 'CTCAE v5' : 'ارزیابی شدت', note: c.note };
    }
  }

  // ---------- مسیر ۲ و ۳: دسته‌بند / باینری ----------
  const cl = classify(testKey, value, lln, uln);
  if (cl) {
    return {
      mode: cl.kind === 'classifier' ? MODE.CLASSIFIER : MODE.BINARY,
      // باند صریحاً طبیعی (cl.normal) یا یکی از تگ‌های طبیعیِ قدیمی.
      // فهرست تگ‌ها برای سازگاری عقب‌رو می‌ماند؛ طبقه‌بندهای جدید normal:true بگذارند.
      abnormal: !(cl.normal === true || ['normal','normocytic','normochromic'].includes(cl.tag)),
      dir: cl.dir ?? dir,
      fa: cl.fa,
      tag: cl.tag,
      patient: cl.patient,
      level: null,
      ctcaeGrade: null, ctcaeTerm: null,
      source: cl.source,
      note: cl.note,
    };
  }

  // ---------- پیش‌فرض: باینری خام ----------
  if (!dir) {
    const range = uln - lln, m = 0.1 * range;
    const key = value > uln - m ? 'normal_high_end' : (value < lln + m ? 'normal_low_end' : 'normal');
    return { mode: MODE.BINARY, abnormal: false, dir: null, fa: FA[key],
             tag: 'normal', nearLimit: key !== 'normal', patient: null, level: null,
             ctcaeGrade: null, ctcaeTerm: null, source: 'محدوده مرجع', note: null };
  }
  return {
    mode: MODE.BINARY, abnormal: true, dir,
    fa: dir === 'high' ? 'بالاتر از حد طبیعی' : 'پایین‌تر از حد طبیعی',
    tag: `out_of_range_${dir}`, patient: null, level: null,
    ctcaeGrade: null, ctcaeTerm: null, source: 'محدوده مرجع', note: null,
  };
}

/** کدام مسیر برای این تست؟ */
export function modeOf(testKey) {
  if (CTCAE_MAP[testKey]) return MODE.SEVERITY;
  const c = CLASSIFIERS[testKey];
  if (c) return c.kind === 'classifier' ? MODE.CLASSIFIER : MODE.BINARY;
  return MODE.BINARY;
}

export function auditModes(keys) {
  const out = { severity: [], classifier: [], binary: [] };
  for (const k of keys) out[modeOf(k)].push(k);
  return out;
}

export { FA as GRADE_FA };
