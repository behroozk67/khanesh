import { bloodGlucoseHigh250, serologyReactive, qualPositive, qualValue, titreFa, hasInflammation, whoFerritinThreshold, whoInflamIronDeficiency, urinePositive, urineCellCount, urineGrade, isNephrotic, isGlomerulonephritis, isDIC, val, rankOf, levelGrade, castAxis, urineCellState, othersSentence , epithelialState , squamousSentence, ungradedFa, qualVerdict, CENSORED_LT_RE, valueSaysExplicitNeg } from "./patterns_utils.js";
import { faName } from "./names.js";
import { bunToUrea, HCG_POSITIVE_ABOVE, HCG_QUAL_NAME_RE } from "./refs.js";
import { canBePregnant, mayMenstruate, urineCultureContaminated } from "./patterns_utils.js";
import { preanalyticalCaveats, attachPreanalytical } from "./preanalytical.js";
import { repeatDeltaFa } from "./biovar.js";
import { PE_WARNING } from "./patterns_pregnancy.js";
import { parseReference } from "./units.js";
import { lupusAction } from "./patterns_autoimmune.js";   // P211

// P183: «اگر در ادرار پروتئین نباشد…» کنارِ پروتئینِ +۲ یا ACRِ بالا می‌آمد (N20). بیرون از build تا RULE_READS کلیدها را «خوانده‌شده» نشمارد (N56).
//   «آلبومین» فقط با ACR/UPCR؛ با نوارِ ادرار تنها، stripUnmeasuredClaims جمله‌ای را که آلبومینِ نسنجیده نام ببرد حذف می‌کرد.
// P184 (تصمیمِ کاربر ۲۰۲۶-۱۱-۳۰، پیشنهادِ ۸): ردهٔ نسبتِ پروتئین به کراتینین (PCR) با مرزهای KDIGO ۲۰۱۲، در *واحدِ چاپ‌شده* (N51):
//   < ۱۵ mg/mmol = < ۱۵۰ mg/g = < ۰٫۱۵ mg/mg طبیعی؛ ۱۵–۵۰ (۱۵۰–۵۰۰) افزایشِ متوسط؛ > ۵۰ (> ۵۰۰) شدید. واحدِ ناخوانا ⇒ بی‌حکم.
// «g/mmol» عمداً در هیچ ردیف نیست (۱۰۰۰ برابر)؛ زیرِ ۱۶ سال بی‌حکم (مرزِ کودک فرق دارد، N39)؛ داخلِ بازهٔ چاپیِ برگه بی‌حکم (N55).
const UPCR_EDGES = [[/^\s*mg\s*\/\s*mmol/i, 15, 50, "میلی‌گرم بر میلی‌مول"], [/^\s*mg\s*\/\s*g/i, 150, 500, "میلی‌گرم بر گرم"],
  [/^\s*mg\s*\/\s*mg/i, 0.15, 0.5, "میلی‌گرم بر میلی‌گرم"], [/^\s*g\s*\/\s*g/i, 0.15, 0.5, "گرم بر گرم"]];
export function upcrCategory(e) {
  const u = e.ungraded?.UPCR;
  if (u?.value == null || !u.unit) return null;
  const row = UPCR_EDGES.find(([re]) => re.test(u.unit));
  if (!row) return null;
  const [, mid, high, unitFa] = row;
  // سقفِ چاپیِ بزرگ‌تر از مرزِ «شدید»ِ همین واحد مالِ واحدِ دیگری است (۱۵۰ کنارِ mg/mmol) و حساب نمی‌شود.
  const printedHi = u.printed_range ? parseReference(u.printed_range, e.sex ?? null)?.hi : null;
  if (printedHi != null && printedHi <= high && u.value <= printedHi) return null;
  // زیرِ ۱۶ سال مرزِ طبیعی فرق دارد (N39)؛ ولی بالاتر از مرزِ «شدید»ِ بزرگسال در هر دو جدول بالاست (N50) و حکم می‌گیرد.
  if (e.age != null && e.age < 16 && !(u.value > high)) return null;
  return { value: u.value, unitFa, mid, high, cat: u.value > high ? "P3" : u.value >= mid ? "P2" : "P1" };
}
const urineProteinSeen = (e) =>
  ["ACR", "UPCR"].some((k) => { const g = e.graded.find((x) => x.test === k); return !!(g?.abnormal && g.dir === "high"); }) || ["P2", "P3"].includes(upcrCategory(e)?.cat) ? "آلبومین یا پروتئین"
  : (urineGrade(e, /protein|پروتئین/i) ?? 0) >= 1 ? "پروتئین" : null;

// P72: بیمارِ دیالیزیِ اعلام‌شده (specs/011 — شناسهٔ `dialysis`؛ فقط وقتی بیمار خودش گفته).
// export برای کفِ فوریتِ patterns.js (P84): همان پیش‌شرط، یک تعریف.
// P229 ردیفِ ۱۹ (تأییدِ کاربر ۲۰۲۶-۱۲-۰۵): eGFRِ زیرِ ۳۰ (G4–G5) ⇒ ارجاع به متخصصِ کلیه (KDIGO 2012، 5.1.1؛ از حافظه، متن در این نشست باز نشد).
export const EGFR_LT30_REFER_FA = "eGFRِ زیرِ ۳۰ معمولاً ارجاع به متخصصِ کلیه (نفرولوژی) را لازم دارد؛ این را از پزشک بخواهید.";
export const onDialysis = (e) => Array.isArray(e.conditions) && e.conditions.includes("dialysis");
// کلیدهایی که P72 برای بیمارِ دیالیزی اورژانسشان را عمداً خاموش کرده (creatinine_emergency، urea_bun_emergency، kidney).
export const DIALYSIS_SILENCED_KEYS = new Set(["CREAT", "UREA", "UREA_N"]);

// ═══ نوار در برابرِ میکروسکوپ (specs/005، data-model §4) ═══
// حدهای بالای طبیعی در میدانِ پربزرگ‌نمایی — Henry فصل ۲۹. ⚠️ در انتظارِ بازبین: P50.
// (پرسشِ بازِ P50: آیا برای زنان حدِ گشادترِ ۸–۱۰ برای WBC به کار رود؟ فعلاً یک حد برای همه.)
const URINE_RBC_UPPER_HPF = 2;
const URINE_WBC_UPPER_HPF = 5;
const LE_RE = /leukocyte|استراز|esterase/i;
const NIT_RE = /nitrite|نیتریت/i;
const WBC_RE = /w\.?b\.?c\.?|pus\s*cells?|پوس\s*سل|leukocyt/i;   // ۲۰۲۶-۱۰-۰۳: «Pus cell»؛ P235: «W.B.C.» با نقطه
const BLOOD_RE = /urine\s*blood|ur\s*blood|خون\s*ادرار|hematuria/i;
const RBC_RE = /r\.?b\.?c\.?|گلبول\s*قرمز/i;

// matchهای uti_pattern و bacteriuria_no_inflammation به‌صورتِ تابعِ نام‌دار، تا قاعدهٔ استراز بپرسد
// «آن قاعده فعال شد؟» به‌جای بازنویسیِ شرطش (الگوی anemiaCrisisOwns، درسِ M91e). رفتار بی‌تغییر است.
// P220: کشتِ ادرار روی همین برگه خوانده شد (کلیدِ qual با «Urine Culture» شروع می‌شود؛ adapter.js).
export const cultureOnSheet = (e) => Object.keys(e?.qual ?? {}).some((k) => /^urine\s*culture/i.test(k));
const urineBacteriaSeen = (e) => Object.entries(e?.qual ?? {}).some(([k, v]) => /bacteri|باکتری/i.test(k) &&
  String(v ?? "").trim() !== "" && !/^\s*(neg|negative|nil|none|absent|not\s*seen|منفی|ندارد|دیده\s*نشد|-|0)\s*$/i.test(String(v)));
const urineLooksCloudy = (e) => Object.entries(e?.qual ?? {}).some(([k, v]) => /urine appearance|ظاهر/i.test(k) && /cloud|turbid|hazy|کدر/i.test(String(v)));
const urineLooksRed = (e) => Object.entries(e?.qual ?? {}).some(([k, v]) => /urine color|رنگ/i.test(k) && /red|pink|bloody|قرمز|سرخ/i.test(String(v)));
function urineLookBloodSentence(e) {
  const red = urineLooksRed(e), cloudy = urineLooksCloudy(e);
  if (red && cloudy) return " قرمز و کدر بودنِ ادرار هم با وجودِ خون در آن جور است.";
  if (red) return " قرمز بودنِ رنگِ ادرار هم با وجودِ خون در آن جور است.";
  if (cloudy) return " کدر بودنِ ظاهرِ ادرار هم با همین تصویر جور است.";
  return "";
}
function utiFires(e) {
  const le = urinePositive(e, LE_RE);
  const nit = urinePositive(e, NIT_RE);
  // بازبینیِ متامورفیک ۲۰۲۶-۱۰-۰۵ (N19، P84): «Many/فراوان» بدترین مقدار است و عدد ندارد — urineCellCount آن را null می‌داد و
  //   قاعده خاموش می‌شد. همان آستانه، با urineCellState (عدد را هم همان‌طور می‌خواند).
  const wbcHigh = urineCellState(e, WBC_RE, 5) === "high";
  // حداقل دو نشانه برای احتیاط
  return [le, nit, wbcHigh].filter(Boolean).length >= 2;
}
function bacteriaSignificant(e) {
  // باکتری قابل‌توجه؟ (many یا moderate — few را نمی‌گیریم)
  return Object.entries(e.qual || {}).some(
    ([k, v]) => /bacteria|باکتری/i.test(k) &&
                /many|moderate|numerous|زیاد|فراوان|متوسط|\+{2,}/i.test(String(v))
  );
}
function bacteriuriaFires(e) {
  if (!bacteriaSignificant(e)) return false;
  // 🔴 ۲۰۲۶-۱۰-۰۳ (P67): «بدونِ التهاب» یعنی بدونِ التهاب. با گلبولِ سفیدِ بالای ۵ التهاب هست — باکتری + پیوری را
  //    «احتمالاً آلودگیِ نمونه» خواندن نزدیک‌ترین تصویر به عفونت را کم‌خوانی می‌کرد؛ آن را urine_pyuria_alone می‌گیرد.
  if (urineCellState(e, WBC_RE, URINE_WBC_UPPER_HPF) === "high") return false;   // «Many» هم (P84)
  // نشانه‌های عفونت — اگر باشند، UTI فعال است و این الگو نباید بیاید
  return !utiFires(e);
}

/** جملهٔ ناهمخوانیِ استراز برای bacteriuria_no_inflammation — سه‌شاخه؛ بی‌استراز، رشتهٔ خالی (بایت‌به‌بایت). */
function esteraseInBacteriuria(e) {
  if (!urinePositive(e, LE_RE)) return "";
  const wbc = urineCellState(e, WBC_RE, URINE_WBC_UPPER_HPF);
  // شمارشِ بالا یا نامفهوم: ناهمخوانی‌ای نیست که گفته شود (بازبینی #۲).
  if (wbc === "high" || wbc === "unknown") return "";
  return wbc === "absent"
    ? " نوارِ لکوسیت‌استرازِ همین برگه هم مثبت است، ولی شمارشِ میکروسکوپیِ گلبولِ سفید روی این برگه نیست؛ تکرارِ درستِ آزمایش هر دو را روشن می‌کند."
    : " نوارِ لکوسیت‌استرازِ همین برگه هم مثبت است، ولی در میکروسکوپ گلبولِ سفیدِ قابل‌توجهی دیده نشده؛ این ناهمخوانی هم با آلودگیِ نمونه جور است و تکرارِ درستِ آزمایش هر دو را روشن می‌کند.";
}

// یافتهٔ خونِ ادرار همان‌طور که تا 395a5d7 بود — حالتِ «هم‌نظر» باید بایت‌به‌بایت همین بماند (V8، M167c).
// ⚠️ تابع، نه ثابت: preanalytical.js روی f.warnings درجا push می‌کند؛ یک شیءِ مشترک کاوئاتِ برگهٔ یک
//    بیمار را به گزارشِ بیمارِ بعدی می‌برد.
const hematuriaBase = () => ({
  pattern: "hematuria",
  urgency: "this_week",
  headline: "در آزمایش ادرار شما خون (گلبول قرمز) دیده شده است",
  must_say:
    "وجود خون در ادرار می‌تواند علت‌های متعددی داشته باشد — از عفونت و سنگ کلیه تا علل دیگر. " +
    "گاهی هم موقتی است (مثلاً در دوره‌ی قاعدگی نمونه آلوده می‌شود). یک نمونه به‌تنهایی قطعی نیست، ولی باید پیگیری شود.",
  action: "این هفته با پزشک مطرح کنید تا علت بررسی شود.",
  suggest: [
    "تکرار آزمایش ادرار (در خانم‌ها بهتر است خارج از دوره قاعدگی)",
    "کشت ادرار",
    "بررسی تصویربرداری کلیه و مجاری ادرار در صورت صلاحدید پزشک",
  ],
  warnings: [],
});

