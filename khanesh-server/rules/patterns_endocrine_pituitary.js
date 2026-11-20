// ============================================================
// LabMate — قواعد هیپوفیز و آدرنال
// منبع: Henry's Clinical Diagnosis, فصل ۲۵ «Endocrine and Pituitary Function»
//        (شناسهٔ HENRY_ENDOCRINE در guidelines.js)
// طراحی: specs/001-endocrine-pituitary-rules/ — ثبتِ بالینی: P46 در MEDICAL_RULES.md
//
// ⚠️ تأییدِ عاملی (جست‌وجوی منبع، ۲۰۲۶-۱۰-۰۳) — نه بازبینِ انسانی. جزئیات و دلیلِ هر عدد: P46 در MEDICAL_RULES.md.
//   • hyperprolactinemia — تنها مالکِ PRL (بندهای ۱ و ۲ و ۱۱)
//   • adrenalAxis(e) + شش قاعدهٔ برچسبی — تنها مالکِ خانوادهٔ کورتیزول (بندهای ۳–۱۰، ۱۲)
//   • cortisol_untimed — کورتیزولِ بی‌ساعت؛ عددِ بالینی ندارد
// حدِ UFC و بزاق به روشِ سنجش بستگی دارد و موتور حدِ چاپ‌شدهٔ برگه را نمی‌خواند — فقط پیش‌فرض دارد.
// ============================================================
import { getRef } from "./refs.js";
import { canBePregnant } from "./patterns_utils.js";
import { faName } from "./names.js";
import { normUnit } from "./units.js";
// P77-۶: آستانه‌های قابل‌تنظیمِ الگوی بحرانِ آدرنال (Na/K/قند منبع‌دار نیستند؛ Endocrine Society فقط الگو را می‌گوید).
const ADRENAL_CRISIS_NA_BELOW = 130;
const ADRENAL_CRISIS_K_ABOVE = 5.5;
const ADRENAL_CRISIS_GLU_BELOW = 70;

// P46 بند ۲: بالای ۲۰۰ ng/mL علت‌های ساده به‌ندرت کافی‌اند و ارزیابیِ هیپوفیز مطرح می‌شود؛ ۲۵۰ حدِ «معمولاً
// پرولاکتینوما» در دستورالعملِ Endocrine Society 2011 است و بعضی داروها (ریسپریدون، متوکلوپرامید) تا بالای ۲۰۰
// هم می‌برند — پس متن هرگز تشخیص نمی‌دهد (ES_HYPERPROLACTINEMIA).
const PRL_PITUITARY_NG_ML = 200;

const tshState = (e) => {
  const g = e.graded?.find((x) => x.test === "TSH");
  if (!g) return { arm: "absent" };
  if (g.abnormal && g.dir === "high") return { arm: "high", value: g.value };
  if (g.abnormal && g.dir === "low") return { arm: "low", value: g.value };
  return { arm: "normal", value: g.value };
};

const thyroidSentence = (t) => {
  switch (t.arm) {
    case "high":
      return `TSH شما بالاست (${t.value}) و کم‌کاریِ تیروئید خودش می‌تواند پرولاکتین را بالا ببرد؛ پزشک معمولاً پیش از هر نتیجه‌گیری اول تیروئید را بررسی یا درمان می‌کند و بعد پرولاکتین را دوباره می‌سنجد. `;
    case "low":
      return `TSH شما پایین است (${t.value})؛ وضعیتِ تیروئیدِ شما جدا بررسی می‌شود و کم‌کاریِ تیروئید توضیحِ این پرولاکتین نیست. `;
    case "normal":
      return `TSH شما ${t.value} و طبیعی است؛ پس کم‌کاریِ تیروئید به‌احتمالِ زیاد علتِ این افزایش نیست. `;
    default:
      return "TSH روی این برگه نیست و وضعیتِ تیروئید مشخص نیست؛ کم‌کاریِ تیروئید یکی از علت‌های شایعِ پرولاکتینِ بالاست و اندازه‌گیریِ TSH و FT4 معمولاً اولین قدم است. ";
  }
};

function prlHigh(e) {
  const g = e.graded?.find((x) => x.test === "PRL");
  return g?.abnormal && g.dir === "high" ? g : null;
}

// ─── کورتیزولِ بی‌ساعت ───
// عددِ بی‌ساعت از e.ungraded.CORTISOL می‌آید (نه val(e) — N17). ردیفِ «Cortisol» روی صفحهٔ ادرار هم به همین کلید
// می‌رسد (P46)، پس با واحدِ ۲۴ساعته حکم نمی‌دهد.
const unitKey = (u) => normUnit(String(u ?? "")).replace(/[µμ]|mc/g, "u");
const isPer24h = (u) => /\/(24h|24hr|24hrs|24hour|d|day|روز)$/.test(unitKey(u));

function cortisolShown(e, entry) {
  const conv = e.unitConversions?.find((r) => r.test === "CORTISOL");
  if (conv) return `${conv.raw} ${conv.from} (برابرِ ${conv.value} µg/dL)`;
  return `${entry.value}${entry.unit ? ` ${entry.unit}` : ""}`;
}

// ─── محورِ آدرنال (P46 بندهای ۳–۱۰؛ تأییدِ عاملی ۲۰۲۶-۱۰-۰۳) ───
// همان شکلِ mineralAxis: یک طبقه‌بند که دقیقاً یک برچسب یا null می‌دهد و هر قاعده فقط می‌پرسد «برچسبِ من است؟».
// آستانه‌ها و منبعشان:
//   • کورتیزولِ صبح < ۳ ⇒ «نارساییِ محتمل»؛ ۳ تا < ۵ ⇒ نامشخص؛ > ۲۳ ⇒ بالای غیراختصاصی. ۵ و ۲۳ حدِ رایجِ آزمایشگاه‌هاست و ۵
//     با Endocrine Society 2016 (صبح < ۵ µg/dL همراهِ ACTH ⇒ مشکوک) می‌خواند. ⚠️ «< ۳» را فقط از خلاصه‌های ثانویه دیدم، نه متنِ دستورالعمل.
//   • آزمونِ دگزامتازون ≥ ۱.۸ µg/dL ⇒ غربالگری مثبت (ES 2008، متنِ اصلی).
//   • UFC: حدِ مثبت «حدِ بالای همان روش» است و هم‌پوشانیِ کاذب «تا حدودِ ۴ برابر» (ES 2008، متنِ اصلی)؛ پس > ۴× ⇒ بسیار مطرح‌کننده.
//     حدِ بالای پیش‌فرض ۴۵ µg/24h از LC-MS/MS است (Mayo ‏۳.۵–۴۵؛ LabCorp ‏۶–۴۲ زن/۵–۶۴ مرد) — حدِ چاپ‌شدهٔ برگه را موتور نمی‌خواند.
//   • بزاقِ نیمه‌شب > ۰.۱۴۵ µg/dL (= ۴ nmol/L، «افرادِ سالم معمولاً زیر ۱۴۵ ng/dL»؛ ES 2008). به روشِ سنجش وابسته است؛ مقالات برای
//     ایمونواسی ۹–۱۰ nmol/L می‌گویند، پس این حد حساس‌تر است و متن «تأیید لازم است» می‌گوید.
//   • ACTH < ۱۰ فوق‌کلیوی (مستقل از ACTH)، > ۲۰ وابسته به ACTH، ۱۰–۲۰ خاکستری (منابعِ ثانویه؛ متنِ اصلی ندیدم).
const AM_LIKELY_UGDL = 3;
const AM_LOW_UGDL = 5;
const AM_HIGH_UGDL = 23;
const DST_POSITIVE_UGDL = 1.8;
const UFC_ULN_UG24 = 45;
const UFC_VERY_FOLD = 4;
const SAL_ULN_UGDL = 0.145;
const ACTH_LOW_PGML = 10;
const ACTH_HIGH_PGML = 20;

