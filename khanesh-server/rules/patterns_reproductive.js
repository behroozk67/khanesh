// ============================================================
// LabMate — قواعد باروری، ناباروری و hCG
// منبع: Henry's Clinical Diagnosis, فصل ۲۶ «Reproductive Function and Pregnancy»
//        (شناسهٔ HENRY_REPRO در guidelines.js)؛ حدهای منی از WHO 2021 (WHO_SEMEN_2021)
// طراحی: specs/002-reproductive-fertility-rules/ — ثبتِ بالینی: P47 در MEDICAL_RULES.md
//
// مرحلهٔ ب، ۲۷ شهریور ۱۴۰۵ — فقط بندهای «منبع‌دارِ» P47 که بازبین تأیید کرد:
//   • semen_analysis              — بندهای ۱–۹ (WHO 2021 + pH/پرهیز/زنده‌مانی از DSL)
//   • male_gonadal_axis           — بند ۱۰ (تستوسترونِ < ۳۰۰ ng/dL)؛ LH/FSH بازه ندارند (بند ۱۱)،
//                                   پس فقط نقل می‌شوند و منشأ «بیضه یا هیپوفیز» حکم نمی‌شود
//   • luteal_progesterone         — بند ۱۵ (> ۳ ng/mL)
//   • hcg_result                  — بند ۲۱ (> ۵ mIU/mL)؛ منطقهٔ خاکستری منبع ندارد و نیست
//   • reproductive_hormone_context — بی‌آستانه: مقدارهای بی‌قضاوت
// تأییدِ عاملی ۲۰۲۶-۱۰-۰۳ (جست‌وجوی منبع، نه بازبینِ انسانی) — جزئیات: P47:
//   • male_gonadal_axis: شاخهٔ FSHِ بالا + اسپرمِ کم ⇒ لوله‌های منی‌ساز (#11)
//   • female_ovarian_axis: FSHِ روزِ سوم > ۲۵ (#12–14)؛ amh_level (#16)؛ female_androgen_excess: DHEA-S > ۷۰۰ (#18)
// ⚠️ عمداً هنوز نیست: بازهٔ LH/E2ِ روزِ سوم و الگوی مرکزی، ضریبِ AMH pmol/L (#17)، 17-OHP و تستوسترونِ زن (#19–۲۰).
//    این کلیدها در noRef می‌مانند و هشدارِ «تفسیر نشد، با پزشک» به بیمار می‌رسد.
//
// اصل‌ها: هر کلید دقیقاً یک مالک (N20)؛ هر آنالیتِ همراه سه‌حالته (N4)؛ هیچ اورژانسی (P47 #22)؛
// هیچ دارو/دوز/اقدامی (FR-023)؛ فوریت و جملهٔ اقدام از یک تصمیم (N20).
// ============================================================

import { HCG_POSITIVE_ABOVE, HCG_QUAL_NAME_RE, getRef } from "./refs.js";
import { faName } from "./names.js";
import { normUnit, parseReference } from "./units.js";
import { qualVerdict, CENSORED_LT_RE, valueSaysExplicitNeg } from "./patterns_utils.js";

// ── آستانه‌های تشخیصیِ تأییدشده (جدا از بازه‌های مرجع — «یک عدد، یک کار») ──
/** P47 #15 — DSL `FR_2_1`: پروژسترونِ میان‌لوتئال > ۳ ng/mL → تخمک‌گذاری تأیید. */
export const PROG_OVULATION_NGML = 3.0;
/** P47 #8 — DSL `PA_1`: پنجرهٔ پرهیزِ ۲ تا ۵ روز. */
export const ABSTINENCE_MIN_DAYS = 2;
export const ABSTINENCE_MAX_DAYS = 5;
/** P47 #9 — DSL `SA_2_1`: تحرکِ کلِ < ۳۰٪ → پیشنهادِ رنگ‌آمیزیِ زنده‌مانی. */
export const VIABILITY_STAIN_BELOW_PCT = 30;
export { HCG_POSITIVE_ABOVE };
// ── آستانه‌های تأییدِ عاملی (جست‌وجوی منبع ۲۰۲۶-۱۰-۰۳ — نه بازبینِ انسانی؛ جزئیات در P47) ──
/** P47 #11: حدِ بالای FSHِ مرد — حدِ رایجِ آزمایشگاه‌ها (۱.۵–۱۲.۴ mIU/mL؛ مراجعِ دیگر ۱۳.۶). به کیت وابسته است. */
export const FSH_MALE_ULN = 12.4;
/** P47 #12–14: ESHRE 2016 (نارساییِ زودرسِ تخمدان): FSH > ۲۵ IU/L در زنِ < ۴۰ سال. بالای ۵۵ سال بالا بودنِ FSH مورد انتظار است. */
export const FSH_POI_IU = 25;
export const POI_AGE_BELOW = 40;
export const POSTMENOPAUSE_AGE = 55;
/** P47 #16: AMH < ۱.۲ ng/mL (POSEIDON، ذخیرهٔ کم)؛ > ۵ ng/mL «معمولاً» بالا در منابعِ PCOS — حدِ دقیق به کیت وابسته است. */
export const AMH_LOW_NGML = 1.2;
export const AMH_HIGH_NGML = 5;
/** P47 #18: DHEA-S زن > ۷۰۰ µg/dL «مطرح‌کنندهٔ تومورِ ترشح‌کنندهٔ هورمون در فوق‌کلیه» (منابعِ آزمایشگاهی: ۷۰۰ تا ۸۰۰). */
export const DHEAS_VERY_HIGH_UGDL = 700;

