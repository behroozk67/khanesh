// ============================================================
// LabMate — نگهبان‌های خودسنجِ خطای OCR و تناقض‌های ریاضیِ بین‌ردیفی (P248)
//
// هدف: کشفِ بی‌مزاحمتِ دو کلاس خطای خطرناکِ OCR بدون سخت‌گیریِ بی‌مورد روی برگه‌های عادی:
//   ۱) کپی‌شدنِ ردیف توسط OCR (مثلاً Ferritin 15 ng/ml [7-140] روی Thyroglobulin 15 ng/ml [7-140]
//      در کودک ۹ ساله، کد 0bf1ec1d) → جلوی صدور پاراگراف سرطان/تشخیص حساس روی ردیفِ کپی‌شده گرفته می‌شود.
//   ۲) تناقض‌های ریاضیِ غیرممکنِ فیزیولوژیک (Direct Bili > Total Bili، Albumin > Total Protein،
//      HDL+LDL > Total Chol، Free PSA > Total PSA، نسبتِ غیرممکنِ HGB/HCT، و MCV در برابر HCT/RBC).
// ============================================================

import { normUnit } from "./units.js";

// مارکرهای حساس که کپی‌شدنِ عددشان از یک ردیفِ غیرمرتبط می‌تواند هشدار سرطان/بارداری/اورژانسِ کاذب بسازد.
const SENSITIVE_COPY_KEYS = new Set([
  "THYROGLOBULIN", "PSA_TOTAL", "PSA_FREE", "AFP", "CEA", "CA125", "CA199", "CA153",
  "HE4", "CALCITONIN", "CGA", "B2M", "HCG", "TROPONIN_I", "PROCALCITONIN", "DDIMER", "BNP",
]);

// خانواده‌هایی که داشتنِ عدد، واحد و بازهٔ یکسان میان دو ردیفشان طبیعی است (هرگز کپیِ OCR فرض نمی‌شوند).
const SHARED_RANGE_FAMILY = {
  AST: "liver_enz", ALT: "liver_enz", GGT: "liver_enz",
  ANTI_TPO: "thyroid_ab", ANTI_TG: "thyroid_ab", TRAB: "thyroid_ab",
  CHOL: "lipid", LDL: "lipid", HDL: "lipid", TG: "lipid",
  NEUT_PCT: "diff", LYMPH_PCT: "diff", MONO_PCT: "diff", EOS_PCT: "diff", BASO_PCT: "diff",
  NEUT_ABS: "diff_abs", LYMPH_ABS: "diff_abs", MONO_ABS: "diff_abs", EOS_ABS: "diff_abs", BASO_ABS: "diff_abs",
  IGG: "ig", IGA_TOTAL: "ig", IGM: "ig",
  PT: "coag", PT_CONTROL: "coag", APTT: "coag",
  NA: "elec", K: "elec", CL: "elec",
  C3: "comp", C4: "comp",
};

const normText = (s) => String(s ?? "")
  .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
  .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))
  .replace(/٫/g, ".")
  .toLowerCase()
  .replace(/\s+/g, "")
  .trim();