const gradedOf = (e, k) => e.graded?.find((g) => g.test === k) ?? null;
const ungradedOf = (e, k) => {
  const u = e.ungraded?.[k];
  return u && u.reason === "no_range" && typeof u.value === "number" ? u : null;
};
const fmtNum = (n) => String(+Number(n).toFixed(2));
// عددِ چاپ‌شده با معادلِ تبدیل‌شده کنارش (N5)؛ بی‌تبدیل، همان عدد با واحدِ موتور.
function shownWith(e, key, value, to) {
  const c = e.unitConversions?.find((r) => r.test === key);
  return c ? `${c.raw} ${c.from} (برابرِ ${fmtNum(value)} ${to})` : `${fmtNum(value)} ${to}`;
}

// ─── P165 (US2): آلدوسترون/رنین ───
// ES 2016 (Table 6 footnote b، research_r0.md): «The most commonly adopted cutoff values are 30». Tietz ۲۳٫۶ می‌گوید — تعارضِ P165.
const ARR_SCREEN_POSITIVE = 30;
/** یک برچسب برای کلِ فضای آلدوسترون/رنین (دو قاعده نمی‌توانند متناقض شوند). */
function arrAxis(e) {
  const a = e.aldoRenin;
  if (!a) return "absent";
  if (a.arr == null) return "unread";
  if (a.arr >= ARR_SCREEN_POSITIVE) return "positive";
  if (a.arrIsFloor) return "unread";   // نسبت فقط «بیشتر از x» است و x زیرِ حد ⇒ حکم نمی‌دهیم
  if (a.pra?.dir === "high") return "secondary";
  return "negative";
}
// پتاسیم سه‌حالته و *برچسب‌به‌برچسب* (بازبینیِ پزشکی): کنارِ نسبتِ مثبت، پتاسیمِ پایین همسوی هیپرآلدوسترونیسم است، نه دلیلِ تکرار.
//   خارج از build تا RULE_READS را آلوده نکند (N56).
function kTail(e, label) {
  const k = gradedOf(e, "K");
  if (!k) return "پتاسیمِ خون روی این برگه نیست؛ معمولاً همراهِ این آزمون اندازه‌گیری می‌شود.";
  if (!(k.abnormal && k.dir === "low")) return "";
  if (label === "positive")
    return `پتاسیمِ شما ${fmtNum(k.value)} هم پایین است؛ پتاسیمِ پایین کنارِ این نسبت با هیپرآلدوسترونیسم جور است و پزشک معمولاً پیش از آزمونِ تأییدی آن را اصلاح می‌کند.`;
  return `پتاسیمِ شما ${fmtNum(k.value)} پایین است؛ پتاسیمِ پایین خودش ترشحِ آلدوسترون را کم می‌کند و می‌تواند این نسبت را کاذب پایین نشان دهد، پس معمولاً آزمون بعد از اصلاحِ پتاسیم تکرار می‌شود.`;
}
// پرسشِ P165: کفِ آلدوسترون عددی نشد (ES فقط می‌گوید «بعضی پژوهشگران > ۱۵»). سه‌حالته (بازبینیِ پزشکی): بی‌حکم ≠ «بالا نیست».
// P165-D2 (تصمیمِ کاربر ۲۰۲۶-۱۱-۲۰): کفِ آلدوسترون شرطِ مثبت‌بودن نمی‌شود؛ زیرِ ۱۰ ng/dL فقط جملهٔ احتیاط. عدد پیشنهادِ پیاده‌ساز است، نه نقلِ منبع.
const ALDO_LOW_FOR_ARR_NGDL = 10;
function aldoFloorTail(a) {
  // بازبینیِ کد: برگه‌ای که همین عدد را «بالا» نشان داده، «پایین» شنیده نمی‌شود (N12).
  //   بازبینیِ پزشکی: داخلِ بازهٔ چاپی هم «پایین» گفته نمی‌شود — فقط بی‌بازه یا زیرِ بازه.
  if (a.aldoOk && !a.aldoRaw && (a.aldo.dir == null || a.aldo.dir === "low") && a.aldo.value < ALDO_LOW_FOR_ARR_NGDL)
    return "آلدوسترونِ شما خودش مقدارِ پایینی است؛ این‌جا بالا بودنِ نسبت بیشتر از پایین بودنِ رنین می‌آید تا از زیادیِ آلدوسترون، و پزشک آن را با احتیاطِ بیشتری می‌خواند. ";
  if (a.aldo?.dir === "high") return "";
  if (a.aldo?.dir == null) return "بازهٔ آلدوسترون روی برگه نیست؛ وقتی رنین خیلی پایین باشد، نسبت به‌تنهایی بالا می‌رود و پزشک عددِ خودِ آلدوسترون را هم کنارش می‌سنجد. ";
  return "آلدوسترونِ شما داخلِ بازهٔ چاپ‌شده است؛ وقتی رنین خیلی پایین باشد، نسبت به‌تنهایی بالا می‌رود و پزشک عددِ آلدوسترون را هم کنارش می‌سنجد. ";
}
// P165 (US3، N21): هر علتِ IGF-1ِ پایین که برگه دربارهٔ آن حرفی دارد: پشتیبانی / مخالف / اندازه‌گیری نشده.
function igfLowCauses(e) {
  const tsh = gradedOf(e, "TSH");
  const thy = !tsh ? "TSH روی این برگه نیست، پس کم‌کاریِ تیروئید سنجیده نشده. "
    : tsh.abnormal && tsh.dir === "high" ? `TSH شما ${fmtNum(tsh.value)} بالاست و کم‌کاریِ تیروئید را یکی از علت‌های ممکن می‌کند. `
    : `TSH شما ${fmtNum(tsh.value)} است و کم‌کاریِ تیروئید را کم‌احتمال‌تر می‌کند. `;
  const liverKeys = ["ALB", "INR"].map((k) => gradedOf(e, k)).filter(Boolean);
  const liverBad = liverKeys.filter((g) => g.abnormal && ((g.test === "ALB" && g.dir === "low") || (g.test === "INR" && g.dir === "high")));
  const liv = !liverKeys.length ? "آلبومین و INR روی این برگه نیستند، پس کارکردِ کبد سنجیده نشده. "
    : liverBad.length ? `${liverBad.map((g) => `${faName(g.test)} ${fmtNum(g.value)}`).join(" و ")} غیرطبیعی است و بیماریِ کبد را یکی از علت‌های ممکن می‌کند. `
    : `${liverKeys.map((g) => faName(g.test)).join(" و ")} طبیعی است و بیماریِ کبد را کم‌احتمال‌تر می‌کند. `;
  return thy + liv;
}
function rowSentence(e, key, shown, dir) {
  const where = dir === "high" ? "بالاتر از بازهٔ چاپ‌شدهٔ برگه" : dir === "low" ? "پایین‌تر از بازهٔ چاپ‌شدهٔ برگه" : dir === "normal" ? "داخلِ بازهٔ چاپ‌شدهٔ برگه" : null;
  // اضافه: «پلاسمای شما»، «آلدوسترونِ شما» (بازبینیِ کد: «پلاسماِ» غلط بود)
  const n = faName(key);
  const ez = /[اوآ]$/.test(n) ? `${n}ی` : `${n}ِ`;
  return `${ez} شما ${shown} است${where ? ` و ${where} است` : ""}.`;
}