const g = (e, key) => e.graded.find((x) => x.test === key);
const low = (e, key) => { const x = g(e, key); return !!(x?.abnormal && x.dir === "low"); };
// P231: برگهٔ جنسِ دیگر (کاربر پس از پرسشِ ناسازگاری «ادامه بده» زده). مقدار از برگهٔ جنسِ دیگر آمده و
//   بازهٔ پروفایل روی آن معنا ندارد؛ قاعده‌های محورِ جنسی در این حالت حکم نمی‌دهند (هشدارِ ناسازگاری
//   جداگانه به بیمار گفته می‌شود). CBC و بقیهٔ بازه‌های جنسی‌محور دست نمی‌خورند (P227).
const sexConflict = (e) => !!e.sheetSex && e.sheetSex !== e.sex;
const fmt = (n) => String(+Number(n).toFixed(2));
const lln = (key) => getRef(key, "M", 40)?.[0];
// مقدارِ بی‌بازه‌ای که قاعده از ungraded می‌خواند (N17: val(e) فقط graded را می‌بیند).
const noRangeEntry = (e, k) => {
  const u = e.ungraded?.[k];
  return u && u.reason === "no_range" && typeof u.value === "number" ? u : null;
};
const unitOf = (u) => normUnit(String(u?.unit ?? "")).replace(/[µμ]|mc/g, "u");
// AMH فقط با ng/mL (= µg/L) سنجیده می‌شود؛ pmol/L و بی‌واحد حکم نمی‌گیرند (ضریبِ pmol/L قرارداد است — P47 #17، N3).
// P238 (کد 228edae7): مقدارِ < 1.0 بی‌واحد که بازهٔ چاپی هم دارد در *هر دو* واحدِ ng/mL و pmol/L زیرِ حدِ پایین (1.0 ng/mL) است.
const amhNgMl = (u, e) => {
  if (!u) return null;
  if (/^(ng\/ml|ug\/l)$/.test(unitOf(u))) return u.value;
  if (!unitOf(u) && e?.amhPrintedRef && u.value < AMH_LOW_NGML) return u.value;
  return null;
};
// DHEA-S فقط با µg/dL: adapter µmol/L را از قبل به µg/dL تبدیل کرده و ردیفش در unitConversions است.
const dheasUgDl = (e, u) => (u && (/^ug\/dl$/.test(unitOf(u)) || e.unitConversions?.some((c) => c.test === "DHEAS")) ? u.value : null);
// P165 (US5): DHEA-Sِ خیلی بالا در مرد یا جنسِ نامعلوم — همان حدِ ۷۰۰ (بالاتر از سقفِ هر دو جنس ⇒ حکمِ بی‌جنس مجاز، N50).
//   یک گزاره برای هر دو خواننده: قاعدهٔ تازه و حذفِ DHEA-S از reproductive_hormone_context (یک عدد، یک مالک).
// بازبینیِ کد (N5): عددِ چاپ‌شده (µmol/L) کنارِ معادلش، نه فقط عددِ تبدیل‌شده.
const dheasShown = (e, v) => {
  const c = e.unitConversions?.find((x) => x.test === "DHEAS");
  return c ? `${c.raw} ${c.from} (برابرِ ${fmt(v)} µg/dL)` : `${fmt(v)} µg/dL`;
};
export function dheasNonFemaleHigh(e) {
  if (e.sex === "F") return null;
  const u = e.ungraded?.DHEAS;
  if (!u || !["no_range", "sex_unknown"].includes(u.reason) || typeof u.value !== "number") return null;
  const v = dheasUgDl(e, u);
  return v != null && v > DHEAS_VERY_HIGH_UGDL ? v : null;
}
// P165-D14 (تصمیمِ کاربر ۲۰۲۶-۱۱-۲۰): DHEA-Sِ بالای کودکِ پیش از سنِ آدرنارکِ طبیعی (دختر < ۸، پسر < ۹؛ جنسِ نامعلوم < ۸
//   تا برای هر دو جنس صادق باشد، N50). «بالا» = بالاتر از سقفِ بازهٔ چاپی یا > ۷۰۰ µg/dL. ۱۰ ساله به بعد اینجا نمی‌آید.
export function dheasChildHigh(e) {
  const u = e.ungraded?.DHEAS;
  // بازبینیِ کد: DHEA-Sِ نوزاد و شیرخوار (ناحیهٔ جنینیِ فوق‌کلیه) فیزیولوژیک بالاست و تا حدودِ ۱ سالگی پایین می‌آید ⇒ زیرِ ۱ سال نه.
  if (!u || u.reason !== "pediatric" || typeof u.value !== "number" || e.age == null || e.age < 1) return null;
  if (e.age >= (e.sex === "M" ? 9 : 8)) return null;
  const ug = dheasUgDl(e, u);
  const veryHigh = ug != null && ug > DHEAS_VERY_HIGH_UGDL;
  return u.printed_high || veryHigh ? { v: u.value, veryHigh } : null;
}
// P47 #11: FSHِ مردِ بالا + تعدادِ اسپرمِ کم (یا صفر) ⇒ نشانهٔ آسیبِ لوله‌های منی‌ساز (فقط این ترکیب؛ FSHِ بالای تنها حکمی ندارد).
function tubuleSignal(e) {
  const f = noRangeEntry(e, "FSH");
  return !!(e.sex === "M" && f && f.value > FSH_MALE_ULN && low(e, "SPERM_CONC"));
}
// حدهای مرجع برای نقل در متن — یک‌بار و بیرون از رشته‌ها، تا هیچ کلیدِ خامی در متنِ بیمار
// نباشد (M38، N8). عدد از همان ردیفِ refs.js می‌آید که درجه‌بندی را انجام داد.
const LLN = {
  vol: lln("SEMEN_VOL"), conc: lln("SPERM_CONC"), mot: lln("SPERM_MOT_TOTAL"),
  prog: lln("SPERM_MOT_PROG"), morph: lln("SPERM_MORPH"), testo: lln("TESTO"),
};

/** مقدارِ کیفیِ صفحهٔ منی (semenQual) → "absent" | "present" | "low" | null */
function semenQualState(e, key) {
  const v = e.semenQual?.[key];
  if (v == null) return null;
  const s = String(v).trim().toLowerCase();
  if (/^(neg|negative|absent|nil|none|not\s*detected|منفی|ندارد|غایب)/.test(s)) return "absent";
  if (/low|reduced|decreas|کم|پایین/.test(s)) return "low";
  if (/pos|positive|present|normal|detected|مثبت|دارد|طبیعی/.test(s)) return "present";
  return null;
}

const SEMEN_KEYS = ["SEMEN_VOL", "SPERM_CONC", "SPERM_MOT_TOTAL", "SPERM_MOT_PROG", "SPERM_MORPH", "SEMEN_PH"];

// 🔴 بازبینی: ردیف‌هایی از برگهٔ منی که روی برگه هست ولی موتور نمی‌تواند با حدِ مرجع بسنجد —
//    شاخصِ اصلیِ غیرعددی («<1»، «few»)، تحرکِ درجه‌ای (Grade a/b/c/d، WHO 2010)، و گلبول‌های
//    سفید/قرمزِ «/hpf» (حدِ WHO بر حسبِ میلیون در میلی‌لیتر است، نه در هر میدان). پیش از این به
//    semenQual می‌رفتند، هیچ قاعده‌ای نمی‌خواندشان، و برگهٔ «تحرکِ فقط درجه‌ای، ۷۵٪ بی‌حرکت» یا
//    «WBC 20-25» به buildNormalResult («همه‌چیز طبیعی است») می‌رسید — N2. حکم نمی‌دهیم؛ نام می‌بریم.
const UNREAD_SEMEN_KEYS = ["SPERM_CONC", "SPERM_TOTAL", "SPERM_MOT_TOTAL", "SPERM_MOT_PROG", "SPERM_MORPH",
  "SEMEN_VOL", "SEMEN_PH", "SEMEN_WBC", "SEMEN_RBC"];
const GRADE_MOTILITY_RE = /^(grade[abcd]|rapidprogressive|slowprogressive|nonprogressive(motility)?|immotile)$/;
function unreadSemenRows(e) {
  const out = [];
  for (const [k, v] of Object.entries(e.semenQual ?? {})) {
    const nk = String(k).toLowerCase().replace(/[^a-z]/g, "");
    if (UNREAD_SEMEN_KEYS.includes(k)) out.push(`${faName(k)} («${v}»)`);
    else if (GRADE_MOTILITY_RE.test(nk)) out.push(`${k} («${v}»)`);
  }
  return out;
}

// specs/012 (US4، N28): ردیف‌هایی که adapter به‌عنوانِ «منی» می‌شناسد ولی نه حدِ مرجع دارند نه شاخهٔ خواندن
//   (Spermogram، Vitality، ویسکوزیته، زمانِ مایع‌شدن، رنگ، و فروکتوز/ACP/NAG بیرون از شاخهٔ خودشان) پیش‌تر در semenQual
//   می‌ماندند و هیچ یافته‌ای نامشان را نمی‌برد — «Spermogram: Abnormal» بی‌صدا گم می‌شد. حکم نمی‌دهیم؛ فقط نام می‌بریم.
//   `mentioned`: کلیدهایی که شاخه‌ای در همین build دربارهٔ‌شان جمله ساخته (تا دوبار گفته نشوند).
function listedSemenRows(e, mentioned = new Set()) {
  const unread = new Set(unreadSemenRows(e).length ? Object.keys(e.semenQual ?? {}).filter((k) => {
    const nk = String(k).toLowerCase().replace(/[^a-z]/g, "");
    return UNREAD_SEMEN_KEYS.includes(k) || GRADE_MOTILITY_RE.test(nk);
  }) : []);
  return Object.entries(e.semenQual ?? {})
    .filter(([k]) => !unread.has(k) && !mentioned.has(k))
    .map(([k, v]) => `${/^[A-Z_]+$/.test(k) ? faName(k) : k} («${v}»)`);
}