function esteraseWithoutCellsFires(e) {
  return Boolean(RULES_NEPHROLOGY.find((r) => r.id === "urine_esterase_without_cells")?.match(e));
}
// specs/006: patterns_urinalysis می‌پرسد «باکتریِ بی‌التهاب فعال شد؟» — با همین تابع، نه با بازنویسیِ شرطش.
export { utiFires, bacteriuriaFires, bacteriaSignificant, esteraseWithoutCellsFires };
// urine_rows.js همین ثابت‌ها را می‌خواند تا ردیفِ فهرست با قاعدهٔ متن یک آستانه داشته باشد.
export { LE_RE, NIT_RE, WBC_RE, BLOOD_RE, RBC_RE, URINE_RBC_UPPER_HPF, URINE_WBC_UPPER_HPF, urineLooksCloudy };
// P149: مقدارهای چاپ‌شدهٔ ادرار برای متنِ گلومرولونفریت (عینِ برگه، N5). ردیفِ سیلندر («RBC Cast») گلبولِ قرمزِ آزاد نیست.
function gnUrineFa(e) {
  const nk = (s) => String(s).toLowerCase().replace(/[\s.\-_()/%#:]/g, "");
  const find = (re, not) => Object.entries(e.qual ?? {}).find(([k]) => re.test(nk(k)) && !(not && not.test(nk(k))))?.[1];
  const prot = find(/^(urine)?protein|^uprotein|proteinuria|پروتئین/, /creatinine|ratio/);
  const blood = find(/urineblood|urblood|خونادرار|hematuria/);
  const rbc = find(/rbc|گلبولقرمز/, /cast|سیلندر|blood/);
  return [prot && `پروتئین «${String(prot).trim()}»`, blood && `خون «${String(blood).trim()}»`, rbc && `گلبولِ قرمز «${String(rbc).trim()}» در هر میدانِ میکروسکوپ`]
    .filter(Boolean).join("، ");
}

// «کلیه در حدِ اورژانس»: CTCAE درجهٔ ≥ ۳ کراتینین. هم `kidney.build` (urgency/blocks_others) و هم `kidney.match`
//   (واگذاری به glomerulonephritis_pattern) از همین یک تعریف می‌خوانند — کپیِ شرط در دو جا همان N20 است.
function kidneySevere(e) {
  const cr = e.graded.find((g) => g.test === "CREAT");
  return levelGrade(cr) >= 3;
}

function albEgfrFrame(e) {
  // P204: جملهٔ eGFRِ چاپ‌شده همین مرز را برای هر دو می‌گوید.
  return e.egfrPrinted ? "" : "اگر دفعِ آلبومین بیش از سه ماه ادامه داشته باشد، به آن آسیبِ مزمنِ کلیه گفته می‌شود.";
}

// P107 (L19): کراتینینِ ≥ ۵ (آستانهٔ موجودِ creatinine_emergency، بی‌تغییر) — یک تعریف برای هر دو قاعده.
function crEmergencyOwns(e) {
  const cr = e.graded.find((g) => g.test === "CREAT")?.value;
  return cr != null && cr >= 5.0 && !onDialysis(e);   // P72: برای بیمارِ دیالیزی همان `kidney_dialysis` است
}
// specs/021 (P133، G2): اوره/BUNِ بالا کنارِ کراتینینِ بالا. مالکانِ کراتینین (kidney، گلومرولونفریت، رابدومیولیز) فقط کراتینین را
//   می‌گفتند و اوره زیرِ همان کارت «توضیحِ آمادهٔ اختصاصی نداریم» می‌گرفت (N18). بی‌آستانه و بی‌فوریتِ تازه: «بالا» همان حکمِ refs.js است.
//   اورهٔ اورژانسی مالکِ خودش را دارد (urea_bun_emergency) و دیالیزی متنِ خودش را (P72) — اینجا تکرار نمی‌شوند.
function ureaAlongside(e, keys) {   // keys در خودِ قاعده نوشته می‌شود تا RULE_READS آن را ببیند (مسیرِ «یافتهٔ تکمیلی»)
  if (onDialysis(e) || RULES_NEPHROLOGY_NEW.find((r) => r.id === "urea_bun_emergency").match(e)) return "";
  // کراتینینِ بالا نیست ⇒ مالکِ اوره isolated_urea_elevation است (با پرچمِ خونریزیِ گوارشی)؛ «کنارِ کراتینین» آنجا معنا ندارد.
  const cr = e.graded.find((g) => g.test === "CREAT");
  if (!(cr?.abnormal && cr.dir === "high")) return "";
  return e.graded
    .filter((g) => keys.includes(g.test) && g.abnormal && g.dir === "high")
    .map((g) => ` ${g.test === "UREA_N" ? "BUN" : "اوره"} ${g.value} (حد طبیعی ${g.range}) هم بالاتر از حد طبیعی است و کنارِ کراتینین تفسیر می‌شود.`)
    .join("");
}
const CR_EMERGENCY_SENTENCE = "مقادیر بالای ۵.۰ نشان‌دهنده افت شدید عملکرد کلیه‌هاست که می‌تواند به تجمع سموم خطرناک در بدن منجر شود و یک اورژانس پزشکی محسوب می‌شود.";
const CR_EMERGENCY_ACTION = "فوراً و بدون اتلاف وقت به اورژانس بیمارستان مراجعه کنید.";
// P145-۵: بیمارِ دیالیزی که دیالیز را ثبت نکرده همین اورژانس را می‌گیرد؛ جمله شرطی است و پس از دستورِ اورژانس می‌آید، نه جای آن.
//   ⚠️ «تماس بگیرید» نه: در فهرستِ توصیه‌ها کنارِ اورژانسِ فوری‌تر (K 7) می‌ماند و با «همین حالا به اورژانس» رقابت می‌کرد (M303b).
const CR_UNDECLARED_DIALYSIS = "اگر دیالیز می‌شوید، مرکزِ دیالیزِ خود را هم در جریان بگذارید و «دیالیز» را در پروفایلِ خود ثبت کنید تا تفسیرِ بعدی متناسب با شما باشد.";
/** kidney فعال و اورژانس است؟ قاعدهٔ زنده پرسیده می‌شود (M91e). */
function kidneyFiresSevere(e) {
  const r = RULES_NEPHROLOGY.find((x) => x.id === "kidney");
  try { return !!r?.match(e) && r.build(e).urgency === "emergency"; } catch { return false; }
}

export const RULES_NEPHROLOGY = [

  // ═══════════ تحلیل ادرار (U/A) ═══════════
  // همه از e.qual خوانده می‌شوند. محتاطانه: الگو «مطرح می‌کند»، نه «تشخیص».

  // ── عفونت ادراری (UTI) ──
  // لکوسیت‌استراز مثبت + نیتریت مثبت + WBC بالا در ادرار = تصویر کلاسیک.
  {
    id: "uti_pattern",
    match: utiFires,
    build: (e) => {
      const nit = urinePositive(e, /nitrite|نیتریت/i);
      // P221 (S32): نیتریتِ منفی + کشتِ «مخلوط/آلودهٔ» همین برگه ⇒ آلودگیِ نمونه همان اول گفته می‌شود، نه ته‌ِ متن. عفونت رد نمی‌شود
      //   (استراز و گلبولِ سفید هنوز التهاب‌اند)؛ فوریت همان this_week. متن از مجری است (MEDICAL_RULES P221).
      const contam = !nit && urineCultureContaminated(e);
      const sq = squamousSentence(e);
      return {
        pattern: "uti_likely",
        urgency: "this_week",
        headline: contam ? "آزمایش ادرار نشانه‌هایی از عفونت دارد، ولی ممکن است نمونه آلوده بوده باشد"
          : "الگوی آزمایش ادرار به یک عفونت ادراری اشاره دارد",
        must_say:
          "چند نشانه در آزمایش ادرار با هم دیده می‌شوند که معمولاً با عفونت ادراری همراه‌اند. " +
          (contam ? "ولی نیتریت منفی است و کشتِ همین برگه «مخلوط/آلوده» گزارش شده؛ پس ممکن است دست‌کم بخشی از این نشانه‌ها از آلودگیِ نمونه هنگامِ جمع‌آوری باشد. " +
            (sq ? `${sq.trim()} ` : "") : "") +
          (nit ? "مثبت بودن نیتریت اغلب به عفونت باکتریایی اشاره دارد. " : "") +
          // P220 (S31): کدر بودنِ ظاهر همین تصویر است، نه ردیفِ «توضیح‌داده‌نشده».
          (urineLooksCloudy(e) ? "کدر بودنِ ظاهرِ ادرار هم با همین تصویر جور است. " : "") +
          // بازبینیِ P220 (S32 روی سرور): با کشتِ روی برگه و نیتریتِ منفی هیچ یافته‌ای «باکتری» را نمی‌گفت ⇒ «Bacteria (Moderate)» توضیح‌داده‌نشده.
          (cultureOnSheet(e) && !nit && urineBacteriaSeen(e)
            ? "باکتریِ گزارش‌شده در میکروسکوپِ ادرار هم با همین تصویر جور است؛ آلودگیِ نمونه هنگامِ جمع‌آوری هم می‌تواند آن را نشان دهد. " : "") +
          // P220: کشت روی همین برگه است ⇒ «گاهی کشت لازم است» نه؛ نتیجه‌اش یافتهٔ خودش را دارد.
          (cultureOnSheet(e)
            // بازبینی (S32): کشتِ «Mixed growth»/منفی نوعِ باکتری را مشخص نمی‌کند ⇒ جمله بی‌ادعا؛ نامِ میکروب در یافتهٔ کشت می‌آید.
            ? "این نتیجه باید توسط پزشک تأیید شود؛ نتیجهٔ کشتِ ادرارِ همین برگه در کنارش آمده است."
            : "این نتیجه باید توسط پزشک تأیید شود و گاهی کشت ادرار برای مشخص شدن نوع باکتری لازم است.") +
          // specs/006 (بازبینی #۵): سنگفرشیِ زیاد یافتهٔ دوم نمی‌سازد؛ همین‌جا گفته می‌شود و زمان‌بندی مالِ همین یافته است.
          (contam ? "" : sq),
        action: "این هفته با پزشک مطرح کنید. اگر سوزش ادرار، تب یا درد پهلو دارید، زودتر مراجعه کنید.",
        suggest: cultureOnSheet(e) ? [] : ["کشت ادرار و آنتی‌بیوگرام — برای شناسایی باکتری و انتخاب داروی درست"],
        warnings: [
          "خودسرانه آنتی‌بیوتیک شروع نکنید — انتخاب و دوز درست را پزشک تعیین می‌کند.",
        ],
      };
    },
  },

  // ── باکتری در ادرار بدون نشانه‌ی عفونت ──
  // باکتری قابل‌توجه (many/moderate) ولی WBC نرمال و بدون لکوسیت‌استراز/نیتریت.
  // این معمولاً UTI واقعی نیست — اغلب آلودگی نمونه یا باکتریوری بی‌علامت.
  // فقط وقتی فعال می‌شود که UTI فعال نشده باشد.
  {
    id: "bacteriuria_no_inflammation",
    match: bacteriuriaFires,
    build: (e) => {
      // ۲۰۲۶-۱۰-۰۳ (P67، تصمیمِ کاربر): در بارداریِ اعلام‌شده و کودکِ زیر ۲ سال باکتریِ ادرار را «احتمالاً آلودگیِ نمونه» نمی‌خوانیم —
      //   باکتریِ بی‌علامت در بارداری درمان می‌خواهد (IDSA/ACOG/USPSTF) و در شیرخوار هم احتمالِ عفونت بالاست؛ بی‌جملهٔ آلودگی + مراجعه به پزشک.
      const highRisk = e.pregnant === true || (typeof e.age === "number" && e.age < 2);
      if (highRisk) {
        const preg = e.pregnant === true;
        return {
          pattern: "bacteriuria_no_inflammation",
          urgency: "this_week",
          headline: "در آزمایش ادرار شما باکتری دیده شده است",
          must_say:
            "در نمونهٔ ادرار باکتری گزارش شده است. " +
            (preg
              ? "در بارداری باکتریِ ادرار حتی بدونِ علامت مهم است، چون می‌تواند به عفونتِ کلیه و زایمانِ زودرس برسد و نیاز به بررسی و گاهی درمان دارد. "
              : "در کودکِ زیر دو سال باکتریِ ادرار را نمی‌توان کم‌اهمیت دانست؛ عفونتِ ادراری در این سن ممکن است علامتِ مشخصی (جز تب یا بی‌قراری) نداشته باشد و باید پزشک بررسی کند. ") +
            (urinePositive(e, LE_RE) ? "نوارِ لکوسیت‌استرازِ همین برگه هم مثبت است. " : "") +
            "برای روشن‌شدنِ نتیجه کشتِ ادرار لازم است.",
          action: "این هفته با پزشک مطرح کنید. اگر تب، بی‌قراری، استفراغ، سوزش یا درد پهلو هست، همان روز مراجعه کنید.",
          suggest: ["کشت ادرار"],
          warnings: ["خودسرانه آنتی‌بیوتیک شروع نکنید — انتخاب و دوزِ درست را پزشک تعیین می‌کند."],
        };
      }
      return {
        pattern: "bacteriuria_no_inflammation",
        urgency: "routine",
        headline: "در آزمایش ادرار شما باکتری دیده شده است",
        must_say:
          "در نمونه‌ی ادرار شما باکتری گزارش شده است. " +
          "یکی از دلایل شایع این موضوع می‌تواند آلوده شدن نمونه هنگام جمع‌آوری باشد — " +
          "مثلاً وقتی نمونه وسط ادرار و در ظرف استریل گرفته نشده باشد. " +
          "برای تفسیر درست، بهتر است با پزشک مطرح شود." +
          // ناهمخوانیِ استراز اینجا گفته می‌شود، نه در یافتهٔ جدا (specs/005، M168c): یک نوار، یک یافته.
          esteraseInBacteriuria(e) +
          // specs/006 (FR-023): سلول‌های سنگفرشیِ زیاد همین «آلودگی» را تأیید می‌کنند — یک یافته، یک پیشنهادِ تکرار (M175d).
          squamousSentence(e),
        action: canBePregnant(e)
          ? "اگر علامتی مثل سوزش، تکرر ادرار یا تب دارید، یا اگر باردار هستید، با پزشک مطرح کنید. گاهی تکرار آزمایش با نمونه‌ی درست کمک‌کننده است."
          : "اگر علامتی مثل سوزش، تکرر ادرار یا تب دارید، با پزشک مطرح کنید. گاهی تکرار آزمایش با نمونه‌ی درست کمک‌کننده است.",
        suggest: ["تکرار آزمایش ادرار با نمونه‌ی وسط ادرار (midstream) و ظرف استریل"],
        warnings: canBePregnant(e)
          ? ["⚠️ اگر باردار هستید، وجود باکتری در ادرار حتی بدون علامت مهم است و باید حتماً با پزشک زنان مطرح شود."]
          : [],
      };
    },
  },

  // ── استراز مثبت بدونِ گلبولِ سفید (specs/005، data-model §4) ──
  // 🔴 تا 395a5d7 این برگه هیچ یافته‌ای نمی‌داد: uti_pattern دو نشانه می‌خواهد و اینجا یکی است، و هیچ
  //    قاعده‌ای نوارِ استراز را به‌تنهایی نمی‌خواند — پس جمله‌ای برای تا‌کردن در قاعدهٔ موجود هم نبود.
  // واگذاری دوطرفه (M168c): اگر uti_pattern فعال است، مالک اوست؛ اگر bacteriuria_no_inflammation فعال است،
  // جملهٔ استراز در متنِ *آن* می‌نشیند (esteraseInBacteriuria). این فقط وقتی می‌آید که هیچ‌کدام نیامده باشند.
  {
    id: "urine_esterase_without_cells",
    match: (e) => {
      if (!urinePositive(e, LE_RE)) return false;
      if (utiFires(e) || bacteriuriaFires(e)) return false;
      // 🔴 بازبینی #۳: کنارِ سیلندرِ گلبولِ سفید («التهاب به خودِ کلیه رسیده … این هفته») این یافته
      //    «نشانهٔ عفونت نیست … نوبتِ عادی» می‌گفت — دو حکم دربارهٔ یک تصویر (N20، M169d).
      if (castAxis(e).types.includes("wbc")) return false;
      // فقط «غایب» یا «پایین»: «WBC: Many» پیوریِ آشکار است، نه ناهمخوانی (بازبینی #۲، M169c).
      const wbc = urineCellState(e, WBC_RE, URINE_WBC_UPPER_HPF);
      return wbc === "absent" || wbc === "low";
    },
    build: (e) => {
      const urgency = "routine";
      const wbc = urineCellState(e, WBC_RE, URINE_WBC_UPPER_HPF) === "absent" ? null : "low";
      const lead =
        "نوارِ آزمایشِ ادرارِ شما (لکوسیت‌استراز) آنزیمی را نشان می‌دهد که از گلبول‌های سفید می‌آید. ";
      const body = wbc == null
        // انجام نشده (V10، M168b)
        ? "شمارشِ میکروسکوپیِ گلبولِ سفید روی این برگه نیست؛ همان است که نشان می‌دهد گلبول‌ها واقعاً در ادرار هستند یا نه. " +
          "این نوار به‌تنهایی نشانهٔ عفونتِ ادراری نیست."
        // مخالف (V9، M168)
        : "ولی در بخشِ میکروسکوپیِ همین برگه گلبولِ سفیدِ قابل‌توجهی دیده نشده است. این ناهمخوانی شایع است و علت‌های " +
          "گوناگون دارد: گلبول‌ها ممکن است در ادرارِ رقیق یا نمونه‌ای که مدتی مانده از هم پاشیده باشند، نمونه ممکن است " +
          "هنگامِ جمع‌آوری آلوده شده باشد، یا التهابی بدونِ عفونتِ باکتریایی در کار باشد. " +
          "این به‌تنهایی نشانهٔ عفونتِ ادراری نیست.";
      return {
        pattern: "urine_esterase_without_cells",
        urgency,
        headline: wbc == null
          ? "نوارِ ادرارِ شما به لکوسیت‌استراز واکنش نشان داده است"
          : "نوارِ ادرارِ شما به لکوسیت‌استراز واکنش داده، ولی در میکروسکوپ گلبولِ سفیدِ قابل‌توجهی دیده نشده",
        must_say: lead + body + squamousSentence(e),   // specs/006 (بازبینی #۵)
        action: urgency === "this_week"
          ? "این هفته با پزشک مطرح کنید."
          : "در نوبتِ عادی با پزشک مطرح کنید. اگر سوزش یا تکررِ ادرار، تب یا درد پهلو دارید، زودتر مراجعه کنید.",
        suggest: ["کامل ادرار — تکرار با نمونهٔ وسطِ ادرار در ظرفِ استریل"],
        warnings: ["خودسرانه آنتی‌بیوتیک شروع نکنید — انتخاب و دوز درست را پزشک تعیین می‌کند."],
      };
    },
  },

  // ── پروتئینوری ──
  {
    id: "proteinuria_pattern",
    match: (e) => {
      const g = urineGrade(e, /protein|پروتئین/i);
      if (!(g != null && g >= 0.5)) return false;   // trace به بالا
      // اگر تصویر خاص‌تر (نفروتیک یا گلومرولونفریت) هست، واگذار کن
      if (isNephrotic(e) || isGlomerulonephritis(e)) return false;
      return true;
    },
    build: (e) => {
      const g = urineGrade(e, /protein|پروتئین/i);
      const pregList = (w) => (canBePregnant(e) ? [w] : []);
      const pregWarn = "اگر باردار هستید، وجود پروتئین در ادرار — به‌خصوص همراه با فشار خون بالا — مهم است و باید بدون تأخیر با پزشک زنان مطرح کنید.";

      if (g <= 0.5) {
        // trace
        return {
          pattern: "proteinuria_trace",
          urgency: "routine",
          headline: "در آزمایش ادرار شما مقدار بسیار کمی پروتئین (رگه/trace) دیده شده است",
          must_say:
            "مقدار پروتئین در حد «رگه» (خیلی کم) است. این اغلب اهمیت زیادی ندارد و می‌تواند به‌خاطر کم‌آبی، تب، ورزش، یا غلیظ بودن نمونه باشد. " +
            "معمولاً با یک نمونه‌ی صبحگاهی تکرار می‌شود.",
          action: "نوبت عادی. اگر تکرار شد یا علامت دارید، با پزشک مطرح کنید.",
          suggest: ["تکرار آزمایش ادرار با نمونهٔ اول صبح"],
          warnings: pregList(pregWarn),
        };
      }

      if (g === 1) {
        // +1
        return {
          pattern: "proteinuria_1plus",
          urgency: "routine",
          headline: "در آزمایش ادرار شما پروتئین خفیف (+۱) دیده شده است",
          must_say:
            "مقدار پروتئین کم (حدود +۱) است. این می‌تواند علت‌های موقتی و بی‌خطر داشته باشد (تب، ورزش، کم‌آبی)، " +
            "ولی بهتر است تکرار و در صورت تداوم بررسی شود. یک نمونه‌ی تکی قطعی نیست.",
          action: "نوبت عادی. برای اطمینان تکرار و در صورت تداوم با پزشک مطرح کنید.",
          suggest: ["تکرار آزمایش ادرار", "نسبت آلبومین به کراتینین (ACR) در صورت تداوم"],
          warnings: pregList(pregWarn),
        };
      }

      if (g === 2) {
        // +2
        return {
          pattern: "proteinuria_2plus",
          urgency: "this_week",
          headline: "در آزمایش ادرار شما پروتئین متوسط (+۲) دیده شده است",
          must_say:
            "مقدار پروتئین متوسط (حدود +۲) است. این باید با یک آزمایش دقیق‌تر تأیید شود تا مشخص شود چقدر پروتئین دفع می‌شود و آیا مربوط به کلیه است یا نه.",
          action: "این هفته با پزشک مطرح کنید.",
          suggest: [
            "نسبت آلبومین به کراتینین ادرار (ACR) — برای اندازه‌گیری دقیق",
            "بررسی عملکرد کلیه (کراتینین، eGFR)",
          ],
          warnings: pregList(pregWarn),
        };
      }

      // +3 یا +4
      return {
        pattern: "proteinuria_heavy",
        urgency: "this_week",
        headline: "در آزمایش ادرار شما پروتئین قابل‌توجه (+۳ یا بیشتر) دیده شده است",
        must_say:
          "مقدار پروتئین در ادرار زیاد است. این حتماً باید توسط پزشک بررسی شود، چون می‌تواند نشانه‌ای از کار کلیه باشد. " +
          "یک آزمایش دقیق‌تر (ACR) و بررسی کلیه لازم است.",
        action: "این هفته با پزشک مطرح کنید. اگر همراه ورم پا/صورت، خون در ادرار، یا فشار خون بالا هستید، زودتر مراجعه کنید.",
        suggest: [
          "نسبت آلبومین به کراتینین ادرار (ACR)",
          "بررسی عملکرد کلیه (کراتینین، eGFR)",
          "بررسی توسط پزشک",
        ],
        warnings: pregList(pregWarn),
      };
    },
  },

  // ── هماچوری (خون در ادرار) ──
  {
    id: "hematuria_pattern",
    match: (e) => hematuriaFires(e),
    // 🔴 تا 395a5d7 این یافته بی‌توجه به میکروسکوپ همیشه «خون (گلبول قرمز) دیده شده» می‌گفت — حتی وقتی
    //    فقط نوار مثبت بود و میکروسکوپ گلبولی ندیده بود. نوار به *رنگدانه* واکنش می‌دهد، نه به سلول.
    //    سه حالت (FR-011، اصلِ دوم)؛ فوریت در هر سه this_week می‌ماند (V12).
    build: (e) => hematuriaUtiGate(e, hematuriaMensesGate(e, hematuriaBuild(e))),
  },
];

// P224 (S33): خونِ ادرار روی برگه (نوارِ مثبت یا گلبولِ قرمزِ بالا). کریستال با آن شرطِ «اگر … خون در ادرار دارید» را نمی‌گوید،
//   حتی وقتی یافتهٔ خون به GN/سیلندر/رابدو واگذار شده.
export function urineBloodOnSheet(e) {
  const blood = urinePositive(e, /urine\s*blood|ur\s*blood|خون\s*ادرار|hematuria/i);
  // P84 (N19): «RBC: Many» ⇒ همان «بالا»؛ پیش‌تر null و هیچ یافته‌ای (۳۰–۴۰ this_week بود، «Many» هیچ).
  const rbcHigh = urineCellState(e, RBC_RE, 3) === "high";
  return blood || rbcHigh;
}
// گلبولِ قرمز در *میکروسکوپ* بالا (همان شاخهٔ hematuriaBase). نوارِ مثبت با میکروسکوپِ منفی «گلبول دیده نشده» می‌گوید (N21).
export const urineRbcSeen = (e) => urineCellState(e, RBC_RE, URINE_RBC_UPPER_HPF) === "high";
export function hematuriaFires(e) {
  if (!urineBloodOnSheet(e)) return false;
  const blood = urinePositive(e, /urine\s*blood|ur\s*blood|خون\s*ادرار|hematuria/i);
  // اگر تصویر خاص‌تر (گلومرولونفریت) هست، واگذار کن
  if (isGlomerulonephritis(e)) return false;
  // سیلندرِ گلبولِ قرمز منشأ را تعیین کرده (درونِ کلیه) — به urine_cast_rbc واگذار کن، همان‌طور که به GN.
  // 🔴 بازبینیِ پزشکی B2: کنارِ آن، این یافته یا «عفونت و سنگ … قاعدگی» می‌گفت (کنارِ «نه از مثانه»، N21)
  //    یا «شاید هموگلوبینِ آزاد/میوگلوبین» (کنارِ «گلبول داخلِ سیلندر گیر افتاده»). M169e، M169i، M167d.
  if (castAxis(e).label === "rbc_cast") return false;
  // رابدومیولیز: CK خیلی بالا + خون ادرار → آن الگو پوشش می‌دهد
  const ck = e.graded.find((g) => g.test === "CK");
  const ckVeryHigh = ck?.abnormal && ck.dir === "high" && ck.value > 1000;
  if (ckVeryHigh && blood) return false;
  return true;
}

// P146 (برگهٔ بستریِ کودکِ ۷ ساله): «در دوره‌ی قاعدگی نمونه آلوده می‌شود» و «در خانم‌ها … خارج از دوره قاعدگی» به کودک و مرد
//   گفته می‌شد. همان دروازهٔ P107 (mayMenstruate)؛ جنس/سنِ نامعلومِ بزرگسال ⇒ بایت‌به‌بایت همان متنِ قبلی (M167c).
const MENSES_CLAUSE = " (مثلاً در دوره‌ی قاعدگی نمونه آلوده می‌شود)";
const REPEAT_UA_MENSES = "تکرار آزمایش ادرار (در خانم‌ها بهتر است خارج از دوره قاعدگی)";
// P220 (S31): گلبولِ قرمزِ ادرار کنارِ الگوی عفونت. متنِ عمومی («عفونت، سنگ کلیه تا علل دیگر» + تصویربرداری + کشت) کنارِ عفونتِ آشکار
//   بیمار را به بررسیِ جدا می‌فرستاد. متن از مجری است: گایدلاینِ AUA/SUFU (میکروهماچوری) در این نشست باز نشد (MEDICAL_RULES P220).
//   فقط شکلِ پایه (هم‌نظرِ نوار و میکروسکوپ)؛ شکل‌های «نوار مثبت، گلبول نه» دست نمی‌خورند. فوریت همان.
const HEMATURIA_UTI_FA = "در عفونتِ ادراری دیدنِ گلبولِ قرمز در ادرار شایع است. اگر پس از درمانِ عفونت هم در آزمایشِ ادرار ادامه داشت، پزشک علت‌های دیگر را بررسی می‌کند.";
function hematuriaUtiGate(e, f) {
  if (!utiFires(e) || !String(f.must_say).startsWith("وجود خون در ادرار می‌تواند")) return f;
  return { ...f, must_say: HEMATURIA_UTI_FA, action: "این هفته با پزشک مطرح کنید.", suggest: ["تکرار آزمایش ادرار پس از درمانِ عفونت"] };
}
function hematuriaMensesGate(e, f) {
  if (mayMenstruate(e)) return f;
  return {
    ...f,
    must_say: f.must_say.replace(MENSES_CLAUSE, ""),
    suggest: f.suggest.map((s) => (s === REPEAT_UA_MENSES ? "تکرار آزمایش ادرار" : s)),
  };
}

function hematuriaBuild(e) {
      const blood = urinePositive(e, BLOOD_RE);
      // وضعیت، نه عدد: «RBC: Many» ردیفِ *چاپ‌شده* است، نه «روی برگه نیست» (بازبینی #۲، M169b).
      // سیلندر اینجا شمرده نمی‌شود (V11).
      const rbc = urineCellState(e, RBC_RE, URINE_RBC_UPPER_HPF);
      // هم‌نظر، یا فقط میکروسکوپ بالا، یا مقدارِ نامفهوم ⇒ دقیقاً همان یافتهٔ قبلی (M167c)
      if (!blood || rbc === "high" || rbc === "unknown") return hematuriaBase();
      if (rbc === "absent") {
        // انجام نشده: نه «گلبول دیده شد» و نه «دیده نشد» (V10، M167b)
        return {
          ...hematuriaBase(),
          headline: "نوارِ آزمایشِ ادرارِ شما به خون واکنش نشان داده است",
          must_say:
            "نوارِ آزمایشِ ادرارِ شما به خون واکنش نشان داده است. این واکنش می‌تواند علت‌های متعددی داشته باشد — " +
            "از عفونت و سنگ کلیه تا علل دیگر — و گاهی هم موقتی است (مثلاً در دوره‌ی قاعدگی نمونه آلوده می‌شود). " +
            "شمارشِ میکروسکوپیِ گلبولِ قرمز روی این برگه نیست؛ همان است که نشان می‌دهد این واکنش از خودِ گلبول‌هاست " +
            "یا از رنگدانه‌ای که بدونِ گلبول به ادرار رسیده. یک نمونه به‌تنهایی قطعی نیست، ولی باید پیگیری شود.",
        };
      }
      // مخالف: نوار مثبت، میکروسکوپ بی‌گلبولِ قابل‌توجه (V9، M167)
      const ck = e.graded.find((g) => g.test === "CK");
      // CK پنج‌شاخه (B3، اصلِ دوم). CK > ۱۰۰۰ با خونِ ادرار را rhabdomyolysis_pattern گرفته و این قاعده کنار رفته.
      const ckText =
        ck?.abnormal && ck.dir === "high" ? "CK (آنزیمِ عضله) در همین برگه بالاست، که احتمالِ علتِ عضلانی را پررنگ‌تر می‌کند."
        : ck?.abnormal && ck.dir === "low" ? "CK (آنزیمِ عضله) در همین برگه کمی پایین است، که دربارهٔ علتِ عضلانی چیزی نمی‌گوید."
        : ck ? "CK (آنزیمِ عضله) در همین برگه طبیعی است، که علتِ عضلانی را کم‌احتمال‌تر می‌کند."
        : e.ungraded?.CK ? "CK (آنزیمِ عضله) روی برگه هست ولی واحدش مشخص نیست، پس اینجا سنجیده نشد."
        : "CK روی این برگه نیست؛ همان آزمایشی است که علتِ عضلانی را روشن می‌کند.";
      return {
        ...hematuriaBase(),
        headline: "نوارِ ادرارِ شما به خون واکنش داده، ولی در میکروسکوپ گلبولِ قرمزِ قابل‌توجهی دیده نشده",
        must_say:
          "نوارِ آزمایشِ ادرار به رنگدانهٔ هموگلوبین واکنش می‌دهد، نه لزوماً به خودِ گلبولِ قرمز. " +
          "در بخشِ میکروسکوپیِ همین برگه گلبولِ قرمزِ قابل‌توجهی دیده نشده است؛ پس این واکنش می‌تواند از هموگلوبینِ آزاد " +
          "(وقتی گلبول‌های قرمز درونِ رگ‌ها می‌شکنند) یا میوگلوبین (رنگدانهٔ عضله، پس از آسیبِ عضلانی) باشد — " +
          "یا از گلبول‌هایی که در ادرارِ رقیق یا نمونه‌ای که مدتی مانده از هم پاشیده‌اند. " +
          "تکرارِ آزمایش و چند آزمایشِ خون این‌ها را از هم جدا می‌کند. " +
          ckText,
        // 🔴 B3: میوگلوبین و همولیز نام برده می‌شدند ولی تنها اقدام «این هفته» بود، و برگهٔ فقط‌ادرار هرگز به
        //    rhabdomyolysis_pattern (CK > ۱۰۰۰) نمی‌رسد. فوریت this_week می‌ماند؛ علائمِ هشدار راهِ «همین امروز» دارند.
        action:
          "این هفته با پزشک مطرح کنید تا علت بررسی شود. اگر ادرارِ تیره یا قهوه‌ای‌رنگ، دردِ شدید یا ضعفِ عضلانی " +
          "(به‌ویژه پس از ورزشِ سنگین یا ضربه)، زردی یا کم‌شدنِ ادرار دارید، همین امروز مراجعه کنید.",
        suggest: [
          "کامل ادرار — تکرار با نمونهٔ تازه، برای دیدنِ پایداریِ یافته",
          ...(ck ? [] : ["CK — برای بررسیِ آسیبِ عضلانی"]),
          "هاپتوگلوبین",
        ],
      };
}

const RULES_NEPHROLOGY_B = [
  // ── گلوکوزوری (قند در ادرار) ──
  {
    id: "glycosuria_pattern",
    match: (e) => urinePositive(e, /urine\s*glucose|u\s*glucose|glucose\s*urine|قند\s*ادرار|گلوکز\s*ادرار|ur\s*glucose/i),
    // باگِ ۵ (LIS ۲۰۲۶-۱۰-۰۶، N4/N8): قندِ خونِ همان برگه خوانده نمی‌شد ⇒ کنارِ «Blood Sugar 131» ِ چاپ‌شده «آزمایش قند خون بدهید».
    //   سه‌حالته: سنجیده (عدد و جهتش، بی‌حکمِ تازه) / چاپ‌شدهٔ بی‌نمره (ungradedFa) / غایب (متنِ قبلی، بایت‌به‌بایت).
    build: (e) => {
      const gl = (e.graded || []).find((g) => g.test === "GLU_F") ?? (e.graded || []).find((g) => g.test === "GLU_RANDOM");
      const printed = gl ? null : ungradedFa(e, "GLU_F", faName("GLU_F")) ?? ungradedFa(e, "GLU_RANDOM", faName("GLU_RANDOM"));
      const tail = gl
        // P201: بعد از «ا/و» کسرهٔ اضافه «ی» است («قند ناشتای»، نه «ناشتاِ»).
        ? `${faName(gl.test)}${/[او]$/.test(faName(gl.test)) ? "ی" : "ِ"} همین برگه ${gl.value} است (${!gl.abnormal ? "در محدودهٔ طبیعی" : gl.dir === "high" ? "بالاتر از حد طبیعی" : "پایین‌تر از حد طبیعی"})؛ این دو را پزشک کنارِ هم می‌خواند.`
        : printed ? `${printed}؛ پزشک آن را کنارِ این نتیجه می‌خواند.`
        : "باید با آزمایش قند خون بررسی شود.";
      return {
      pattern: "glycosuria",
      urgency: "this_week",
      headline: "در آزمایش ادرار شما قند دیده شده است",
      must_say:
        "وجود قند در ادرار معمولاً وقتی رخ می‌دهد که قند خون بالا رفته باشد و کلیه بخشی از آن را دفع کند. " +
        "این می‌تواند سرنخی از دیابت یا کنترل‌نبودنِ قندِ آن باشد، ولی گاهی علل دیگری هم دارد. " + tail,
      action: gl || printed ? "این هفته با پزشک مطرح کنید." : "این هفته با پزشک مطرح کنید و آزمایش قند خون بدهید.",
      suggest: [
        "قند خون ناشتا (FBS)",
        "HbA1c — میانگین قند سه ماه اخیر",
        "قند دو ساعته در صورت صلاحدید پزشک",
      ],
      warnings: [],
      };
    },
  },

  // ── کتونوری (کتون در ادرار) ──
  {
    id: "ketonuria_pattern",
    match: (e) => {
      const g = urineGrade(e, /ketone|کتون/i);
      return g != null && g >= 1;   // +1 به بالا (trace کتون معمولاً نادیده)
    },
    build: (e) => {
      const g = urineGrade(e, /ketone|کتون/i);
      const glu = urinePositive(e, /urine\s*glucose|u\s*glucose|قند\s*ادرار|گلوکز\s*ادرار/i);
      const heavy = g >= 3;   // +3

      // P153: کتونِ ادرار کنارِ قندِ خونِ ≥ ۲۵۰ همان شرطِ dka_pattern است؛ «روزه‌داری/رژیم/استفراغ» و «اگر دیابت دارید» به این بیمار
      //   علتِ بی‌خطر می‌دهد و با «همین حالا اورژانس» می‌جنگد (N20/N21). متن فقط به DKA ارجاع می‌دهد؛ فوریت/دستور را DKA دارد.
      const fa = (n) => String(n).replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
      if (bloodGlucoseHigh250(e)) {
        return {
          pattern: "ketonuria_with_glucose",
          urgency: "this_week",
          headline: `در آزمایش ادرار شما کتون قابل‌توجه (+${fa(g)}) دیده شده است`,
          must_say:
            `کتون ادرار شما (+${fa(g)}) کنار قند خون بسیار بالاست. این ترکیب را روزه‌داری یا رژیم توضیح نمی‌دهد؛ ` +
            "یعنی بدن به‌جای قند، چربی می‌سوزاند چون انسولین به اندازهٔ کافی کار نمی‌کند، و می‌تواند به کتواسیدوز دیابتی برسد — همان وضعیتِ فوریِ بالا.",
          action: "این هفته با پزشک مطرح کنید.",
          suggest: ["قند خون"],
          warnings: [],
        };
      }

      // پایه‌ی توضیح مشترک
      const base =
        "کتون‌ها وقتی در ادرار ظاهر می‌شوند که بدن به‌جای قند از چربی برای انرژی استفاده کند — " +
        "مثلاً در روزه‌داری، گرسنگی، رژیم کم‌کربوهیدرات، یا استفراغ. ";

      // اگر کتون + قند ادرار → مهم‌تر (احتمال زمینه‌ی دیابتی)
      if (glu) {
        return {
          pattern: "ketonuria_with_glucose",
          urgency: "this_week",
          headline: `در آزمایش ادرار شما کتون (${g === 1 ? "+۱" : g === 2 ? "+۲" : "+۳"}) همراه با قند دیده شده است`,
          must_say:
            base +
            "چون قند ادرار هم مثبت است، این ترکیب در افراد دیابتی می‌تواند مهم باشد و نیاز به بررسی دارد.",
          action: "این هفته با پزشک مطرح کنید، به‌خصوص اگر دیابت دارید.",
          suggest: ["قند خون", "بررسی وضعیت دیابت با پزشک"],
          warnings: [
            "اگر دیابت دارید و علائمی مثل تشنگی شدید، تنفس تند یا تهوع دارید، فوراً به پزشک مراجعه کنید.",
          ],
        };
      }

      if (heavy) {
        // کتون زیاد بدون قند
        return {
          pattern: "ketonuria_heavy",
          urgency: "this_week",
          headline: "در آزمایش ادرار شما کتون قابل‌توجه (+۳) دیده شده است",
          must_say:
            base +
            "مقدار کتون زیاد است. اگر به‌خاطر روزه‌داری یا رژیم باشد معمولاً با غذا خوردن برطرف می‌شود، " +
            "ولی مقدار زیاد بهتر است با پزشک بررسی شود — به‌خصوص اگر دیابت دارید یا حالتان خوب نیست.",
          action: "این هفته با پزشک مطرح کنید. اگر دیابت دارید یا علائمی مثل تهوع و تنفس تند دارید، زودتر مراجعه کنید.",
          suggest: ["قند خون", "تکرار آزمایش در حالت عادی"],
          warnings: [],
        };
      }

      // کتون +1 یا +2 بدون قند → معمولاً خفیف
      return {
        pattern: "ketonuria",
        urgency: "routine",
        headline: `در آزمایش ادرار شما کتون (${g === 1 ? "+۱" : "+۲"}) دیده شده است`,
        must_say:
          base +
          "معمولاً اگر علت آن روزه‌داری یا رژیم باشد، خطرناک نیست.",
        action: "اگر ناشتا نبوده‌اید یا رژیم خاصی ندارید، با پزشک مطرح کنید.",
        suggest: ["تکرار آزمایش در حالت عادی (نه ناشتای طولانی)"],
        warnings: [],
      };
    },
  },

  // ═══════════ کلیه ═══════════
  {
    id: "kidney",
    match: (e) => {
      const cr = e.graded.find((g) => g.test === "CREAT");
      const crHigh = cr?.abnormal && cr.dir === "high";
      if (!crHigh) return false;
      // اگر تصویر خاص‌تر (رابدومیولیز یا گلومرولونفریت) هست، به آن‌ها واگذار کن
      // تا پیام عمومی کلیه تکراری نشود.
      const ck = e.graded.find((g) => g.test === "CK");
      const ckVeryHigh = ck?.abnormal && ck.dir === "high" && ck.value > 1000;
      const bloodUrine = urinePositive(e, /urine\s*blood|ur\s*blood|خون\s*ادرار|hematuria/i);
      const rbcHigh = urineCellState(e, /rbc|گلبول\s*قرمز/i, 0) === "high";   // هر گلبول، یا «Many» (P84)
      const proteinuria = urineGrade(e, /protein|پروتئین/i) >= 1;
      // رابدومیولیز: CK خیلی بالا + خون ادرار
      if (ckVeryHigh && bloodUrine) return false;
      // گلومرولونفریت: هماچوری + پروتئینوری با هم
      // N19/N20/N29 (لایهٔ ۲): این واگذاری فقط وقتی درست است که kidney اورژانس نباشد. «کراتینین 4.4 + خون و پروتئینِ ادرار» اورژانسِ kidney را
      //   به glomerulonephritis_pattern (this_week) می‌داد و has_critical می‌افتاد؛ همان کراتینین تنها اورژانس بود. kidneySevere همان
      //   شرطی است که build برای severe می‌خواند (یک تعریف، نه کپی).
      if ((bloodUrine || (rbcHigh != null && rbcHigh > 3)) && proteinuria && !kidneySevere(e)) return false;
      return true;
    },
    build: (e) => {
      const cr = e.graded.find((g) => g.test === "CREAT");
      const crHigh = cr?.abnormal && cr.dir === "high";
      // P72 (تصمیمِ کاربر ۲۰۲۶-۱۰-۰۳): بیمارِ دیالیزیِ اعلام‌شده برای کراتینینِ «بالا» اورژانس نمی‌گیرد — برایش همیشگی است.
      if (onDialysis(e)) {
        return {
          pattern: "kidney_dialysis",
          urgency: "routine",
          // P144 (بازبینیِ دوم): لحنِ مدل و «تفسیر بر پایهٔ…» فقط بیماریِ به‌کاررفته را می‌گیرند (applied_conditions)؛ بی این فیلد دیالیز به مدل نمی‌رسید.
          applied_conditions: ["dialysis"],
          headline: "کراتینین شما بالاتر از حد معمول است (بیمار دیالیزی)",
          must_say:
            // P145-۴: بازه هم نقل می‌شود — برای همهٔ یافته‌ها یکسان؛ «افرادِ بدونِ بیماریِ کلیه» تا بیمارِ دیالیزی آن را هدفِ خودش نخواند.
            (cr ? `کراتینین شما ${cr.value} است${cr.range ? ` (حد طبیعی برای افرادِ بدونِ بیماریِ کلیه: ${cr.range})` : ""}. ` : "") +
            "چون دیالیز می‌شوید، بالا بودنِ کراتینین و اوره برای شما معمولاً از پیش انتظار می‌رود و معنای آن با افرادِ دیگر یکی نیست. " +
            "کفایتِ دیالیز را تیمِ دیالیزِ شما با آزمایش‌های دوره‌ای بررسی می‌کند.",
          action: "نوبت عادی؛ این برگه را در نوبتِ بعدیِ دیالیز به تیمِ دیالیزِ خود نشان دهید.",
          suggest: [],
          warnings: [],
        };
      }
      const ratio = e.indices.bun_cr;
      const ureaRows = ureaAlongside(e, ["UREA", "UREA_N"]);   // specs/021 (G2): کلیدها در سورسِ همین قاعده (RULE_READS)
      const prerenal = ratio != null && ratio > 20;
      const crG = levelGrade(cr);
      const severe = kidneySevere(e);
      const moderate = crG >= 2;
      const mildCrOnly = crHigh && crG <= 1;
      // P147 (N20): پیش‌تر زیرِ پان‌سیتوپنیِ اورژانس پنهان بود؛ با پان‌سیتوپنیِ «۲۴–۴۸ ساعت» کنارِ گلومرولونفریت می‌آمد و می‌گفت «اگر در
      //   ادرار پروتئین یا خون نباشد بیماری کلیه حساب نمی‌شود… تکرار پس از چند هفته» — در حالی که ادرار هر دو را داشت. وقتی
      //   گلومرولونفریت فعال است، زمان‌بندی مالِ آن است و این یافته فقط عدد را می‌گوید.
      const gnOwns = !severe && isGlomerulonephritis(e);
      // P197 (تصمیمِ کاربر ۲۰۲۶-۱۲-۰۲): eGFRِ زیرِ ۴۵ (G3b و پایین‌تر) کنارِ کراتینینِ کمی بالا «این هفته» است، نه نوبتِ عادی.
      //   عمداً بی گیتِ egfrOk: آن گیت فقط *نقلِ* عدد را در زمینهٔ حاد می‌بندد؛ زمینهٔ حاد فوریت را پایین نمی‌آورد (متامورفیک: افزودنِ اوره).
      const egfrUnder45 = e.indices.egfr != null && e.indices.egfr < 45;
      const urgency = severe ? "emergency" : moderate ? "this_week" : mildCrOnly && !egfrUnder45 ? "routine" : "this_week";
      // P195 (S09): eGFR فقط وقتی نقل می‌شود که کراتینین احتمالاً پایدار است (P114: CKD-EPI با کراتینینِ ناپایدار گمراه‌کننده است، N5):
      //   نه اورژانس، نه بارداری، نه قندِ ≥ ۲۵۰ (DKA/HHS)، نه CKِ > ۱۰۰۰، نه نسبتِ اوره به کراتینینِ کم‌آبی. فوریت دست نمی‌خورد.
      const ck = e.graded.find((g) => g.test === "CK");
      const egfr = e.indices.egfr;
      // P196-R (بازبینی): قندِ دو ساعته هم قندِ بالاست (bloodGlucoseHigh250 فقط ناشتا/تصادفی را می‌خواند)؛ hCGِ مثبتِ همان برگه بی پرچمِ
      //   بارداری هم بارداری است (فقط برای *نگفتنِ* eGFR — هیچ تصمیمِ دیگری از آن ساخته نمی‌شود).
      const glu2h = e.graded.find((g) => g.test === "GLU_2H")?.value ?? 0;
      const hcgU = e.ungraded?.HCG;
      const hcgUNotNeg = hcgU != null && !CENSORED_LT_RE.test(String(hcgU.raw ?? "")) && !valueSaysExplicitNeg(hcgU.raw);
      const hcgPos = e.sex !== "M" && ((hcgUNotNeg && Number(hcgU.value) > HCG_POSITIVE_ABOVE) || e.graded.some((g) => /HCG/.test(g.test) && g.value > HCG_POSITIVE_ABOVE) ||
        Object.entries(e.qual ?? {}).some(([k, v]) => HCG_QUAL_NAME_RE.test(k) && qualVerdict(v).state === "pos"));
      const egfrOk = egfr != null && !e.egfrOnSheet && !severe && !e.pregnant && !hcgPos && !prerenal && !bloodGlucoseHigh250(e) && glu2h < 250 && !(ck?.value > 1000);
      // P196 (تصمیمِ کاربر ۲۰۲۶-۱۲-۰۲): زیرِ ۶۰ فقط وقتی «کم شده» گفته می‌شود که نشانهٔ دیگری از آسیبِ کلیه روی برگه باشد (آلبومین/پروتئینِ
      //   ادرار) یا عدد زیرِ ۴۵ باشد؛ ۴۵–۵۹ بی نشانهٔ دیگر در سالمند/زن ممکن است فقط از عضلهٔ کم باشد ⇒ تأیید با تکرار و سیستاتین C
      //   (KDIGO 2024: PP 1.1.1.2 تکرار برای تأیید، PP 1.1.3.2 یک عدد مزمن‌بودن را ثابت نمی‌کند، Rec 1.2.2.1 eGFRcr-cys وقتی eGFRcr دقیق نیست).
      const acrRow = e.graded.find((g) => g.test === "ACR");
      const marker = (acrRow?.abnormal && acrRow.dir === "high") || !!urineProteinSeen(e);
      const egfrLow = egfrOk && egfr < 60 && (marker || egfr < 45);
      // P204: eGFRِ چاپ‌شدهٔ زیرِ ۶۰ کنارِ «به‌تنهایی بیماریِ کلیه حساب نمی‌شود» نمی‌نشیند.
      const lowShown = egfrLow || !!e.egfrPrinted;
      // P196-R (بازبینی، N4): «اندازه‌گیری نشده» فقط وقتی هیچ ردیفِ آلبومین/پروتئینِ ادرار (graded، ungraded، qual، unmapped) روی برگه نیست.
      //   پروتئینِ نوارِ منفی ⇒ همان گفته می‌شود؛ ردیفِ بی‌حکم (Trace، بی‌واحد، ناخوانده) ⇒ هیچ ادعایی.
      const URINE_PROT_RE = /protein|albumin|پروتئین|آلبومین|ACR|UPCR|MALB/i;
      const protQual = Object.entries(e.qual ?? {}).filter(([k]) => /protein|پروتئین/i.test(k));
      const anyUrineRow = protQual.length || Object.keys(e.ungraded ?? {}).some((k) => URINE_PROT_RE.test(k)) ||
        (e.unmapped ?? []).some((n) => URINE_PROT_RE.test(String(n))) || e.graded.some((g) => g.test === "UPCR");
      const urineState = acrRow ? (acrRow.abnormal ? "" : "آلبومینِ ادرارِ همین برگه طبیعی است")
        : urineProteinSeen(e) ? ""
        : protQual.length && protQual.every(([, v]) => /^(neg(ative)?|nil|منفی|-)$/i.test(String(v).trim())) && !e.graded.some((g) => g.test === "UPCR") ? "پروتئینِ ادرار در نوارِ همین برگه منفی است"
        : anyUrineRow ? ""
        : "آلبومینِ ادرار روی این برگه اندازه‌گیری نشده است";
      const egfrTxt = !egfrOk ? "" : `کارکردِ تخمینیِ کلیه (eGFR؛ از همین کراتینین، سن و جنس حساب شده و روی برگه نیست) حدود ${egfr} است` + (
        egfr >= 90 ? " و در محدودهٔ طبیعی است. "
          // P196-R: ۶۰–۸۹ (G2) بی نشانهٔ دیگر بیماری نیست و در سالمندی شایع است — «پایین‌تر از طبیعی» حکمِ بیش‌ازحد بود.
          : egfr >= 60 ? " (ردهٔ G2، یعنی ۶۰ تا ۸۹)؛ این بازه به‌تنهایی و بی نشانهٔ دیگری از آسیبِ کلیه بیماری حساب نمی‌شود و در سنِ بالاتر شایع است. "
          : egfrLow ? `؛ عددِ زیرِ ۶۰ یعنی کارکردِ کلیه ${egfr >= 45 ? "به‌طورِ متوسط" : egfr >= 30 ? "به‌طورِ متوسط تا شدید" : egfr >= 15 ? "به‌طورِ شدید" : "خیلی شدید"} کم شده است (ردهٔ ${egfr >= 45 ? "G3a" : egfr >= 30 ? "G3b" : egfr >= 15 ? "G4" : "G5"} در طبقه‌بندیِ KDIGO)؛ این عدد تخمینی است. `
          : `؛ این عدد زیرِ ۶۰ است، ولی تخمینی است و به سن و تودهٔ عضلانی حساس است${urineState ? `، و ${urineState}` : ""}. پزشک آن را با تکرارِ آزمایش و در صورت نیاز با سیستاتین C (که کمتر به عضله وابسته است) تأیید می‌کند. `);
      return {
        pattern: prerenal ? "prerenal_pattern" : "kidney_impairment",
        urgency,
        blocks_others: severe,
        headline: mildCrOnly
          ? "کراتینین شما کمی بالاتر از حد طبیعی است"
          : "شاخص کار کلیه بالاتر از حد طبیعی است",
        must_say: (
          `کراتینین شما ${cr.value}${cr.range ? ` (حد طبیعی ${cr.range})` : ""} است و بالاتر از حد طبیعی است. ` + egfrTxt +
          // P145-۱ (تصمیمِ کاربر ۲۰۲۶-۱۱-۱۳، N20): در اورژانس جملهٔ اورژانس بلافاصله پس از عدد می‌آید و جملهٔ «یک آزمایش قطعی نمی‌کند… سه ماه»
          //   نمی‌آید — آن جمله برای کراتینینِ اندکی بالا درست است و کنارِ «اورژانس پزشکی» اطمینانِ متناقض می‌داد.
          (crEmergencyOwns(e) ? `${CR_EMERGENCY_SENTENCE} `
            // P145-۱: اورژانسِ زیرِ ۵ (درجهٔ ۳) پس از حذفِ جملهٔ «قطعی نمی‌کند» فقط عدد داشت؛ یک جملهٔ «چرا جدی است».
            : severe ? "این افزایشِ زیادی است و نشان می‌دهد کارِ کلیه به‌طورِ جدی کاهش یافته است؛ باید همین امروز بررسی شود. " : "") +
          (gnOwns
            ? "در همین برگه ادرار هم خون و هم پروتئین دارد، پس این عدد کنارِ یافتهٔ «التهابِ کلیه» سنجیده می‌شود. "
            : mildCrOnly && urineProteinSeen(e)
            ? `در همین برگه ${urineProteinSeen(e)} در ادرار هم دیده شده است؛ پس این ${lowShown ? "یافته" : "افزایشِ جزئی"} را نباید جداگانه بی‌اهمیت دانست و پزشک این دو را کنارِ هم می‌سنجد. `
            : mildCrOnly && lowShown
            ? "پزشک این را با آزمایشِ ادرار (آلبومین یا پروتئین) و تکرارِ کراتینین می‌سنجد. "
            : mildCrOnly
            ? "این افزایش جزئی است و اگر در آزمایش ادرار نشانه‌ای از آسیبِ کلیه (پروتئین یا خون) نباشد، به‌تنهایی بیماری کلیه حساب نمی‌شود؛ تودهٔ عضلانیِ بیشتر، ورزشِ سنگین، کم‌آبی و مصرفِ زیادِ گوشت هم کراتینین را کمی بالا می‌برند. "
            : "") +
          (severe || gnOwns ? "" : "یک آزمایش به‌تنهایی این را قطعی نمی‌کند — گاهی کم‌آبی یا یک داروی موقت هم این عدد را جابه‌جا می‌کند؛ برای اینکه «مزمن» به‌حساب بیاید باید این تغییر بیش از سه ماه پایدار بماند.") +
          (prerenal ? " نسبت اوره به کراتینین بالاست که به کم‌آبی اشاره دارد." : "") +
          ureaRows).trim(),
        // P145-۵: «فوراً به اورژانس» اولین جمله می‌ماند؛ برای بیمارِ دیالیزیِ ثبت‌نشده جملهٔ شرطیِ ثبت پس از آن (P72 فقط با دیالیزِ ثبت‌شده کار می‌کند).
        action: severe && crEmergencyOwns(e)
          ? `${CR_EMERGENCY_ACTION} ${CR_UNDECLARED_DIALYSIS}`
          : severe
          ? `همین امروز به اورژانس مراجعه کنید و این برگه را همراه ببرید. ${CR_UNDECLARED_DIALYSIS}`
          : gnOwns
          ? "زمان‌بندیِ پیگیری را یافتهٔ «التهابِ کلیه (گلومرولونفریت)» می‌گوید."   // دومین زمان‌بندی نمی‌آید (N20)
          : urgency === "routine"
            ? "نوبت عادی با پزشک و تکرار آزمایش کلیه پس از چند هفته."
            : "این هفته با پزشک وقت بگیرید و بخواهید آزمایشِ کلیه تکرار شود." + (egfrOk && egfr < 30 ? ` ${EGFR_LT30_REFER_FA}` : ""),
        // P145-۳: در اورژانس پیشنهادهای سرپایی (ACR، سونوگرافی، تکرارِ کراتینین، BUN) سیگنالِ متناقض می‌دادند؛ فقط الکترولیت‌ها (پتاسیم).
        suggest: severe ? ["الکترولیت‌ها"] : gnOwns ? ["الکترولیت‌ها"] : ["تکرار کراتینین", "ACR ادرار", "الکترولیت‌ها", ...(crEmergencyOwns(e) ? ["BUN", "سونوگرافی کلیه"] : [])],
        warnings: [
          "داروهای مسکن مثل ایبوپروفن و ناپروکسن را بدون مشورت پزشک مصرف نکنید.",
          // P145-۲: «تغییرِ کمتر از ۱۸٪ نوسان است» کنارِ اورژانس یعنی «شاید خطای دستگاه»؛ فقط بیرون از اورژانس.
          ...(!severe && !gnOwns && repeatDeltaFa("CREAT", "کراتینین") ? [repeatDeltaFa("CREAT", "کراتینین")] : []),
        ],
        safety_warnings: ["داروهای مسکن مثل ایبوپروفن و ناپروکسن را بدون مشورت پزشک مصرف نکنید."],
      };
    },
  },

  // ═══════════ آلبومین ادرار (ACR) — نفروپاتی زودرس ═══════════
  // منبع: فصل کلیهٔ «اصول بیوشیمی بالینی» + KDIGO 2024. ACR زودترین نشانهٔ
  // آسیب کلیه در دیابت/فشارخون است — پیش از تغییر کراتینین/eGFR — و کنترل
  // زودهنگام قند و فشار می‌تواند از پیشرفت به نارسایی جلوگیری کند.
  // P184: PCRِ بالا پیش‌تر هیچ‌جا «بالا» خوانده نمی‌شد (بی‌بازه). فوریت همان albuminuria_pattern (this_week).
  {
    id: "upcr_proteinuria",
    match: (e) => ["P2", "P3"].includes(upcrCategory(e)?.cat),
    build: (e) => {
      const c = upcrCategory(e);
      const severe = c.cat === "P3";
      // بازبینیِ بالینیِ P184: در بارداری پروتئینِ ادرار نشانهٔ پره‌اکلامپسی است — فشارِ خون، همان فوریت و هشدارِ مالکِ آن.
      const preg = e.pregnant === true && !(e.gestWeeks != null && e.gestWeeks < 20);
      return {
        pattern: "upcr_proteinuria",
        urgency: preg ? "soon" : "this_week",
        key_number: c.value,
        headline: "در ادرار شما پروتئین بیش از حد معمول دفع می‌شود",
        must_say: `نسبتِ پروتئین به کراتینینِ ادرارِ شما ${c.value} ${c.unitFa} است، ` +
          (severe ? `که بالای ${c.high} و در ردهٔ «افزایشِ شدید» است. ` : `که بینِ ${c.mid} و ${c.high} و در ردهٔ «افزایشِ متوسط» است (طبیعی زیرِ ${c.mid}). `) +
          (preg
            ? "در بارداری، دفعِ پروتئین در ادرار می‌تواند از نشانه‌های پره‌اکلامپسی باشد؛ باید فشارِ خونِ شما اندازه‌گیری شود و پزشکِ زنان این نتیجه را ببیند."
            : "کلیهٔ سالم پروتئین را در خون نگه می‌دارد؛ دفعِ پروتئین یعنی صافیِ کلیه نشت پیدا کرده است. یک نمونه قطعی نیست و تب، ورزشِ سنگین و عفونتِ ادراری هم آن را موقتاً بالا می‌برند؛ پزشک آن را تکرار و کنارِ کارِ کلیه می‌سنجد."),
        action: preg ? "همین امروز با پزشکِ زنان تماس بگیرید و فشارِ خونتان را اندازه بگیرید." : "این هفته با پزشک مطرح کنید.",
        suggest: ["تکرار آزمایش ادرار"],
        warnings: preg ? [PE_WARNING] : severe ? ["اگر تورمِ ناگهانیِ پاها، پلک‌ها یا شکم دارید، زودتر به پزشک مراجعه کنید."] : [],
        sources: ["KDIGO_CKD"],
        explains: ["UPCR"],
      };
    },
  },
  {
    // P204: عددِ خودِ آزمایشگاه (adapter ⇒ egfrPrinted). P229 ردیفِ ۳۰ (تأییدِ کاربر ۲۰۲۶-۱۲-۰۵): زیرِ ۴۵ ⇒ this_week، هم‌خوان با P197؛ زیرِ ۳۰ ⇒ ارجاعِ کلیه.
    id: "egfr_printed_low",
    match: (e) => !!e.egfrPrinted,
    build: (e) => {
      const { value, below } = e.egfrPrinted;
      const alb = e.graded.some((g) => g.test === "ACR" && g.abnormal && g.dir === "high");
      const lt45 = value <= 45 && (below || value < 45);
      return {
        pattern: "egfr_printed_low",
        urgency: lt45 ? "this_week" : "routine",
        key_number: value,
        headline: "eGFR روی برگه کمتر از ۶۰ است",
        must_say:
          (below ? `eGFR روی برگه کمتر از ${value} است. ` : `eGFR روی برگه ${value} و کمتر از 60 است. `) +
          "eGFR تخمینِ توانِ تصفیهٔ کلیه است. " +
          `اگر این کاهش${alb ? " یا دفعِ آلبومین" : ""} بیش از سه ماه ادامه داشته باشد، بیماریِ مزمنِ کلیه به حساب می‌آید و پزشک مرحلهٔ آن را تعیین می‌کند.`,
        sources: ["KDIGO_CKD"],
        action: lt45
          ? "این هفته با پزشک وقت بگیرید و بخواهید آزمایشِ کلیه تکرار شود." + (value <= 30 && (below || value < 30) ? ` ${EGFR_LT30_REFER_FA}` : "")
          : "در نوبتِ عادی با پزشک مطرح کنید و بخواهید آزمایشِ عملکردِ کلیه (کراتینین و eGFR) تکرار شود.",
        suggest: ["تکرار کراتینین و eGFR", "نسبت آلبومین به کراتینین ادرار (ACR)"],
        warnings: [],
      };
    },
  },
  {
    // P241 (کدهای 7335bc15 و 9c3d5f55): eGFRِ چاپ‌شدهٔ ۶۰ به بالا روی برگهٔ بزرگسالِ غیرباردار و غیردیالیزی، به‌جای هشدارِ «تفسیرنشده»، یادداشتِ طبیعی می‌گیرد.
    id: "egfr_printed_normal",
    match: (e) => !!e.egfrNormal && !e.egfrPrinted,
    build: (e) => {
      const { value, raw, above } = e.egfrNormal;
      const shown = above ? raw : String(value);
      return {
        pattern: "egfr_printed_normal",
        urgency: "routine",
        info: true,
        minor_line: `eGFR چاپ‌شده روی برگه ${shown} است (۶۰ به بالا): کاهشِ توانِ تصفیهٔ کلیه را نشان نمی‌دهد`,
        headline: "eGFR چاپ‌شده روی برگه در محدودهٔ ۶۰ به بالاست",
        must_say: `eGFR چاپ‌شده روی برگه ${shown} است که ۶۰ به بالاست و به‌تنهایی کاهشِ توانِ تصفیهٔ کلیه را نشان نمی‌دهد.`,
        sources: ["KDIGO_CKD"],
        action: "نوبت عادی با پزشک.",
        suggest: [],
        warnings: [],
      };
    },
  },
  {
    id: "albuminuria_pattern",
    match: (e) => {
      const acr = e.graded.find((g) => g.test === "ACR");
      return acr?.abnormal === true;   // A2 یا A3
    },
    build: (e) => {
      const t = val(e);
      const acr = e.graded.find((g) => g.test === "ACR");
      // specs/021 (P133، G1): برگهٔ mg/mmol ⇒ عدد و مرزها با واحدِ خودِ برگه نقل می‌شوند (N5/N12)؛ متنِ mg/g بی‌تغییر است.
      const mm = acr.printed?.unit === "mg/mmol" ? acr.printed.value : null;
      const v = mm ?? acr.value;
      const severe = acr.tag === "A3";   // ≥۳۰۰ mg/g یا > ۳۰ mg/mmol
      // زمینهٔ دیابت (قند/HbA1c بالا) → این آلبومینوری احتمالاً نفروپاتی دیابتی است
      // ⚠️ کلیدِ موتور GLU_RANDOM است؛ پیش‌تر GLU_R نوشته شده بود که هیچ‌وقت وجود
      //    ندارد، پس قندِ تصادفیِ ۳۰۰+ زمینهٔ دیابت شمرده نمی‌شد. GLU_2H هم جا افتاده بود.
      //    آستانه‌ها = معیارهای تشخیصی ADA (Table 9.5، Freeman، «Carbohydrates»).
      const dm = (t.HBA1C != null && t.HBA1C >= 6.5) ||
                 (t.GLU_F != null && t.GLU_F >= 126) ||
                 (t.GLU_2H != null && t.GLU_2H >= 200) ||
                 (t.GLU_RANDOM != null && t.GLU_RANDOM >= 200);
      return {
        pattern: severe ? "albuminuria_A3" : "albuminuria_A2",
        urgency: "this_week",
        ...(v != null ? { key_number: v } : {}),
        headline: "در ادرار شما آلبومین (نوعی پروتئین) دفع می‌شود",
        must_say:
          (mm != null
            ? `نسبت آلبومین به کراتینین ادرار شما ${v} میلی‌گرم بر میلی‌مول است` +
              (severe
                ? "، که در ردهٔ «افزایش شدید» (A3، بالای ۳۰ میلی‌گرم بر میلی‌مول) قرار می‌گیرد. "
                : "، که در ردهٔ «افزایش متوسط» (A2، بین ۳ تا ۳۰ میلی‌گرم بر میلی‌مول) قرار می‌گیرد. ")
            : `نسبت آلبومین به کراتینین ادرار شما ${v} میلی‌گرم بر گرم است` +
              (severe
                ? "، که در ردهٔ «افزایش شدید» (A3، بالای ۳۰۰) قرار می‌گیرد. "
                : "، که در ردهٔ «افزایش متوسط» (A2، بین ۳۰ تا ۳۰۰) قرار می‌گیرد. ")) +
          "کلیهٔ سالم پروتئین را در خون نگه می‌دارد و نمی‌گذارد وارد ادرار شود؛ دفع آلبومین یعنی " +
          "صافیِ کلیه کمی نشت پیدا کرده و این یکی از زودترین نشانه‌های آسیب کلیه است — به‌ویژه در " +
          "دیابت و فشارخون، حتی پیش از آنکه کراتینین تغییر کند. " +
          "نکتهٔ امیدوارکننده این است که اگر همین حالا قند و فشارخون به‌خوبی کنترل شوند، اغلب می‌توان از " +
          "پیشرفتِ آن به نارسایی کلیه جلوگیری کرد. " +
          `یک نمونهٔ منفرد قطعی نیست؛ تب، ورزش سنگین، عفونت ادراری${mayMenstruate(e) ? "، قاعدگی" : ""} و قند خیلی بالا هم می‌توانند ` +
          "آن را موقتاً بالا ببرند، پس باید در ۲ نمونه از ۳ نمونه طی ۳ تا ۶ ماه تأیید شود. " +
          albEgfrFrame(e),
        action:
          "این هفته با پزشک مطرح کنید تا کنترل قند و فشارخون بررسی شود" +
          (dm ? " (به‌ویژه چون قند شما هم بالاست، این می‌تواند نشانهٔ درگیری کلیه در دیابت باشد)" : "") +
          ". دربارهٔ راه‌های محافظت از کلیه (از جمله داروهای فشارخونی که از کلیه هم محافظت می‌کنند) با پزشک مشورت کنید." +
          // بازبینیِ Opus (L2): ارجاعِ ckd_pattern_diagnostic هنگام ادغام افتاده بود (M155).
          " در صورت نیاز از پزشک بخواهید شما را به متخصص کلیه ارجاع دهد.",
        suggest: [
          "تکرار ACR ادرار (۲ از ۳ نمونه طی ۳–۶ ماه)",
          "کراتینین",
          "فشارخون",
          ...(dm ? [] : ["قند خون و HbA1c"]),
        ],
        warnings: [],
      };
    },
  },

  // ═══════════ رابدومیولیز → آسیب کلیه (کیس George) ═══════════
  // CK خیلی بالا + خون ادرار (میوگلوبینوری). خطر نارسایی حاد کلیه.
  {
    id: "rhabdomyolysis_pattern",
    match: (e) => {
      const ck = e.graded.find((g) => g.test === "CK");
      const ckVeryHigh = ck?.abnormal && ck.dir === "high" && ck.value > 1000;
      const bloodUrine = urinePositive(e, /urine\s*blood|ur\s*blood|خون\s*ادرار|hematuria/i);
      return ckVeryHigh && bloodUrine;
    },
    build: (e) => {
      const ck = e.graded.find((g) => g.test === "CK");
      const cr = e.graded.find((g) => g.test === "CREAT");
      const k = e.graded.find((g) => g.test === "K");
      const ca = e.graded.find((g) => g.test === "CA");
      const crHigh = cr?.abnormal && cr.dir === "high";
      // ⚠️ باگ واقعی: شرطِ «!crHigh» سه حالتِ کاملاً متفاوت را یکی می‌کرد —
      //    کراتینینِ طبیعی، کراتینینِ پایین، و «اصلاً کراتینین نداده». روی برگهٔ
      //    فقط-هماتولوژی (بدون کراتینین) به بیمار گفته می‌شد «شاخص کلیه هنوز
      //    طبیعی است»؛ یعنی موتور نتیجه‌ای را از خودش می‌ساخت — آن هم داخل
      //    یافته‌ای اورژانسی با blocks_others که تنها متنِ دیدهٔ بیمار است.
      const crMeasured = cr != null;
      const caLow = ca?.abnormal && ca.dir === "low";
      // پتاسیمِ بالا فقط از آستانهٔ بحرانی (۶.۰، همان آستانهٔ potassium_critical)
      //   «فوری‌ترین بخش» است؛ ۵.۱ با ۷.۵ یک جمله نمی‌گیرد.
      const kHigh = k?.abnormal && k.dir === "high";
      const kCritical = kHigh && k.value >= 6;
      // CK بالای ~۵۰۰۰ آستانه‌ای است که خطرِ آسیبِ حادِ کلیه از آن به بعد
      //   به‌طور مشخص بالا می‌رود (تعریفِ رابدومیولیز خودش ≈ ۵ برابرِ حدِ بالا).
      const ckExtreme = ck?.value != null && ck.value > 5000;
      const ureaRows = ureaAlongside(e, ["UREA", "UREA_N"]);   // specs/021 (G2): کلیدها در سورسِ همین قاعده (RULE_READS)
      return {
        pattern: "rhabdomyolysis_pattern",
        urgency: "emergency",
        blocks_others: true,
        headline: "این نتایج می‌توانند نشانه‌ی یک وضعیت جدی عضلانی-کلیوی باشند",
        must_say:
          `آنزیم عضلانی CK شما ${ck.value} است (حد طبیعی ${ck.range}) و در آزمایش ادرار هم «خون» گزارش شده. ` +
          "این ترکیب می‌تواند نشانهٔ تخریب بافت عضلانی (رابدومیولیز) باشد: وقتی سلول‌های عضله آسیب می‌بینند، محتویاتشان — از جمله رنگ‌دانه‌ای به نام میوگلوبین و مقدار زیادی پتاسیم — وارد خون می‌شود؛ میوگلوبین در کلیه رسوب می‌کند و می‌تواند ظرف چند ساعت تا چند روز به آسیب حاد کلیه منجر شود. " +
          (ckExtreme ? "مقدار CK شما در محدوده‌ای است که خطر درگیری کلیه در آن به‌طور مشخص بیشتر است. " : "") +
          (kHigh
            ? `پتاسیم شما هم ${k.value} است (حد طبیعی ${k.range})` +
              (kCritical
                ? " — این فوری‌ترین بخشِ ماجراست، چون پتاسیمِ آزادشده از عضله می‌تواند ضربان قلب را بی‌نظم کند. "
                : "؛ پتاسیمِ آزادشده از عضله می‌تواند بالاتر هم برود، پس باید تحت نظر تکرار شود. ")
            : "") +
          // ⚠️ eGFR عمداً اینجا نمی‌آید: CKD-EPI کراتینینِ پایدار را فرض می‌کند و
          //    رابدومیولیز نمونهٔ کتابیِ حالتِ ناپایدار است (کراتینین از خودِ عضلهٔ
          //    آسیب‌دیده هم آزاد می‌شود). عددِ مزمن روی آسیبِ حاد گمراه‌کننده است.
          (crHigh
            ? `کراتینین شما ${cr.value} است (حد طبیعی ${cr.range})، یعنی احتمالاً کلیه‌ها هم درگیر شده‌اند.${ureaRows} `
            : crMeasured
            ? "کراتینینِ این نوبتِ شما هنوز خارج از محدوده نیست، اما این خطر را منتفی نمی‌کند — آسیب کلیه در این وضعیت اغلب با تأخیر و در آزمایش‌های بعدی خود را نشان می‌دهد. "
            : "در این برگه کراتینین (شاخص کار کلیه) اندازه‌گیری نشده؛ با توجه به CK بالا، بررسی آن جزو کارهای فوری است. ") +
          (caLow
            ? `کلسیم شما هم پایین است، که در این وضعیت شایع و قابل‌انتظار است، چون کلسیم وارد عضلهٔ آسیب‌دیده می‌شود؛ معمولاً خودبه‌خود برمی‌گردد و نیازی به مکملِ خودسرانه ندارد. `
            : "") +
          "نکته‌ای که برای پزشک مهم است: در رابدومیولیز نوار ادرار اغلب «خون» را مثبت نشان می‌دهد در حالی‌که در بررسی میکروسکوپی گلبول قرمزی دیده نمی‌شود — چون نوار، میوگلوبین را از هموگلوبین تشخیص نمی‌دهد. پس این «خون در ادرار» لزوماً به‌معنای خونریزی نیست. " +
          "ضمناً CK معمولاً ۲۴ تا ۷۲ ساعت پس از آسیب به اوج می‌رسد، بنابراین یک بار اندازه‌گیری تصویر کامل را نشان نمی‌دهد و باید همراه پتاسیم و کراتینین تکرار شود. " +
          "این وضعیت نیاز به رسیدگی فوری دارد.",
        action:
          "همین حالا به اورژانس مراجعه کنید؛ ترجیحاً خودتان رانندگی نکنید. درمان اصلی، شروعِ زودهنگامِ سرم وریدی است و هرچه زودتر آغاز شود احتمال آسیب کلیه کمتر می‌شود. " +
          "اگر ادرار تیره (رنگ چای)، درد یا ضعف شدید عضلانی، یا کاهش حجم ادرار دارید معطل نکنید. " +
          "حتماً بگویید در روزهای اخیر چه چیزی می‌تواند به عضله فشار آورده باشد: ورزش خیلی سنگین، بی‌حرکتیِ طولانی یا زمین‌خوردن و ماندن روی زمین، تشنج، ضربه، یا گرمازدگی.",
        // ⚠️ اینجا منظور «پایشِ سریالی» است نه درخواستِ تستِ نداشته. پس با قالبِ
        //    «تکرارِ …» نوشته می‌شود؛ نامِ خالیِ «پتاسیم» به بیمارِ پتاسیم‌داده‌شده
        //    می‌گفت آن را درخواست کن (همان باگِ «درخواست آزمایش فریتین»).
        suggest: ["تکرار CK", "تکرار پتاسیم و کراتینین", "میوگلوبین ادرار", "نوار قلب (ECG)"],
        warnings: [
          // گزگزِ اطرافِ دهان نشانهٔ کلاسیکِ کلسیمِ پایین است نه پتاسیمِ بالا؛
          //   نسبت‌دادنش به پتاسیم غلط بود (هر دو اینجا محتمل‌اند، پس هر دو گفته می‌شوند).
          "اگر تپش قلب، ضربان نامنظم یا ضعف شدید پیدا کردید، فوراً به کادر درمان بگویید — می‌تواند مربوط به پتاسیم بالا باشد. گزگزِ اطراف دهان و انگشتان یا گرفتگیِ عضلات هم باید گفته شود؛ این یکی معمولاً به کلسیمِ پایین مربوط است.",
          "اگر داروی کاهندهٔ چربی از خانوادهٔ استاتین مصرف می‌کنید، حتماً به پزشک بگویید؛ استاتین‌ها از علل شناخته‌شدهٔ آسیب عضلانی‌اند و ممکن است لازم باشد موقتاً قطع شود. داروهای دیگر و مکمل‌های ورزشی‌تان را هم نام ببرید.",
          "تا رسیدن به پزشک، از داروهای مسکّنِ ضدالتهاب (مثل ایبوپروفن و دیکلوفناک) استفاده نکنید — این داروها در این شرایط به کلیه فشار بیشتری می‌آورند.",
        ],
        key_number: ck.value,
      };
    },
  },

  // ═══════════ سندرم نفروتیک ═══════════
  // پروتئینوری شدید (+3/+4) + آلبومین خون پایین (± چربی بالا).
  {
    id: "nephrotic_pattern",
    match: (e) => isNephrotic(e),
    build: (e) => {
      const chol = e.graded.find((g) => g.test === "CHOL");
      const cholHigh = chol?.abnormal && chol.dir === "high";
      // P147-۷ (N52): وقتی سیروز دیگر آلبومینِ نفروتیک را نمی‌شمارد، این یافته تنها مالکِ آلبومین است و باید عددش را بگوید.
      const alb = e.graded.find((g) => g.test === "ALB");
      return {
        pattern: "nephrotic_pattern",
        urgency: "this_week",
        headline: "الگوی آزمایش‌های شما به یک مشکل کلیوی به نام سندرم نفروتیک اشاره دارد",
        must_say:
          "مقدار زیادی پروتئین از ادرار دفع می‌شود و در نتیجه پروتئین خون (آلبومین) پایین آمده است" +
          (alb ? ` — آلبومین ${alb.value}${alb.range ? ` (حد طبیعی ${alb.range})` : ""}` : "") + ". " +
          (cholHigh ? "بالا بودن چربی خون هم اغلب همراه این وضعیت دیده می‌شود. " : "") +
          "این الگو باید حتماً توسط پزشک بررسی شود.",
        action: "این هفته با پزشک مطرح کنید. اگر ورم پا، صورت یا دور چشم دارید، حتماً بگویید.",
        suggest: ["نسبت پروتئین به کراتینین ادرار", "آلبومین خون", "عملکرد کلیه", "بررسی توسط پزشک"],
        warnings: [],
      };
    },
  },

  // ═══════════ الگوی گلومرولونفریت (کیس Geraldine) ═══════════
  // هماچوری + پروتئینوری + (کراتینین بالا یا کم‌خونی) با هم.
  // P149 (N52/N59): با فعال شدنِ این یافته kidney و urine_cast_rbc کنار می‌روند؛ پس عددِ کراتینین و مقدارهای ادرار باید همین‌جا گفته شوند.
  {
    id: "glomerulonephritis_pattern",
    match: (e) => isGlomerulonephritis(e),
    build: (e) => {
      const cr = e.graded.find((g) => g.test === "CREAT");
      const crHigh = cr?.abnormal && cr.dir === "high";
      // سیلندرِ گلبولِ قرمز روی همین برگه (specs/005، V13–V15): این قاعده مالکِ زمان‌بندی است، پس جملهٔ
      // سیلندر اینجا می‌نشیند و urine_cast_rbc کنار می‌رود — یک یافته، یک دستور. فوریت/سرخط/اقدام دست نمی‌خورند.
      const cast = castAxis(e);
      const rbcCast = cast.label === "rbc_cast";
      const ureaRows = ureaAlongside(e, ["UREA", "UREA_N"]);   // specs/021 (G2): کلیدها در سورسِ همین قاعده (RULE_READS)
      // P147-۳ (تصمیمِ کاربر ۲۰۲۶-۱۱-۱۴؛ Merck Professional، RPGN، خوانده‌شده ۲۰۲۶-۱۱-۱۴: «RBC casts are usually present»،
      //   «progression to kidney failure within weeks to months»، «Initiate treatment early»): با سیلندرِ گلبولِ قرمز و کراتینینِ بالا
      //   ۲۴–۴۸ ساعت. یک عددِ کراتینین حاد بودن را نشان نمی‌دهد؛ زمان‌بندی تصمیمِ کاربر است، نه عددِ منبع.
      const soon = rbcCast && crHigh;
      const crFa = crHigh ? `کراتینین ${cr.value}${cr.range ? ` (حد طبیعی ${cr.range})` : ""}` : null;
      const uFa = gnUrineFa(e);
      return {
        pattern: "glomerulonephritis_pattern",
        urgency: soon ? "soon" : "this_week",
        keep_under_blocker: true,   // P147-۲: علتِ احتمالیِ یافتهٔ فوری‌تر، زیرِ آن کامل می‌ماند
        // N18 (لایهٔ ۲): زیرِ اورژانسِ kidney (Cr ≥ ۴) این یافته کاملاً پنهان می‌شد و بیمار هیچ‌جا نمی‌شنید که ادرارش خون و پروتئین دارد.
        always_show: true,
        brief: `همچنین در ادرارِ شما هم خون و هم پروتئین دیده می‌شود${uFa ? ` (${uFa})` : ""}؛ این ترکیب کنارِ ${crFa ? `${crFa} ` : "بالا بودنِ کراتینین "}می‌تواند به التهابِ کلیه (گلومرولونفریت) اشاره کند و پزشک باید آن‌ها را با هم ببیند.` + ureaRows,
        headline: "ترکیب نتایج ادرار و خون شما به یک التهاب کلیه اشاره دارد",
        must_say:
          "هم خون و هم پروتئین در ادرار دیده می‌شود" + (uFa ? ` (${uFa})` : "") +
          (crHigh ? ` و شاخص کار کلیه هم بالاست — ${crFa}` : "") +
          ". این ترکیب می‌تواند نشانه‌ی نوعی التهاب در کلیه (گلومرولونفریت) باشد که باید حتماً و به‌زودی بررسی شود." +
          ureaRows +
          (rbcCast
            ? " در همین برگه «سیلندرِ گلبولِ قرمز» هم گزارش شده — قالب‌هایی که فقط درونِ لوله‌های خودِ کلیه شکل می‌گیرند — و این از منشأِ کلیویِ خون پشتیبانی می‌کند." +
              othersSentence(e)   // B4: سیلندرهای دیگر گم نمی‌شوند
            : "") +
          urineLookBloodSentence(e),
        sources: ["KDIGO_CKD"],
        action: soon
          ? "ظرف ۲۴ تا ۴۸ ساعتِ آینده با پزشک مراجعه کنید و این برگه را همراه ببرید. اگر ادرارتان کم شده، ورمِ تازه دارید یا تنگیِ نفس دارید، همان روز به اورژانس بروید."
          : lupusAction(e)   // P211 (برگهٔ S26): متخصص‌ها در دستورِ اول نام برده می‌شوند.
            ?? "این هفته با پزشک مطرح کنید. این برگه را همراه ببرید. اگر ورم، کاهش ادرار یا فشار خون بالا دارید، زودتر مراجعه کنید.",
        // بررسیِ سیلندر روی این برگه انجام شده (هر ردیفِ سیلندری، حتی منفی) ⇒ درخواستِ دوباره‌اش همان
        // کلاسِ N8 است: «آزمایشی که روی برگه هست».
        suggest: ["بررسی توسط پزشک (احتمالاً نفرولوژی)", "عملکرد کلیه", ...(crHigh ? ["الکترولیت‌ها"] : []),   // P149: پیش‌تر از kidney
          ...(cast.read.length ? [] : ["آزمایش کامل ادرار با بررسی کست"])],
        warnings: [],
      };
    },
  }];
RULES_NEPHROLOGY.push(...RULES_NEPHROLOGY_B);   // P146: آرایه برای بیرون‌کشیدنِ hematuriaBuild دو تکه شد؛ ترتیبِ قاعده‌ها همان است

//═══ merged from patterns_nephrology_new.js (2026-09-29): appended verbatim, nothing edited or deduplicated. ═══
// No rule id existed in both files. Array order in patterns.js is unchanged: RULES_NEPHROLOGY then its _NEW array.

/** نسبتِ BUN/Cr که بالاتر از آن (همراه Hbِ پایین) پرچمِ «soon» می‌خورد. P59، ۲۰۲۶-۰۹-۳۰؛ منبع: BUNCR_UGIB_META. */
const UGIB_RATIO_CUT = 30;
const UREA_WEEK_MGDL = 150;   // P77-۴: بی‌منبع، تصمیمِ طراحیِ بازبین (پلهٔ زیرِ پنیکِ ۲۰۰)

export const RULES_NEPHROLOGY_NEW = [
  // ── کلیه (CKD) ──
  // ⚠️ این قاعده دو نقص داشت که هر دو از یک ریشه می‌آمدند: `val(e).EGFR` را
  //    می‌خواند، در حالی که eGFR هیچ‌وقت تستِ درجه‌بندی‌شده نیست و در
  //    `e.indices.egfr` زندگی می‌کند. پس شاخهٔ eGFR مرده بود، قاعده فقط با
  //    ACR شلیک می‌کرد، و متن می‌گفت «مقدار eGFR شما طبیعی» — یعنی دربارهٔ
  //    تستی که روی برگه نیست ادعای «طبیعی» می‌کرد. کلاسِ N4، اندازه‌گیری‌شده:
  //      ACR 45 (بدون کراتینین) → «مقدار eGFR شما طبیعی …»، indices.egfr = undefined
  //
  // ⚠️ چرا تریگر فقط ACR ماند و eGFR به «زمینه» تنزل کرد: زنده‌کردنِ شرطِ
  //    `egfr < 60` یافتهٔ تکراری می‌ساخت، چون `kidney` در patterns_nephrology.js
  //    مالکِ هر eGFR زیرِ ۶۰ است و متنش (مرحله‌بندیِ KDIGO، RCV، BUN/Cr) به‌مراتب
  //    کامل‌تر است. سهمِ یکتای این قاعده، قابِ ترکیبیِ ACR + eGFR است.
  {
    id: "ckd_pattern_diagnostic",
    // P107 (L19): وقتی albuminuria_pattern فعال است (همیشه برای ACRِ غیرطبیعی) کنار می‌رود — قاعدهٔ زنده پرسیده می‌شود.
    match: (e) => {
      const uacr = val(e).ACR;
      return uacr != null && uacr >= 30 && !RULES_NEPHROLOGY.find((x) => x.id === "albuminuria_pattern")?.match(e);
    },
    build: (e) => {
      const uacr = val(e).ACR;
      return {
        pattern: "ckd_pattern_diagnostic",
        urgency: "routine",
        headline: "نشانه‌ای از آسیب کلیه در آزمایش ادرار دیده می‌شود",
        must_say:
          `نسبت آلبومین به کراتینین ادرار (ACR) شما ${uacr} است و بالاتر از حد طبیعی؛ ` +
          "یعنی مقدارِ پروتئینی که از صافی‌های کلیه به ادرار نشت می‌کند بیش از حدِ معمول است. " +
          "اگر این وضعیت بیش از سه ماه ادامه داشته باشد، به آن آسیبِ مزمنِ کلیه گفته می‌شود — " +
          "یک نمونهٔ تنها این را قطعی نمی‌کند، و به همین دلیل تکرارِ آزمایش بخشی از خودِ تشخیص است.",
        action: "با پزشک مطرح کنید تا فشار خون و قند شما بررسی شود و در صورت نیاز به متخصص کلیه ارجاع بگیرید.",
        suggest: ["تکرار ACR پس از سه ماه", "بررسی فشار خون", "قند خون ناشتا"],
        warnings: [],
        key_number: uacr,
      };
    }
  },

  // ── اورژانس‌های کلیوی (Creatinine / Urea) ──
  {
    id: "creatinine_emergency",
    // P107 (L19): وقتی kidney خودش اورژانس است، این یافته کنار می‌رود و جمله و دستورش در kidney می‌آید (crEmergencyOwns).
    match: (e) => crEmergencyOwns(e) && !kidneyFiresSevere(e),
    build: (e) => {
      const cr = val(e).CREAT;
      return {
        pattern: "creatinine_emergency",
        urgency: "emergency",
        headline: "کراتینین بسیار بالا (خطر نارسایی حاد کلیه)",
        must_say: `کراتینین خون شما ${cr} است. ${CR_EMERGENCY_SENTENCE}`,
        action: CR_EMERGENCY_ACTION,
        suggest: ["الکترولیت‌ها", "BUN", "سونوگرافی کلیه"],
        key_number: cr
      };
    }
  },
  {
    id: "urea_bun_emergency",
    // P85: آستانه روی «معادلِ اوره» (bunToUrea، ضریبِ ۲٫۱۴ِ موتور). قبلاً BUN ≥ ۱۰۰ (= اورهٔ ۲۱۴) بود، پس BUN ۹۵ (= اورهٔ ۲۰۳)
    //   «این هفته» می‌گرفت و همان خون با ردیفِ «Urea 203» اورژانس — نامِ ردیف فوریت را عوض می‌کرد (MM4). کف، نه سقف (N3).
    match: (e) => {
      const urea = val(e).UREA;
      const bun = val(e).UREA_N;
      return ((urea != null && urea >= 200) || (bun != null && bunToUrea(bun) >= 200)) && !onDialysis(e);   // P72
    },
    build: (e) => {
      const urea = val(e).UREA;
      const bun = val(e).UREA_N;
      // عددی را نقل کن که اورژانس را ساخت (نه اولی که روی برگه هست).
      const num = urea != null && urea >= 200 ? urea : bun;
      return {
        pattern: "urea_bun_emergency",
        urgency: "emergency",
        headline: "اوره/BUN بسیار بالا (خطر مسمومیت اورمیک)",
        must_say: `مقدار سموم کلیوی (اوره/BUN) خون شما بسیار بالاست (${num}). این سطح از اوره می‌تواند منجر به آسیب‌های مغزی (انسفالوپاتی)، اختلالات قلبی و خونریزی شود.`,
        action: "سریعاً جهت بررسی نیاز به مداخلات اورژانسی (مانند دیالیز) به اورژانس مراجعه کنید.",
        suggest: ["کراتینین", "الکترولیت‌ها", "ABG"],
        key_number: num
      };
    }
  },

  // ── job 40b8a901 (F4): اورهٔ بالا با کراتینینِ طبیعی ──
  // `kidney` فقط با کراتینینِ بالا یا eGFR < ۶۰ فعال می‌شود و urea_bun_emergency از ۲۰۰؛ پس اوره ۶۰ کنارِ کراتینین ۰.۸۵ هیچ
  // صاحبی نداشت و BUN/Cr (۳۳) و eGFR در هیچ متنی مصرف نمی‌شدند. این قاعده همان خلأ را می‌بندد و *تشخیص نمی‌دهد*:
  // سه‌حالته روی نسبتِ BUN/Cr (بالای ۲۰ — همان آستانهٔ prerenal در kidney / کمتر / کراتینین غایب)، بی‌هیچ عددِ تازه.
  // فوریتِ routine و فهرستِ علل متنی‌اند و در P59 در انتظار تأییدِ بازبین‌اند.
  {
    id: "isolated_urea_elevation",
    match: (e) => {
      const u = e.graded.find((g) => (g.test === "UREA" || g.test === "UREA_N") && g.abnormal && g.dir === "high");
      if (!u) return false;
      const cr = e.graded.find((g) => g.test === "CREAT");
      // صاحبانِ دیگر: کراتینینِ بالا ⇒ kidney؛ اورهٔ بسیار بالا ⇒ urea_bun_emergency (می‌پرسیم فعال می‌شود، نه آستانه).
      // P195: شرطِ «eGFR < ۶۰» حذف شد — kidney فقط با کراتینینِ بالا فعال می‌شود؛ با برگشتِ eGFR، اورهٔ بالای سالمندِ کراتینین‌طبیعی یتیم می‌شد.
      if (cr?.abnormal && cr.dir === "high") return false;
      return !RULES_NEPHROLOGY_NEW.find((r) => r.id === "urea_bun_emergency").match(e);
    },
    build: (e) => {
      // 🔴 بازبینیِ متامورفیک ۲۰۲۶-۱۰-۰۵: (۱) پلهٔ this_week فقط روی UREA بود، پس «BUN 80» (≈ اورهٔ ۱۷۱) «نوبتِ عادی» می‌گرفت و
      //    «Urea 180» «این هفته»؛ (۲) با هر دو روی برگه، BUN برنده می‌شد و اورهٔ ۱۸۰ از متن می‌افتاد. حالا فوریت روی معادلِ اوره
      //    (bunToUrea در refs.js، همان ضریبِ ۲٫۱۴ِ موتور) و هر دو ردیفِ بالا نام برده می‌شوند. آستانهٔ تازه‌ای نیست (همان UREA_WEEK_MGDL).
      const highs = e.graded.filter((g) => (g.test === "UREA" || g.test === "UREA_N") && g.abnormal && g.dir === "high");
      const ureaEq = (g) => (g.test === "UREA_N" ? bunToUrea(g.value) : g.value);
      const u = highs.reduce((a, b) => (ureaEq(b) > ureaEq(a) ? b : a));
      const other = highs.find((g) => g !== u);
      const weekStep = ureaEq(u) >= UREA_WEEK_MGDL;
      const cr = e.graded.find((g) => g.test === "CREAT");
      const ratio = e.indices.bun_cr;
      const name = u.test === "UREA_N" ? "BUN" : "اوره";
      const otherFa = other ? ` ${other.test === "UREA_N" ? "BUN" : "اوره"} هم ${other.value} (حد طبیعی ${other.range}) و بالاست.` : "";
      const crFa = cr ? (cr.abnormal ? null : `کراتینین ${cr.value} طبیعی است`) : null;
      const ratioFa = cr == null
        ? "کراتینین روی این برگه نیست، پس از روی این برگه نمی‌شود گفت کلیه‌ها سالم‌اند یا نه؛ کراتینین باید اضافه شود."
        : ratio == null ? ""
        : ratio > 20
          ? `نسبت اوره به کراتینین (BUN/Cr) ${ratio} است و بالاتر از ۲۰ است؛ این نسبت به‌تنهایی علتِ بالا بودنِ اوره را مشخص نمی‌کند. کم‌آبی، مصرفِ زیادِ پروتئین، خونریزی در دستگاه گوارش و بعضی داروها (مثل کورتیکواستروئیدها) همه می‌توانند آن را بالا ببرند.`
          : `نسبت اوره به کراتینین (BUN/Cr) ${ratio} است و در محدودهٔ عادی است.`;
      // P59 پرسش ۴ (بازبین): اوره ↑ + BUN/Cr بالا + کم‌خونی ⇒ خونریزیِ گوارشیِ فوقانی محتمل‌تر است ⇒ «soon» و در صدرِ علل.
      // 🔴 تصمیمِ بازبین ۲۰۲۶-۰۹-۳۰: آستانهٔ این پرچم از ۲۰ به ۳۰ رفت (نسبتِ بالای ۲۰ در کم‌آبی و رژیمِ پرپروتئین هم شایع است).
      //    ۳۰ = برشی که متاآنالیزِ ۲۰۲۶ کمّی کرده (BUNCR_UGIB_META: ویژگی ۸۹٫۳٪، حساسیت ۳۸٫۸٪). آستانهٔ ۲۰ برای جملهٔ ratioFa
      //    (همان آستانهٔ prerenalِ kidney) دست نخورد. تصمیم بین ۳۰ و ۳۵ مبهم بود؛ ۳۰ برگزیده شد و فقط این ثابت را عوض می‌کند.
      const hb = e.graded.find((g) => g.test === "HGB");
      const giFlag = !!(hb?.abnormal && hb.dir === "low" && ratio != null && ratio > UGIB_RATIO_CUT);
      const giSentence = `هموگلوبین ${hb?.value} هم پایین است و نسبتِ اوره به کراتینین (BUN/Cr) ${ratio} است؛ این ترکیب می‌تواند نشانهٔ خونریزی در دستگاه گوارش باشد، به‌ویژه اگر مدفوعِ تیره یا سیاه یا سوزشِ معده دارید. کم‌آبی و مصرفِ زیادِ پروتئین هم می‌توانند اوره را بالا ببرند، ولی با کم‌خونی این علت را نباید نادیده گرفت.`;
      return {
        pattern: "isolated_urea_elevation",
        // منبع فقط روی شاخه‌ای که همان آستانه را به کار می‌برد؛ حمایت از «soon» یا ۲۴ تا ۴۸ ساعت نیست (scopeِ منبع می‌گوید).
        ...(giFlag ? { sources: ["BUNCR_UGIB_META"] } : {}),
        // P77-۴ (تصمیمِ بازبین ۲۰۲۶-۱۰-۰۴): مرزِ اورژانس ۲۰۰ می‌ماند (panic، APSA) ولی زیرِ آن همه routine نباشد؛ پلهٔ this_week از ۱۵۰ mg/dL.
        //    ⚠️ ۱۵۰ بی‌منبع است — تصمیمِ طراحیِ بازبین، نه عددِ منتشرشده. فقط برای UREA (mg/dL)، نه UREA_N.
        urgency: giFlag ? "soon" : (weekStep ? "this_week" : "routine"),
        always_show: true,
        brief:
          `${name} شما ${u.value} (حد طبیعی ${u.range}) بالاتر از حد است` +
          (crFa ? ` ولی ${crFa}` : "") + ". " +
          (otherFa ? otherFa.trim() + " " : "") +
          (ratio != null && ratio > 20 ? `نسبت اوره به کراتینین ${ratio} است و به‌تنهایی علتِ اوره را مشخص نمی‌کند. ` : "") +
          "این را در همان مراجعه با پزشک مطرح کنید.",
        headline: `${name} خون شما بالاتر از حد طبیعی است`,
        must_say:
          `${name} شما ${u.value} است و از حد طبیعی (${u.range}) بالاتر است` + (crFa ? `، ولی ${crFa}. ` : ". ") +
          (otherFa ? otherFa.trim() + " " : "") +
          (giFlag ? giSentence : ratioFa) +
          // N4: این جمله فقط وقتی کراتینین سنجیده و طبیعی است — بی‌کراتینین، ratioFa همین را درست می‌گوید.
          (crFa ? " اورهٔ بالا با کراتینینِ طبیعی به‌تنهایی به معنای بیماریِ کلیه نیست؛ پزشک آن را کنار بقیهٔ برگه و علائم می‌سنجد." : ""),
        action: giFlag
          ? "در اسرع وقت، حداکثر ظرفِ ۲۴ تا ۴۸ ساعتِ آینده، به پزشک مراجعه کنید و بگویید چه داروهایی مصرف می‌کنید."
          : weekStep
            ? "این هفته با پزشک مراجعه کنید و بگویید چه داروهایی مصرف می‌کنید."
            : "نتیجه را در نوبتِ عادی با پزشک مطرح کنید و بگویید چه داروهایی مصرف می‌کنید.",
        suggest: ["تکرار اوره و کراتینین"],
        warnings: [],
      };
    },
  },

  // ── الکترولیت‌ها (هیپوناترمی) ──
  // ⚠️ قاعدهٔ `severe_hyponatremia` اینجا حذف شد و عمداً جایگزین نشده.
  //    اندازه‌گیری‌شده: Na 118 هم آن را و هم `sodium_critical` را فعال می‌کرد —
  //    دو یافتهٔ emergency با متنِ تقریباً یکسان برای یک عدد. آن قاعده روی
  //    آستانهٔ برهنهٔ `< 120` می‌ایستاد، در حالی که `sodium_critical` همان باند
  //    را با `<= 120` می‌گیرد و متنش نکتهٔ تصحیحِ قند (هایپرگلیسمی) و هشدارِ
  //    سرعتِ اصلاح را هم دارد. تنها محتوای یکتایش، پیشنهادِ «اسمولالیتهٔ سرم»
  //    بود که به شاخهٔ سدیمِ پایینِ همان قاعده منتقل شد.

  // ── ادرار (میکروهماتوری) ──
  // ⚠️ این قاعده هم روی کلیدی می‌نشست که وجود ندارد (`val(e).U_RBC`)؛ شمارشِ
  //    سلولیِ ادرار در `e.qual` است و با `urineCellCount` خوانده می‌شود. پس
  //    هرگز فعال نمی‌شد و جملهٔ AUA هیچ‌وقت به بیمار نمی‌رسید.
  //
  // ⚠️ زنده‌کردنِ خامش با `>= 3` بدتر از مرده‌بودنش بود: `hematuria_pattern`
  //    (patterns_nephrology.js) روی `blood || rbc > 3` و با فوریتِ this_week
  //    مالکِ همان محدوده است، پس هر مقدارِ ۴ به بالا دو یافته می‌گرفت که
  //    دومی فوریتِ *پایین‌تر* داشت. اینجا با همان اصطلاحِ واگذاریِ خودِ فایل
  //    حل شده: این قاعده فقط باندی را می‌گیرد که آن یکی از دست می‌دهد —
  //    یعنی دقیقاً ۳ عدد در HPF، که تعریفِ AUA آن را مثبت می‌داند.
  {
    id: "persistent_microhematuria",
    match: (e) => {
      const urbc = urineCellCount(e, /rbc|گلبول\s*قرمز/i);
      if (urbc == null || urbc < 3) return false;
      const blood = urinePositive(e, /urine\s*blood|ur\s*blood|خون\s*ادرار|hematuria/i);
      if (blood || urbc > 3) return false;   // واگذاری به hematuria_pattern
      return true;
    },
    build: (e) => {
      const urbc = urineCellCount(e, /rbc|گلبول\s*قرمز/i);
      const rbcEntry = Object.entries(e.qual ?? {}).find(([k]) => /rbc|گلبول\s*قرمز/i.test(k) && !/stool|feces|مدفوع|semen|منی|cast|سیلندر/i.test(k));
      const rawRbc = String(rbcEntry?.[1] ?? "").trim();
      // P246: بازهٔ مرزیِ ۱–۳ یا ۰–۳ (کران پایین زیرِ ۳) با نوارِ خونِ منفی، قطعیِ «۳ عدد» نیست و به‌تنهایی ارجاع اورولوژی/سونوگرافی نمی‌خواهد.
      const borderlineRange = /^\s*[012۰۱۲]\s*[-–—]\s*3\b|^\s*[012۰۱۲]\s*[-–—]\s*۳/.test(rawRbc);
      if (borderlineRange) {
        return {
          pattern: "persistent_microhematuria",
          urgency: "routine",
          headline: "گلبول قرمز در ادرار در حدِ مرزی است",
          must_say: `در آزمایش ادرار شما گلبول قرمز به‌صورتِ بازهٔ «${rawRbc}» در هر میدان میکروسکوپی (HPF) گزارش شده که دقیقاً در لبهٔ آستانهٔ ۳ قرار دارد و در نوار ادرار خون منفی بوده است. این مقدارِ مرزی در یک نمونهٔ تنها اغلب گذرا و بی‌خطر است و با یک نوبت تکرار آزمایش ادرار روشن می‌شود.`,
          action: "در نوبتِ عادی با پزشک مطرح کنید؛ در صورت صلاحدید یک نوبت آزمایش ادرار تکرار شود.",
          suggest: ["تکرار آزمایش ادرار"],
          key_number: urbc
        };
      }
      return {
        pattern: "persistent_microhematuria",
        urgency: "routine",
        headline: "وجود خون میکروسکوپی در ادرار",
        must_say: `در آزمایش ادرار شما ${urbc} عدد گلبول قرمز (RBC) دیده شده است. طبق دستورالعمل AUA مقادیر مساوی یا بیشتر از ۳ در هر میدان میکروسکوپی (HPF) نیازمند بررسی است.`,
        action: "در صورت رد شدن علل موقتی (مانند عفونت یا سنگ)، نیاز به پیگیری با متخصص اورولوژی است.",
        suggest: ["تکرار آزمایش ادرار", "سونوگرافی کلیه و مجاری"],
        key_number: urbc
      };
    }
  },

  // ═══════════ کراتینینِ پایین — صاحبِ کم‌خوانده‌شده‌ترین ردیفِ برگه ═══════════
  // ۲۰۲۶-۱۰-۲۸ (بازبینیِ برگهٔ واقعی، کلاسِ N18/N4): کراتینینِ پایین هیچ قاعده‌ای نداشت، پس هر عددِ لبِ مرز
  //   در تورِ `unexplained_abnormal` می‌نشست با جملهٔ «موتور دربارهٔ آن نتیجه‌گیری نکرده است» — برای پسرِ
  //   ۹ ساله‌ای که ۰٫۰۱ زیرِ کفِ بازهٔ سنی‌اش بود. هیچ آستانه یا بازهٔ تازه‌ای اینجا ساخته نمی‌شود؛ فقط همان
  //   فیزیولوژیِ ثبت‌شده در MEDICAL_RULES (U24-C، 📘: «کراتینین با سن/تودهٔ عضلانی/رژیم کم می‌شود») گفته
  //   می‌شود. حکمِ «غیرطبیعی» دست‌نخورده می‌ماند (M26: کراتینینِ پایین «طبیعی» اعلام نمی‌شود) — فقط
  //   توضیح و مالکیتِ نمایشی‌اش می‌آید. کراتینینِ بیمارِ دیالیزی اینجا نمی‌آید (P72).
  {
    id: "creatinine_low",
    match: (e) => {
      const cr = e.graded.find((x) => x.test === "CREAT");
      return !!(cr && cr.abnormal && cr.dir === "low" && !onDialysis(e));
    },
    build: (e) => {
      const cr = e.graded.find((x) => x.test === "CREAT");
      const child = e.age != null && e.age < 16;
      return {
        pattern: "creatinine_low",
        urgency: "routine",
        headline: "کراتینینِ شما پایین‌تر از محدودهٔ مرجع است",
        // الگو از گایدلاین (نه از شهود): Merck Manual Professional، «Evaluation of the Patient With Renal Issues»
        //   (Full Review: Mar 2025) — «Serum creatinine depends on creatinine generation as well as renal
        //   creatinine excretion. Because creatinine turnover increases with higher muscle mass, muscular people
        //   have higher serum creatinine levels and older and undernourished people have lower levels.» و
        //   «In general, serum creatinine alone is not a good indicator of kidney function.» پس کراتینینِ پایین
        //   = تولیدِ کمترِ کراتینین (تودهٔ عضلانیِ کم/کم‌تغذیه‌گی)، نه بیماریِ کلیه؛ و اگر نگرانیِ واقعی باشد،
        //   عملکردِ کلیه با eGFR سنجیده می‌شود، نه با خودِ کراتینین. برای کودک، فرمولِ eGFRِ بزرگسال (CKD-EPI)
        //   معتبر نیست، پس در متنِ کودک پیشنهادِ فرمول نمی‌آید.
        must_say:
          `کراتینین شما ${cr.value} است (محدودهٔ مرجع ${cr.range}) و پایین‌تر از آن است. ` +
          "کراتینین از تودهٔ عضلانیِ بدن ساخته می‌شود؛ هرچه عضله بیشتر باشد کراتینین بالاتر و هرچه کمتر باشد پایین‌تر است. " +
          "پس پایین بودنش معمولاً یعنی عضلهٔ کمتر — جثهٔ کوچک، سنِ کم، کم‌تغذیه‌گی یا تحلیلِ عضله — و به‌خودی‌خود نشانهٔ بیماریِ کلیه نیست: بیماریِ کلیه کراتینین را بالا می‌برد، نه پایین. " +
          "خودِ کراتینین تنها شاخصِ خوبی برای عملکردِ کلیه نیست؛ " +
          (child
            ? "در کودک، بازهٔ مرجع به سن و تودهٔ عضلانی بستگی دارد و لبِ مرز بودنِ عدد در سنِ رشد معمولاً معنای بیماری ندارد؛ اگر پزشک لازم بداند، عملکردِ کلیه را با فرمولِ مخصوصِ کودکان می‌سنجد. "
            : "اگر نگرانیِ واقعی وجود دارد، عملکردِ کلیه با eGFR (فرمولِ CKD-EPI 2021، بهتر همراهِ سیستاتین C) سنجیده می‌شود. ") +
          "در بیماریِ کبدیِ پیشرفته و تحلیلِ عضله، کراتینین می‌تواند کمتر از عملکردِ واقعیِ کلیه به نظر برسد. " +
          "اگر همراهِ کاهشِ وزنِ بی‌توضیح یا تحلیلِ عضله باشد، در نوبتِ عادی با پزشک مطرح کنید.",
        action: "نوبت عادی؛ اگر کاهشِ وزنِ بی‌توضیح یا ضعفِ عضله دارید، به پزشک بگویید.",
        suggest: [],
        warnings: [],
        sources: ["MERCK_PRO"],
      };
    },
  },

  // ── اوره/BUNِ پایین (۲۰۲۶-۱۱-۰۸، برگهٔ واقعی: اوره ۱۴ با بازهٔ ۱۸–۵۵ فقط «توضیح آماده نداریم» می‌گرفت؛ درخواستِ کاربر) ──
  // منبع: Merck Manual Professional، «Systemic Abnormalities in Liver Disease» — «BUN levels are often low because of impaired liver
  //   synthesis» (نتیجهٔ جست‌وجوی همین جلسه؛ صفحه کامل باز نشد). جملهٔ رژیمِ کم‌پروتئین/آبِ زیاد منبعِ بازشده ندارد و در MEDICAL_RULES P127
  //   «در انتظارِ بازبین» است. هیچ آستانهٔ تازه‌ای نیست: «پایین» همان حکمِ refs.js است. فوریت همیشه routine.
  {
    id: "urea_low",
    match: (e) => e.graded.some((x) => (x.test === "UREA" || x.test === "UREA_N") && x.abnormal && x.dir === "low"),
    build: (e) => {
      const u = e.graded.find((x) => (x.test === "UREA" || x.test === "UREA_N") && x.abnormal && x.dir === "low");
      const g = (k) => e.graded.find((x) => x.test === k);
      const liver = [["ALT", "ALT"], ["AST", "AST"], ["ALP", "ALP"], ["BILI_T", "بیلی‌روبین"]]
        .filter(([k]) => g(k)?.abnormal && g(k).dir === "high").map(([, fa]) => fa);
      if (g("ALB")?.abnormal && g("ALB").dir === "low") liver.push("آلبومین پایین");
      return {
        pattern: "urea_low",
        urgency: "routine",
        headline: u.test === "UREA_N"
          ? "نیتروژن اورهٔ خون (BUN) شما کمی پایین‌تر از محدودهٔ مرجع است"
          : "اورهٔ خون شما کمی پایین‌تر از محدودهٔ مرجع است",
        key_number: u.value,
        must_say:
          `${faName(u.test)} شما ${u.value} است (حد طبیعی ${u.range}) و پایین‌تر از آن است. ` +
          "اوره در کبد از پروتئینِ غذا ساخته می‌شود و با ادرار دفع می‌شود؛ پایین بودنِ آن معمولاً به رژیمِ کم‌پروتئین یا نوشیدنِ آبِ زیاد برمی‌گردد و به‌تنهایی نگران‌کننده نیست. " +
          "ولی چون ساختِ اوره کارِ کبد است، در بیماریِ کبدی هم می‌تواند پایین باشد" +
          (liver.length ? `؛ در همین برگه ${liver.join("، ")} هم غیرطبیعی است و پزشک اوره را کنار آن‌ها می‌سنجد. ` : ". ") +
          "کراتینین (که اینجا جداگانه سنجیده می‌شود) نشان می‌دهد کلیه چطور کار می‌کند؛ اوره‌ی پایین به‌تنهایی نشانهٔ مشکلِ کلیه نیست." +
          // specs/021 (P133، G5): Tietz فصلِ ۲۱ — هیپرفیلتراسیونِ فیزیولوژیکِ بارداری (خلاصهٔ NotebookLM، متنِ خام باز نشد). فقط بارداریِ اعلام‌شده.
          (e.pregnant === true
            ? " در بارداری جریانِ خون و صافیِ کلیه بیشتر می‌شود و اوره به‌طورِ طبیعی پایین‌تر از بازهٔ غیرِبارداری است؛ این شایع‌ترین توضیحِ اورهٔ پایین در بارداری است."
            : ""),
        action: "نوبت عادی؛ اگر لاغریِ بی‌دلیل، زردی یا ناراحتیِ کبدی دارید به پزشک بگویید.",
        suggest: [],
        warnings: [],
        sources: ["MERCK_PRO"],
      };
    },
  },
];