function adrenalFacts(e) {
  const am = gradedOf(e, "CORTISOL_AM")?.value ?? null;
  const dst = gradedOf(e, "CORTISOL_DST")?.value ?? null;
  const ufc = ungradedOf(e, "UFC")?.value ?? null;
  const sal = ungradedOf(e, "CORTISOL_SAL")?.value ?? null;
  const acth = ungradedOf(e, "ACTH")?.value ?? null;
  const hyper = {
    ufc: ufc != null && ufc > UFC_ULN_UG24,
    dst: dst != null && dst >= DST_POSITIVE_UGDL,
    sal: sal != null && sal > SAL_ULN_UGDL,
  };
  return { am, dst, ufc, sal, acth, hyper, anyHyper: hyper.ufc || hyper.dst || hyper.sal,
    ufcVery: ufc != null && ufc > UFC_VERY_FOLD * UFC_ULN_UG24 };
}

export function adrenalAxis(e) {
  const f = adrenalFacts(e);
  if (f.am == null && !f.anyHyper) return null;
  const amLow = f.am != null && f.am < AM_LOW_UGDL;
  if (amLow && f.anyHyper) return "adrenal_discordant";
  if (f.ufcVery) return "cushing_likely";
  if (f.anyHyper) return "cushing_screen_positive";
  if (f.am != null && f.am < AM_LIKELY_UGDL) return "adrenal_insufficiency_likely";
  if (amLow) return "adrenal_insufficiency_indeterminate";
  if (f.am != null && f.am > AM_HIGH_UGDL) return "cortisol_am_high_nonspecific";
  return null;
}

// جملهٔ داروها: پایین ⇒ استروئید؛ بالا ⇒ استروژن. هرگز توصیه به قطع یا تغییرِ دارو (FR-018، FR-023).
const DRUG_LOW =
  "داروهای استروئیدی (قرص، تزریق، اسپریِ استنشاقی یا پماد) شایع‌ترین علتِ کورتیزولِ پایین‌اند؛ مصرفشان را به پزشک بگویید و بدونِ مشورتِ او چیزی را قطع نکنید. ";
const DRUG_HIGH =
  "قرص‌های استروژنی و ضدبارداری پروتئینِ حاملِ کورتیزول را زیاد می‌کنند و کورتیزولِ کلِ خون (و نتیجهٔ آزمونِ دگزامتازون) را بالا نشان می‌دهند؛ اثرشان روی کورتیزولِ ادرار و بزاق کمتر است. مصرفشان را به پزشک بگویید. ";
const METHOD_NOTE = "حدِ دقیقِ این آزمایش به روشِ سنجش بستگی دارد؛ حدِ چاپ‌شدهٔ همین برگه را هم به پزشک نشان دهید. ";
const urgencyAction = (urgency, week, routine) => (urgency === "this_week" ? week : routine);
const AI_RED_FLAG = " اگر ضعفِ شدید، سرگیجه، استفراغ یا افتِ فشارِ خون دارید همین حالا به اورژانس بروید.";

// «سیگنال‌های پرکورتیزولی» که روی برگه است، هرکدام با عدد و برچسبِ فارسی.
function hyperSignals(e, f) {
  const parts = [];
  if (f.hyper.ufc) parts.push(`${faName("UFC")} ${shownWith(e, "UFC", f.ufc, "µg/24h")} (بالاتر از حدِ معمولِ حدود ${UFC_ULN_UG24})`);
  if (f.hyper.dst) parts.push(`${faName("CORTISOL_DST")} ${shownWith(e, "CORTISOL_DST", f.dst, "µg/dL")} (از ${DST_POSITIVE_UGDL} کمتر نشده است)`);
  if (f.hyper.sal) parts.push(`${faName("CORTISOL_SAL")} ${shownWith(e, "CORTISOL_SAL", f.sal, "µg/dL")} (بالاتر از حدِ معمولِ حدود ${SAL_ULN_UGDL})`);
  return parts.join("؛ ");
}
const hyperExplains = (f) => [...(f.hyper.ufc ? ["UFC"] : []), ...(f.hyper.sal ? ["CORTISOL_SAL"] : [])];

function acthClause(e, f) {
  if (f.acth == null) return { text: "ACTH روی این برگه نیست؛ اندازه‌گیریِ آن (نمونهٔ صبح) به پزشک کمک می‌کند منشأ را مشخص کند. ", suggest: ["ACTH"], explains: [] };
  const v = shownWith(e, "ACTH", f.acth, "pg/mL");
  if (f.acth < ACTH_LOW_PGML)
    return { text: `ACTH شما ${v} و پایین است؛ این الگو معمولاً به خودِ غدهٔ فوق‌کلیوی اشاره می‌کند، نه به فرمانِ بیرونی. `, suggest: [], explains: ["ACTH"] };
  if (f.acth > ACTH_HIGH_PGML)
    return { text: `ACTH شما ${v} و بالاست؛ این الگو معمولاً از هیپوفیز یا یک منبعِ نابجا می‌آید و پزشک با تصویربرداری و آزمون‌های بیشتر پیگیری می‌کند. `, suggest: [], explains: ["ACTH"] };
  return { text: `ACTH شما ${v} و در ناحیهٔ خاکستریِ ${ACTH_LOW_PGML} تا ${ACTH_HIGH_PGML} است؛ به‌تنهایی منشأ را مشخص نمی‌کند و پزشک آزمون‌های دیگر را می‌خواهد. `, suggest: [], explains: ["ACTH"] };
}