// CR3 (بازبینیِ کد): برگهٔ منیِ کاملاً طبیعی همیشه «Color: Grey»، «Viscosity: Normal» یا «Liquefaction 20 min» دارد. اگر خودِ
//   این ردیف‌ها یافته بسازند، هر برگهٔ طبیعی به اورولوژی و تکرار فرستاده می‌شود. پس فقط ردیفی که *نه* واژهٔ طبیعیِ مجموعهٔ بسته
//   است و *نه* عدد (که بی‌حدِ مرجع قضاوت نمی‌کنیم) قاعده را روشن می‌کند — «Spermogram: Abnormal». وقتی قاعده به هر دلیلی روشن
//   است، همهٔ ردیف‌ها (طبیعی یا نه) نام برده می‌شوند (N28).
const SEMEN_NORMAL_WORD = /^(normal|nl|wnl|within normal limits?|complete|completed|grey|gray|greyish|grayish|grey ?white|gray ?white|white|whitish|opalescent|negative|neg|nil|none|absent|طبیعی|نرمال|کامل|خاکستری|سفید|شیری|منفی|ندارد)$/i;
const flagsSemenRow = (v) => {
  const s = String(v ?? "").trim().toLowerCase();
  return s !== "" && !SEMEN_NORMAL_WORD.test(s) && !/^[<>≤≥]?\s*[\d.,]+\s*[a-z%/]*\s*$/i.test(s);
};

function hcgState(e) {
  const u = e.ungraded?.HCG;
  // raw: «<2» یا «<10.0» یا «less than 10» یا «8.5 (Negative)» — مقدارِ سانسورشدهٔ زیرِ حدِ تشخیص یا واژهٔ صریح منفی هرگز مثبتِ بارداری نیست (P246/P248).
  if (u) {
    const rawStr = String(u.raw ?? "").trim();
    const censoredLt = CENSORED_LT_RE.test(rawStr);
    const explicitNeg = valueSaysExplicitNeg(rawStr);
    if (censoredLt || explicitNeg) return { value: u.value, positive: false, censoredBelow: censoredLt && u.value > HCG_POSITIVE_ABOVE, raw: u.raw, blood: true };
    return { value: u.value, positive: u.value > HCG_POSITIVE_ABOVE, raw: u.raw, blood: true };
  }
  for (const [k, v] of Object.entries(e.qual ?? {})) {
    if (!HCG_QUAL_NAME_RE.test(k)) continue;   // همان الگوی دروازهٔ پروژسترون در adapter
    const s = String(v).trim();
    // «Pregnancy test» ممکن است ادرار باشد؛ «خون» را فقط وقتی می‌گوییم که نامِ ردیف بگوید.
    //   P107 (L10): «BHCG Urine» / «β-hCG (ادرار)» بتا دارد ولی ادرار است.
    const blood = /beta|β|bhcg|بتا|serum|سرم|خون/i.test(k) && !/urine|ادرار|\bupt\b/i.test(k);
    // N6: مجموعهٔ بسته — «Not positive»، «+/-»، «Borderline» پیش‌تر «مثبت» خوانده می‌شدند (زیررشتهٔ pos / +).
    //   مرزی/نامشخص ⇒ null (حکم نه)؛ qual_equivocal_result (patterns_coverage_gaps) آن را نام می‌برد.
    const vs = qualVerdict(s).state;
    if (vs === "neg") return { value: null, positive: false, raw: s, blood };
    if (vs === "pos") return { value: null, positive: true, raw: s, blood };
  }
  return null;
}

// P185: «declared» = بارداریِ اعلام‌شده؛ «hcg» = فقط تستِ مثبتِ روی برگه (همان دروازه‌های hcg_result: زن، نه دخترِ خردسال و نه یائسه).
export function pregnancyHint(e) {
  if (e.pregnant === true) return "declared";
  return e.sex === "F" && !prepubertalGirl(e) && !postmenopausalWoman(e) && hcgState(e)?.positive ? "hcg" : null;
}

// P185-R: hCGِ «منفی»ِ همان برگه توضیحِ «هورمونِ بارداری» را رد می‌کند، حتی با بارداریِ اعلام‌شده (پروفایلِ کهنه، سقط).
export const hcgNegative = (e) => hcgState(e)?.positive === false;

// سنی که هم اپ (۱۷–۴۵) و هم سایت (۱۰–۴۹) گزینهٔ بارداری دارند — بیرون از آن «وارد کنید» دستوری است که شدنی نیست.
const canDeclarePregnancy = (e) => e.age == null || (e.age >= 17 && e.age <= 45);

const CONTEXT_REASONS = {
  cycle_day_unknown:
    "مقدار این هورمون در روزهای مختلفِ چرخهٔ قاعدگی بسیار فرق می‌کند و روزِ نمونه‌گیری روی برگه نیست؛ برای همین دربارهٔ بالا یا پایین بودنش قضاوت نمی‌کنیم. اگر روزِ چرخه را می‌دانید، با پزشک مطرح کنید.",
  pediatric:
    "مقدار این هورمون پیش و در طولِ بلوغ به‌طورِ طبیعی با بزرگسالان فرق دارد و به مرحلهٔ بلوغ بستگی دارد؛ برای همین با محدودهٔ بزرگسالان سنجیده نمی‌شود. تفسیرش با پزشک است.",
  sex_unknown:
    "محدودهٔ طبیعیِ این هورمون در زن و مرد بسیار متفاوت است و جنسیت روی برگه مشخص نیست؛ برای همین قضاوت نمی‌کنیم.",
  hcg_positive:
    "با تستِ بارداریِ مثبت روی همین برگه، تفسیرِ این عدد با پزشک است.",
  // unit_unknown عمداً اینجا نیست: مالکش unit_unknown_values است (specs/003، N20).
};

// کفِ سنیِ «بارداری» در محصول ۱۰ سال است (conditions/Intake، specs/011) — عدد تازه‌ای نیست.
const PREGNANCY_FLOOR_AGE = 10;
// P119 (تصمیمِ کاربر ۲۰۲۶-۱۰-۲۸): زیرِ این سن، برای هورمون‌های جنسیِ بی‌بازه یک جملهٔ آرامش‌بخش اضافه می‌شود.
//   عدد فقط برای «کودکِ قطعاً پیش از بلوغ» است، نه بازهٔ بلوغ؛ بالاتر از آن هیچ ادعایی نمی‌شود چون شروعِ بلوغ
//   در دخترها از ۸–۹ سال ممکن است. حکم/فوریت عوض نمی‌شود — فقط متنِ همان یافته.
const PREPUBERTAL_CONTEXT_BELOW_AGE = 10;
const PREPUBERTAL_SENTENCE =
  "در این سن که هنوز بلوغ شروع نشده، این هورمون‌ها به‌طورِ طبیعی در پایین‌ترین حدِ خود هستند و علامتِ رو به پایین کنارشان معمولاً از بازهٔ بزرگسالانِ چاپ‌شده می‌آید، نه از یک نتیجهٔ غیرطبیعی؛ اگر فرزندتان هنوز واردِ مرحلهٔ بلوغ نشده، این اعداد انتظارِ طبیعیِ همین سن است. ";
const prepubertalGirl = (e) => e.sex === "F" && e.age != null && e.age < PREGNANCY_FLOOR_AGE;
// P77-۱۳ (تصمیمِ بازبین ۲۰۲۶-۱۰-۰۴؛ Snyder/WUSTL): زنِ بالای ۵۵ سال — hCGِ < ۱۴ IU/L تولیدِ طبیعیِ هیپوفیز است؛ ≥ ۱۴ باید بارداری/تومورِ ترشح‌کننده رد شود.
const POSTMENOPAUSAL_FROM_AGE = 55;
const HCG_POSTMENOPAUSAL_ULN = 14;
const postmenopausalWoman = (e) => e.sex === "F" && e.age != null && e.age > POSTMENOPAUSAL_FROM_AGE;