const strictNum = (v) => {
  const s = normText(v).replace(/^[<>≤≥]+/, "").replace(/[hl]+$/i, "");
  if (!/^-?\d+(?:\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

const normName = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, "");

/**
 * تشخیص کپی‌شدنِ کاملِ یک ردیف توسط OCR (عددِ غیرصفر + واحد + بازهٔ عددیِ کاملاً یکسان میان دو تستِ غیرهم‌خانواده روی یک صفحه).
 * فقط وقتی یکی از دو ردیف مارکرِ حساس باشد ردیفِ حساس مهار می‌شود تا تفسیرِ برگه‌های عادی مختل نشود.
 *
 * @param {Array<object>} rows
 * @param {(name: string) => string|null} resolveKey
 * @returns {{ suppressedIndices: Set<number>, warnings: string[], suppressedKeys: string[] }}
 */
export function detectOcrRowCopies(rows, resolveKey) {
  const suppressedIndices = new Set();
  const warnings = [];
  const suppressedKeys = [];
  if (!Array.isArray(rows) || rows.length < 2) return { suppressedIndices, warnings, suppressedKeys };

  const sigMap = new Map();
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!r?.name) continue;
    const num = strictNum(r.value);
    if (num == null || num === 0) continue;
    const unit = normUnit(r.unit ?? "");
    const ref = normText(r.reference ?? "");
    // هر سه شاهد (عدد، واحدِ غیرخالی، بازهٔ عددیِ غیرخالی) باید دقیقاً یکسان باشند؛ بازه‌های عمومی شاخص ELISA (مثل <1 یا 0-1) مستثنی‌اند.
    if (!unit || !ref || !/\d/.test(ref)) continue;
    if (/^(?:<|<=|≤|0[-–])(?:0?\.[589]|1(?:\.0+)?)$/.test(ref)) continue;
    const pageKey = r._page != null ? String(r._page) : "p0";
    const sig = `${pageKey}|${num}|${unit}|${ref}`;
    const key = resolveKey ? resolveKey(r.name) : null;
    const entry = { index: i, name: String(r.name).trim(), normN: normName(r.name), key };
    if (!sigMap.has(sig)) sigMap.set(sig, []);
    sigMap.get(sig).push(entry);
  }

  for (const group of sigMap.values()) {
    if (group.length < 2) continue;
    for (let a = 0; a < group.length; a++) {
      for (let b = a + 1; b < group.length; b++) {
        const A = group[a], B = group[b];
        if (A.normN === B.normN) continue;
        if (A.key && B.key && A.key === B.key) continue;
        if (A.key && B.key && SHARED_RANGE_FAMILY[A.key] && SHARED_RANGE_FAMILY[A.key] === SHARED_RANGE_FAMILY[B.key]) continue;

        // اگر یکی از دو ردیف مارکرِ حساس است (مثلاً Thyroglobulin کنارِ Ferritin)، ردیفِ حساس را مهار کن تا هشدار سرطان/تشخیص کاذب ندهد.
        const aSens = A.key && SENSITIVE_COPY_KEYS.has(A.key);
        const bSens = B.key && SENSITIVE_COPY_KEYS.has(B.key);
        if (aSens && !bSens) {
          if (!suppressedIndices.has(A.index)) {
            suppressedIndices.add(A.index);
            suppressedKeys.push(A.key);
            warnings.push(
              `ردیفِ «${A.name}» دقیقاً عدد، واحد و محدودهٔ چاپ‌شدهٔ یکسانی با «${B.name}» دارد و احتمال خطای خواندن یا کپی‌شدنِ ردیف از عکس وجود دارد؛ این ردیف تفسیر نشد — لطفاً عدد آن را مستقیماً روی برگه بررسی کنید.`
            );
          }
        } else if (bSens && !aSens) {
          if (!suppressedIndices.has(B.index)) {
            suppressedIndices.add(B.index);
            suppressedKeys.push(B.key);
            warnings.push(
              `ردیفِ «${B.name}» دقیقاً عدد، واحد و محدودهٔ چاپ‌شدهٔ یکسانی با «${A.name}» دارد و احتمال خطای خواندن یا کپی‌شدنِ ردیف از عکس وجود دارد؛ این ردیف تفسیر نشد — لطفاً عدد آن را مستقیماً روی برگه بررسی کنید.`
            );
          }
        }
      }
    }
  }

  return { suppressedIndices, warnings, suppressedKeys };
}

/**
 * قوانینِ خودسنجِ ریاضی و فیزیولوژیک روی مقادیرِ متعارفِ خوانده‌شده (P248).
 * فقط تناقض‌های شدید و غیرممکنِ فیزیولوژیک را گزارش می‌کند (با حاشیهٔ خطای دستگاه/گردکردن) تا روی برگه‌های عادی هشدار کاذب ندهد.
 *
 * @param {Record<string, number>} tests  مقادیر متعارفِ موتور
 * @param {{ psaFree?: number|null, psaTotal?: number|null }} extra
 * @returns {string[]}
 */