export const RULES_ENDOCRINE_PITUITARY = [
  {
    id: "hyperprolactinemia",
    match: (e) => !!prlHigh(e),
    build: (e) => {
      const prl = prlHigh(e);
      const hi = getRef("PRL", e.sex, e.age)?.[1];
      const veryHigh = prl.value > PRL_PITUITARY_NG_ML;
      const urgency = veryHigh ? "this_week" : "routine";
      const t = tshState(e);
      const preg = canBePregnant(e);
      return {
        pattern: "hyperprolactinemia",
        urgency,
        sources: ["ES_HYPERPROLACTINEMIA"],
        key_number: prl.value,
        headline: "پرولاکتین شما بالاتر از حدِ معمول است",
        must_say:
          `پرولاکتین شما ${prl.value} ng/mL است و از حدِ بالای معمول (${hi}) بیشتر است. ` +
          `این هورمون در ${preg ? "بارداری و شیردهی، " : ""}استرس و بعد از ورزش یا نمونه‌گیریِ ناآرام بالا می‌رود، ` +
          "بعضی داروها (از جمله چند داروی ضدروان‌پریشی و ضدتهوع) و بیماری‌هایی مثل کم‌کاریِ تیروئید و نارساییِ کلیه هم همین اثر را دارند. " +
          thyroidSentence(t) +
          (veryHigh
            ? "عددِ بالای ۲۰۰ را علت‌های ساده کمتر می‌سازند و پزشک معمولاً هیپوفیز را هم بررسی می‌کند؛ این به معنای بیماریِ قطعی نیست و بعضی داروها هم می‌توانند عدد را تا این حد برسانند. "
            : "اگر افزایش در نمونهٔ دوم هم دیده شود، پزشک علتش را بررسی می‌کند. ") +
          "داروهایی که مصرف می‌کنید را به پزشک بگویید.",
        action: veryHigh
          ? "این هفته با پزشک مطرح کنید تا علتِ این عدد بررسی شود. داروی خود را بدون مشورتِ پزشک قطع نکنید."
          : "در نوبتِ عادی با پزشک مطرح کنید و فهرستِ داروهایتان را همراه ببرید. داروی خود را بدون مشورتِ پزشک قطع نکنید.",
        suggest: t.arm === "absent" ? ["TSH و FT4"] : [],
        warnings: [],
        // TSH در هر چهار شاخه جمله دارد، پس پوشش‌اش با این قاعده درست است (N18/M156).
      };
    },
  },
  {
    id: "cortisol_untimed",
    match: (e) => {
      const c = e.ungraded?.CORTISOL;
      // فقط reason "no_range" (واحدِ سرمیِ چاپ‌شده)؛ بی‌واحد/نامعلوم را unit_unknown_values می‌گوید و دو یافته برای یک عدد نمی‌شود (N20).
      return c != null && c.reason === "no_range" && typeof c.value === "number" && !isPer24h(c.unit);
    },
    build: (e) => {
      const entry = e.ungraded.CORTISOL;
      return {
        pattern: "cortisol_untimed",
        urgency: "routine",
        headline: "کورتیزولِ شما بدونِ ساعتِ نمونه‌گیری است",
        must_say:
          `کورتیزولِ شما ${cortisolShown(e, entry)} است. ` +
          "این هورمون در طولِ روز بالا و پایین می‌شود: صبح بیشترین و عصر و شب کمترین است. " +
          "روی این برگه ساعتِ نمونه‌گیری معلوم نیست، پس تفسیرِ این عدد به آن ساعت بستگی دارد و بدونِ آن نمی‌توان آن را در محدودهٔ مرجع سنجید.",
        action: "اگر پزشک این آزمایش را برای بررسیِ غدهٔ فوق‌کلیه خواسته، ساعتِ دقیقِ نمونه‌گیری را به او بگویید.",
        suggest: [],
        warnings: [],
        explains: ["CORTISOL"],
      };
    },
  },

  // ── شش برچسبِ آدرنال: هرکدام فقط «برچسبِ من است؟» می‌پرسد. کلیدهایی که می‌خوانند در کامنتِ بدنهٔ build نیست، در متن/کد است (RULE_READS). ──
  {
    id: "adrenal_insufficiency_likely",
    match: (e) => adrenalAxis(e) === "adrenal_insufficiency_likely",
    build: (e) => {
      const f = adrenalFacts(e);
      const reads = ["CORTISOL_AM"];
      const amShown = shownWith(e, "CORTISOL_AM", f.am, "µg/dL");
      // P77-۶ (تصمیمِ بازبین ۲۰۲۶-۱۰-۰۴؛ Endocrine Society — Na/K/قند عددهای منبع‌دار نیستند، آستانهٔ قابل‌تنظیم): کورتیزولِ بسیار پایین
      //    همراهِ Na < ۱۳۰ و K > ۵٫۵ و قند < ۷۰ (هر سه روی همین برگه) ⇒ الگوی بحرانِ آدرنال ⇒ اورژانس؛ وگرنه سقفِ this_week (P46 بند ۱۲).
      const gv = (k) => e.graded.find((x) => x.test === k)?.value;
      const naV = gv("NA"), kV = gv("K");
      const glu = [gv("GLU_F"), gv("GLU_RANDOM")].filter((v) => v != null);
      const crisis = gv("NA") != null && gv("NA") < ADRENAL_CRISIS_NA_BELOW &&
                     gv("K") != null && gv("K") > ADRENAL_CRISIS_K_ABOVE &&
                     glu.some((v) => v < ADRENAL_CRISIS_GLU_BELOW);
      const urgency = crisis ? "emergency" : "this_week";   // سقفِ فوریتِ غیرِبحران: موتور نمی‌داند حالِ حاد دارید
      return {
        pattern: "adrenal_insufficiency_likely",
        urgency,
        sources: ["ES_PAI_DX"],
        key_number: f.am,
        headline: "کورتیزولِ صبحِ شما بسیار پایین است",
        must_say:
          `${faName(reads[0])} شما ${amShown} است و از ${AM_LIKELY_UGDL} کمتر است. ` +
          "اگر نمونه واقعاً صبح گرفته شده باشد، این سطح با کم‌کاریِ غدهٔ فوق‌کلیه می‌خواند. " + DRUG_LOW +
          "برای قطعی‌شدن معمولاً آزمونِ تحریکِ ACTH لازم است و تشخیص با پزشک است." +
          (crisis ? ` روی همین برگه سدیم (${naV}) پایین، پتاسیم (${kV}) بالا و قند پایین هم هست؛ این سه‌گانه همراهِ کورتیزولِ پایین الگوی بحرانِ غدهٔ فوق‌کلیه است و ارزیابیِ فوری می‌خواهد.` : ""),
        action: crisis
          ? "همین امروز به اورژانس مراجعه کنید و بگویید کورتیزولِ صبحتان بسیار پایین بوده است."
          : urgencyAction(urgency, "این هفته با پزشک مطرح کنید." + AI_RED_FLAG, "در نوبتِ عادی با پزشک مطرح کنید."),
        suggest: [],
        warnings: [],
      };
    },
  },
  {
    id: "adrenal_insufficiency_indeterminate",
    match: (e) => adrenalAxis(e) === "adrenal_insufficiency_indeterminate",
    build: (e) => {
      const f = adrenalFacts(e);
      const reads = ["CORTISOL_AM"];
      const amShown = shownWith(e, "CORTISOL_AM", f.am, "µg/dL");
      const urgency = "routine";
      return {
        pattern: "adrenal_insufficiency_indeterminate",
        urgency,
        sources: ["ES_PAI_DX"],
        key_number: f.am,
        headline: "کورتیزولِ صبحِ شما پایین‌تر از معمول است",
        must_say:
          `${faName(reads[0])} شما ${amShown} است؛ از حدِ پایینِ معمولِ صبح (حدود ${AM_LOW_UGDL}) کمتر ولی از ${AM_LIKELY_UGDL} بیشتر است، یعنی در ناحیهٔ نامشخص. ` +
          "این عدد به‌تنهایی نارسایی را نشان نمی‌دهد: اگر نمونه صبحِ زود (حدود ساعتِ ۸) گرفته نشده باشد، کورتیزولِ طبیعی هم پایین‌تر از این است. " + DRUG_LOW +
          "پزشک تصمیم می‌گیرد آزمونِ تکمیلی لازم است یا نه.",
        action: urgencyAction(urgency, "این هفته با پزشک مطرح کنید.", "در نوبتِ عادی با پزشک مطرح کنید؛ اگر ضعفِ شدید یا سرگیجهٔ مداوم دارید زودتر."),
        suggest: [],
        warnings: [],
      };
    },
  },
  {
    id: "cortisol_am_high_nonspecific",
    match: (e) => adrenalAxis(e) === "cortisol_am_high_nonspecific",
    build: (e) => {
      const f = adrenalFacts(e);
      const reads = ["CORTISOL_AM"];
      const amShown = shownWith(e, "CORTISOL_AM", f.am, "µg/dL");
      const urgency = "routine";
      return {
        pattern: "cortisol_am_high_nonspecific",
        urgency,
        sources: ["ES_CUSHING_DX"],
        key_number: f.am,
        headline: "کورتیزولِ صبحِ شما بالاتر از معمول است",
        must_say:
          `${faName(reads[0])} شما ${amShown} است و از حدِ بالای معمولِ صبح (حدود ${AM_HIGH_UGDL}) بیشتر است. ` +
          "استرس، بیماری، کم‌خوابی، چاقی و بارداری هم آن را بالا می‌برند؛ کورتیزولِ صبح به‌تنهایی کوشینگ را نشان نمی‌دهد و برای غربالگریِ آن آزمون‌های دیگری (ادرار ۲۴ساعته، بزاقِ نیمه‌شب، دگزامتازون) به کار می‌رود. " + DRUG_HIGH,
        action: urgencyAction(urgency, "این هفته با پزشک مطرح کنید.", "در نوبتِ عادی با پزشک مطرح کنید."),
        suggest: [],
        warnings: [],
      };
    },
  },
  {
    id: "cushing_screen_positive",
    match: (e) => adrenalAxis(e) === "cushing_screen_positive",
    build: (e) => {
      const f = adrenalFacts(e);
      const reads = ["CORTISOL_DST", "UFC", "CORTISOL_SAL"];
      const urgency = "routine";
      // P165 (US6): ACTHِ روی برگه نقل می‌شود، بی ادعای منشأ — مازادِ کورتیزول هنوز تأیید نشده (acthClause فقط برای cushing_likely).
      const acthTxt = f.acth != null ? `ACTH شما ${shownWith(e, "ACTH", f.acth, "pg/mL")} است؛ ACTH فقط وقتی برای پیدا کردنِ منشأ به کار می‌رود که مازادِ کورتیزول با آزمونِ دوم تأیید شده باشد. ` : "";
      return {
        pattern: "cushing_screen_positive",
        urgency,
        sources: ["ES_CUSHING_DX"],
        headline: "غربالگریِ کوشینگ مثبت است",
        must_say:
          `${hyperSignals(e, f)}. این یعنی یک آزمونِ غربالگری از حدِ معمول بیشتر است، نه اینکه کوشینگ تأیید شده باشد؛ افسردگی، چاقی، مصرفِ الکل و کم‌خوابی هم نتیجهٔ کاذب می‌دهند و معمولاً آزمون باید دوباره تکرار یا با آزمونِ دیگری تأیید شود. ` +
          acthTxt + METHOD_NOTE + DRUG_HIGH,
        action: urgencyAction(urgency, "این هفته با پزشک مطرح کنید.", "در نوبتِ عادی با پزشک مطرح کنید و فهرستِ داروهایتان را همراه ببرید."),
        suggest: [],
        warnings: [],
        explains: [...hyperExplains(f).filter((k) => reads.includes(k)), ...(f.acth != null ? ["ACTH"] : [])],
      };
    },
  },
  {
    id: "cushing_likely",
    match: (e) => adrenalAxis(e) === "cushing_likely",
    build: (e) => {
      const f = adrenalFacts(e);
      const reads = ["UFC", "CORTISOL_DST", "CORTISOL_SAL", "ACTH"];
      const urgency = "this_week";
      const a = acthClause(e, f);
      return {
        pattern: "cushing_likely",
        urgency,
        sources: ["ES_CUSHING_DX"],
        key_number: f.ufc,
        headline: "کورتیزولِ ادرارِ شما بسیار بالاست",
        must_say:
          `${hyperSignals(e, f)}. این بیش از ${UFC_VERY_FOLD} برابرِ حدِ معمول است و هم‌پوشانی با حالت‌های کاذب (مثل افسردگی یا چاقی) در این سطح بسیار کم است، پس بسیار مطرح‌کنندهٔ مازادِ کورتیزول است. ` +
          a.text + "این به‌تنهایی تشخیص نیست و پزشک با آزمون‌های بیشتر تأیید می‌کند. " + METHOD_NOTE + DRUG_HIGH,
        action: urgencyAction(urgency, "این هفته با پزشک مطرح کنید.", "در نوبتِ عادی با پزشک مطرح کنید."),
        suggest: a.suggest,
        warnings: [],
        explains: [...hyperExplains(f), ...a.explains].filter((k) => reads.includes(k)),
      };
    },
  },
  {
    id: "adrenal_discordant",
    match: (e) => adrenalAxis(e) === "adrenal_discordant",
    build: (e) => {
      const f = adrenalFacts(e);
      const reads = ["CORTISOL_AM", "CORTISOL_DST", "UFC", "CORTISOL_SAL"];
      const amShown = shownWith(e, "CORTISOL_AM", f.am, "µg/dL");
      // کفِ فوریت: اگر طرفِ «پایین» بسیار پایین است همان this_week می‌ماند — تناقض فوریت را پایین نمی‌آورد (N20).
      const urgency = f.am < AM_LIKELY_UGDL ? "this_week" : "routine";
      return {
        pattern: "adrenal_discordant",
        urgency,
        sources: ["ES_PAI_DX", "ES_CUSHING_DX"],
        headline: "نتایجِ کورتیزولِ شما با هم نمی‌خوانند",
        must_say:
          `${faName(reads[0])} شما ${amShown} و پایین است، در حالی که ${hyperSignals(e, f)} که بالاست. ` +
          "این دو نتیجه با هم نمی‌خوانند و هیچ‌کدام را نمی‌توان درست‌تر دانست: ممکن است ساعتِ نمونه‌گیری یا روشِ سنجش فرق داشته باشد، یا دارو و بیماری یکی را مخدوش کرده باشد. " +
          DRUG_LOW + DRUG_HIGH + "پزشک باید آزمون‌ها را کنارِ هم و در صورتِ لزوم دوباره تفسیر کند.",
        action: urgencyAction(urgency, "این هفته با پزشک مطرح کنید." + AI_RED_FLAG, "در نوبتِ عادی با پزشک مطرح کنید و هر دو نتیجه را نشان دهید."),
        suggest: [],
        warnings: [],
        explains: hyperExplains(f).filter((k) => reads.includes(k)),
      };
    },
  },
  // ─── P165 (US2): آلدوسترون / رنین / نسبت ───
  {
    id: "aldosterone_renin_result",
    match: (e) => !!e.aldoRenin,
    build: (e) => {
      const a = e.aldoRenin;
      const label = arrAxis(e);
      // واحدِ چاپ‌شده وقتی تبدیلی انجام نشده (N5): pmol/L هرگز «ng/dL» نوشته نمی‌شود.
      // مقدارِ سانسورشده («<0.2») همان‌طور که چاپ شده نقل می‌شود (N30).
      const aldoTxt = !a.aldo ? null : a.aldoRaw ? `${a.aldoRaw}${a.aldoUnit ? " " + a.aldoUnit : ""}`
        : a.aldoOk ? shownWith(e, "ALDO", a.aldo.value, "ng/dL") : `${fmtNum(a.aldo.value)}${a.aldoUnit ? " " + a.aldoUnit : ""}`;
      const praTxt = !a.pra ? null : `${a.praRaw ?? fmtNum(a.pra.value)}${a.praUnit ? " " + a.praUnit : ""}`;
      const arrTxt = a.arr == null ? null : a.arrIsFloor ? `بیشتر از ${fmtNum(a.arr)}` : fmtNum(a.arr);
      const explains = ["ALDO", "RENIN_PRA", "RENIN_DRC", "ARR_PRINTED"].filter((k) => gradedOf(e, k) || e.ungraded?.[k]);
      // P165 (N46/N57): یافتهٔ routine که هیچ ردیفِ غیرطبیعی‌ای را نمی‌خواند نمره را پایین نمی‌آورد (score.js).
      const neutral = explains.every((k) => !gradedOf(e, k)?.abnormal) && label !== "positive";
      const base = { pattern: "aldosterone_renin_result", sources: ["ES_PA_2016"], suggest: [], warnings: [], explains, ...(neutral ? { score_neutral: true } : {}) };
      if (label === "positive") {
        return {
          ...base,
          urgency: "this_week",
          headline: "غربالگریِ هیپرآلدوسترونیسمِ اولیه احتمالاً مثبت است",
          must_say:
            `آلدوسترونِ شما ${aldoTxt} و فعالیتِ رنین ${praTxt} است؛ نسبتِ محاسبه‌شدهٔ این دو ${arrTxt} است که از ${ARR_SCREEN_POSITIVE} کمتر نیست. ` +
            "این یعنی آزمونِ غربالگریِ «هیپرآلدوسترونیسمِ اولیه» (ترشحِ بیش‌ازحدِ آلدوسترون از غدهٔ فوق‌کلیه، یکی از علت‌های قابلِ درمانِ فشارِ خونِ بالا) احتمالاً مثبت است، نه اینکه تشخیص قطعی شده باشد. " +
            "پزشک معمولاً با آزمونِ تأییدی و در صورتِ لزوم تصویربرداری پیگیری می‌کند. بعضی داروهای فشارِ خون و ادرارآورها روی این نسبت اثر می‌گذارند؛ داروهایتان را به پزشک بگویید. " +
            aldoFloorTail(a) + kTail(e, label),
          action: "این هفته با پزشک (ترجیحاً متخصصِ غدد) مطرح کنید.",
        };
      }
      if (label === "secondary") {
        return {
          ...base,
          urgency: "routine",
          headline: "رنینِ بالا با نسبتِ پایینِ آلدوسترون به رنین",
          must_say:
            `رنینِ شما ${praTxt} بالاست و نسبتِ آلدوسترون به رنین ${fmtNum(a.arr)} پایین است؛ این الگو بیشتر با تحریکِ رنین از بیرونِ غدهٔ فوق‌کلیه (مثلاً داروهای ادرارآور، کم‌آبی یا تنگیِ شریانِ کلیه) جور است تا با ترشحِ خودسرانهٔ آلدوسترون. ` + kTail(e, label),
          action: "در نوبتِ عادی با پزشک مطرح کنید و فهرستِ داروهایتان را همراه ببرید.",
        };
      }
      if (label === "negative") {
        return {
          ...base,
          urgency: "routine",
          headline: "نسبتِ آلدوسترون به رنین از حدِ غربالگری پایین‌تر است",
          must_say: `آلدوسترونِ شما ${aldoTxt} و فعالیتِ رنین ${praTxt} است؛ نسبتِ محاسبه‌شدهٔ این دو ${fmtNum(a.arr)} است و از حدِ غربالگری (${ARR_SCREEN_POSITIVE}) پایین‌تر است. ` + kTail(e, label),
          action: "در نوبتِ عادی با پزشک مطرح کنید.",
        };
      }
      // نسبت ساخته نشد: ردیفِ تنها، واحدِ ناخوانا، رنینِ مستقیم یا نسبتِ چاپ‌شده — فقط نقل (بی‌حکم، بی‌فوریت).
      const parts = [];
      if (a.aldo) parts.push(rowSentence(e, "ALDO", aldoTxt, a.aldo.dir));
      if (a.pra) parts.push(rowSentence(e, "RENIN_PRA", praTxt, a.pra.dir));
      if (a.drc) parts.push(`رنینِ مستقیمِ شما ${fmtNum(a.drc.value)}${a.drc.unit ? " " + a.drc.unit : ""} است.`);
      if (a.printed) parts.push(`آزمایشگاه نسبتِ آلدوسترون به رنین را ${fmtNum(a.printed.value)} گزارش کرده است؛ مقیاسِ این عدد به واحدهایی بستگی دارد که آزمایشگاه تقسیم کرده و پزشک آن را با حدِ همان آزمایشگاه می‌خواند.`);
      const bothPresent = a.aldo && (a.pra || a.drc);
      if (bothPresent && a.conflict) parts.push("برای آلدوسترون یا رنین دو مقدارِ متفاوت روی برگه آمده؛ نسبت را حساب نکردیم و پزشک آن را با برگهٔ اصلی می‌خواند.");
      else if (bothPresent && a.arrIsFloor) parts.push(`نسبتِ این دو ${arrTxt} است، چون رنین به‌صورتِ «کمتر از» گزارش شده؛ این برای حکم دربارهٔ حدِ غربالگری کافی نیست و پزشک آن را با آزمایشگاهِ شما می‌خواند.`);
      else if (bothPresent && (a.aldoRaw || a.praRaw)) parts.push("آلدوسترون و رنین روی برگه هستند ولی یکی از آن‌ها به‌صورتِ «کمتر از / بیشتر از» گزارش شده و نسبتِ دقیق ساخته نمی‌شود؛ پزشک آن را با آزمایشگاهِ شما می‌خواند.");
      else if (bothPresent) parts.push("آلدوسترون و رنین روی برگه هستند ولی واحدِ یکی از آن‌ها برای محاسبهٔ نسبت قابلِ خواندن نیست؛ نسبت را حساب نکردیم و پزشک آن را با واحدِ آزمایشگاهِ شما می‌خواند.");
      else if (a.aldo && !a.printed) parts.push("این آزمایش معمولاً همراهِ فعالیتِ رنین و به‌صورتِ نسبت خوانده می‌شود؛ فعالیتِ رنین روی این برگه نیست.");
      else if ((a.pra || a.drc) && !a.printed) parts.push("این آزمایش معمولاً همراهِ آلدوسترون و به‌صورتِ نسبت خوانده می‌شود؛ آلدوسترون روی این برگه نیست.");
      return {
        ...base,
        urgency: "routine",
        headline: "آلدوسترون/رنین روی برگه هست",
        must_say: parts.join(" "),
        action: "در نوبتِ عادی با پزشک مطرح کنید.",
      };
    },
  },
  // ─── P165 (US3): هورمونِ رشد و IGF-1 ───
  // IGF-1 فقط با بازهٔ چاپیِ برگه سنجیده می‌شود؛ GH هرگز. IGF-1ِ بی‌بازه در «تفسیر نشدند» می‌ماند (این قاعده نمی‌خواندش).
  {
    id: "gh_igf1_result",
    match: (e) => !!gradedOf(e, "IGF1") || e.ungraded?.GH?.reason === "context",
    build: (e) => {
      const igf = gradedOf(e, "IGF1");
      const gh = e.ungraded?.GH?.reason === "context" ? e.ungraded.GH : null;
      const withUnit = (val, unit) => `${fmtNum(val)}${unit ? " " + unit : ""}`;   // واحدِ چاپ‌شده، نه فرضی (N5)
      const ghLine = gh ? `یک عددِ تکیِ هورمونِ رشد (${withUnit(gh.value, gh.unit)}) به‌تنهایی قابلِ تفسیر نیست، چون این هورمون در طولِ روز به‌صورتِ ضربانی ترشح می‌شود. ` : "";
      const explains = [...(igf ? ["IGF1"] : []), ...(gh ? ["GH"] : [])];
      const base = { pattern: "gh_igf1_result", suggest: [], warnings: [], explains, ...(!igf?.abnormal ? { score_neutral: true } : {}) };
      const v = igf ? withUnit(igf.value, igf.printedUnit) : null;
      // بازبینیِ پزشکی: IGF-1 در کودکی پایین‌تر و در بلوغ به‌طورِ طبیعی بالاتر از بازهٔ بزرگسال است، و بازهٔ چاپ‌شده اغلب
      //   بزرگسال است ⇒ زیرِ ۱۸ سال جهت را نقل می‌کنیم ولی علت (آکرومگالی / کمبود) نمی‌گوییم (N53).
      if (igf?.abnormal && e.age != null && e.age < 18) {
        return {
          ...base,
          urgency: "routine",
          headline: "IGF-1 با بازهٔ سن و بلوغ خوانده می‌شود",
          must_say:
            `IGF-1 فرزندتان ${v} است و ${igf.dir === "high" ? "بالاتر" : "پایین‌تر"} از بازهٔ چاپ‌شدهٔ برگه است. IGF-1 در کودکی به‌طورِ طبیعی پایین‌تر و در دورهٔ بلوغ بالاتر از بزرگسالان است، ` +
            "پس اگر بازهٔ چاپ‌شده مالِ همین سن نباشد، این عدد به‌تنهایی معنایی ندارد؛ پزشکِ کودک آن را با بازهٔ سن و مرحلهٔ بلوغ و با رشدِ قدی می‌خواند. " + ghLine,
          action: "در نوبتِ عادی به پزشکِ کودک نشان دهید.",
        };
      }
      if (igf?.abnormal && igf.dir === "high") {
        return {
          ...base,
          urgency: "this_week",
          headline: "IGF-1 بالاتر از بازهٔ چاپ‌شده است",
          must_say:
            `IGF-1 شما ${v} است و از بازهٔ چاپ‌شدهٔ برگه بالاتر است. IGF-1 بازتابِ میانگینِ ترشحِ هورمونِ رشد است و بالا بودنش می‌تواند نشانهٔ ترشحِ بیش‌ازحدِ هورمونِ رشد (آکرومگالی) باشد؛ ` +
            "این به‌تنهایی تشخیص نیست و پزشک معمولاً با آزمونِ مهارِ هورمونِ رشد با قند و بررسیِ هیپوفیز پیگیری می‌کند. " + ghLine,
          action: "این هفته با پزشک (ترجیحاً متخصصِ غدد) مطرح کنید.",
        };
      }
      if (igf?.abnormal && igf.dir === "low") {
        return {
          ...base,
          urgency: "routine",
          headline: "IGF-1 پایین‌تر از بازهٔ چاپ‌شده است",
          must_say:
            `IGF-1 شما ${v} و پایین‌تر از بازهٔ چاپ‌شده است. علت‌های مختلفی دارد: کمبودِ هورمونِ رشد، سوءتغذیه، بیماریِ کبد و کم‌کاریِ تیروئید. ` +
            igfLowCauses(e) + "کمبودِ هورمونِ رشد و سوءتغذیه از روی این برگه پیدا نیست و پزشک بررسی می‌کند. " + ghLine,
          action: "در نوبتِ عادی با پزشک مطرح کنید.",
        };
      }
      const adultCaveat = igf && gh && (e.age == null || e.age >= 18)
        ? "IGF-1 طبیعی کمبودِ هورمونِ رشد در بزرگسالان را کاملاً رد نمی‌کند؛ اگر پزشک به آن شک دارد، آزمونِ تحریکی لازم است. " : "";
      return {
        ...base,
        urgency: "routine",
        headline: igf ? "IGF-1 داخلِ بازهٔ چاپ‌شده است" : "هورمونِ رشد روی برگه هست",
        must_say: (igf ? `IGF-1 شما ${v} و داخلِ بازهٔ چاپ‌شدهٔ برگه است. ` : "") + adultCaveat + ghLine,
        action: "در نوبتِ عادی با پزشک مطرح کنید.",
      };
    },
  },
  // ─── P165 (US1): ۱۷-OHPِ نوزاد و کودک ───
  // adapter برای زیرِ ۱۶ سال دلیلِ neonatal_screen / adrenal_child می‌دهد (نه pediatric)، پس جملهٔ آرامش‌بخشِ پیش از بلوغ
  // هرگز به این عدد نمی‌چسبد. حدِ نوزادی عددی نداریم (Tietz فقط «چند صد برابر» می‌گوید؛ پرسشِ P165) ⇒ حکمِ بالا/پایین نمی‌دهیم،
  // فقط به حدِ برنامهٔ غربالگری ارجاع می‌دهیم. فوریتِ soon کفِ زمانی است، نه اورژانس (N26).
  {
    id: "ohp17_child_context",
    match: (e) => ["neonatal_screen", "adrenal_child"].includes(e.ungraded?.OHP17?.reason),
    build: (e) => {
      const u = e.ungraded.OHP17;
      // بازبینیِ پزشکی (N5): ۱۷-OHPِ nmol/L همان‌طور که چاپ شده نقل می‌شود (حدِ غربالگری اغلب nmol/L است).
      const v = shownWith(e, "OHP17", u.value, "ng/mL");
      const sodiumOrK = ["NA", "K"].filter((k) => !gradedOf(e, k) && !e.ungraded?.[k]);
      if (u.reason === "neonatal_screen") {
        const lead = e.age === 0 ? "اگر این نمونه در روزهای اولِ تولد گرفته شده، " : "";
        return {
          pattern: "ohp17_child_context",
          urgency: "soon",
          headline: "۱۷-هیدروکسی‌پروژسترونِ نوزاد باید با حدِ برنامهٔ غربالگری خوانده شود",
          must_say:
            `${lead}۱۷-هیدروکسی‌پروژسترونِ نوزاد ${v} است. این آزمایش در نوزادان برای غربالگریِ «هیپرپلازیِ مادرزادیِ آدرنال» انجام می‌شود و حدِ آن به وزنِ هنگامِ تولد و سنِ نوزاد در زمانِ نمونه‌گیری بستگی دارد؛ ` +
            // N58: سنِ صحیحِ ۰ ⇒ *هر* جمله شرطی است، نه فقط اولی.
            `${lead ? "در این صورت " : ""}این نتیجه را بدونِ تأخیر به پزشکِ نوزاد یا مرکزِ غربالگری نشان دهید تا با حدِ برنامهٔ غربالگری مقایسه شود. ` +
            "اگر نوزاد خوب شیر نمی‌خورد، استفراغ می‌کند یا بی‌حال و خواب‌آلود است، همان روز نوزاد را به اورژانس ببرید.",
          action: "این نتیجه را بدونِ تأخیر به پزشکِ نوزاد یا مرکزِ غربالگری نشان دهید.",
          suggest: sodiumOrK.map(faName),
          warnings: [],
          explains: ["OHP17"],
        };
      }
      // P165-D13 (تصمیمِ کاربر ۲۰۲۶-۱۱-۲۰): بالاتر از سقفِ بازهٔ چاپی (adapter، عددِ چاپ‌شده با بازهٔ چاپ‌شده — N12) ⇒ جهت گفته می‌شود.
      //   بازهٔ کودک پایین‌تر از بزرگسال است، پس «بالاتر از بازهٔ چاپی» در هر حال بالاست؛ «داخلِ بازه» ادعا نمی‌شود.
      // بازبینیِ پزشکی: علت‌ها به سن بسته‌اند — آدرنارکِ زودرس فقط پیش از ۹ سال؛ CAH بی‌قیدِ «دیررس» (عددِ خیلی بالا در نوپا می‌تواند کلاسیک باشد)؛
      //   دخترِ ≥ ۱۰ سال: مرحلهٔ چرخه روی ۱۷-OHP اثر دارد.
      const ohpCauses = `«هیپرپلازیِ مادرزادیِ آدرنال»${e.age < 9 ? " یا فعال‌شدنِ زودرسِ این غده" : ""}`;
      const cycleNote = e.sex === "F" && e.age >= 10 ? "اگر دوره‌های قاعدگی شروع شده، مرحلهٔ چرخه هم روی این عدد اثر دارد و پزشک آن را در نظر می‌گیرد. " : "";
      // P165-D-R2 (تصمیمِ کاربر ۲۰۲۶-۱۱-۲۰): this_week، هم‌ترازِ DHEA-Sِ کودک — ۱۷-OHP اختصاصی‌ترِ CAH است.
      if (u.printed_high) return {
        pattern: "ohp17_child_context",
        urgency: "this_week",
        headline: "۱۷-هیدروکسی‌پروژسترونِ فرزندتان از بازهٔ چاپ‌شده بالاتر است",
        must_say:
          `۱۷-هیدروکسی‌پروژسترونِ فرزندتان ${v} است و از سقفِ بازهٔ چاپ‌شده روی برگه بالاتر است. این هورمون از غدهٔ فوق‌کلیه (آدرنال) می‌آید؛ ` +
          `مقدارِ بالا در کودک می‌تواند با ${ohpCauses} جور باشد و به‌تنهایی تشخیص نیست. ` + cycleNote +
          "پزشکِ کودک، ترجیحاً متخصصِ غددِ کودکان، آن را با بازهٔ همان سن و در صورتِ لزوم با آزمونِ تحریکی بررسی می‌کند.",
        action: "این هفته با پزشکِ کودک یا متخصصِ غددِ کودکان مطرح کنید.",
        suggest: [],
        warnings: [],
        explains: ["OHP17"],
      };
      return {
        pattern: "ohp17_child_context",
        urgency: "routine",
        headline: "۱۷-هیدروکسی‌پروژسترون با بازهٔ سنِ کودک خوانده می‌شود",
        must_say:
          `۱۷-هیدروکسی‌پروژسترونِ فرزندتان ${v} است. این هورمون از غدهٔ فوق‌کلیه (آدرنال) می‌آید و مثلِ هورمون‌های بلوغ تفسیر نمی‌شود؛ ` +
          "بازهٔ طبیعی‌اش به سن بستگی دارد و پزشکِ کودک آن را با بازهٔ همان سن می‌خواند.",
        action: "این مقدار را در نوبتِ عادی به پزشکِ کودک نشان دهید.",
        suggest: [],
        warnings: [],
        explains: ["OHP17"],
      };
    },
  },
];