export const RULES_REPRODUCTIVE = [

  // ═══════════════════════════════════════════════════
  // ۱) آنالیزِ مایع منی — یک یافته، تنها مالکِ همهٔ SEMEN_*/SPERM_*
  // ═══════════════════════════════════════════════════
  // ⚠️ حجمِ کم «الیگواسپرمی» نیست (ایرادِ ۲ِ DSL): الیگواسپرمی کم بودنِ *غلظت* است.
  // ⚠️ هر یافته می‌گوید یک نمونه کافی نیست، و هرگز «نابارور» یا «باروریِ عالی» نمی‌گوید.
  {
    id: "semen_analysis",
    match: (e) => SEMEN_KEYS.some((k) => g(e, k)?.abnormal) || unreadSemenRows(e).length > 0 ||
      Object.entries(e.semenQual ?? {}).some(([k, v]) => !UNREAD_SEMEN_KEYS.includes(k) && flagsSemenRow(v)),
    build: (e) => {
      const conc = g(e, "SPERM_CONC");
      const azoo = conc != null && conc.value === 0;
      const parts = [];
      const suggest = ["تکرار آنالیز منی"];
      const warnings = [];

      if (azoo) {
        parts.push("در این نمونه هیچ اسپرمی شمرده نشد (به این حالت «آزواسپرمی» می‌گویند). این نتیجه به‌تنهایی تشخیص نیست: گاهی در نمونهٔ دوم اسپرم دیده می‌شود، و علت می‌تواند بسته بودنِ مسیرِ خروجِ اسپرم یا کم بودنِ تولیدِ آن باشد که پزشک با بررسیِ بیشتر از هم جدا می‌کند.");
        // فروکتوز — سه‌حالته (DSL `SA_4_2`، `SA_4_3`)
        const fr = semenQualState(e, "SEMEN_FRUCTOSE");
        if (fr === "absent") {
          parts.push("فروکتوزِ مایع منی روی برگهٔ شما «منفی» گزارش شده؛ این ترکیب می‌تواند با نبودنِ مادرزادیِ مجرای انتقالِ اسپرم سازگار باشد و باید حتماً با متخصص اورولوژی بررسی شود.");
        } else if (fr === "present") {
          parts.push("فروکتوزِ مایع منی «مثبت» است، یعنی کیسه‌های منی کار می‌کنند؛ جدا کردنِ «بسته بودنِ مسیر» از «کم بودنِ تولیدِ اسپرم» به بررسیِ تخصصی نیاز دارد.");
        } else {
          parts.push("فروکتوزِ مایع منی روی برگهٔ شما نیست؛ این آزمایش به پزشک کمک می‌کند علت را دقیق‌تر پیدا کند.");
          suggest.push("فروکتوز مایع منی");
        }
      } else {
        if (low(e, "SPERM_CONC")) {
          parts.push(`غلظتِ اسپرم ${fmt(conc.value)} میلیون در میلی‌لیتر است و از حدِ مرجع (${LLN.conc} میلیون) کمتر است؛ به این حالت «الیگواسپرمی» (کم بودنِ تعدادِ اسپرم) می‌گویند.`);
        }
        const mt = g(e, "SPERM_MOT_TOTAL"), mp = g(e, "SPERM_MOT_PROG");
        if (low(e, "SPERM_MOT_TOTAL") || low(e, "SPERM_MOT_PROG")) {
          const bits = [];
          if (low(e, "SPERM_MOT_TOTAL")) bits.push(`تحرکِ کل ${fmt(mt.value)}٪ (حدِ مرجع ${LLN.mot}٪)`);
          if (low(e, "SPERM_MOT_PROG")) bits.push(`تحرکِ پیش‌رونده ${fmt(mp.value)}٪ (حدِ مرجع ${LLN.prog}٪)`);
          parts.push(`تحرکِ اسپرم کمتر از حدِ مرجع است — ${bits.join("، ")}؛ به این حالت «آستنواسپرمی» (کم بودنِ تحرک) می‌گویند.`);
        }
        if (mt && mt.value < VIABILITY_STAIN_BELOW_PCT) {
          parts.push("وقتی تحرک خیلی کم است، آزمایشی به نام «زنده‌مانیِ اسپرم» نشان می‌دهد اسپرم‌های بی‌حرکت زنده‌اند یا نه.");
          suggest.push("رنگ‌آمیزی زنده‌مانی اسپرم");
        }
        if (low(e, "SPERM_MORPH")) {
          parts.push(`درصدِ اسپرم‌های با شکلِ طبیعی ${fmt(g(e, "SPERM_MORPH").value)}٪ است و از حدِ مرجع (${LLN.morph}٪) کمتر است؛ به این حالت «تراتواسپرمی» می‌گویند.`);
        }
      }

      // حجمِ کم — در هر دو شاخه، از جمله آزواسپرمی: «حجمِ کم + بی‌اسپرم + فروکتوزِ منفی» دقیقاً
      // الگوی نبودنِ مادرزادیِ مجراست (DSL `SA_4_2`)، و ننوشتنش آن را از بیمار پنهان می‌کرد.
      const vol = g(e, "SEMEN_VOL");
      if (low(e, "SEMEN_VOL")) {
        parts.push(`حجمِ مایع منی ${fmt(vol.value)} میلی‌لیتر است و از حدِ مرجع (${LLN.vol} میلی‌لیتر) کمتر است. این «کم بودنِ حجم» است و با کم بودنِ تعدادِ اسپرم فرق دارد؛ گاهی از جمع‌آوریِ ناقصِ نمونه است.`);
      }

      // pH — دوطرفه (DSL `SA_4_1`): بالا + اسید فسفاتازِ کم → کارکردِ پروستات
      const ph = g(e, "SEMEN_PH");
      if (ph?.abnormal) {
        if (ph.dir === "high") {
          const acp = semenQualState(e, "SEMEN_ACP");
          parts.push(`pHِ مایع منی ${fmt(ph.value)} و بالاتر از محدودهٔ مرجع (${ph.range.replace("–", " تا ")}) است.` +
            (acp === "low" || acp === "absent"
              ? " همراه با کم بودنِ اسید فسفاتازِ مایع منی، این می‌تواند به کارکردِ پروستات مربوط باشد."
              : acp === "present" ? " اسید فسفاتازِ مایع منی کم نیست." : ""));
        } else {
          parts.push(`pHِ مایع منی ${fmt(ph.value)} و پایین‌تر از محدودهٔ مرجع (${ph.range.replace("–", " تا ")}) است.`);
        }
      }
      // آلفاگلوکوزیدازِ خنثی (DSL `SA_4_4`) — فقط وقتی روی برگه است
      const nag = semenQualState(e, "SEMEN_NAG");
      if (nag === "low" || nag === "absent") {
        parts.push("آلفاگلوکوزیدازِ خنثیِ مایع منی پایین گزارش شده، که می‌تواند نشانهٔ بسته بودنِ مسیر در اپیدیدیم (لولهٔ پشتِ بیضه) باشد.");
      }

      // پرهیز — فقط اگر روی برگه چاپ شده (DSL `PA_1`)؛ نبودنش هیچ ادعایی نمی‌سازد.
      const ab = e.ungraded?.SEMEN_ABSTINENCE?.value;
      if (ab != null && ab < ABSTINENCE_MIN_DAYS) {
        warnings.push(`مدتِ پرهیز پیش از این نمونه ${fmt(ab)} روز بوده که کمتر از ${ABSTINENCE_MIN_DAYS} روزِ توصیه‌شده است؛ پرهیزِ کوتاه می‌تواند غلظتِ اسپرم را کمتر از واقع نشان دهد.`);
      } else if (ab != null && ab > ABSTINENCE_MAX_DAYS) {
        warnings.push(`مدتِ پرهیز پیش از این نمونه ${fmt(ab)} روز بوده که بیشتر از ${ABSTINENCE_MAX_DAYS} روزِ توصیه‌شده است؛ پرهیزِ طولانی می‌تواند تحرکِ اسپرم را کمتر از واقع نشان دهد.`);
      }

      const unread = unreadSemenRows(e);
      if (unread.length) {
        parts.push(`این ردیف‌ها روی برگهٔ شما هست ولی شکلِ گزارششان با حدهای مرجعِ ما قابلِ مقایسه نیست، پس دربارهٔ آن‌ها قضاوت نمی‌کنیم: ${unread.join("، ")}. این ردیف‌ها را حتماً به پزشک نشان دهید.`);
      }
      // specs/012 (US4): ردیف‌های شناخته‌شدهٔ بی‌حدِ مرجع — نام برده می‌شوند، بی‌حکم. فروکتوز/ACP/NAG فقط وقتی شاخهٔ خودشان جمله نساخته.
      const mentioned = new Set([
        ...(azoo ? ["SEMEN_FRUCTOSE"] : []),
        // یادداشتِ ۱ِ بازبینیِ پزشکی: ACP فقط وقتی «گفته شده» که شاخهٔ pHِ بالا واقعاً جمله‌ای دربارهٔ‌اش ساخت.
        ...(ph?.abnormal && ph.dir === "high" && ["low", "absent", "present"].includes(semenQualState(e, "SEMEN_ACP")) ? ["SEMEN_ACP"] : []),
        ...(nag === "low" || nag === "absent" ? ["SEMEN_NAG"] : []),
      ]);
      const listed = listedSemenRows(e, mentioned);
      if (listed.length) {
        parts.push(`این ردیف‌ها هم روی برگهٔ شما آمده‌اند، ولی برایشان حدِ مرجع یا قاعدهٔ تأییدشده‌ای در دسترس نیست، پس دربارهٔ آن‌ها قضاوت نمی‌کنیم: ${listed.join("، ")}. تفسیرشان با پزشک است.`);
      }

      parts.push("یک نمونهٔ مایع منی برای قضاوت کافی نیست، چون این شاخص‌ها از هفته‌ای به هفتهٔ دیگر زیاد تغییر می‌کنند؛ معمولاً آزمایش پس از چند هفته تکرار می‌شود. این نتیجه به‌تنهایی دربارهٔ توانِ باروریِ شما حکم نمی‌دهد.");

      return {
        pattern: "semen_analysis",
        urgency: "routine",
        // ⚠️ N12: عنوان جهت را از خودِ یافته‌ها می‌گیرد — pHِ بالا به‌تنهایی «کمتر» نیست.
        headline: azoo
          ? "در نمونهٔ مایع منی شما اسپرمی دیده نشد"
          : SEMEN_KEYS.some((k) => g(e, k)?.abnormal)
            ? (SEMEN_KEYS.every((k) => !g(e, k)?.abnormal || g(e, k).dir === "low")
              ? "بعضی از شاخص‌های آنالیز مایع منی شما کمتر از حد مرجع است"
              : "بعضی از شاخص‌های آنالیز مایع منی شما خارج از محدودهٔ مرجع است")
            : "بعضی از ردیف‌های آنالیز مایع منی شما تفسیر نشده است",
        must_say: parts.join(" "),
        action: "در نوبتِ عادی با پزشک (ترجیحاً متخصص اورولوژی یا ناباروری) مطرح کنید.",
        key_number: azoo ? `${faName("SPERM_CONC")}: ۰` : undefined,
        suggest,
        warnings,
        sources: ["WHO_SEMEN_2021", "HENRY_REPRO"],
      };
    },
  },

  // ═══════════════════════════════════════════════════
  // ۲) تستوسترونِ پایینِ مرد (P47 #10) — فقط حدِ پایین تأیید شده
  // ═══════════════════════════════════════════════════
  // ⚠️ DSL تشخیص را به «دو تستوسترونِ صبحگاهیِ < ۳۰۰» مشروط می‌کند؛ موتور یک برگه می‌بیند،
  //    پس هرگز «کمبودِ تأییدشده» نمی‌گوید. LH/FSH بازهٔ تأییدشده ندارند (#11)، پس منشأ (بیضه در
  //    برابرِ هیپوفیز) حکم نمی‌شود — فقط نقل، و اگر نیستند پیشنهاد.
  {
    id: "male_gonadal_axis",
    match: (e) => e.sex === "M" && !sexConflict(e) && (low(e, "TESTO") || tubuleSignal(e)),
    build: (e) => {
      const t = g(e, "TESTO");
      const lowT = low(e, "TESTO");
      const lh = e.ungraded?.LH?.value, fsh = e.ungraded?.FSH?.value;
      let axis;
      const suggest = ["تکرار تستوسترون صبحگاهی"];
      if (lh != null && fsh != null) {
        axis = `LHِ شما ${fmt(lh)} و FSHِ شما ${fmt(fsh)} است. این دو هورمونِ هیپوفیز به پزشک نشان می‌دهند که علت در خودِ بیضه است یا در هیپوفیز و مغز؛ تفسیرِ این دو عدد با پزشک است.`;
      } else if (lh != null || fsh != null) {
        const [have, v, miss] = lh != null ? ["LH", lh, "FSH"] : ["FSH", fsh, "LH"];
        axis = `${have}ِ شما ${fmt(v)} است ولی ${miss} روی برگهٔ شما نیست؛ این دو هورمونِ هیپوفیز با هم به پزشک نشان می‌دهند که علت در خودِ بیضه است یا در هیپوفیز و مغز.`;
        suggest.push("LH و FSH");
      } else {
        axis = "LH و FSH (هورمون‌های هیپوفیز) روی برگهٔ شما نیست؛ این دو به پزشک کمک می‌کنند بفهمد علت در خودِ بیضه است یا در هیپوفیز و مغز.";
        suggest.push("LH و FSH");
      }
      // P47 #11: FSHِ بالا + اسپرمِ کم ⇒ لوله‌های منی‌ساز. جملهٔ «منشأ بیضه یا هیپوفیز» برای حالتی است که تستوسترون پایین است.
      const tubule = tubuleSignal(e);
      const tubuleTxt = tubule
        ? ` FSHِ شما ${fmt(noRangeEntry(e, "FSH").value)} و از حدِ بالای معمولِ مرد (حدود ${FSH_MALE_ULN}) بیشتر است، و غلظتِ اسپرم هم کم است. این ترکیب می‌تواند به آسیبِ لوله‌های منی‌ساز (بخشی از بیضه که اسپرم می‌سازد) اشاره کند؛ به‌تنهایی تشخیص نیست و پزشک با معاینه و آزمایش‌های دیگر علت را روشن می‌کند. حدِ دقیقِ FSH به کیت بستگی دارد.`
        : "";
      if (!lowT) {
        return {
          pattern: "male_gonadal_axis",
          urgency: "routine",
          headline: "FSHِ شما بالاست و تعدادِ اسپرم کم است",
          must_say: tubuleTxt.trim(),
          action: "در نوبتِ عادی با پزشک (ترجیحاً متخصص اورولوژی یا ناباروری) مطرح کنید.",
          suggest: [],
          sources: ["HENRY_REPRO"],
        };
      }
      return {
        pattern: "male_gonadal_axis",
        urgency: "routine",
        headline: "تستوسترونِ شما پایین‌تر از حد مرجع است",
        must_say:
          `تستوسترونِ شما ${fmt(t.value)} ng/dL است و از حدِ ${LLN.testo} ng/dL کمتر است. ` +
          "تستوسترون در طولِ روز تغییر می‌کند و صبح‌ها بیشترین مقدار را دارد؛ برای همین تشخیصِ کمبودِ تستوسترون " +
          "به دست‌کم دو نمونهٔ صبحگاهی در روزهای جداگانه نیاز دارد و یک عدد به‌تنهایی کافی نیست. " + axis + tubuleTxt,
        action: "در نوبتِ عادی با پزشک مطرح کنید؛ نمونهٔ تکرار را صبح بدهید.",
        suggest,
        sources: ["HENRY_REPRO"],
      };
    },
  },

  // ═══════════════════════════════════════════════════
  // ۳) پروژسترونِ روزِ ۲۱ (P47 #15)
  // ═══════════════════════════════════════════════════
  // ⚠️ کنارِ hCGِ مثبت اینجا نمی‌رسد: adapter آن را با دلیلِ hcg_positive به کانالِ بی‌قضاوت
  //    می‌فرستد (کلاریفای Q6)، چون پروژسترونِ بارداری «تخمک‌گذاری» نیست.
  {
    id: "luteal_progesterone",
    match: (e) => e.sex === "F" && !sexConflict(e) && e.ungraded?.PROG_D21?.reason === "threshold",
    build: (e) => {
      const v = e.ungraded.PROG_D21.value;
      const ok = v > PROG_OVULATION_NGML;
      return ok ? {
        pattern: "luteal_progesterone",
        urgency: "routine",
        headline: "پروژسترونِ روزِ ۲۱ با تخمک‌گذاری سازگار است",
        must_say: `پروژسترونِ روزِ ۲۱ِ شما ${fmt(v)} ng/mL است که از ${PROG_OVULATION_NGML} ng/mL بیشتر است؛ این عدد نشان می‌دهد در این چرخه به احتمالِ زیاد تخمک‌گذاری انجام شده است. این فقط دربارهٔ همین یک چرخه است.`,
        action: "نتیجه را در ویزیتِ بعدی به پزشک نشان دهید.",
        suggest: [],
        sources: ["HENRY_REPRO"],
      } : {
        pattern: "luteal_progesterone",
        urgency: "routine",
        headline: "پروژسترونِ روزِ ۲۱ پایین است",
        must_say:
          `پروژسترونِ روزِ ۲۱ِ شما ${fmt(v)} ng/mL است و از ${PROG_OVULATION_NGML} ng/mL بیشتر نیست؛ این می‌تواند یعنی در این چرخه تخمک‌گذاری انجام نشده یا نیمهٔ دومِ چرخه کوتاه بوده است. ` +
          "زمان‌بندیِ نمونه هم مهم است: «روزِ ۲۱» برای چرخهٔ ۲۸ روزه است، و اگر چرخهٔ شما بلندتر یا کوتاه‌تر است، ممکن است نمونه در زمانِ درستی گرفته نشده باشد.",
        action: "در نوبتِ عادی با پزشک مطرح کنید.",
        suggest: ["تکرار پروژسترون در چرخهٔ بعد"],
        sources: ["HENRY_REPRO"],
      };
    },
  },

  // ═══════════════════════════════════════════════════
  // ۴) بتا اچ‌سی‌جی به‌عنوانِ نتیجهٔ تستِ بارداری (P47 #21، کلاریفای Q3)
  // ═══════════════════════════════════════════════════
  // ⚠️ هیچ جمله‌ای دربارهٔ نابجا بودن، سقط، سلامت یا سنِ بارداری — به دو نمونهٔ متوالی و
  //    سونوگرافی نیاز دارد. منطقهٔ خاکستری منبع ندارد، پس نیست. در مرد آزمایشِ بارداری نیست.
  {
    id: "hcg_result",
    match: (e) => {
      const h = hcgState(e);
      if (!h) return false;
      // 🔴 لایهٔ ۲ (گروه ۷): دختربچهٔ زیرِ ۱۰ سال (همان کفِ بارداری در specs/011) تستِ بارداریِ «منفی» یافته نمی‌خواهد، و «مثبت»ش را
      //    نباید «با بارداری سازگار» خواند (پیش‌تر دخترِ ۶ ساله routine و «سازگار با بارداری» می‌گرفت).
      return !((e.sex === "M" || prepubertalGirl(e) || postmenopausalWoman(e)) && !h.positive);   // hCGِ منفیِ مرد/دخترِ خردسال/زنِ یائسه طبیعی است و یافته نمی‌خواهد
    },
    build: (e) => {
      const h = hcgState(e);
      const num = h.value != null ? `${h.raw ?? fmt(h.value)} mIU/mL` : `«${h.raw}»`;
      const label = h.blood ? "تستِ بارداریِ خون (بتا اچ‌سی‌جی)" : "تستِ بارداری";
      const src = ["HENRY_REPRO"];
      if (prepubertalGirl(e)) {
        return {
          pattern: "hcg_result", urgency: "this_week",
          headline: "بتا اچ‌سی‌جی در خونِ شما مثبت است",
          must_say: `بتا اچ‌سی‌جیِ شما ${num} است. در دخترانِ هم‌سنِ بیمار این هورمون معمولاً نزدیکِ صفر است و مثبت بودنش باید حتماً و زود با پزشکِ غدد یا انکولوژیِ کودکان بررسی شود (بالا رفتنِ آن می‌تواند به بلوغِ زودرس یا بعضی تومورهای سلولِ زایا مربوط باشد؛ این عدد را به «بارداری» نسبت نمی‌دهیم).`,
          action: "این هفته با پزشکِ غدد یا انکولوژیِ کودکان مطرح کنید.",
          suggest: [], sources: src,
        };
      }
      if (e.sex === "M") {
        return {
          pattern: "hcg_result", urgency: "this_week",
          headline: "بتا اچ‌سی‌جی در خونِ شما مثبت است",
          must_say: `بتا اچ‌سی‌جیِ شما ${num} است. این آزمایش در زنان برای تشخیصِ بارداری به کار می‌رود، ولی در مردان معمولاً نزدیکِ صفر است و مثبت بودنش باید حتماً با پزشک بررسی شود.`,
          action: "این هفته با پزشک مطرح کنید.",
          suggest: [], sources: src,
        };
      }
      if (postmenopausalWoman(e)) {
        const low = h.value != null && h.value < HCG_POSTMENOPAUSAL_ULN;
        return low ? {
          pattern: "hcg_result", urgency: "routine",
          headline: "بتا اچ‌سی‌جی کمی بالاتر از معمولِ تستِ بارداری است",
          must_say: `بتا اچ‌سی‌جیِ شما ${num} است. در زنانِ بالای ۵۵ سال مقدارهای پایین (تا ۱۴) می‌تواند از غدهٔ هیپوفیز بیاید و به‌تنهایی نشانهٔ بارداری نیست.`,
          action: "در نوبتِ عادی با پزشک مطرح کنید.",
          suggest: [], sources: src,
        } : {
          pattern: "hcg_result", urgency: "this_week",
          headline: "بتا اچ‌سی‌جی در خونِ شما مثبت است",
          must_say: `بتا اچ‌سی‌جیِ شما ${num} است. در زنانِ بالای ۵۵ سال این مقدار معمولاً بالاتر از تولیدِ طبیعیِ هیپوفیز است و باید بارداری یا (بسیار کم‌تر) تومورِ ترشح‌کنندهٔ این هورمون بررسی و رد شود.`,
          action: "این هفته با پزشک مطرح کنید.",
          suggest: [], sources: src,
        };
      }
      if (e.sex !== "F") {
        return {
          pattern: "hcg_result", urgency: "routine",
          headline: h.positive ? "بتا اچ‌سی‌جی مثبت است" : "بتا اچ‌سی‌جی مثبت نیست",
          must_say: h.positive
            ? `بتا اچ‌سی‌جیِ شما ${num} است. معنای این نتیجه به جنسیت بستگی دارد (در زن با بارداری سازگار است) و جنسیت روی برگه مشخص نیست.`
            : `بتا اچ‌سی‌جیِ شما ${num} است و این آزمایش مثبت نیست.`,
          action: "با پزشک مطرح کنید.",
          suggest: [], sources: src,
        };
      }
      return h.positive ? {
        pattern: "hcg_result", urgency: "routine",
        headline: `${label} مثبت است`,
        must_say:
          (h.value != null
            ? `مقدارِ بتا اچ‌سی‌جیِ شما ${num} است که از حدِ ${HCG_POSITIVE_ABOVE} بیشتر است؛ این نتیجه با بارداری سازگار است.`
            : `نتیجهٔ ${label} شما ${num} گزارش شده؛ این نتیجه با بارداری سازگار است.`) +
          " این آزمایش به‌تنهایی دربارهٔ روندِ بارداری چیزی نمی‌گوید؛ پیگیری با پزشک است.",
        action: "در نوبتِ عادی با پزشک یا ماما پیگیری کنید.",
        warnings: ["اگر دردِ شدیدِ شکم یا خونریزی دارید، منتظرِ نوبت نمانید و همان روز به پزشک یا اورژانس مراجعه کنید.",
          // P185: بی اعلامِ بارداری، بقیهٔ برگه با معیارِ غیربارداری خوانده شده و بیمار باید بداند.
          ...(e.pregnant !== true && canDeclarePregnancy(e)
            ? ["این برگه بدونِ اعلامِ بارداری تفسیر شده است و حدِ طبیعیِ بعضی آزمایش‌ها (مثل تیروئید، قند و هموگلوبین) در بارداری فرق دارد. اگر باردار هستید، در مشخصاتِ خود گزینهٔ بارداری را بزنید و هفته را وارد کنید تا تحلیلِ بعدی با معیارِ بارداری باشد."]
            : [])],
        suggest: [], sources: src,
      } : {
        pattern: "hcg_result", urgency: "routine",
        headline: `${label} منفی است`,
        must_say:
          (h.censoredBelow
            ? `مقدارِ بتا اچ‌سی‌جیِ شما ${num} گزارش شده که زیرِ حدِ تشخیص یا آستانهٔ منفیِ این آزمایش است؛ یعنی این آزمایش بارداری را نشان نمی‌دهد.`
            : h.value != null
              ? `مقدارِ بتا اچ‌سی‌جیِ شما ${num} است و از حدِ ${HCG_POSITIVE_ABOVE} بیشتر نیست؛ یعنی این آزمایش بارداری را نشان نمی‌دهد.`
              : `نتیجهٔ ${label} شما ${num} گزارش شده؛ یعنی این آزمایش بارداری را نشان نمی‌دهد.`) +
          " اگر آزمایش خیلی زود (پیش از عقب افتادنِ قاعدگی) انجام شده باشد، ممکن است هنوز منفی باشد؛ اگر قاعدگی‌تان عقب افتاده، آزمایش را چند روز بعد تکرار کنید.",
        action: "اگر قاعدگی عقب افتاده، چند روز بعد تکرار کنید.",
        suggest: [], sources: src,
      };
    },
  },

  // ═══════════════════════════════════════════════════
  // ۴ب) محورِ تخمدانِ زن (P47 #12–14؛ تأییدِ عاملی ۲۰۲۶-۱۰-۰۳)
  // ═══════════════════════════════════════════════════
  // فقط FSHِ روزِ سومِ > ۲۵ (ESHRE 2016). بازهٔ روزِ سومِ LH/E2 و «الگوی مرکزی» (بند ۱۴) منبع ندارند و نیستند؛ LH نقل می‌شود.
  // FSHِ ۱۰ تا ۲۵ حکمی نمی‌گیرد (حدِ ۱۰ مالِ پیش‌بینیِ IVF است، نه تشخیص) و همان‌طور در «تفسیر نشدند» می‌ماند.
  {
    id: "female_ovarian_axis",
    match: (e) => {
      const f = noRangeEntry(e, "FSH_D3");
      return e.sex === "F" && !sexConflict(e) && !!f && f.value > FSH_POI_IU && !(e.age != null && e.age >= POSTMENOPAUSE_AGE);
    },
    build: (e) => {
      const f = noRangeEntry(e, "FSH_D3");
      const lh = noRangeEntry(e, "LH_D3");
      const young = e.age != null && e.age < POI_AGE_BELOW;
      const lhTxt = lh ? ` LHِ روزِ سومِ شما ${fmt(lh.value)} است و پزشک آن را کنارِ FSH تفسیر می‌کند.` : "";
      return {
        pattern: "female_ovarian_axis",
        urgency: "routine",
        headline: "FSHِ روزِ سومِ شما بالاتر از معمول است",
        must_say:
          `FSHِ روزِ سومِ شما ${fmt(f.value)} است و از ${FSH_POI_IU} بیشتر است. ` +
          (young
            ? "در زنِ زیرِ ۴۰ سال، این سطح اگر قاعدگی نامنظم یا قطع شده باشد با نارساییِ زودرسِ تخمدان (کم شدنِ زودهنگامِ کارِ تخمدان) سازگار است؛ تشخیص به تکرارِ آزمایش چند هفته بعد و بررسیِ پزشک نیاز دارد. "
            : "این سطح با کم شدنِ کارِ تخمدان و نزدیک بودن به یائسگی سازگار است؛ به‌تنهایی تشخیص نیست و FSH در طولِ چرخه تغییر می‌کند. ") +
          "داروهای هورمونی و جراحی یا درمانِ تخمدان می‌توانند این عدد را تغییر دهند؛ آن‌ها را به پزشک بگویید." + lhTxt,
        action: "در نوبتِ عادی با پزشک (ترجیحاً متخصص زنان یا غدد) مطرح کنید.",
        suggest: [],
        warnings: [],
        explains: ["FSH_D3", ...(lh ? ["LH_D3"] : [])],
      };
    },
  },

  // ═══════════════════════════════════════════════════
  // ۴ج) AMH (P47 #16؛ تأییدِ عاملی ۲۰۲۶-۱۰-۰۳) — فقط با ng/mL، سه‌حالته، بی‌تشخیصِ قطعی
  // ═══════════════════════════════════════════════════
  {
    id: "amh_level",
    match: (e) => {
      const v = amhNgMl(noRangeEntry(e, "AMH"), e);
      return e.sex === "F" && !sexConflict(e) && v != null && (v < AMH_LOW_NGML || v > AMH_HIGH_NGML);
    },
    build: (e) => {
      const u = noRangeEntry(e, "AMH");
      const v = amhNgMl(u, e);
      const isLow = v < AMH_LOW_NGML;
      const hasUnit = !!unitOf(u);
      const pr = !isLow && e.amhPrintedRef ? parseReference(e.amhPrintedRef, e.sex, e.age) : null;
      const inPrinted = !!(pr && pr.hi != null && v <= pr.hi && (pr.lo == null || v >= pr.lo));
      return {
        pattern: "amh_level",
        urgency: "routine",
        headline: isLow ? "AMHِ شما پایین است" : "AMHِ شما بالاست",
        must_say: isLow
          ? (hasUnit
              ? `AMHِ شما ${fmt(v)} ng/mL است و از ${AMH_LOW_NGML} کمتر است؛`
              : `AMHِ شما ${fmt(v)} است و از ${AMH_LOW_NGML} کمتر است (در هر دو واحدِ رایجِ ng/mL و pmol/L پایین محسوب می‌شود)؛`) +
            ` این می‌تواند یعنی ذخیرهٔ تخمدان کمتر از معمول است. AMH با بالا رفتنِ سن کم می‌شود، قرص‌های ضدبارداریِ هورمونی هم آن را کمی پایین می‌آورند، و این عدد به‌تنهایی شانسِ باروری را پیش‌بینی نمی‌کند. حدِ دقیق به کیت بستگی دارد.`
          : `AMHِ شما ${fmt(v)} ng/mL است و از ${AMH_HIGH_NGML} بیشتر است` +
            (inPrinted ? ` (هرچند داخلِ بازهٔ چاپ‌شدهٔ آزمایشگاه یعنی ${e.amhPrintedRef} قرار می‌گیرد)` : "") +
            `؛ AMHِ بالا با تخمدانِ پلی‌کیستیک هم‌خوان است، ولی تشخیص با پزشک و ترکیبِ چند معیار (نظمِ قاعدگی، نشانه‌های آندروژن، سونوگرافی) است و AMH به‌تنهایی کافی نیست. حدِ دقیق به کیت بستگی دارد.`,
        action: "در نوبتِ عادی با پزشک مطرح کنید.",
        suggest: [],
        warnings: [],
        explains: ["AMH"],
      };
    },
  },

  // ═══════════════════════════════════════════════════
  // ۴د) DHEA-S بسیار بالا در زن (P47 #18؛ تأییدِ عاملی ۲۰۲۶-۱۰-۰۳)
  // ═══════════════════════════════════════════════════
  // فقط > ۷۰۰ µg/dL. بازهٔ سنیِ DHEA-Sِ زن منبعِ یکدست ندارد (منابع ناسازگارند)، پس بالا بودنِ خفیف حکمی نمی‌گیرد.
  // 17-OHP و تستوسترونِ زن (#19–۲۰) هنوز بی‌منبع‌اند و نیستند.
  {
    id: "female_androgen_excess",
    match: (e) => {
      const v = dheasUgDl(e, noRangeEntry(e, "DHEAS"));
      return e.sex === "F" && !sexConflict(e) && v != null && v > DHEAS_VERY_HIGH_UGDL;
    },
    build: (e) => {
      const v = dheasUgDl(e, noRangeEntry(e, "DHEAS"));
      const urgency = "this_week";
      return {
        pattern: "female_androgen_excess",
        urgency,
        headline: "DHEA-Sِ شما بسیار بالاست",
        must_say:
          `DHEA-Sِ شما ${fmt(v)} µg/dL است و از ${DHEAS_VERY_HIGH_UGDL} بیشتر است. DHEA-S هورمونی است که غدهٔ فوق‌کلیه (آدرنال) می‌سازد؛ در زنان مقدارِ بالای ۷۰۰ تا ۸۰۰ گاهی نشانهٔ تومورِ ترشح‌کنندهٔ هورمون در این غده است (نادر)، و علت‌های شایع‌ترِ افزایشِ آندروژن‌ها، مثل تخمدانِ پلی‌کیستیک، معمولاً DHEA-S را تا این حد بالا نمی‌برند. این عدد به‌تنهایی تشخیص نیست و پزشک با آزمایش‌های دیگر و در صورتِ لزوم تصویربرداریِ فوق‌کلیه علت را روشن می‌کند. اگر رویشِ ناگهانیِ مو، صدای کلفت یا بزرگ‌شدنِ سریعِ مو دارید به پزشک بگویید.`,
        action: urgency === "this_week" ? "این هفته با پزشک مطرح کنید." : "در نوبتِ عادی با پزشک مطرح کنید.",
        suggest: [],
        warnings: [],
        explains: ["DHEAS"],
      };
    },
  },

  // ═══════════════════════════════════════════════════
  // ۵) مقدارهای بی‌قضاوت — تنها مالکِ ungraded با دلیلِ «بافت‌محور»
  // ═══════════════════════════════════════════════════
  // بدونِ این قاعده، تغییرِ مسیرِ server.js (research R6) برگهٔ «FSHِ بی‌روز» را به
  // buildNormalResult («همه‌چیز طبیعی است») می‌فرستاد — N2. پس این دو با هم می‌آیند (T19).
  {
    id: "dheas_very_high_nonfemale",
    match: (e) => dheasNonFemaleHigh(e) != null,
    build: (e) => {
      const v = dheasNonFemaleHigh(e);
      return {
        pattern: "dheas_very_high_nonfemale",
        urgency: "this_week",
        headline: "DHEA-Sِ شما بسیار بالاست",
        must_say:
          `DHEA-Sِ شما ${dheasShown(e, v)} است که بسیار بالاست. DHEA-S تقریباً فقط از غدهٔ فوق‌کلیه ساخته می‌شود و مقدارِ به این بلندی گاهی از تودهٔ ترشح‌کنندهٔ هورمون در این غده می‌آید (نادر)؛ ` +
          "این به‌تنهایی تشخیص نیست و پزشک تصمیم می‌گیرد آزمایشِ بیشتر یا تصویربرداریِ فوق‌کلیه لازم است یا نه.",
        action: "این هفته با پزشک مطرح کنید.",
        suggest: [],
        warnings: [],
        explains: ["DHEAS"],
      };
    },
  },
  {
    id: "dheas_child_high",
    match: (e) => dheasChildHigh(e) != null,
    build: (e) => {
      const { v, veryHigh } = dheasChildHigh(e);
      const u = e.ungraded.DHEAS;
      // N30: مقدارِ سانسورشده («>1000») همان‌طور که چاپ شده نقل می‌شود.
      const shown = u.raw ? `${u.raw}${u.unit ? " " + u.unit : ""}` : dheasUgDl(e, u) != null ? dheasShown(e, v) : `${fmt(v)}${u.unit ? " " + u.unit : ""}`;
      return {
        pattern: "dheas_child_high",
        urgency: "this_week",
        headline: "DHEA-Sِ فرزندتان برای این سن بالاست",
        must_say:
          `DHEA-Sِ فرزندتان ${shown} است${e.ungraded.DHEAS.printed_high ? " و از سقفِ بازهٔ چاپ‌شده روی برگه بالاتر است" : ""}. ` +
          "DHEA-S از غدهٔ فوق‌کلیه ساخته می‌شود و پیش از سنِ معمولِ شروعِ بلوغ باید پایین باشد؛ مقدارِ بالا در این سن می‌تواند نشانهٔ فعال‌شدنِ زودرسِ غدهٔ فوق‌کلیه باشد و به‌تنهایی تشخیص نیست. " +
          (veryHigh ? "مقدارِ به این بلندی گاهی از تودهٔ ترشح‌کنندهٔ هورمون در غدهٔ فوق‌کلیه می‌آید (نادر) و پزشک باید آن را رد کند. " : "") +
          "پزشکِ کودک، ترجیحاً متخصصِ غددِ کودکان، تصمیم می‌گیرد چه آزمایش یا تصویربرداریِ دیگری لازم است.",
        action: "این هفته با پزشکِ کودک یا متخصصِ غددِ کودکان مطرح کنید.",
        suggest: [],
        warnings: [],
        explains: ["DHEAS"],
      };
    },
  },
  {
    id: "reproductive_hormone_context",
    match: (e) => Object.entries(e.ungraded ?? {}).some(([k, u]) => CONTEXT_REASONS[u.reason] && !(k === "DHEAS" && (dheasNonFemaleHigh(e) != null || dheasChildHigh(e) != null))),
    build: (e) => {
      const byReason = {};
      const lowRows = [];
      for (const [k, u] of Object.entries(e.ungraded ?? {})) {
        if (!CONTEXT_REASONS[u.reason]) continue;
        if (k === "DHEAS" && (dheasNonFemaleHigh(e) != null || dheasChildHigh(e) != null)) continue;   // P165: مالکش قاعدهٔ اختصاصی است
        (byReason[u.reason] ??= []).push(`${faName(k)} (${fmt(u.value)})`);
        if (u.reason === "pediatric" && u.printed_low) lowRows.push(faName(k));
      }
      const lines = Object.entries(byReason).map(([r, names]) => `${names.join("، ")}: ${CONTEXT_REASONS[r]}`);
      // P119: جملهٔ آرامش‌بخشِ پیش از بلوغ، فقط برای کودکِ قطعاً پیش از بلوغ (نه بازهٔ بلوغ، نه بزرگسال).
      // P165 (FR-006a): و فقط برای ردیفی که زیرِ بازهٔ چاپی خوانده شده — جمله دربارهٔ «فلشِ رو به پایین» است؛
      //   پیش‌تر DHEA-S 1200 در ۷ سالگی و تستوسترون ۳۰۰ در ۵ سالگی هم «انتظارِ طبیعیِ همین سن» می‌گرفتند.
      const prepubertalAdd = lowRows.length && e.age != null && e.age < PREPUBERTAL_CONTEXT_BELOW_AGE
        ? `${PREPUBERTAL_SENTENCE.trimEnd()} (این توضیح دربارهٔ ${lowRows.join("، ")} است.) ` : "";
      return {
        pattern: "reproductive_hormone_context",
        urgency: "routine",
        headline: "بعضی از هورمون‌های برگهٔ شما بدونِ قضاوت گزارش شده‌اند",
        must_say: prepubertalAdd + lines.join(" "),
        action: "این مقادیر را در نوبتِ عادی به پزشک نشان دهید.",
        suggest: [],
        sources: ["HENRY_REPRO"],
      };
    },
  },
];