export function checkCrossFieldInvariants(tests = {}, extra = {}) {
  const warnings = [];

  // ۱) بیلی‌روبین مستقیم نمی‌تواند به‌طور معناداری از بیلی‌روبین کل بیشتر باشد.
  if (tests.BILI_D > 0.3 && tests.BILI_T > 0 && tests.BILI_D > tests.BILI_T * 1.15 && (tests.BILI_D - tests.BILI_T) > 0.2) {
    warnings.push(
      `مقدارِ بیلی‌روبین مستقیم (${tests.BILI_D}) از بیلی‌روبین کل (${tests.BILI_T}) بیشتر خوانده شده که از نظر آزمایشگاهی ناممکن است؛ لطفاً اعداد این دو ردیف را مستقیماً با برگه تطبیق دهید.`
    );
  }

  // ۲) آلبومین نمی‌تواند از پروتئین کل بیشتر باشد.
  const tp = tests.TP ?? tests.TOTAL_PROT;
  if (tests.ALB > 0 && tp > 0 && tests.ALB > tp * 1.1 && (tests.ALB - tp) > 0.3) {
    warnings.push(
      `مقدارِ آلبومین (${tests.ALB}) از پروتئین کل (${tp}) بیشتر خوانده شده که ناممکن است؛ لطفاً این دو عدد را روی برگه بررسی کنید.`
    );
  }

  // ۳) مجموع HDL و LDL نمی‌تواند از کلسترول کل بیشتر باشد (با حاشیهٔ ۱۵٪ و ۱۵ mg/dL برای خطای فرمول فریدوالد).
  if (tests.HDL > 0 && tests.LDL > 0 && tests.CHOL > 0 && (tests.HDL + tests.LDL) > tests.CHOL * 1.15 && (tests.HDL + tests.LDL - tests.CHOL) > 15) {
    warnings.push(
      `مجموعِ HDL (${tests.HDL}) و LDL (${tests.LDL}) از کلسترول کل (${tests.CHOL}) بیشتر خوانده شده؛ احتمال خطای خواندن یکی از اعداد چربی خون وجود دارد — لطفاً با برگه مقایسه کنید.`
    );
  }

  // ۴) Free PSA نمی‌تواند از Total PSA بیشتر باشد.
  const pf = extra.psaFree, pt = extra.psaTotal;
  if (pf > 0 && pt > 0 && pf > pt * 1.1 && (pf - pt) > 0.1) {
    warnings.push(
      `مقدارِ Free PSA (${pf}) از PSA کل (${pt}) بیشتر خوانده شده که ناممکن است؛ لطفاً این دو عدد را مستقیماً روی برگه بررسی کنید.`
    );
  }

  // ۵) نسبت هموگلوبین به هماتوکریت (MCHC محاسبه‌شده = HGB / HCT × 100) بیرون از بازهٔ زیستی [20, 46] g/dL.
  if (tests.HGB > 0 && tests.HCT > 0) {
    const mchcCalc = (tests.HGB / tests.HCT) * 100;
    if (mchcCalc < 20 || mchcCalc > 46) {
      warnings.push(
        `هموگلوبین (${tests.HGB}) با هماتوکریت (${tests.HCT}٪) سازگار نیست؛ احتمال خطای خواندن یا جابه‌جاییِ رقم در یکی از این دو ردیف وجود دارد — لطفاً اعداد را با برگه مقایسه کنید.`
      );
    }
  }

  // ۶) MCV در برابر (HCT × 10) / RBC با اختلافِ شدیدِ بیش از ۲۵٪.
  if (tests.MCV > 0 && tests.HCT > 0 && tests.RBC > 0) {
    const mcvCalc = (tests.HCT * 10) / tests.RBC;
    if (mcvCalc > 0 && Math.abs(tests.MCV - mcvCalc) / mcvCalc > 0.25) {
      warnings.push(
        `مقدارِ MCV (${tests.MCV}) با هماتوکریت (${tests.HCT}٪) و گلبول قرمز (${tests.RBC}) بیش از حدِ معمول ناهماهنگ است؛ لطفاً اعدادِ CBC را با برگه بررسی کنید.`
      );
    }
  }

  return warnings;
}
