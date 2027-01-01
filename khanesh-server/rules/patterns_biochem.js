import { isYoungChild } from "./neonatal.js";
import { onInpatient } from "./inpatient.js";
import { serologyReactive, qualPositive, qualValue, titreFa, hasInflammation, whoFerritinThreshold, whoInflamIronDeficiency, urinePositive, urineCellCount, urineGrade, isNephrotic, isGlomerulonephritis, isDIC, val, rankOf, levelGrade, albLowMarker, amylaseEmergencyOwns, biliEmergencyOwns , urineBiliSentence , urineBiliState, macroMcvCut, has, BILI_T_EMERGENCY_MGDL, cholestaticJaundice } from "./patterns_utils.js";
import { faName } from "./names.js";
import { preanalyticalCaveats, attachPreanalytical, pseudoHyponaOsm } from "./preanalytical.js";
import { repeatDeltaFa } from "./biovar.js";
import { ADULT_REFS } from "./refs.js";
import { mineralAxis, caCritical } from "./patterns_mineral_bone.js";
import { isNeonate } from "./neonatal.js";
import { SURVIVAL_LIMITS, parseReference } from "./units.js";
import { THYROTOX_RECHECK_FA } from "./patterns_utils.js";
import { acidBaseDoubt, acidBaseNeutralFa, pco2Row, phSayFa, pco2QuoteFa, SAMPLE_TYPE_FA, ACID_BASE_WARNING_FA, bloodNotAcid, acidBaseReading, ketoneReading, ketoneSentenceFa, bicarbKetoneClauseFa, ketoneStripNegative } from "./patterns_utils.js";
import { overtThyrotoxicosis, hyperAction } from "./patterns_endocrine_rheum.js";
import { canBePregnant, qualVerdict, ungradedFa, ckChildFlag, CK_CHILD_SENTENCE, CK_CHILD_ACTION, ferritinBelowIdCut, hbVariantState, HB_VARIANT_FA, absQuoteFa, ckPrintedNote } from "./patterns_utils.js";
import { hemolysisRuleFires, hemolyticAnemiaFires } from "./patterns_hematology.js";   // P105 (M7): ژیلبرِ «بی‌خطرترین» کنارِ همولیزِ فعال گفته نمی‌شود

// P173 (specs/028 US2): متنِ dka_pattern. وضعیتِ قند از topGlucose (ناشتا، تصادفی یا دوساعته): ≥ ۲۵۰، همه زیرِ ۲۵۰، یا نبود (N4).
//   پیش‌تر «ترکیب قند خون بسیار بالا» کنارِ FBS 70 یا بی‌هیچ قندی گفته می‌شد، و کتونی که شرط را ساخته بود نقل نمی‌شد (N52).
//   بیرون از build است (RULE_READS، N56). با قندِ زیرِ ۲۵۰ یا بی‌قند، شرط فقط از «بی‌کربناتِ پایین + کتونِ مثبت» می‌آید.
function dkaSay(e, glu) {
  const hco3 = e.graded.find((g) => g.test === "HCO3");
  const hco3Low = hco3?.abnormal && hco3.dir === "low";
  const kr = ketoneReading(e);
  const ketSay = ketoneSentenceFa(kr);
  if (glu && glu.value >= 250) {
    // بازبینیِ بالینیِ P183 (N20): pH و بی‌کربنات، شدتِ همین اورژانس، زیرِ «موارد دیگر (جدا از دستور اورژانسی)» می‌افتادند.
    const ph = e.graded.find((g) => g.test === "PH");
    // P193 (برگهٔ S08): «pHِ خون 7.1 … و بی‌کربنات 9 … است» بی‌حکم بود؛ بیمار نمی‌خواند که خون اسیدی شده. جهت از graded.dir.
    //   P194-R: هر جمله کامل و جدا (پیش‌تر «… شده است است.» وقتی بی‌کربنات نبود).
    const ab = [ph && phSayFa(ph), hco3 && `بی‌کربنات ${hco3.value}${hco3.range ? ` (حد طبیعی ${hco3.range})` : ""} ${hco3.abnormal ? `${hco3.dir === "low" ? "پایین‌تر" : "بالاتر"} از حد طبیعی` : "در محدوده"} است.`].filter(Boolean);
    // بازبینیِ بالینیِ P183-R (N21): بی‌کربناتِ بالا کنارِ «کتواسیدوز» گفته می‌شود که خلافِ اسیدی‌شدن است.
    // P194: PCO2ِ پایین کنارِ pHِ اسیدی و بی‌کربناتِ پایین = جبرانِ تنفسی (تنفسِ تند و عمیق)؛ بی pHِ پایین ادعا نمی‌شود (N12).
    const pc = pco2Row(e);
    const comp = pc?.abnormal && pc.dir === "low" && ph?.abnormal && ph.dir === "low" && hco3Low
      ? `فشارِ دی‌اکسیدِ کربن (PCO2) ${pc.value}${pc.range ? ` (بازهٔ چاپ‌شدهٔ برگه ${pc.range})` : ""} هم پایین‌تر از حد طبیعی است؛ یعنی بدن با تند و عمیق نفس‌کشیدن بخشی از این اسید را جبران می‌کند. ` : "";
    const hiBic = hco3?.abnormal && hco3.dir === "high" && !(ph?.abnormal && ph.dir === "low") ? "بی‌کربناتِ بالاتر از حد طبیعی با اسیدی‌شدنِ خون جور نیست و پزشک آن را کنارِ گازِ خون می‌سنجد. " : "";
    return `قند خون شما ${glu.value} است${glu.range ? ` (حد طبیعی ${glu.range})` : ""}. ` + (ab.length ? `${ab.join(" ")} ` : "") + comp + hiBic + (ketSay ? ketSay + " " : "") +
      "ترکیب قند خون بسیار بالا" +
      // «قند بالا، وجود کتون می‌تواند» بی «و» می‌ماند وقتی بی‌کربنات پایین نبود.
      (kr.state === "present" ? (hco3Low ? "، وجود کتون" : " و وجود کتون") : "") +
      (hco3Low ? (bloodNotAcid(e) ? "، و بی‌کربناتِ پایین" : "، و اسیدی شدن خون") : "") +
      " می‌تواند نشانه‌ی وضعیتی به نام «کتواسیدوز دیابتی» باشد که نیاز به رسیدگی فوری پزشکی دارد. " +
      "این وضعیت به‌خصوص در افراد دیابتی و هنگام بیماری یا نرسیدن انسولین رخ می‌دهد.";
  }
  const CLAIM = "این ترکیب می‌تواند نشانهٔ تجمعِ کتون در خون (کتواسیدوز) باشد و نیاز به رسیدگیِ فوریِ پزشکی دارد.";
  const bic = hco3 ? `بی‌کربناتِ خونِ شما ${hco3.value} است و پایین‌تر از حد طبیعی. ` : "";
  // P194-R3: شاخهٔ بی‌قندِ بالا هم pH را با حکمش می‌گوید (پیش‌تر pHِ 7.3 به «توضیح نداریم» می‌رفت).
  const phG = e.graded.find((g) => g.test === "PH");
  const lead = (ketSay ? ketSay + " " : "") + bic + (phG ? phSayFa(phG) + " " : "");
  if (glu) return lead + `قندِ خون شما ${glu.value} است و در حدِ بسیار بالا نیست. ` + CLAIM + " کتواسیدوز با قندِ نه‌چندان بالا هم رخ می‌دهد، مثلاً در گرسنگیِ طولانی، مصرفِ الکل یا دیابت.";
  return lead + "قندِ خون روی این برگه نیست و باید همین حالا اندازه‌گیری شود. " + CLAIM + " از علت‌های کتواسیدوز دیابت، گرسنگیِ طولانی و مصرفِ الکل است.";
}

// P195/P195-R (S09، N21): پتاسیمِ بالای غیربحرانی کنارِ کراتینین/ACRِ بالای همان برگه. جملهٔ داروی ACE/ARB فقط کنارِ ACRِ بالا
//   (همان‌جا که albuminuria_pattern داروی محافظِ کلیه را پیشنهاد می‌دهد)، نه در بارداری (منع دارد)، و هیچ‌کدام برای بیمارِ دیالیزی (P72).
function kidneyTieFa(e, on) {
  const hiK = (k) => e.graded.some((g) => g.test === k && g.abnormal && g.dir === "high");
  if (!on || (Array.isArray(e.conditions) && e.conditions.includes("dialysis"))) return "";
  const acr = hiK("ACR");
  if (!acr && !hiK("CREAT")) return "";
  return ` روی همین برگه نشانهٔ درگیریِ کلیه هم هست (${acr ? "آلبومینِ ادرارِ بالا" : "کراتینینِ بالا"})، که با این علت جور درمی‌آید.` +
    (acr && !e.pregnant ? " داروهای ACE و ARB که برای محافظت از کلیه به کار می‌روند پتاسیم را بیشتر بالا می‌برند؛ پیش از شروع یا تغییرِ دوزِ آن‌ها پزشک پتاسیم را دوباره می‌سنجد." : "");
}

// P154: کراتینین و گلبول سفیدِ بالا کنارِ DKA فقط «عدد» می‌گرفتند (زیرِ blocker پنهان و در «موارد دیگر» بی‌ارتباط). DKA مالکِ توضیحشان می‌شود.
function dkaCompanionTail(e) {
  const hi = (k) => { const g = e.graded.find((x) => x.test === k); return g?.abnormal && g.dir === "high" ? g : null; };
  const cr = hi("CREAT"), wbc = hi("WBC"), neu = hi("NEUT_ABS");   // P157: نوتروفیلِ مطلقِ بالا همان افزایشِ گلبول سفید است؛ بی‌نام‌بردن به «توضیح داده نشدند» می‌رفت
  const q = (g, n) => `${n} ${g.value}${g.range ? ` (حد طبیعی ${g.range})` : ""}`;
  const parts = [];
  if (cr) parts.push(`کم‌آبیِ بدن در این وضعیت شایع است و می‌تواند ${q(cr, "کراتینین")} را بالا ببرد، ولی اگر بعد از رفع کم‌آبی بالا ماند، پزشک کلیه را جداگانه بررسی می‌کند`);
  if (wbc) parts.push(`خودِ بیماری و استرسِ بدن می‌تواند ${q(wbc, "گلبول سفید")} را بالا ببرد${neu ? ` (بخشِ اصلیِ این افزایش از نوتروفیل‌هاست: ${absQuoteFa(e, "NEUT_ABS", "نوتروفیل مطلق", neu, false)})` : ""}؛ ولی عفونت یکی از محرک‌های رایجِ کتواسیدوز است و پزشک آن را جداگانه بررسی می‌کند`);
  if (neu && !wbc) parts.push(`استرسِ بدن می‌تواند ${absQuoteFa(e, "NEUT_ABS", "نوتروفیل مطلق", neu, false)} را بالا ببرد`);
  const nums = (cr ? 1 : 0) + (wbc ? 1 : 0) + (neu ? 1 : 0);   // P158: شمارش از تعدادِ عددهای نام‌برده (نوتروفیلِ داخلِ جملهٔ WBC هم عدد است)
  const again = nums > 2 ? "این اعداد" : nums === 2 ? "هر دو عدد" : "این عدد";
  return parts.length ? " " + parts.join("؛ ") + `. ${again} را بعد از درمان دوباره می‌سنجند.` : "";
}

// P150 (برگهٔ «مرد ۴۷ ساله، قند ۴۸۵»): TG ≥ ۵۰۰ با آمیلاز/لیپازِ بالا. زیرِ blockerِ DKA هر دو یافته حذف می‌شدند و TG ۱۱۵۰ «توضیحِ آماده نداریم» می‌گرفت.
const tgSevereOf = (e) => (val(e).TG ?? 0) >= 500;   // P158: همان حدِ شاخهٔ lipid بدونِ استثنای سنی تا keep_under_blocker در هر دو یکی باشد
function tgPancreasTail(e) {
  if (!tgSevereOf(e)) return "";
  const hi = (k) => { const g = e.graded.find((x) => x.test === k); return g?.abnormal && g.dir === "high" ? g : null; };
  const amy = hi("AMYLASE"), lps = hi("LIPASE");
  if (!amy && !lps) return "";
  const t = val(e);
  const nums = `تری‌گلیسرید ${t.TG}` + (amy ? ` و آمیلاز ${amy.value}` : "") + (lps ? ` و لیپاز ${lps.value}` : "");
  const lpsNormal = !lps && e.graded.some((x) => x.test === "LIPASE" && !x.abnormal);
  const gluHigh = (t.GLU_F ?? 0) >= 250 || (t.GLU_RANDOM ?? 0) >= 250;
  return ` ${nums} هم‌زمان بالاست؛ تری‌گلیسریدِ خیلی بالا خودش از علت‌های التهاب لوزالمعده است، پس این دو را کنارِ هم ببینید و به پزشک بگویید.` +
    (gluHigh ? " قندِ بسیار بالا و کتواسیدوز هم می‌توانند تری‌گلیسرید و آمیلاز را بالا ببرند." : "") +
    (lpsNormal ? " لیپازِ طبیعی احتمالِ التهابِ لوزالمعده را کمتر می‌کند، اما در این سطحِ تری‌گلیسرید کنارش نمی‌گذارد." : "");
}

/**
 * پیش‌شرطِ الگوی زنجیره‌ایِ منیزیم: منیزیمِ پایین به‌همراه پتاسیم یا کلسیمِ پایین.
 *
 * ⚠️ عمداً یک‌جا تعریف شده و دو مصرف‌کننده دارد: `magnesium_depletion` که با آن
 *    فعال می‌شود، و `magnesium_abnormal` که با نقیضش. اگر هرکدام شرطِ خودش را
 *    inline می‌داشت، اولین ویرایشِ بعدی انحصار را می‌شکست و بیمار دو یافتهٔ
 *    منیزیمی می‌گرفت که یکی‌شان پیامِ «اول منیزیم» را رقیق می‌کرد.
 */
function mgChain(e) {
  const mg = e.graded.find((g) => g.test === "MG");
  if (!(mg?.abnormal && mg.dir === "low")) return false;
  const k = e.graded.find((g) => g.test === "K");
  const ca = e.graded.find((g) => g.test === "CA");
  return Boolean((k?.abnormal && k.dir === "low") || (ca?.abnormal && ca.dir === "low"));
}

// N4/N18 (لایهٔ ۲): «اولین مقدارِ موجود» (GLU_F ?? GLU_2H ?? GLU_RANDOM) به‌جای «کمترین» — FBS 90 کنارِ قندِ تصادفیِ 45 قندِ پایین را
//   نمی‌دید و فقط «توضیح آماده نداریم» می‌گرفت. خطرِ هایپوگلیسمی را کمترین مقدارِ اندازه‌گیری‌شده تعیین می‌کند.
function lowestGlucose(...vals) {
  const xs = vals.filter((x) => x != null);
  return xs.length ? Math.min(...xs) : null;
}
// P143 (D4): قندِ < ۵۴ (سطحِ ۲ِ hypoglycemia)، بیرونِ نوزادی — مرزِ تقسیمِ insulin_result / hypoglycemia_insulin_not_suppressed.
// Second review: C-peptide 6 (high) at glucose 45 with no insulin row was told «پایین بودنِ سی‌پپتید… انتظار می‌رود»,
//   the reverse direction (N12). A C-peptide that is not low with no insulin row is the same "not suppressed" shape.
function insulinNotSuppressed(e) {
  if (!insulinLowGlucose(e)) return false;
  const ins = e.graded.find((g) => g.test === "INSULIN");
  const cp = e.graded.find((g) => g.test === "C_PEPTIDE");
  return ins ? ins.dir !== "low" : !!cp && cp.dir !== "low";
}
function insulinLowGlucose(e) {
  // A newborn has its own glucose range (P107l). The engine's "low" stands for < 54 (neonatal hyperinsulinism is real).
  if (isNeonate(e.age)) return e.graded.some((g) => ["GLU_F", "GLU_2H", "GLU_RANDOM"].includes(g.test) && g.abnormal && g.dir === "low");
  const t = val(e);
  const g = lowestGlucose(t.GLU_F, t.GLU_2H, t.GLU_RANDOM);
  return g != null && g < 54;
}

// ~۱۰× سقفِ مرجع: ALT > ۳۶۰ (سقف ≈۳۶) یا AST > ۳۳۰ (سقف ≈۳۳) — عددِ P72 (تصمیمِ کاربر)، یک تعریف برای liver_pattern و هم‌ردیفانش.
// P107: سقفِ بازهٔ درجه‌بندی‌شده («7–41» ⇒ 41). عددِ جدا از refs.js ساخته نمی‌شود.
function rangeUpper(x) {
  const n = String(x?.range ?? "").split(/[–-]/).map(Number).filter(Number.isFinite);
  return n.length >= 2 ? n[n.length - 1] : null;
}
const timesUln = (x) => { const u = rangeUpper(x); return x && u ? x.value / u : null; };
/** قانونِ Hy (FDA DILI 2009): AT > ۳×ULN + بیلی‌روبینِ تام > ۲×ULN + ALP < ۲×ULN (یا سنجیده‌نشده). ⇒ { bili } | null */
function hyLawPattern(e) {
  const f = (k) => e.graded.find((g) => g.test === k);
  const at = Math.max(timesUln(f("ALT")) ?? 0, timesUln(f("AST")) ?? 0);
  const bt = f("BILI_T");
  const alpX = timesUln(f("ALP"));
  if (!(at > 3) || !((timesUln(bt) ?? 0) > 2) || (alpX != null && alpX >= 2)) return null;
  // بازبینیِ Opus (M2): FDA می‌گوید پیش از «قانون Hy» همولیز/گیلبر/عضله باید کنار گذاشته شود ⇒ بیلی‌روبینِ مستقیمِ طبیعی،
  //   همولیزِ فعال یا CK بالا (AST از عضله) ⇒ این جمله ساخته نمی‌شود (فوریت همان this_week می‌ماند).
  const bd = f("BILI_D");
  if ((bd && !bd.abnormal) || hemolysisRuleFires(e)) return null;
  const ck = f("CK");
  if (ck?.abnormal && ck.dir === "high") return null;
  return { bili: bt.value };
}
/** ALT/AST ِ بالا همه < ۲×ULN و ALP بالا نیست (ACG 2017: borderline). */
// ═══ P148 (تصمیمِ کاربر ۲۰۲۶-۱۱-۱۴، برگهٔ گریوز؛ ATA 2016): آنزیمِ کبدِ خفیف کنارِ پرکاریِ آشکارِ تیروئید ═══
// ALP < ۱٫۵×ULN، ALT/AST < ۲×ULN، بیلی‌روبینِ بالا نیست ⇒ پرکاری علتِ محتمل گفته می‌شود (ALP از استخوان)؛ «مسیرِ صفرا»، سونوگرافی و
//   هشدارِ الکل نمی‌آیند و GGT (جداکنندهٔ کبد از استخوان) می‌ماند. آستانه‌های ۱٫۵ و ۲ پیشنهادِ همین تصمیم‌اند، نه عددِ راهنما.
//   بیرونِ build تا کلیدها در RULE_READS نیایند (N56).
const THYRO_LIVER_ALP_MAX = 1.5, THYRO_LIVER_AT_MAX = 2;
function liverThyroCtx(e) {
  if (!overtThyrotoxicosis(e)) return null;
  const f = (k) => e.graded.find((g) => g.test === k);
  const hi = (x) => x?.abnormal && x.dir === "high";
  const bt = f("BILI_T"), alp = f("ALP");
  if (hi(bt)) return null;
  for (const k of ["ALT", "AST"]) { const x = f(k); if (hi(x) && !(timesUln(x) < THYRO_LIVER_AT_MAX)) return null; }
  if (hi(alp) && !(timesUln(alp) < THYRO_LIVER_ALP_MAX)) return null;
  const alpHigh = hi(alp);
  return {
    alpHigh,
    sentence: `پرکاری تیروئید (که روی همین برگه هست) خودش می‌تواند آنزیم‌های کبد${alpHigh ? " و آلکالن فسفاتاز (از استخوان، نه از کبد)" : ""} را کمی بالا ببرد.` +
      (alpHigh ? " GGT نشان می‌دهد آلکالن فسفاتاز از کبد است یا از استخوان." : "") + " این آزمایش‌ها پس از کنترلِ تیروئید تکرار شوند.",
  };
}
// P148 (تصمیمِ کاربر): کلسیمِ کمی بالا (< ۱۱ mg/dL، آستانهٔ پیشنهادیِ همین تصمیم) کنارِ پرکاریِ آشکار ⇒ اثرِ گردشِ استخوان اول گفته می‌شود.
const THYRO_CA_MAX = 11;
function caThyroCtx(e) {
  const ca = e.graded.find((g) => g.test === "CA");
  return overtThyrotoxicosis(e) && ca?.abnormal === true && ca.dir === "high" && ca.value < THYRO_CA_MAX;
}
// P148: «بیش از دو برابر» فقط وقتی یکی از ALT/AST/ALP واقعاً ≥ ۲×ULN است؛ پیش‌تر هر ALPِ بالا «مرزی» را خاموش می‌کرد و همین جمله را
//   می‌ساخت (ALT ۱٫۸×، ALP ۱٫۱×). ALP هم شمرده می‌شود (بازبینیِ advisor): ALT 50 + ALP 700 تصویرِ صفراویِ آشکار است.
function liverAtOver2x(e) {
  return ["ALT", "AST", "ALP"].some((k) => { const x = e.graded.find((g) => g.test === k); return x?.abnormal && x.dir === "high" && timesUln(x) >= 2; });
}
function liverBorderline(e) {
  const f = (k) => e.graded.find((g) => g.test === k);
  const highs = ["ALT", "AST"].map(f).filter((x) => x?.abnormal && x.dir === "high");
  const alp = f("ALP");
  if (!highs.length || (alp?.abnormal && alp.dir === "high")) return false;
  // بازبینیِ Opus (H2): ACG 2017 راهنمای بزرگسالِ غیرباردار است ⇒ کودک (< ۱۶) و بارداریِ اعلام‌شده «مرزی» نمی‌گیرند
  //   (HELLP/کبدِ چربِ حاملگی با ALT/AST < ۲×ULN هم می‌آید).
  if ((typeof e.age === "number" && e.age < 16) || e.context?.pregnant || e.pregnant) return false;
  // (M4) نشانهٔ دیگرِ کبد/انعقاد/پلاکت یا هر بیلی‌روبینِ بالا کنارِ آنزیم ⇒ «مرزی و شایع» درست نیست ⇒ همان this_week.
  const bt = f("BILI_T");
  if (bt?.abnormal && bt.dir === "high") return false;
  const alb = f("ALB"), plt = f("PLT"), inr = f("INR"), pt = f("PT");
  if ((alb?.abnormal && alb.dir === "low") || (plt?.abnormal && plt.dir === "low") || (inr?.abnormal && inr.dir === "high") || (pt?.abnormal && pt.dir === "high")) return false;
  return highs.every((x) => { const r = timesUln(x); return r != null && r < 2; });
}

// P134-G5: «<برچسب> <عدد> (حد طبیعی <بازه>) است. » از ردیفِ graded؛ ردیفِ ناموجود ⇒ "".
function valueRangeFa(e, key, label, tail = " است. ") {
  const g = e.graded.find((x) => x.test === key);
  return g ? `${label} ${g.value}${g.range ? ` (حد طبیعی ${g.range})` : ""}${tail}` : "";
}

const NH3_KEY = "NH3";   // بیرون از must_say تا گاردِ زبان (M38) کلید را رشتهٔ بیمارپسند نشمارد

// P134-G1: نشانه‌های غیرطبیعیِ cirrhosis_pattern با عدد و بازه (جهتِ هرکدام از graded.dir — N12).
function cirrhosisNumbers(e) {
  const parts = [["ALB", "low"], ["PLT", "low"], ["BILI_T", "high"], ["INR", "high"]]
    .map(([k, d]) => e.graded.find((g) => g.test === k && g.abnormal && g.dir === d))
    .filter(Boolean)
    .map((g) => `${faName(g.test)} ${g.value} (حد طبیعی ${g.range})`);
  return parts.length ? `روی برگهٔ شما ${parts.join("، ")} است. ` : "";
}

// cirrhosis_pattern (جابه‌جاشده بی‌تغییر تا liver_synthetic_dysfunction هم بخواندش — N20).
function cirrhosisFires(e) {
  const t = val(e);
  // ⚠️ عمداً albLowMarker و نه `abnormal && dir === "low"`: این قاعده با
  //    حدِ پایینِ ۳.۵ نوشته شده بود و وقتی بازهٔ مرجع به هنری (۳.۹) رفت،
  //    بی‌سروصدا شل شد. رجوع به توضیحِ ALB_LOW_MARKER_GDL در patterns_utils.js.
  // P147-۷ (تصمیمِ کاربر ۲۰۲۶-۱۱-۱۴): وقتی پروتئینوریِ شدید آلبومینِ پایین را توضیح می‌دهد (nephrotic_pattern)، آلبومین نشانهٔ کبد
  //   شمرده نمی‌شود — برگهٔ لوپوس (آلبومین از ادرار، پلاکت از پان‌سیتوپنی، بیلی‌روبین از همولیز) «بیماری مزمن کبد» می‌گرفت.
  const albLow = albLowMarker(e) && !isNephrotic(e);
  const plt = e.graded.find((g) => g.test === "PLT");
  const pltLow = plt?.abnormal && plt.dir === "low";
  const bili = e.graded.find((x) => x.test === "BILI_T");
  const biliHigh = bili?.abnormal && bili.dir === "high";
  const inrHigh = t.INR != null && t.INR > 1.3;
  // نیاز به حداقل ۳ نشانه از ۴ برای احتیاط (این تشخیص سنگینی است)
  return [albLow, pltLow, biliHigh, inrHigh].filter(Boolean).length >= 3;
}

// P134-۱ (specs/022، تصمیمِ کاربر ۲۰۲۶-۱۱-۱۱؛ Tietz فصلِ ۳۷ ص ۷۰۲، خلاصهٔ تأییدنشده: آلبومین و PT نشانگرِ ساختِ کبدند):
//   آلبومینِ پایین + INR/PTِ بالا + ALT/ASTِ بالا سه کارتِ جدا می‌گرفت و هیچ‌کدام آن‌ها را به هم وصل نمی‌کرد. بی‌عددِ تازه؛
//   فقط وقتی سیروز (۳ از ۴) فعال نیست. فوریت this_week (هم‌سطحِ اجزا؛ انعقاد فوریتِ خودش را جدا نگه می‌دارد).
function liverSyntheticRows(e) {
  const f = (k, d) => e.graded.find((g) => g.test === k && g.abnormal && g.dir === d);
  const alb = f("ALB", "low");
  const coag = f("INR", "high") ?? f("PT", "high");
  const enz = f("ALT", "high") ?? f("AST", "high");
  return alb && coag && enz && !cirrhosisFires(e) ? { alb, coag } : null;
}

// P134-۲ (specs/022، تصمیمِ کاربر ۲۰۲۶-۱۱-۱۱؛ Tietz جدولِ ۳۷٫۲، خلاصهٔ تأییدنشده): آنزیم > ۵۰× سقف با ALPِ نه‌بالا الگوی آسیبِ سمی
//   یا ایسکمیک است. فقط جمله در liver_pattern (فوریت از پیش اورژانس/soon است؛ یک یافته، یک تصمیم — N20).
const ISCHEMIC_TOXIC_FOLD = 50;
function ischemicToxicRange(e) {
  const f = (k) => e.graded.find((g) => g.test === k);
  const x = Math.max(timesUln(f("ALT")) ?? 0, timesUln(f("AST")) ?? 0);
  const alp = f("ALP");
  return x > ISCHEMIC_TOXIC_FOLD && !(alp?.abnormal && alp.dir === "high");
}
const ISCHEMIC_TOXIC_SENTENCE = "وقتی آنزیم‌ها بیش از پنجاه برابرِ حدِ بالا می‌رسند، علاوه بر التهابِ حادِ ویروسی، آسیبِ ناشی از دارو یا سم (به‌ویژه مصرفِ زیادِ استامینوفن) و نرسیدنِ خونِ کافی به کبد (افتِ شدیدِ فشار، شوک یا نارساییِ قلب) از علت‌های شایعِ این حدند؛ هر دارو، مکمل یا مقدارِ استامینوفنی را که در روزهای اخیر مصرف کرده‌اید به پزشک بگویید. ";

// P134-G4 (specs/022؛ Tietz فصلِ ۳۷ ص ۷۰۴ و ۷۱۰، خلاصهٔ تأییدنشده): AST بالاتر از ALT بی‌CK روی برگه ⇒ منشأ عضلانی هم نام برده شود.
//   فقط زیرِ آسیبِ شدید (نه ~۱۰×، نه Hy، نه درجهٔ ≥ ۳) و فقط وقتی ALT سنجیده شده (N4).
function astLeadNoCk(e, { alt, ast, marked, hy, maxG }) {
  const ckOnSheet = e.graded.some((g) => g.test === "CK") || !!e.ungraded?.CK || !!e.noRef?.includes("CK");
  return !ckOnSheet && !marked && !hy && maxG < 3 && !!alt && !!(ast?.abnormal && ast.dir === "high") &&
    (!alt.abnormal || ast.value > alt.value);
}
const AST_LEAD_SENTENCE = "AST بیشتر از ALT بالا رفته است. این الگو همیشه از کبد نیست: AST در عضله هم ساخته می‌شود و ورزشِ سنگین یا آسیبِ عضله در چند روزِ اخیر (به‌ویژه در افرادِ جوان و پرتحرک) هم آن را بالا می‌برد. از سوی دیگر، ASTِ بالاتر از ALT در مصرفِ الکل و بیماری‌های مزمن‌ترِ کبد هم دیده می‌شود. CK (آنزیمِ مخصوصِ عضله) روی این برگه نیست و منشأ عضلانی را روشن می‌کند. ";

function liverMarked(e) {
  const alt = e.graded.find((g) => g.test === "ALT");
  const ast = e.graded.find((g) => g.test === "AST");
  return (alt != null && alt.value > 360) || (ast != null && ast.value > 330);
}

// ═══ P108-ج (تصمیمِ کاربر ۲۰۲۶-۱۰-۱۶): پایداریِ ALT/AST ═══
// نوبتِ قبلی از e.prior (adapter.js، priorVisit) — فقط وقتی سرور نتیجهٔ ذخیره‌شدهٔ کاربرِ واردشده را دارد.
//   هر دو نوبت بالا و فاصله ≥ ۴ هفته ⇒ «افزایشِ پایدار» (فوریت soon در خودِ قاعده)؛ قبلی طبیعی ⇒ «افزایشِ تازه»؛
//   قبلی بالا ولی < ۴ هفته ⇒ هنوز «پایدار» نیست؛ بی‌نوبتِ قبلی ⇒ «تک‌نوبت».
// کودک (< ۱۶) و بارداری بیرون‌اند (HELLP/کبدِ چربِ حاملگی؛ همان مرزِ liverBorderline).
export const LIVER_PERSIST_WEEKS = 4;
const LIVER_REPEAT_FA = "۴ تا ۱۲ هفته بعد";
const faDigits = (n) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
const PERSIST_FA = faDigits(LIVER_PERSIST_WEEKS);
function liverVisit(e, current, borderline = true, relapse = false) {
  if ((typeof e.age === "number" && e.age < 16) || e.pregnant) return null;
  const highs = current.filter((g) => g?.abnormal && g.dir === "high");
  if (!highs.length) return null;
  const p = e.prior;
  const prev = (g) => p?.[g.test];
  const wk = p ? faDigits(Math.round(p.weeks)) : null;
  const fa = (g) => faName(g.test);
  if (e.priorNotEarlier) return { kind: "single", sentence: "نتیجهٔ ذخیره‌شدهٔ قبلیِ شما هم‌تاریخ با این نمونه (یا دیرتر از آن) است، پس به‌عنوان نوبتِ قبلی حساب نشد؛ برای سنجشِ پایداری باید آزمایشی با فاصلهٔ دست‌کم " + PERSIST_FA + " هفته انجام شود." };
  const persistent = highs.filter((g) => prev(g)?.abnormal && prev(g).dir === "high");
  if (persistent.length && p.weeks >= LIVER_PERSIST_WEEKS) {
    return { kind: "persistent", sentence: `در آزمایشِ قبلیِ شما (حدودِ ${wk} هفته پیش) هم ${persistent.map((g) => `${fa(g)} بالا بود (${prev(g).value})`).join(" و ")}؛ یعنی این افزایش دست‌کم ${PERSIST_FA} هفته پایدار مانده و باید بررسی شود.` };
  }
  if (persistent.length) {
    return { kind: "early", sentence: `در آزمایشِ قبلیِ شما (حدودِ ${wk} هفته پیش) هم ${persistent.map((g) => `${fa(g)} بالا بود (${prev(g).value})`).join(" و ")}، ولی فاصلهٔ دو آزمایش کمتر از ${PERSIST_FA} هفته است؛ «پایدار» نامیدنِ افزایش به تکرارِ دست‌کم ${PERSIST_FA} هفته بعد از اولین نتیجه نیاز دارد.` };
  }
  const prevNormal = highs.filter((g) => prev(g) && !prev(g).abnormal);
  if (prevNormal.length) {
    return { kind: "new", sentence: `در آزمایشِ قبلیِ شما (حدودِ ${wk} هفته پیش) ${prevNormal.map((g) => `${fa(g)} طبیعی بود (${prev(g).value})`).join(" و ")}${relapse ? "." : "؛ پس این افزایشِ تازه است و تکرارِ آزمایش نشان می‌دهد ماندگار است یا نه."}` };
  }
  // «در دست نداریم» ≠ «قبلاً نبوده»: کاربر ممکن است قبلاً جای دیگر آزمایش داده باشد. و مرزی (< ۲×ULN) با بالاتر از آن یک جمله نمی‌شود.
  return { kind: "single", sentence: `تا الان فقط همین یک نتیجهٔ آنزیم‌های کبدِ شما نزدِ ما ثبت شده است؛ اگر پیش‌تر هم آزمایش داده‌اید و بالا بوده، برگهٔ قبلی را به پزشک نشان دهید. یک بار بالا بودن هنوز «افزایشِ پایدار» نیست؛ بالا ماندن در آزمایش‌هایی با فاصلهٔ دست‌کم ${PERSIST_FA} هفته مهم‌تر است.${borderline ? "" : " ولی این افزایش بیش از دو برابرِ حدِ بالای طبیعی است و مرزی نیست؛ برای بررسیِ علت منتظرِ آزمایشِ بعدی نمانید."}` };
}

// ═══ P142-الف (درخواستِ کاربر ۲۰۲۶-۱۱-۱۲): ALT/AST الان > ۲×ULN و در یک سالِ اخیر هم > ۲×ULN بوده ═══
// فقط متن: فوریت، آستانه و دستور دست نمی‌خورند. کودک (< ۱۶) و بارداری بیرون‌اند (همان مرزِ liverVisit). بیرونِ `build` است
// تا نام کلیدها در RULE_READS نیاید (N56). e.liverYear را adapter.js (liverYearEvent) از سابقهٔ ذخیره‌شده می‌سازد.
function liverYearSentence(e, current) {
  const ly = e.liverYear;
  if (!ly || (typeof e.age === "number" && e.age < 16) || e.pregnant) return "";
  if (!current.some((g) => g?.abnormal && g.dir === "high" && (timesUln(g) ?? 0) > 2)) return "";
  // همان نوبتی که جملهٔ نوبتِ قبلی (پایدار/زودرس/…) پیش‌تر گفته، دوباره گفته نمی‌شود، با هر نوعی.
  if (e.prior && Math.abs(e.prior.weeks - ly.days / 7) < 0.2) return "";
  const ago = ly.days < 60 ? `${faDigits(Math.round(ly.days / 7))} هفته` : `${faDigits(ly.months)} ماه`;
  const x = faDigits(ly.x).replace(".", "٫");
  return `در سابقهٔ آزمایش‌های ثبت‌شدهٔ شما، حدودِ ${ago} پیش ${faName(ly.key)} شما ${ly.value} بوده، یعنی حدودِ ${x} برابرِ حدِ بالای طبیعی؛ پس این افزایشِ چشمگیر در یک سالِ اخیر تکرار شده است. افزایشِ تکرارشونده بیشتر به یک علتِ ماندگار یا عودکننده می‌خورد (مثلاً کبدِ چرب، هپاتیتِ مزمن، دارو یا الکل، بیماری‌های خودایمنی) تا یک اتفاقِ گذرا؛ پس علت باید پیگیری شود و نتیجهٔ آزمایشِ قبلی را هم به پزشک نشان دهید.`;
}

// P77-۲ (تصمیمِ بازبین؛ منبع: جدولِ panicِ APSA، وابسته به آزمایشگاه): منیزیمِ ≥ ۴٫۹ mg/dL پنیک است.
const MG_PANIC_HIGH_MGDL = 4.9;

// P88 (۲۰۲۶-۱۰-۰۵، LIS بیمارستان؛ N21/N8): ckmb_high تروپونینِ روی همان برگه را نمی‌گفت و دوباره درخواستش می‌کرد. بیرون از قاعده،
//   تا TROPONIN_I در RULE_READSِ ckmb_high نیاید و جهتِ دیگرش بی‌صدا «پوشش‌داده» نشود (M156). تروپونینِ بالا مالکِ خودش را دارد.
function ckmbTroponinClause(e) {
  const tn = e.graded.find((g) => g.test === "TROPONIN_I");
  if (tn && !tn.abnormal) return ` تروپونین هم روی برگهٔ شما هست و ${tn.value} (حد طبیعی ${tn.range})، یعنی در محدوده است.`;
  const u = ungradedFa(e, "TROPONIN_I", "تروپونین");
  return u ? ` ${u}.` : "";
}

// ─── P165 (US4): تعادلِ آب ───
// P165 (تأییدنشده، Tietz): ادرارِ رقیق < ۳۰۰ و خونِ غلیظ > ۳۰۰ ⇒ دیابتِ بی‌مزه. قندِ ≥ ۱۸۰ فقط دمِ «قند رقیق بودن را توضیح نمی‌دهد» را می‌آورد
//   (پیشنهادِ پیاده‌ساز، بی‌منبع — پرسشِ P165)؛ هرگز برچسبِ DI را برنمی‌دارد.
const UOSM_DILUTE = 300, POSM_HIGH = 300, POSM_LOW = 280, GLU_OSMOTIC_MIN = 180;
// ESE 2014 Table 6 (research_r0.md): «Urine osmolality >100 mOsm/kg» و «Urine sodium concentration >30 mmol/l».
const UOSM_SIADH_MIN = 100, UNA_SIADH_MIN = 30;
function waterFacts(e) {
  // بازبینیِ کد (N3): فقط واحدِ چاپ‌شدهٔ شناخته — Osm/kg ⇒ ×۱۰۰۰ نیست که حدس بزنیم؛ بی‌واحد ⇒ خوانده نمی‌شود.
  const UNIT_OK = { U_OSM: /^(mosm\/(kg|l)|mmol\/kg)$/, U_NA: /^(mmol\/l|meq\/l)$/ };
  const num = (k) => {
    const u = e.ungraded?.[k];
    return typeof u?.value === "number" && UNIT_OK[k].test(String(u.unit ?? "").trim().toLowerCase()) ? u.value : null;
  };
  const gl = e.graded.filter((g) => ["GLU_F", "GLU_RANDOM", "GLU_2H"].includes(g.test)).sort((a, b) => b.value - a.value)[0] ?? null;
  return {
    uosm: num("U_OSM"), una: num("U_NA"),
    posm: e.graded.find((g) => g.test === "OSM") ?? null,
    na: e.graded.find((g) => g.test === "NA") ?? null,
    cort: e.graded.find((g) => g.test === "CORTISOL_AM") ?? null,
    glu: gl && gl.value >= GLU_OSMOTIC_MIN ? gl.value : null, gluKey: gl && gl.value >= GLU_OSMOTIC_MIN ? gl.test : null,
    urineGlu: urinePositive(e, /glu|قند/i),
  };
}
/** یک برچسب برای فضای «اسمولالیتهٔ ادرار × خون × سدیم × قند × کورتیزول». ترتیب: فوق‌کلیه، DI، SIADH.
 *  بازبینیِ پزشکی: برچسبِ «اسمزی» حذف شد — دفعِ قند ادرار را *غلیظ* می‌کند؛ ادرارِ رقیق (< ۳۰۰) با آن توضیح داده نمی‌شود،
 *  پس قندِ بالا فقط یک دم بر متنِ DI است، نه جانشینِ آن. SIADH و «اول فوق‌کلیه» سدیمِ خونِ *سنجیده و پایین* می‌خواهند (N4). */
export function waterAxis(e) {
  const f = waterFacts(e);
  if (!f.posm || (f.uosm == null && f.una == null)) return "none";
  const dilute = f.uosm != null && f.uosm < UOSM_DILUTE;
  const naLow = !!(f.na?.abnormal && f.na.dir === "low");
  const siadhCriteria = naLow && f.posm.value < POSM_LOW && f.una != null && f.una > UNA_SIADH_MIN && (f.uosm == null || f.uosm > UOSM_SIADH_MIN);
  if (siadhCriteria && f.cort?.abnormal && f.cort.dir === "low") return "adrenal_first";
  if (dilute && (f.posm.value > POSM_HIGH || (f.na?.abnormal && f.na.dir === "high"))) return "di_possible";
  if (siadhCriteria) return "siadh_possible";
  return "none";
}
// N21: کورتیزول و TSH سه‌حالته (طبیعی ⇒ پشتیبانی؛ غیرطبیعی ⇒ مخالف؛ نیست ⇒ باید سنجیده شود). خارج از build (N56).
function siadhExclusionTails(e) {
  const c = e.graded.find((g) => g.test === "CORTISOL_AM");
  const t = e.graded.find((g) => g.test === "TSH");
  const cort = !c ? "کورتیزولِ صبح روی برگه نیست و پیش از این تشخیص باید سنجیده شود. "
    : `کورتیزولِ صبح ${c.value} µg/dL ${c.abnormal ? "غیرطبیعی است و پزشک آن را جدا بررسی می‌کند. " : "طبیعی است و کم‌کاریِ فوق‌کلیه را به‌عنوانِ علت کم‌احتمال‌تر می‌کند. "}`;
  const tsh = !t ? "TSH روی برگه نیست و معمولاً پیش از این تشخیص سنجیده می‌شود."
    : t.abnormal && t.dir === "high" ? `TSH ${t.value} بالاست؛ کم‌کاریِ تیروئید هم می‌تواند سدیم را پایین بیاورد و باید جدا بررسی شود.`
    : `TSH ${t.value} طبیعی است.`;
  return cort + tsh;
}

// P168: نسبتِ کلسیم به کراتینینِ ادرارِ تصادفی کنارِ کلسیمِ بالا (سه‌حالته: بالا / داخلِ بازهٔ چاپی / پایین؛ نبودنش ⇒ هیچ).
//   بیرون از build تا RULE_READS «پوشش‌داده» نشمارد. فقط بازهٔ چاپ‌شدهٔ برگه می‌سنجد.
function uCaCrFa(e) {
  const r = e.graded.find((g) => g.test === "U_CACR");
  if (!r) return "";
  if (r.abnormal && r.dir === "high") return `نسبت کلسیم به کراتینینِ ادرارِ شما ${r.value} است (حدِ چاپ‌شدهٔ برگه ${r.range}) و بالاتر است؛ یعنی کلیه کلسیمِ زیادی دفع می‌کند و این به پزشک در یافتنِ علت کمک می‌کند. `;
  if (r.abnormal) return `نسبت کلسیم به کراتینینِ ادرارِ شما ${r.value} است (حدِ چاپ‌شدهٔ برگه ${r.range}) و پایین‌تر است؛ پزشک آن را کنارِ کلسیمِ بالا می‌سنجد. `;
  return `نسبت کلسیم به کراتینینِ ادرارِ شما ${r.value} است و داخلِ حدِ چاپ‌شدهٔ برگه (${r.range}) قرار دارد؛ یعنی دفعِ کلسیم در ادرار زیاد نیست. `;
}

// specs/028 US6/US7: متنِ acid_base_reading؛ عددِ PCO2 فقط از راهِ pco2QuoteFa (applyGasOwner همان جمله را می‌شناسد، FR-009).
//   بیرون از build است (RULE_READS، N56). متن‌ها: contracts/findings.md.
function acidBaseReadingSay(e, label) {
  const row = (k) => e.graded.find((g) => g.test === k);
  const ph = row("PH"), h = row("HCO3");
  const body = label === "both_acid" || label === "both_alk"
    ? `pHِ خون ${ph.value} غیرطبیعی است و بی‌کربنات ${h.value} و فشارِ دی‌اکسیدِ کربن هر دو در جهتی تغییر کرده‌اند که آن را توضیح می‌دهد. پس احتمالاً هم یک علتِ تنفسی و هم یک علتِ غیرتنفسی (متابولیک) در کار است.`
    : label === "resp_acid"
      ? `pHِ خون ${ph.value} پایین‌تر از بازهٔ برگه است؛ این الگو اسیدی‌شدنِ خون را بیشتر به سمتِ علتِ تنفسی می‌برد.`
      : `pHِ خون ${ph.value} بالاتر از بازهٔ برگه است؛ این الگو قلیایی‌شدنِ خون را بیشتر به سمتِ علتِ تنفسی می‌برد.`;
  return pco2QuoteFa(pco2Row(e)) + body + " این تشخیص نیست؛ پزشک آن را با حالِ شما و نوعِ نمونه (وریدی یا شریانی) می‌سنجد." +
    (label === "resp_alk" && e.pregnant ? " در بارداری، به‌ویژه سه‌ماههٔ سوم، تندترشدنِ تنفس می‌تواند در این الگو سهم داشته باشد." : "");
}
const severeAcidosisFires = (e) => RULES_BIOCHEM.find((r) => r.id === "severe_acidosis").match(e);

// P175 — پیشنهادِ بازبینی: سقفِ چاپیِ پایین‌تر از این‌ها شریانی نیست.
const DIRECT_BILI_SOON = 6;   // mg/dL — P184 پیشنهادِ ۴
const NON_ARTERIAL_PO2_ULN = 60;
const NON_ARTERIAL_SO2_ULN = 90;
// P184 (تصمیمِ کاربر ۲۰۲۶-۱۱-۳۰، پیشنهادِ ۳): اکسیژنِ پایین با بازهٔ چاپیِ شریانی فقط «روتین» می‌گرفت. PaO2 < ۶۰ یا اشباع < ۹۰
//   (تعریفِ نارساییِ تنفسیِ هیپوکسمیک) ⇒ soon؛ PaO2 < ۵۰ ⇒ اورژانس. بازهٔ غیرشریانی یا بی‌بازه ⇒ دست نمی‌خورد (نمونهٔ وریدی). نوزاد: کفِ خودش.
//   🔴 بازبینیِ بالینیِ P184: بازهٔ شریانیِ چاپ‌شده ثابت نمی‌کند نمونه شریانی بوده (گازِ وریدی روی فرمِ ABG) ⇒ بازوی اورژانسِ ۵۰ حذف شد،
//   متن شرطی است، و اگر هر بازهٔ اکسیژنِ برگه غیرشریانی باشد دست نمی‌خورد. علامت‌ها در هشدار به اورژانس می‌فرستند.
const HYPOXEMIA_PO2 = 60, HYPOXEMIA_SO2 = 90;
function withArterialHypoxemia(e, f) {
  if (!f || isNeonate(e.age)) return f;
  const row = (k) => e.graded.find((x) => x.test === k);
  const up = (g) => Number(String(g?.range ?? "").split("–")[1]);
  const po2 = row("PO2"), so2 = row("SO2");
  const arterial = !!(po2 || so2) && (!po2 || up(po2) >= NON_ARTERIAL_PO2_ULN) && (!so2 || up(so2) >= NON_ARTERIAL_SO2_ULN);
  const lowPo2 = po2?.abnormal && po2.dir === "low" && po2.value < HYPOXEMIA_PO2;
  const lowSo2 = so2?.abnormal && so2.dir === "low" && so2.value < HYPOXEMIA_SO2;
  if (!arterial || !(lowPo2 || lowSo2)) return f;
  return {
    ...f,
    urgency: "soon",
    // جملهٔ «این سامانه آن را نمی‌سنجد» کنارِ حکمِ بعدی متناقض بود.
    must_say: `${String(f.must_say).replace(/تفسیرِ گازِ خون[^.]*\./g, "").replace(/\s{2,}/g, " ").trim()} ` +
      `بازهٔ اکسیژنِ چاپ‌شده روی این برگه در حدِ خونِ شریانی است. اگر نمونه از سرخرگ گرفته شده، ${lowPo2 && lowSo2 ? "این دو عددِ اکسیژن پایین‌اند" : "این عددِ اکسیژن پایین است"} و باید زود بررسی شود؛ اگر از سیاهرگ گرفته شده، اکسیژنِ آن به‌طورِ طبیعی پایین‌تر است. پزشک نوعِ نمونه را مشخص می‌کند.`,
    action: "در اسرع وقت، حداکثر ظرفِ ۲۴ تا ۴۸ ساعتِ آینده، با پزشک مطرح کنید.",
    warnings: [...new Set([...(f.warnings ?? []), ACID_BASE_WARNING_FA])],   // P192: یک هشدارِ اورژانس، نه دو جملهٔ نزدیک به هم
    info: undefined,
  };
}

export const RULES_BIOCHEM = [
  {
    // specs/028 US6/US7: فوریتِ routine، کنارِ blocker هم می‌ماند؛ وقتی severe_acidosis هر دو علت را نام برده، تکرار نمی‌شود.
    id: "acid_base_reading",
    match: (e) => acidBaseReading(e) !== "none" && !severeAcidosisFires(e),
    build: (e) => ({
      pattern: "acid_base_reading",
      urgency: "routine",
      keep_under_blocker: true,
      headline: "خوانشِ pH، فشارِ دی‌اکسیدِ کربن و بی‌کربنات با هم",
      must_say: acidBaseReadingSay(e, acidBaseReading(e)),
      action: "در نوبتِ عادی با پزشک مطرح کنید.",
      suggest: [],
      warnings: [],
    }),
  },

  // ═══════════ پرچم قرمز ═══════════
  {
    id: "troponin_positive",
    match: (e) => {
      // کیفی: کلمه‌ی مثبت در qual
      const qualPos = Object.entries(e.qual).some(
        ([k, v]) => /troponin|ctn[it]|hs.?ctn|cardiac.?troponin/i.test(k) && qualVerdict(v).state === "pos"   /* N6: «Non-reactive» ⊃ reactive */
      );
      // عددی: TROPONIN_I بالای حد مرجع (از graded)
      const trop = e.graded.find((g) => g.test === "TROPONIN_I");
      const numHigh = trop?.abnormal && trop.dir === "high";
      return qualPos || numHigh;
    },
    // ⚠️ کلاسِ N21 — این قاعده تا امروز فقط یک جمله داشت: «می‌تواند نشانهٔ یک
    //    مشکل حاد قلبی باشد». درست، ولی ناقص به شکلی که هزینه دارد. هنری
    //    فصل ۱۹ صریح است: «افزایشِ تروپونین در پریکاردیت، میوکاردیت، آمبولیِ
    //    ریه، نارساییِ کلیه، سپسیس، سایر بیماری‌های بحرانی و حتی پس از ورزشِ
    //    شدید دیده شده است» و «حتی افزایش‌های قابل‌توجه هم علل فراوانِ نامرتبط
    //    با MI یا ASCVD دارند». بیمار با `blocks_others` تنها همین متن را
    //    می‌بیند، پس چیزی که اینجا نوشته نشود، هیچ‌جای دیگری نوشته نمی‌شود.
    // ⚠️ فوریت عمداً دست‌نخورده ماند: هیچ‌کدام از آن علت‌های جایگزین در خانه
    //    قابلِ تشخیص نیستند و همه‌شان هم مراجعه می‌خواهند. اضافه‌شدنِ فهرست،
    //    دلیلی برای صبر کردن نیست و متن هم همین را می‌گوید.
    build: (e) => {
      const trop = e.graded.find((g) => g.test === "TROPONIN_I");
      const ck = e.graded.find((g) => g.test === "CK");
      const creat = e.graded.find((g) => g.test === "CREAT");

      // سه‌شاخه روی هر آزمایشی که *همین برگه* دربارهٔ آن حرفی دارد — نه فقط
      // شاخهٔ «بالا». نوشتنِ تنها شاخهٔ بالا یعنی «طبیعی» و «اندازه‌گیری‌نشده»
      // یک جواب گرفته‌اند، که همان N4 است با لباسِ دیگر.
      const clues = [];
      if (ck?.abnormal && ck.dir === "high") {
        clues.push("کراتین‌کینازِ (CK) شما هم بالاست؛ این یعنی آسیبِ عضلانی هم در تصویر هست و پزشک باید تفکیک کند چقدرش از قلب است");
      } else if (ck && !ck.abnormal) {
        clues.push("کراتین‌کینازِ (CK) شما روی همین برگه طبیعی است، که کمی به نفعِ منشأِ قلبی است تا آسیبِ عضلهٔ اسکلتی — ولی این تفکیک را تروپونین بهتر از CK انجام می‌دهد و تصمیم با پزشک است");
      }
      if (creat?.abnormal && creat.dir === "high") {
        clues.push("کراتینین شما بالاست، و نارساییِ کلیه یکی از علت‌های شناخته‌شدهٔ بالا ماندنِ تروپونین بدونِ حملهٔ قلبی است — این را حتماً به پزشک بگویید");
      } else if (!creat) {
        clues.push("کراتینین روی این برگه نیست، پس نمی‌توان گفت نارساییِ کلیه — که یکی از علت‌های بالا ماندنِ تروپونین است — نقشی دارد یا نه");
      }

      return {
        pattern: "troponin_positive",
        urgency: "emergency",
        headline: "یکی از نتایج نیاز به رسیدگی فوری دارد",
        must_say:
          "تروپونین پروتئینی است که هنگام آسیب عضلهٔ قلب وارد خون می‌شود" +
          (trop?.value != null ? ` و مقدارِ آن در خون شما ${trop.value} است` : "") +
          "؛ مثبت بودن آن می‌تواند نشانهٔ یک مشکل حاد قلبی باشد و باید همین حالا بررسی شود. " +
          "دقیق‌ترین چیزی که این عدد می‌گوید «به عضلهٔ قلب آسیبی رسیده» است، نه حتماً «حملهٔ قلبی»؛ " +
          "تفکیکِ این دو با نوار قلب، شرح حال و تکرارِ همین آزمایش انجام می‌شود، نه با یک عدد." +
          (clues.length ? " " + clues.join("؛ ") + "." : ""),
        action: "همین حالا به اورژانس مراجعه کنید. این برگه را همراه ببرید.",
        warnings: [
          "علت‌های دیگری هم تروپونین را بالا می‌برند: التهابِ پردهٔ قلب یا خودِ عضلهٔ قلب، لختهٔ ریه، نارساییِ کلیه، عفونتِ شدید، بیماریِ بحرانی، و حتی ورزشِ خیلی سنگین. هیچ‌کدام از این‌ها دلیلِ صبر کردن نیستند — همه‌شان هم رسیدگی می‌خواهند.",
          // متن: «نمونهٔ دومی ۱ تا ۳ ساعت بعد… اگر تروپونین در حال افزایش باشد
          //       رویدادِ حادِ تازه را می‌رساند؛ اگر در حال کاهش، رویدادی عقب‌تر
          //       در زمان.» یک عددِ منفرد این را نمی‌گوید.
          "یک اندازه‌گیریِ تنها نمی‌گوید این آسیب تازه است یا قدیمی؛ آنچه این را مشخص می‌کند مقایسهٔ همین آزمایش با نمونه‌ای است که چند ساعت بعد گرفته می‌شود. پس اگر در اورژانس آزمایش را تکرار کردند، یعنی کار درست دارد انجام می‌شود.",
        ],
        suggest: [],
        sources: ["HENRY_CARDIAC"],
        blocks_others: true,   // بقیه یافته‌ها زیر این می‌روند
      };
    },
  },
  // P168: گازِ خون با بازهٔ چاپیِ همان برگه (PCO2/PO2/اشباع/BE). موتور بازهٔ موتوری ندارد: نمونهٔ وریدی با بازهٔ شریانی غلط سنجیده می‌شود.
  //   فقط ردیفِ خارج از بازهٔ چاپی حرف می‌زند، بی‌ادعای تشخیص؛ pH و بی‌کربنات را اگر هست و در محدوده‌اند کنارش می‌گوید.
  {
    id: "blood_gas_printed_only",
    match: (e) => ["PCO2", "PO2", "SO2", "BE"].some((k) => { const g = e.graded.find((x) => x.test === k); return !!g?.abnormal; }),
    // P171: quoted = کلیدهایی که مالکِ اسید-باز همین‌جا نقل کرده (patterns.js، applyGasOwner)؛ دوباره گفته نمی‌شوند.
    build: (e, quoted = []) => withArterialHypoxemia(e, (() => {
      const rows = ["PCO2", "PO2", "SO2", "BE"].filter((k) => !quoted.includes(k)).map((k) => e.graded.find((x) => x.test === k)).filter((g) => g?.abnormal);
      if (!rows.length) return null;
      const dirFa = (g) => (g.dir === "high" ? "بالاتر" : "پایین‌تر");
      const parts = rows.map((g) => `${faName(g.test)} ${g.value} (بازهٔ چاپ‌شدهٔ برگه ${g.range}) ${dirFa(g)} از آن است`);
      // P192: تیتر باید نامِ عددها را بگوید («برخی اعداد» مدل را به جملهٔ کلی می‌برد).
      const namesFa = rows.map((g) => faName(g.test)).join(" و ");
      const ok = quoted.length ? [] : ["PH", "HCO3"].map((k) => e.graded.find((x) => x.test === k)).filter((g) => g && !g.abnormal);
      const okTxt = ok.length ? ` ${ok.map((g) => `${faName(g.test)} ${g.value}`).join(" و ")} در محدوده است.` : "";
      // P175: pH، PCO2 و بی‌کربنات هر سه طبیعی ⇒ گفتنِ «این سامانه نمی‌سنجد» نادرست بود. بازهٔ چاپیِ متفاوت هم باید رعایت شود.
      const row = (k) => e.graded.find((x) => x.test === k);
      const inPrinted = (g) => { const [lo, hi] = String(e.printedRanges?.[g.test] ?? "").split("–").map(Number); return !(g.value < lo || g.value > hi); };
      const trio = ["PH", "PCO2", "HCO3"].map(row);
      if (!quoted.length && trio.every((g) => g && !g.abnormal && inPrinted(g)) && !row("BE")?.abnormal) {
        const [ph, pco2, hco3] = trio.map((g) => `${faName(g.test)} ${g.value}`);
        const trioTxt = `${ph}، ${pco2} و ${hco3} هر سه در محدوده‌اند؛ در این سه عدد نشانه‌ای از به‌هم‌خوردنِ تعادلِ اسید و باز دیده نمی‌شود. ${parts.join("؛ ")}. ` +
          // N4: BEِ بی‌بازهٔ خوانا «طبیعی» نیست؛ گفته می‌شود که سنجیده نشده.
          (e.noRef?.includes("BE") || e.ungraded?.BE ? "مازادِ باز (BE) روی این برگه بازهٔ قابلِ‌خواندن ندارد و درباره‌اش قضاوتی نشده است. " : "");
        // سقفِ چاپیِ PO2 < ۶۰ یا اشباع < ۹۰ بازهٔ شریانی نیست (وریدی/مویرگی). اطمینان فقط برای «بالاتر»؛ پایین، نوزاد و بستری همان ارجاع را می‌گیرند.
        const upper = (k) => Number(String(row(k)?.range ?? "").split("–")[1]);
        const calm = (upper("PO2") < NON_ARTERIAL_PO2_ULN || upper("SO2") < NON_ARTERIAL_SO2_ULN) &&
          rows.every((g) => (g.test === "PO2" || g.test === "SO2") && g.dir === "high") && !isNeonate(e.age) && !onInpatient(e);
        return {
          pattern: "blood_gas_printed_only",
          urgency: "routine",
          headline: calm ? "تعادلِ اسید و باز در محدوده است؛ فقط عددِ اکسیژنِ نمونه بالاتر از بازهٔ برگه است" : "تعادلِ اسید و باز در محدوده است؛ عددِ دیگری از گازِ خون بیرون از بازهٔ برگه است",
          must_say: trioTxt + (calm
            ? "بازهٔ اکسیژنِ چاپ‌شده روی این برگه بازهٔ خونِ شریانی نیست (در نمونهٔ وریدی یا مویرگی چنین است)؛ در چنین نمونه‌ای عددِ اکسیژن نشان نمی‌دهد ریه‌ها چقدر اکسیژن می‌گیرند، و بالا بودنش از بازهٔ برگه نشانهٔ کمبودِ اکسیژن نیست."
            : "عددِ بیرون از بازه را پزشک با نوعِ نمونه (وریدی یا شریانی)، شرایطِ نمونه‌گیری و حالِ بیمار می‌سنجد."),
          ...(calm ? { info: true } : {}),
          action: calm ? "برای این عددهای اکسیژن اقدامِ جداگانه‌ای لازم نیست." : "در نوبتِ عادی با پزشک مطرح کنید.",
          suggest: [],
          warnings: [],
          explains: rows.map((g) => g.test),
        };
      }
      return {
        pattern: "blood_gas_printed_only",
        urgency: "routine",
        headline: `گازِ خون: ${namesFa} خارج از بازهٔ چاپ‌شدهٔ برگه است`,
        must_say:
          `${parts.join("؛ ")}.${okTxt} ` + (quoted.length
            ? `${rows.length > 1 ? "این اعداد را فقط با بازهٔ همین برگه نقل می‌کنیم و پزشک آن‌ها را" : "این عدد را فقط با بازهٔ همین برگه نقل می‌کنیم و پزشک آن را"} با شرایطِ نمونه‌گیری و حالِ بیمار می‌سنجد.`
            : "تفسیرِ گازِ خون به نوعِ نمونه (وریدی یا شریانی)، شرایطِ نمونه‌گیری و حالِ بالینی بستگی دارد و این سامانه آن را خودش نمی‌سنجد؛ " +
              "فقط بازهٔ همین برگه را نقل می‌کنیم و پزشک آن را با شرایطِ نمونه‌گیری و حالِ بیمار می‌سنجد."),
        action: "در نوبتِ عادی با پزشک مطرح کنید.",
        suggest: [],
        warnings: [],
        explains: rows.map((g) => g.test),
      };
    })()),
  },
  // P184 (تصمیمِ کاربر ۲۰۲۶-۱۱-۳۰، پیشنهادِ ۷): نوزاد با بی‌کربناتِ ۱۵ به بالا ولی زیرِ بازهٔ چاپ‌شدهٔ برگه (مثلاً 16 با 17–24) بی‌یافته و
  //   «طبیعی» می‌ماند، در حالی که 14.5 اورژانس بود. فوریت همان کفِ نوزادی (soon)؛ pHِ پایینِ واقعی را severe_acidosis دارد.
  {
    id: "neonate_bicarb_below_printed",
    match: (e) => {
      // بازبینیِ P184: کنارِ pHِ غیرطبیعی دو کارتِ متناقض می‌شد و pHِ موجود دوباره خواسته می‌شد؛ مالکِ pH آن را دارد.
      if (!isNeonate(e.age) || severeAcidosisFires(e) || e.graded.find((g) => g.test === "PH")?.abnormal) return false;
      const h = e.graded.find((g) => g.test === "HCO3");
      const pr = e.printedRanges?.HCO3 ? parseReference(e.printedRanges.HCO3, null) : null;
      return h?.value != null && !(h.abnormal && h.dir === "low") && pr?.lo != null && h.value < pr.lo;
    },
    build: (e) => {
      const h = e.graded.find((g) => g.test === "HCO3"), ph = e.graded.find((g) => g.test === "PH");
      const phOk = ph && !(ph.abnormal && ph.dir === "low");
      return {
        pattern: "neonate_bicarb_below_printed",
        urgency: "soon",
        not_normal: ["HCO3"],
        headline: "بی‌کربناتِ خونِ نوزاد کمی زیرِ بازهٔ برگه است",
        must_say: `بی‌کربناتِ خون شما ${h.value} است و زیرِ بازهٔ چاپ‌شدهٔ برگه (${e.printedRanges.HCO3}) است، هرچند داخلِ بازهٔ کلیِ سنِ نوزاد${h.range ? ` (${h.range})` : ""} است. ` +
          "بی‌کربناتِ پایین در نوزاد می‌تواند نشانهٔ اسیدی‌شدنِ خون باشد و گاهی هم از نمونه‌گیری است؛ " +
          (phOk ? `pHِ خون ${ph.value}${ph.range ? ` (حد طبیعی ${ph.range})` : ""} پایین نیست. پزشکِ نوزاد این دو را کنارِ هم می‌سنجد.` : "پزشکِ نوزاد آن را با گازِ خون (pH) می‌سنجد."),
        action: "همین امروز این برگه را به پزشکِ نوزاد نشان دهید. اگر نوزاد بی‌حال یا شل است یا خوب شیر نمی‌خورد، همان لحظه به اورژانس بروید.",
        suggest: [],
        warnings: [],
        explains: ["HCO3"],
      };
    },
  },
  {
    id: "severe_acidosis",
    match: (e) => {
      const t = val(e);
      const acidotic = (t.HCO3 != null && t.HCO3 < 15) || (t.PH != null && t.PH < 7.25);
      if (!acidotic) return false;
      // اگر تصویر کتواسیدوز دیابتی کامل است (گلوکز بالا + کتون)،
      // به الگوی اختصاصی DKA واگذار کن که پیام دقیق‌تری دارد.
      const gluHigh = (t.GLU_F != null && t.GLU_F >= 250) ||
                      (t.GLU_RANDOM != null && t.GLU_RANDOM >= 250);
      const ketone = ketoneState(e) === "positive";   // P173: یک خوانندهٔ کتون
      if (gluHigh && ketone) return false;
      return true;
    },
    build: (e) => ({
      pattern: "severe_acidosis",
      urgency: neonateAcidosisUrgent(e) ? "emergency" : "soon",
      // P183: فقط بی‌کربناتِ نوزاد که متن خودش «زیرِ ۱۵ ولی داخلِ بازهٔ سن» می‌گوید؛ عددی که متن نقل نمی‌کند از فهرستِ «طبیعی‌اند» نمی‌افتد (N18/N21).
      not_normal: neonateHco3Quoted(e) || neonateHco3BelowPrinted(e) ? ["HCO3"] : [],
      headline: "تعادل اسید و باز خون شما به‌هم خورده است",
      must_say: severeAcidosisSay(e),
      // P171: نقلِ بی‌کربنات در این متن نباید کارتِ پنهانی (شکافِ آنیونی، کتون) را که با همین عدد برمی‌گشت حذف کند.
      rescue_ignores: ["HCO3"],
      action: neonateAcidosisUrgent(e) ? "همین حالا به اورژانس مراجعه کنید."
        : `همین امروز نوزاد را نزدِ پزشک ببرید${e.graded.some((g) => g.test === "PH") ? "" : " تا گازِ خون (pH) گرفته شود"}. اگر نوزاد بی‌حال یا شل است، خوب شیر نمی‌خورد یا تند و عمیق نفس می‌کشد، همان لحظه به اورژانس بروید.`,
      suggest: [],
      warnings: [],
      blocks_others: true,
    }),
  },

  // ═══════════ شکاف آنیونی بالا ═══════════
  // Na − (Cl + HCO3) > 12. قاعدهٔ افزایشی: اسیدوزِ با آنیون‌گپ بالا را حتی وقتی
  // HCO3 فقط کمی پایین است می‌گیرد. اگر DKA/اسیدوز شدید (اورژانس، blocks_others)
  // فعال باشند، این یافتهٔ this_week به‌طور خودکار زیر آن‌ها پنهان می‌شود.
  {
    id: "high_anion_gap",
    match: (e) => {
      const ag = e.indices.anion_gap_corr ?? e.indices.anion_gap;
      if (!(ag != null && ag > 12)) return false;
      // ⚠️ نقصِ واقعی، اندازه‌گیری‌شده: Na 142 / Cl 92 / HCO3 36 شکافِ آنیونیِ
      //    ۱۴ می‌سازد و این قاعده به بیمار می‌گفت «نشانهٔ تجمع اسید در بدن».
      //    بی‌کربناتِ ۳۶ یعنی قلیایی، نه اسیدی — و آلکالوزِ انقباضی شکاف را
      //    کمی بالا می‌برد، پس نادر نیست. شکافِ آنیونی یک عددِ بی‌جهت است؛
      //    بدونِ زمینهٔ بی‌کربنات نباید تفسیر شود (کلاسِ N12).
      //    آلکالوز صاحبِ قاعدهٔ خودش است: metabolic_alkalosis.
      const hco3 = e.graded.find((g) => g.test === "HCO3");
      if (hco3?.abnormal && hco3.dir === "high") return false;
      return true;
    },
    build: (e) => {
      const ag = e.indices.anion_gap_corr ?? e.indices.anion_gap;

      // ── نسبتِ دلتا: ΔAG / ΔHCO₃ ────────────────────────────────────
      // مقایسهٔ «چقدر شکاف بالا رفته» با «چقدر بی‌کربنات پایین آمده». در یک
      // اسیدوزِ خالصِ با شکافِ بالا این دو تقریباً برابرند؛ فاصله‌گرفتنشان
      // یعنی احتمالاً بیش از یک اختلال هم‌زمان هست.
      //
      // ⚠️ مبنای مخرج ۲۴ است، در حالی که بازهٔ مرجعِ HCO3 در refs.js [22,29]
      //    است. این ناسازگاری *آگاهانه* است: ۲۴ مبنای متعارفِ محاسبهٔ دلتاست.
      //    در MEDICAL_RULES.md به‌عنوان P15 ثبت شده تا بازبین تصمیم بگیرد.
      // ⚠️ گیتِ HCO3 ≤ ۲۰ برای پایداری است، نه سلیقه: نزدیکِ ۲۴ مخرج به صفر
      //    می‌رود و نسبت منفجر می‌شود. آنجا سکوت درست‌ترین کار است.
      // ⚠️ محلی محاسبه می‌شود و عمداً وارد indices نمی‌شود: prompt.js کلِ
      //    indices را با کلیدِ خامِ انگلیسی به LLM می‌دهد، و نسبتی با مخرجِ
      //    ناپایدار دعوت‌نامهٔ نقلِ آن توسط مدل است. یک مصرف‌کننده دارد.
      const hco3v = e.graded.find((g) => g.test === "HCO3")?.value;
      const delta = (ag != null && hco3v != null && hco3v <= 20)
        ? (ag - 12) / (24 - hco3v)
        : null;
      // باندِ ۰.۸ تا ۲ عمداً ساکت است — یعنی «یک اختلالِ خالص».
      const deltaWarn =
        delta == null ? null
        : delta < 0.8
          ? "الگوی این اعداد نشان می‌دهد احتمالاً بیش از یک اختلالِ اسید-باز هم‌زمان وجود دارد، نه فقط یکی. این نکته برای پزشک مهم است — حتماً مطرحش کنید."
        : delta > 2
          ? "الگوی این اعداد نشان می‌دهد ممکن است هم‌زمان با تجمعِ اسید، یک گرایشِ قلیایی هم وجود داشته باشد (مثلاً از استفراغِ مکرر یا داروی ادرارآور). این نکته برای پزشک مهم است."
          : null;

      return {
        pattern: "high_anion_gap",
        urgency: "this_week",
        headline: "شکاف آنیونی خون شما بالاتر از حد معمول است",
        ...(ag != null ? { key_number: ag } : {}),
        must_say:
          `شکاف آنیونی (محاسبه‌ای از روی املاح خون) حدود ${ag} است، بالاتر از حد معمول (~۱۲). ` + agCausesFa(e),
        action: "این هفته با پزشک مطرح کنید. اگر تنفس تند، گیجی یا حال عمومی بد دارید، زودتر مراجعه کنید.",
        suggest: ["بررسی توسط پزشک", "قند خون", "عملکرد کلیه", "لاکتات در صورت صلاحدید"],
        warnings: deltaWarn ? [deltaWarn] : [],
      };
    },
  },

  // ═══════════ شکافِ اسمولال ═══════════
  // تنها راهی که سه عددِ موجودِ همین برگه (سدیم، قند، اوره) می‌توانند وجودِ
  // *مادهٔ دیگری* در خون را نشان بدهند. مهم‌ترین حالتی که نباید از دست برود،
  // الکلِ صنعتی/تقلبی و ضدیخ است: درمانِ مؤثر دارد ولی پنجره‌اش کوتاه است.
  //
  // ⚠️ فهرستِ «چه چیزی این متن حق ندارد بگوید» — هر ویرایشی باید این را نگه دارد:
  //    ۱. متانول/اتیلن‌گلیکول را به‌عنوانِ *تشخیص* نام نبرد. قابِ درست
  //       «مهم‌ترین حالتی که نباید از دست برود» است، نه «شما مسموم شده‌اید».
  //    ۲. هیچ درمانی تجویز نکند — و *به‌ویژه* اتانول. اتانول پادزهرِ واقعی و
  //       پزشک‌تجویز است؛ خوددرمانی با آن فاجعه‌بار است.
  //    ۳. نگوید «صبر کنید و تکرار کنید». تأخیر همان چیزی است که آسیب می‌زند.
  //    ۴. توضیح‌های خوش‌خیم را حتماً نام ببرد. شکافِ اسمولال علت‌های بی‌خطر و
  //       شایع هم دارد، و متنِ یک‌طرفه بیمار را بی‌دلیل می‌ترساند.
  {
    id: "osmolal_gap_high",
    match: (e) => {
      const gap = e.indices.osm_gap;
      return gap != null && gap > 10;
    },
    build: (e) => {
      const gap = e.indices.osm_gap;
      const calc = e.indices.osm_calc;
      const osm = e.graded.find((g) => g.test === "OSM")?.value;
      const wide = gap > 25;
      // N4: کلسیمِ پایین فقط اگر واقعاً اندازه‌گیری شده باشد.
      const ca = e.graded.find((g) => g.test === "CA");
      const caTxt = (ca?.abnormal && ca.dir === "low")
        ? " کلسیمِ پایینِ هم‌زمانِ شما هم برای پزشک نکتهٔ مهمی است؛ حتماً به آن اشاره کنید."
        : "";
      return {
        pattern: "osmolal_gap_high",
        urgency: wide ? "emergency" : "this_week",
        blocks_others: wide,
        key_number: gap,
        headline: "بین اسمولالیتهٔ اندازه‌گیری‌شده و محاسبه‌شدهٔ خون شما اختلاف هست",
        must_say:
          `اسمولالیتهٔ اندازه‌گیری‌شدهٔ خون شما ${osm} است، ولی از روی سدیم، قند و اورهٔ همین برگه ` +
          `انتظار می‌رفت حدود ${calc} باشد — یعنی حدود ${gap} واحد بیشتر. ` +
          "این اختلاف یعنی مادهٔ دیگری در خون هست که این سه آزمایش آن را نشان نمی‌دهند. " +
          "مهم‌ترین حالتی که نباید از دست برود، خوردنِ الکلِ صنعتی، الکلِ تقلبی، ضدیخ یا مایعِ شیشه‌شور است؛ " +
          "این‌ها درمانِ مؤثر دارند، ولی درمان باید زود شروع شود. " +
          "علت‌های بی‌خطرتر هم دارد: الکلِ معمولی (اتانول) همین اختلاف را می‌سازد و جداگانه اندازه‌گیری می‌شود، " +
          "و نارساییِ شدید کلیه، کتواسیدوز، بعضی سرم‌های وریدی (مانیتول) و حتی تفاوتِ روشِ آزمایشگاه هم می‌توانند چند واحد اختلاف بسازند." +
          caTxt,
        action: wide
          ? "همین حالا به اورژانس مراجعه کنید و بگویید شکافِ اسمولال دارید. این برگه را همراه ببرید."
          : "این هفته حتماً با پزشک مطرح کنید و این برگه را همراه ببرید. اگر تاری دید، تنفسِ تند یا گیجی دارید، به‌جای آن همین حالا به اورژانس بروید.",
        suggest: wide ? [] : ["بررسی توسط پزشک", "الکترولیت‌ها", "تکرار اسمولالیتهٔ سرم"],
        warnings: [],
      };
    },
  },

  // اسمولالیتهٔ غیرطبیعی با شکافِ طبیعی (یا محاسبه‌نشده).
  // ⚠️ این قاعده همراهِ اجباریِ بازهٔ مرجعِ OSM است: افزودنِ بازه به refs.js
  //    یک مسیرِ تازهٔ unmatched_abnormal می‌سازد («توضیح آماده‌ای نداریم»).
  //    بازه بدونِ قاعده‌اش، خودش یک پس‌رفت است — کلاسِ N1.
  {
    id: "serum_osmolality_abnormal",
    match: (e) => {
      const osm = e.graded.find((g) => g.test === "OSM");
      if (osm?.abnormal !== true) return false;
      const gap = e.indices.osm_gap;
      return !(gap != null && gap > 10);     // شکافِ بالا مالِ قاعدهٔ بالاست
    },
    build: (e) => {
      const osm = e.graded.find((g) => g.test === "OSM");
      const high = osm.dir === "high";
      const rangeTxt = osm?.range ? ` (حد طبیعی ${osm.range})` : "";
      // فقط از اجزایی نام می‌بریم که واقعاً اندازه‌گیری شده و بالا هستند (N4).
      const drivers = [
        ["NA", "سدیم"], ["GLU_F", "قند"], ["GLU_RANDOM", "قند"], ["UREA", "اوره"], ["UREA_N", "اوره"],
      ]
        .map(([k, fa]) => {
          const g = e.graded.find((x) => x.test === k);
          return (g?.abnormal && g.dir === "high") ? fa : null;
        })
        .filter(Boolean);
      const uniq = [...new Set(drivers)];
      const driverTxt = uniq.length
        ? ` در این برگه ${uniq.join(" و ")} بالاتر از حد طبیعی است، که می‌تواند همین را توضیح بدهد.`
        : " هیچ‌کدام از سدیم، قند و اورهٔ این برگه بالا نیست؛ علتش را پزشک باید بررسی کند.";
      // M12 (تصمیمِ کاربر ۲۰۲۶-۱۰-۱۳، P106): اسمولالیته‌ای که هر عددی داشت «routine» بود؛ < ۲۶۰ یا > ۳۲۰ ⇒ soon (تغییرِ آبِ مغز). بقیه همان.
      const marked = osm.value < 260 || osm.value > 320;
      return {
        pattern: "serum_osmolality_abnormal",
        urgency: marked ? "soon" : "routine",
        key_number: osm.value,
        headline: high ? "اسمولالیتهٔ خون شما بالاست" : "اسمولالیتهٔ خون شما پایین است",
        must_say:
          `اسمولالیتهٔ خون شما ${osm.value}${rangeTxt} است. ` +
          "اسمولالیته اندازه‌ای از غلظتِ کلیِ موادِ محلول در خون است و تقریباً همیشه بازتابِ سدیم، قند و اورهٔ خون است. " +
          (high
            ? "بالا بودنش معمولاً یعنی خون غلیظ‌تر از حدِ معمول است — شایع‌ترین دلیلش کم‌آبی است."
            : "پایین بودنش تقریباً همیشه با سدیمِ پایین همراه است، یعنی آبِ بدن نسبت به املاح زیاد شده.") +
          driverTxt +
          (marked ? " این مقدار از حدِ طبیعی فاصلهٔ زیادی دارد و چون جابه‌جاییِ آب در سلول‌های مغز را تغییر می‌دهد، نباید تا نوبتِ عادی صبر کرد." : ""),
        action: marked
          ? "ظرف ۲۴ تا ۴۸ ساعتِ آینده با پزشک مراجعه کنید. اگر گیجی، خواب‌آلودگیِ غیرعادی یا تشنج دارید، همین حالا به اورژانس بروید."
          : "نتیجه را با پزشک خود در میان بگذارید.",
        suggest: ["الکترولیت‌ها", "بررسی توسط پزشک"],
        warnings: [],
      };
    },
  },

  // ═══════════ P165 (US4): تعادلِ آب — دیابتِ بی‌مزه / SIADH / دفعِ اسمزیِ قند ═══════════
  // یک برچسب از waterAxis (دو قاعده نمی‌توانند متناقض شوند). فوریت هرگز بالاتر از this_week؛ hyponatremia و sodium_critical
  // دست‌نخورده‌اند. keep_under_blocker: این یافته علتِ همان اورژانسِ سدیم را توضیح می‌دهد (N59).
  {
    id: "water_balance_pattern",
    match: (e) => waterAxis(e) !== "none",
    build: (e) => {
      const label = waterAxis(e);
      const f = waterFacts(e);
      const uosm = f.uosm != null ? `${f.uosm} ${e.ungraded.U_OSM.unit}` : null;   // واحدِ چاپ‌شده (N5)
      const posm = `${f.posm.value} mOsm/kg`;
      const una = f.una != null ? `${f.una} ${e.ungraded.U_NA.unit}` : null;
      const explains = ["OSM", ...(f.uosm != null ? ["U_OSM"] : []), ...(f.una != null ? ["U_NA"] : [])];
      const base = { pattern: "water_balance_pattern", water_label: label, keep_under_blocker: true, suggest: [], warnings: [], explains };
      if (label === "di_possible") {
        const gluTail = f.glu != null || f.urineGlu
          ? `قندِ ${f.glu != null ? `خونِ شما (${f.glu}) هم بالاست` : "ادرارِ شما هم مثبت است"}؛ قندِ بالا حجمِ ادرار را زیاد می‌کند ولی ادرار را رقیق نمی‌کند، پس رقیق بودنِ ادرار را توضیح نمی‌دهد — قند هم جدا باید کنترل شود. `
          : "";
        return {
          ...base, urgency: "this_week",
          headline: "ادرارِ رقیق کنارِ خونِ غلیظ",
          must_say:
            // بازبینیِ کد: «خون غلیظ» را با همان عددی بگو که واقعاً بالاست (اسمولالیتهٔ > ۳۰۰ یا سدیمِ بالا).
            `ادرارِ شما رقیق است (اسمولالیتهٔ ادرار ${uosm}) در حالی که خون غلیظ است (${f.posm.value > POSM_HIGH ? `اسمولالیتهٔ خون ${posm}` : `سدیمِ خون ${f.na.value} بالاست`}). ` +
            "این الگو می‌تواند نشانهٔ «دیابتِ بی‌مزه» باشد، یعنی کلیه نمی‌تواند ادرار را غلیظ کند؛ کم‌آبیِ ساده هم باید کنار گذاشته شود. " +
            "پزشک معمولاً با آزمون‌های پاسخ به دسموپرسین نوعِ آن را مشخص می‌کند. " + gluTail,
          explains: [...explains, ...(gluTail && f.gluKey ? [f.gluKey] : [])],
          action: "این هفته با پزشک مطرح کنید؛ اگر تشنگیِ شدید دارید و نمی‌توانید آب بنوشید، زودتر مراجعه کنید.",
        };
      }
      if (label === "adrenal_first") {
        return {
          ...base, urgency: "this_week",
          headline: "سدیمِ پایین کنارِ کورتیزولِ پایین",
          must_say:
            `سدیمِ خونِ شما ${f.na.value} پایین است (اسمولالیتهٔ خون ${posm}) و سدیمِ ادرار ${una} پایین نیامده؛ کورتیزولِ صبحِ همین برگه (${f.cort.value} µg/dL) هم پایین است و کم‌کاریِ غدهٔ فوق‌کلیه خودش می‌تواند دقیقاً همین الگو را بسازد. ` +
            "پس پیش از هر علتِ دیگری، وضعیتِ فوق‌کلیه باید روشن شود.",
          action: "این هفته با پزشک مطرح کنید.",
          explains: [...explains, "CORTISOL_AM"],
        };
      }
      // siadh_possible
      return {
        ...base, urgency: "routine", sources: ["ESE_HYPONATREMIA_2014"],
        headline: "الگوی سدیمِ پایین با سدیمِ ادرارِ بالا",
        must_say:
          `سدیمِ خونِ شما ${f.na.value} پایین است و اسمولالیتهٔ خون ${posm}، ولی سدیمِ ادرار ${una} پایین نیامده؛ این الگو می‌تواند با «ترشحِ نامتناسبِ هورمونِ ضدادرار» (SIADH) جور باشد. ` +
          "این تشخیص فقط وقتی مطرح است که بدن کم‌آب یا ورم‌دار نباشد، داروی ادرارآور مصرف نشده باشد و کلیه و تیروئید و فوق‌کلیه طبیعی باشند؛ این‌ها از روی برگه پیدا نیست و پزشک بررسی می‌کند. " +
          (f.uosm == null ? "اسمولالیتهٔ ادرار هم روی برگه نیست و برای این تشخیص لازم است. " : "") + siadhExclusionTails(e),
        action: "در نوبتِ عادی با پزشک مطرح کنید.",
      };
    },
  },

  // ═══════════ لاکتاتِ بالا زیرِ آستانهٔ سپسیس ═══════════
  // `sepsis_markers` (patterns_infectious.js) از لاکتاتِ ≥ ۴ شلیک می‌کند و
  // اورژانس است؛ باندِ زیرِ آن بی‌قاعده بود. آستانه از همان قاعده وام گرفته
  // شده، پس عددِ تازه‌ای انتخاب نشده.
  {
    id: "lactate_elevated",
    match: (e) => {
      const lac = e.graded.find((g) => g.test === "LACTATE");
      return Boolean(lac?.abnormal && lac.dir === "high" && lac.value < 4);
    },
    build: (e) => {
      const lac = e.graded.find((g) => g.test === "LACTATE");
      const rangeTxt = lac?.range ? ` (حد طبیعی ${lac.range})` : "";
      return {
        pattern: "lactate_elevated",
        urgency: "this_week",
        key_number: lac.value,
        headline: "لاکتات خون شما بالاتر از حد طبیعی است",
        must_say:
          `لاکتات خون شما ${lac.value}${rangeTxt} است. ` +
          "لاکتات ماده‌ای است که سلول‌ها وقتی انرژی می‌سازند تولید می‌کنند و کبد آن را پاک می‌کند. " +
          "بالا رفتنش یکی از دو معنا را دارد: یا اکسیژنِ کافی به بافت‌ها نرسیده — مثلاً در کم‌خونیِ شدید، " +
          "افتِ فشار، مشکلِ گردشِ خون، یا حتی ورزشِ خیلی سنگین و تشنج — یا بدن لاکتاتِ ساخته‌شده را " +
          "نتوانسته پاک کند، که بیشتر به کارِ کبد برمی‌گردد. " +
          "بعضی داروها هم لاکتات را بالا می‌برند؛ شناخته‌شده‌ترینشان متفورمین (داروی دیابت) است. " +
          "کمبود ویتامین B1 (تیامین) هم یکی از علت‌های قابلِ درمان است.",
        action: "این هفته با پزشک مطرح کنید و فهرست داروهایتان را همراه ببرید. اگر تنفسِ تند، گیجی یا حالِ عمومیِ بد دارید، همین امروز مراجعه کنید.",
        suggest: ["تکرار لاکتات", "بررسی توسط پزشک", "عملکرد کبد"],
        warnings: [],
      };
    },
  },

  // ═══════════ اسیدوز با شکافِ آنیونیِ طبیعی (هیپرکلرمیک) ═══════════
  // باندی که بینِ دو قاعدهٔ موجود خالی مانده بود: بی‌کربناتِ پایینِ غیرشدید با
  // شکافِ آنیونیِ طبیعی. severe_acidosis مالکِ HCO3 < ۱۵ (یا pH < ۷.۲۵) است و
  // high_anion_gap مالکِ شکافِ > ۱۲؛ این قاعده باقی‌مانده را می‌گیرد، پس
  // مرزهایش ساختاری‌اند و هیچ عددِ تازه‌ای انتخاب نشده.
  {
    id: "normal_ag_acidosis",
    match: (e) => {
      const hco3 = e.graded.find((g) => g.test === "HCO3");
      if (!(hco3?.abnormal && hco3.dir === "low")) return false;
      if (hco3.value < 15) return false;                  // مالِ severe_acidosis
      const t = val(e);
      if (t.PH != null && t.PH < 7.25) return false;       // مالِ severe_acidosis
      const ag = e.indices.anion_gap_corr ?? e.indices.anion_gap;
      return ag != null && ag <= 12;                       // بالای ۱۲ مالِ high_anion_gap
    },
    build: (e) => {
      const hco3 = e.graded.find((g) => g.test === "HCO3");
      const v = hco3.value;
      const cl = e.graded.find((g) => g.test === "CL");
      // N4: کلر فقط اگر واقعاً روی برگه و بالا باشد نقل می‌شود.
      const clTxt = (cl?.abnormal && cl.dir === "high")
        ? ` کلرِ شما هم بالاست (${cl.value})، که با همین الگو جور درمی‌آید.`
        : "";
      const rangeTxt = hco3?.range ? ` (حد طبیعی ${hco3.range})` : "";
      // P171: pHِ طبیعی یا مخالف (یا PCO2ِ هم‌جهت بی‌pH) ⇒ همان مالک و همان فوریت، بی‌ادعای «اسیدی شده».
      if (acidBaseDoubt(e)) {
        return {
          pattern: "normal_ag_acidosis",
          urgency: "this_week",
          key_number: v,
          headline: "بی‌کربناتِ خونِ شما پایین‌تر از حد طبیعی است",
          must_say:
            acidBaseNeutralFa(e) + " شکافِ آنیونی (محاسبه‌ای از روی املاحِ همین برگه) طبیعی است." +
            (cl?.abnormal && cl.dir === "high" ? ` کلرِ شما هم بالاست (${cl.value}).` : ""),
          action: "این هفته با پزشک مطرح کنید.",
          suggest: ["بررسی توسط پزشک", "تکرار الکترولیت‌ها و بی‌کربنات", "عملکرد کلیه"],
          warnings: [ACID_BASE_WARNING_FA],
        };
      }
      return {
        pattern: "normal_ag_acidosis",
        urgency: "this_week",
        key_number: v,
        headline: "خون شما کمی به سمت اسیدی رفته است",
        must_say:
          `بی‌کربنات خون شما ${v}${rangeTxt} است و پایین‌تر از حد طبیعی، ولی شکافِ آنیونی — ` +
          "محاسبه‌ای از روی املاحِ همین برگه — طبیعی است. این ترکیب معنای مشخصی دارد: " +
          "خون کمی اسیدی شده، ولی نه به این دلیل که اسیدِ تازه‌ای در بدن جمع شده باشد. " +
          "یا بی‌کربنات از بدن بیرون رفته، یا کلیه نتوانسته اسیدِ روزانه را دفع کند. " +
          "شایع‌ترین علت‌ها از یک طرف اسهالِ طولانی یا دریافتِ حجمِ زیادِ سرمِ وریدی است، " +
          "و از طرف دیگر اختلال در دفعِ اسید توسط کلیه." +
          clTxt,
        action: "این هفته با پزشک مطرح کنید و اگر اسهالِ طولانی داشته‌اید حتماً به آن اشاره کنید.",
        suggest: ["بررسی توسط پزشک", "تکرار الکترولیت‌ها و بی‌کربنات", "عملکرد کلیه"],
        warnings: [],
      };
    },
  },

  // ═══════════ آلکالوزِ متابولیک ═══════════
  // بی‌کربناتِ *بالا* هیچ قاعده‌ای نداشت و به unmatched_abnormal می‌رفت — در
  // حالی که قاعدهٔ شکافِ آنیونی همزمان آن را «تجمع اسید» می‌خواند (گاردِ آن
  // قاعده بالاتر اضافه شد). فوریت از یافته‌های خودِ موتور می‌آید، نه از حدس:
  // کلر یا پتاسیمِ پایینِ همراه، همان چیزی است که آلکالوز را «فعال» نگه می‌دارد.
  {
    id: "metabolic_alkalosis",
    match: (e) => {
      const hco3 = e.graded.find((g) => g.test === "HCO3");
      if (!(hco3?.abnormal && hco3.dir === "high")) return false;
      // اگر pH اندازه‌گیری شده و اسیدی است، «قلیایی شدن» ادعای غلطی است.
      const t = val(e);
      if (t.PH != null && t.PH < 7.35) return false;
      return true;
    },
    build: (e) => {
      const hco3 = e.graded.find((g) => g.test === "HCO3");
      const v = hco3.value;
      const k = e.graded.find((g) => g.test === "K");
      const cl = e.graded.find((g) => g.test === "CL");
      const kLow = Boolean(k?.abnormal && k.dir === "low");
      const clLow = Boolean(cl?.abnormal && cl.dir === "low");
      // ⚠️ HCO3 ≥ ۳۵ تنها آستانهٔ عددیِ تازه در این مجموعه است و منبعِ ثبت‌شده
      //    ندارد — در MEDICAL_RULES.md به‌عنوان P14 ثبت شده. قاعده بدونِ آن هم
      //    کار می‌کند (routine + تشدید با کلر/پتاسیم)، پس بازبین می‌تواند
      //    بدونِ شکستنِ چیزی حذفش کند.
      const urgency = (kLow || clLow || v >= 35) ? "this_week" : "routine";
      const rangeTxt = hco3?.range ? ` (حد طبیعی ${hco3.range})` : "";

      // علت‌ها از یافته‌های خودِ موتور شاخه می‌خورند، نه از حدس دربارهٔ بیمار.
      const causeTxt =
        clLow && kLow
          ? `کلر (${cl.value}) و پتاسیمِ شما هم پایین‌اند. این سه‌تایی الگویِ آشنایِ از دست رفتنِ اسیدِ معده است — استفراغِ مکرر یا تخلیهٔ معده با سوند — و همچنین با داروهای ادرارآور دیده می‌شود.`
          : clLow
            ? `کلرِ شما (${cl.value}) هم پایین است، که بیشتر با از دست رفتنِ اسیدِ معده (استفراغِ مکرر) یا مصرفِ داروی ادرارآور جور درمی‌آید.`
            : "از علت‌های شایع: استفراغِ مکرر، داروهای ادرارآور، پتاسیمِ پایین، مصرفِ زیادِ جوش‌شیرین یا شربت‌های ضداسید، و بعضی اختلالاتِ هورمونیِ غدهٔ فوق‌کلیه.";

      // P171: pHِ طبیعی (یا PCO2ِ هم‌جهت بی‌pH) ⇒ همان مالک و همان فوریت، بی‌ادعای «قلیایی شده» و بی‌فهرستِ علتِ فقط‌متابولیک.
      if (acidBaseDoubt(e)) {
        // P192: «ِ» بعد از پرانتزِ عدد غلط بود («کلر (94)ِ شما»)؛ نامِ بدونِ عدد + عدد در پرانتز.
        const low = [clLow ? `کلرِ شما (${cl.value})` : null, kLow ? "پتاسیمِ شما" : null].filter(Boolean);   // specs/028 US5: مالکِ کلر عددش را می‌گوید (N52)
        // P192: دی‌اکسیدِ کربنِ بالا کنارِ بی‌کربناتِ بالا = یافتهٔ ریوی/تنفسی؛ تیتر نباید جملهٔ اولِ must_say را تکرار کند (مدل هر دو را پشت‌سرهم می‌نوشت).
        const pc = pco2Row(e);
        const co2High = Boolean(pc?.abnormal && pc.dir === "high" && hco3.dir === "high");
        return {
          pattern: "metabolic_alkalosis",
          urgency,
          key_number: v,
          headline: co2High ? "اسید و بازِ خون: دی‌اکسیدِ کربن و بی‌کربنات هر دو بالاتر از حد طبیعی‌اند" : "اسید و بازِ خون: بی‌کربنات بالاتر از حد طبیعی است",
          must_say: acidBaseNeutralFa(e) + (low.length ? ` ${low.join(" و ")} هم ${low.length > 1 ? "پایین‌اند" : "پایین است"}${clLow ? "؛ کلرِ پایین کنارِ بی‌کربناتِ بالا معمولاً با هم دیده می‌شوند" : ""}.` : ""),
          action: urgency === "this_week"
            ? "این هفته با پزشک مطرح کنید."
            : "نتیجه را با پزشک خود در میان بگذارید تا علت بررسی شود.",
          suggest: [...electrolytesSuggest(e), ...(co2High ? ["بررسی تنفسی توسط پزشک", "تکرار گازِ خون"] : ["تکرار بی‌کربنات"]), "بررسی توسط پزشک"],
          warnings: [
            ACID_BASE_WARNING_FA,
            ...(kLow ? ["پایین بودنِ پتاسیم خطرِ بی‌نظمیِ ضربان قلب را بالا می‌برد؛ اگر تپش قلب یا ضعفِ شدید پیدا شد زودتر مراجعه کنید."] : []),
          ],
        };
      }

      return {
        pattern: "metabolic_alkalosis",
        urgency,
        key_number: v,
        headline: "تعادل اسید و باز خون شما به سمت قلیایی رفته است",
        must_say:
          `بی‌کربنات خون شما ${v}${rangeTxt} است و بالاتر از حد طبیعی؛ یعنی خون به سمتِ قلیایی رفته است. ` +
          "بی‌کربنات همان چیزی است که اسیدِ خون را خنثی می‌کند، پس زیاد بودنش یعنی یا اسیدی از بدن بیرون رفته یا قلیای اضافه‌ای وارد شده. " +
          causeTxt +
          (kLow ? " پتاسیمِ پایین خودش قلیایی‌شدنِ خون را نگه می‌دارد و قلیایی‌شدن هم پتاسیم را پایین‌تر می‌برد؛ به همین دلیل پزشک معمولاً هر دو را با هم اصلاح می‌کند." : ""),
        action: urgency === "this_week"
          ? "این هفته با پزشک مطرح کنید. اگر استفراغِ مکرر دارید یا داروی ادرارآور مصرف می‌کنید، حتماً به آن اشاره کنید."
          : "نتیجه را با پزشک خود در میان بگذارید تا علت بررسی شود.",
        suggest: [...electrolytesSuggest(e), "تکرار بی‌کربنات", "بررسی توسط پزشک"],
        warnings: [
          ...(kLow
            ? ["پایین بودنِ همزمانِ پتاسیم و قلیایی‌شدنِ خون، خطرِ بی‌نظمیِ ضربان قلب را بالا می‌برد؛ اگر تپش قلب یا ضعفِ شدید پیدا شد زودتر مراجعه کنید."]
            : []),
        ],
      };
    },
  },

  // ═══════════ الکترولیت‌ها ═══════════

  // ── پتاسیم (مهم‌ترین: خطر آریتمی قلبی) ──
  // ⚠️ قبلاً فقط K ≥ ۶.۰ یا ≤ ۲.۹ قاعده داشت؛ باندهای ۳.۰–۳.۴ و ۵.۱–۵.۹ —
  //    یعنی شایع‌ترین پتاسیمِ غیرطبیعیِ یک برگهٔ سرپایی — به unmatched_abnormal
  //    می‌افتادند و بیمار «توضیح آماده‌ای نداریم» می‌خواند. همان کاری که برای
  //    کلسیم شد (calcium_abnormal، پایین‌تر) اینجا هم انجام شده: قاعده روی هر
  //    پتاسیمِ غیرطبیعی می‌نشیند و آستانه‌های اورژانسی عیناً حفظ شده‌اند.
  //
  // ⚠️ N12 — شدت و جهت دو محورِ جداگانه‌اند. متغیرِ `high` قبلاً `K >= 6.0` بود،
  //    یعنی جهت را از آستانهٔ *شدت* می‌گرفت. با پهن‌شدنِ قاعده آن خط پتاسیمِ ۵.۶
  //    را «پایین‌تر از حد طبیعی» می‌خواند. جهت باید از `dir` بیاید و بس.
  {
    id: "potassium_critical",
    match: (e) => {
      const kg = e.graded.find((g) => g.test === "K");
      return kg?.abnormal === true;
    },
    build: (e) => {
      const kg = e.graded.find((g) => g.test === "K");
      const v = kg.value;
      const high = kg.dir === "high";     // ← N12: جهت از dir، نه از آستانهٔ شدت
      const critical = v >= 6.0 || v <= 2.5;   // مقدارِ پنیکِ اغلبِ آزمایشگاه‌ها — بدون تغییر
      const urgent = !critical && (v >= 5.5 || v <= 2.9);
      // P59 پرسش ۶ (بازبین): K بالای ۵٫۵ تا ۵٫۹ «soon» است (۲۴ تا ۴۸ ساعت)، نه «این هفته»؛ پایین (≤ ۲٫۹) بی‌تغییر.
      const soonHigh = urgent && high;
      const urgency = critical ? "emergency" : soonHigh ? "soon" : urgent ? "this_week" : "routine";
      const rangeTxt = kg?.range ? ` (حد طبیعی ${kg.range})` : "";
      // P151: پتاسیمِ بالا کنارِ DKA معمولاً واقعی است (انسولینِ کم + اسیدوز ⇒ خروجِ K از سلول)، نه همولیز؛ زمانِ «۲۴–۴۸ ساعت» هم با «همین حالا اورژانس» نمی‌خواند.
      // P158 (بازبین ۱ و ۲): متن و کاوئات برای مالکِ اورژانسِ قند (DKA/HHS) و برای K بحرانی؛ فقط جملهٔ «اقدام» به !critical بسته است.
      // P162 (بازبینیِ ۲۰۲۶-۱۱-۱۹): «قندِ بسیار بالا»ی ۲۵۰–۵۹۹ اورژانس نیست؛ کاوئاتِ همولیز و دستورِ «در اورژانس بگویید» نباید روی آن بنشیند (N20).
      const gluEmergency = dkaOwns(e) || hhsOwns(e);
      const dkaCtx = high && gluEmergency;
      const dkaK = dkaCtx && !critical;
      const DKA_K_FA = (dkaOwns(e) ? (bloodNotAcid(e) ? " در کتواسیدوز، کمبودِ انسولین" : " در کتواسیدوز، کمبودِ انسولین و اسیدی‌شدنِ خون") : " در قندِ بسیار بالا، کمبودِ انسولین") + " پتاسیم را از سلول‌ها به خون می‌آورد، پس این عدد را کاذب فرض نکنید؛ در اورژانس پتاسیم را با آزمایشِ تکراری و نوار قلب پایش می‌کنند، چون با درمان ممکن است سریع تغییر کند.";

      // منیزیمِ پایین از علل شایعِ پتاسیمِ پایینِ مقاوم است، ولی سه‌حالته (N4):
      // اگر منیزیم هم پایین باشد، magnesium_depletion صاحبِ این پیام است.
      const mg = e.graded.find((g) => g.test === "MG");
      const mgLow = mg?.abnormal && mg.dir === "low";
      const mgTxt = high || mgLow
        ? ""
        : mg
          // 🔴 N12 (لایهٔ ۲): MGِ بالا هم به شاخهٔ «طبیعی است» می‌افتاد.
          ? (mg.abnormal ? " منیزیم شما اندازه‌گیری شده و بالاتر از حد طبیعی است." : " منیزیم شما اندازه‌گیری شده و طبیعی است.")
          // ۲۰۲۶-۱۰-۰۵ (LIS بیمارستان): منیزیمِ چاپ‌شده با واحدِ نامعلوم (ungraded) «اندازه‌گیری نشده» خوانده می‌شد (N4، گارد L6).
          : e.ungraded?.MG
            ? " منیزیمِ پایین یکی از علت‌های شایعِ پتاسیمِ پایینِ مقاوم به درمان است — تا منیزیم اصلاح نشود پتاسیم بالا نمی‌آید. منیزیم روی برگهٔ شما چاپ شده، ولی واحدش مشخص نیست و دربارهٔ آن قضاوت نمی‌کنیم؛ آن را با پزشک مرور کنید."
            : " منیزیمِ پایین یکی از علت‌های شایعِ پتاسیمِ پایینِ مقاوم به درمان است — تا منیزیم اصلاح نشود پتاسیم بالا نمی‌آید — و منیزیم روی این برگه اندازه‌گیری نشده است.";

      return {
        pattern: high ? "hyperkalemia" : "hypokalemia",
        urgency,
        blocks_others: critical,
        ...(v != null ? { key_number: v } : {}),
        ...(high ? { sources: ["UKKA_HYPERK"] } : {}),   // فقط جهتِ بالا؛ پایین منبعِ اختصاصی ندارد
        headline: high
          ? "پتاسیم خون شما بالاست"
          : "پتاسیم خون شما پایین است",
        must_say:
          `پتاسیم خون شما ${v}${rangeTxt} است و ${high ? "بالاتر" : "پایین‌تر"} از حد طبیعی قرار دارد. ` +
          "پتاسیم جریان برقی‌ای را که ضربان قلب را تنظیم می‌کند کنترل می‌کند؛ " +
          (high
            ? "پتاسیمِ خیلی بالا می‌تواند ضربان قلب را کند یا بی‌نظم کند و در حد بحرانی خطر ایست قلبی دارد"
            : "پتاسیمِ خیلی پایین باعث ضعف عضلانی و بی‌نظمی ضربان قلب می‌شود") +
          (critical ? " — و در این حد نیاز به رسیدگی فوری دارد." : "، پس باید بررسی شود.") +
          // علت‌ها فقط در باندِ غیراورژانسی؛ متنِ اورژانس نباید با فهرستِ علل رقیق شود.
          (critical
            ? ""
            : high
              ? " شایع‌ترین علت‌ها کاهشِ کارِ کلیه، بعضی داروهای فشار خون (مهارکننده‌های ACE و مسدودکننده‌های گیرندهٔ آنژیوتانسین)، ادرارآورهای نگه‌دارندهٔ پتاسیم، و مکمل‌های حاویِ پتاسیم هستند."
              : " پتاسیم از دو راهِ متفاوت کم می‌شود: یا واقعاً از بدن بیرون رفته (استفراغ، اسهالِ طولانی، یا داروهای ادرارآور)، یا از خون به داخلِ سلول‌ها جابه‌جا شده (مثلاً با انسولین یا بعضی اسپری‌های تنفسی) که در آن حالت ذخیرهٔ کلِ بدن کم نشده است. جداکردنِ این دو کارِ پزشک است.") +
          kidneyTieFa(e, high && !critical && !dkaCtx) +
          mgTxt + (dkaCtx ? DKA_K_FA : ""),
        ...(dkaCtx ? { skip_preanalytical: true } : {}),
        // job 40b8a901 (F6): پتاسیمِ بالای غیربحرانی اقدامِ مشخص می‌خواهد، نه فقط هشدار — تکرار با نمونهٔ تازه (همولیز پتاسیم را
        //   کاذب بالا می‌برد، preanalytical.js) و حدِّ علائمِ مراجعه. جمله‌ها جدا نوشته شده‌اند تا «این هفته» جمله‌ای
        //   جدا بماند و زیرِ دستورِ اورژانسیِ دیگر فقط همان یک جملهٔ زمان‌دار حذف شود، نه تکرار و علائم.
        action: critical
          ? "همین حالا به اورژانس مراجعه کنید. این برگه را همراه ببرید."
          : dkaK
            ? "در اورژانس بگویید پتاسیمتان " + v + " بوده تا آن را پایش کنند. اگر تپش قلب، ضعف شدید یا بی‌حسی دارید، همان لحظه به پزشک یا پرستار اطلاع دهید."
          : soonHigh
            ? "در اسرع وقت، حداکثر ظرفِ ۲۴ تا ۴۸ ساعتِ آینده، به پزشک مراجعه کنید تا نوار قلب و آزمایشِ تکراری انجام شود. " +
              "پتاسیم را با نمونهٔ تازه تکرار کنید. " +
              "اگر تپش قلب، ضعف شدید یا بی‌حسی دارید، زودتر مراجعه کنید."
          : urgent
            ? "این هفته با پزشک مطرح کنید. " +
              (high ? "پتاسیم را با نمونهٔ تازه تکرار کنید. " : "") +
              "اگر تپش قلب، ضعف شدید یا بی‌حسی دارید، زودتر مراجعه کنید."
            : high
              ? "نتیجه را با پزشک خود در میان بگذارید تا علت بررسی شود. پتاسیم را با نمونهٔ تازه تکرار کنید."
              : "نتیجه را با پزشک خود در میان بگذارید تا علت بررسی شود.",
        // زیرِ اورژانسِ دیگر (مثلاً پان‌سیتوپنی) این یافته پنهان می‌شد و K در «توضیح داده نشدند» می‌ماند (M200).
        always_show: true,
        brief:
          `پتاسیم شما ${v}${rangeTxt} است و ${high ? "بالاتر" : "پایین‌تر"} از حد طبیعی قرار دارد. ` +
          (dkaCtx
            ? DKA_K_FA.trim() + " "
            : high
              ? "گاهی نمونه‌ای که سلول‌هایش شکسته (همولیز) شده پتاسیم را کاذب بالا نشان می‌دهد، پس این آزمایش با نمونهٔ تازه تکرار شود. "
              : "علت پتاسیمِ پایین را پزشک بررسی می‌کند. ") +
          "این را در همان مراجعهٔ پزشکی مطرح کنید.",
        // P194 (S08): در کتواسیدوز همین علائم در action آمده («همان لحظه اطلاع دهید»)؛ هشدارِ دوم تکرارِ نزدیک بود.
        brief_warnings: dkaK ? [] : ["اگر تپش قلب، ضعف شدید عضلانی یا بی‌حسی پیدا کردید، همان لحظه به اورژانس بروید."],
        suggest: critical
          ? []
          : [
              // P195 (S09): action خودش «پتاسیم را با نمونهٔ تازه تکرار کنید» دارد (M240e)؛ این‌جا تکرارش دو خط در توصیه‌ها بود.
              ...(!high ? ["تکرار آزمایش پتاسیم"] : dkaK ? ["تکرار آزمایش پتاسیم با نمونهٔ تازه"] : []),
              "نوار قلب در صورت صلاحدید پزشک",
              ...(mgTxt && !mg && !e.ungraded?.MG ? ["منیزیم"] : []),
            ],
        warnings: high || critical
          ? []
          : ["اگر داروی قلبیِ دیگوکسین (دیجیتال) مصرف می‌کنید، پتاسیمِ پایین سمّیتِ آن را بیشتر می‌کند — حتماً به پزشک بگویید."],
      };
    },
  },

  // ── سدیم ──
  // ⚠️ همان پهن‌کردنی که برای پتاسیم توضیح داده شد: پیش‌تر فقط Na ≥ ۱۵۵ یا
  //    ≤ ۱۲۵ قاعده داشت و باندهای ۱۲۶–۱۳۴ و ۱۴۶–۱۵۴ به unmatched_abnormal
  //    می‌رفتند. باندهای فوریت روی جدولِ CTCAE می‌نشینند (NA_LOW گرید ۳ زیر
  //    ۱۳۰، NA_HIGH گرید ۲ از ۱۵۱)، پس عددِ تازه‌ای انتخاب نشده.
  //
  // ⚠️ N12 — این یکی باگِ زنده بود: `const high = t.NA >= 155`. با پهن‌شدنِ
  //    قاعده، سدیمِ ۱۴۸ زیرِ آن خط «سدیم پایین است» می‌شد. جهت از `dir` می‌آید.
  {
    id: "sodium_critical",
    match: (e) => {
      const nag = e.graded.find((g) => g.test === "NA");
      return nag?.abnormal === true;
    },
    build: (e) => {
      const nag = e.graded.find((g) => g.test === "NA");
      const v = nag.value;
      const high = nag.dir === "high";     // ← N12
      const critical = v >= 160 || v <= 120;          // بدون تغییر
      const urgent = !critical && (v >= 151 || v <= 129);
      const urgency = critical ? "emergency" : urgent ? "this_week" : "routine";
      const rangeTxt = nag?.range ? ` (حد طبیعی ${nag.range})` : "";
      // P105 (M1، N5): جملهٔ تصحیح در انتهای متن بود و «یافتهٔ تکمیلی» فقط جملهٔ اول را نشان می‌دهد ⇒ زیرِ HHS بیمار «سدیم 130» می‌خواند
      //   و ۱۱۸ِ روی برگه هیچ‌جا نبود. عددِ چاپ‌شده حالا در خودِ جملهٔ اول است.
      const corrected = !!e.indices.na_correction_applied;
      const firstSentence = corrected
        ? `سدیمِ روی برگهٔ شما ${e.indices.na_measured} است؛ چون قند خون خیلی بالاست، مقدارِ تصحیح‌شده‌اش ${v}${rangeTxt} است. `
        : `سدیم خون شما ${v}${rangeTxt} است. `;
      return {
        pattern: high ? "hypernatremia" : "hyponatremia",
        urgency,
        blocks_others: critical,
        ...(v != null ? { key_number: v } : {}),
        headline: high
          ? "سدیم خون شما بالاست"
          : "سدیم خون شما پایین است",
        must_say:
          firstSentence +
          (high
            ? "سدیم بالاتر از حد طبیعی اغلب یعنی بدن نسبت به آب، نمک بیش‌ازحد دارد (معمولاً کم‌آبی یا کم‌نوشیدن آب). "
            // specs/028 US8: با اسمولالیتهٔ طبیعی، ادعای «آب نسبت به نمک» گفته نمی‌شود؛ هشدارِ سدیمِ کاذب (preanalytical.js) جایش می‌نشیند.
            : pseudoHyponaOsm(e) ? "سدیم پایین‌تر از حد طبیعی است. "
            : "سدیم پایین‌تر از حد طبیعی یعنی نسبت آب به نمک بدن به‌هم خورده؛ علت‌های مختلفی دارد (از مصرف بعضی داروها تا مشکل کلیه/قلب/هورمونی). ") +
          (critical || urgent
            ? "چون سدیم تعادل آب داخل و بیرون سلول‌های مغز را تنظیم می‌کند، تغییر شدید یا سریع آن می‌تواند باعث ورم یا کم‌آبیِ مغز و در نتیجه گیجی و تشنج شود" +
              (critical ? " — و در این حد نیاز به رسیدگی فوری دارد." : " و باید بررسی شود.")
            : "در این حدِ خفیف معمولاً علامتِ شدیدی ایجاد نمی‌کند، ولی چون سدیم تعادل آب بدن را تنظیم می‌کند باید بررسی شود.") +
          // علت‌ها فقط در باندِ غیراورژانسی؛ متنِ اورژانس نباید رقیق شود.
          (critical
            ? ""
            : high
              ? " سدیمِ بالا تقریباً همیشه یعنی کمبودِ آب، نه زیادیِ نمک: یا آبِ کافی نرسیده، یا از راهِ ادرار، تعریق یا اسهال بیش‌ازحد رفته است. در سالمندان و کسانی که خودشان نمی‌توانند آب بخواهند شایع‌تر است."
              : pseudoHyponaOsm(e) ? " اگر سدیم واقعاً پایین باشد، از علت‌های شایع و قابلِ پیگیری: بعضی داروهای ادرارآور (به‌ویژه تیازیدها)، بعضی داروهای ضدافسردگی، کم‌کاری تیروئید، و بیماری‌های قلب، کبد یا کلیه."
              : " سدیمِ پایین معمولاً یعنی آبِ بدن نسبت به نمک زیاد شده، نه اینکه نمک کم خورده‌اید. از علت‌های شایع و قابلِ پیگیری: بعضی داروهای ادرارآور (به‌ویژه تیازیدها)، بعضی داروهای ضدافسردگی، کم‌کاری تیروئید، و بیماری‌های قلب، کبد یا کلیه."),
        action: critical
          ? "همین حالا به اورژانس مراجعه کنید. اگر گیجی، سردرد شدید یا تشنج رخ داد، فوری‌تر."
          : urgent
            ? "این هفته با پزشک مطرح کنید."
            : "نتیجه را با پزشک خود در میان بگذارید تا علت بررسی شود.",
        // «اسمولالیتهٔ سرم» از قاعدهٔ حذف‌شدهٔ severe_hyponatremia منتقل شد؛
        // در هیپوناترمی همان آزمایشی است که علت را دسته‌بندی می‌کند.
        suggest: critical
          ? []
          : high
            ? ["تکرار آزمایش سدیم", "بررسی توسط پزشک"]
            : ["تکرار آزمایش سدیم", "اسمولالیتهٔ سرم", "بررسی توسط پزشک"],
        // ⚠️ هشدارِ سرعتِ اصلاح از شاخهٔ `critical` به *هر* سدیمِ پایین منتقل شد.
        //    آسیبِ واقعی از اصلاحِ سریعِ هیپوناترمیِ مزمن می‌آید، و مزمن دقیقاً
        //    همین باندِ ۱۲۶–۱۳۴ است که تازه پوشش پیدا کرده.
        warnings: high
          ? []
          : ["اصلاح سدیم باید آهسته و زیر نظر پزشک باشد؛ خودسرانه مقدار زیاد آب یا نمک مصرف نکنید."],
      };
    },
  },

  // ── کلسیم ──
  // ⚠️ قبلاً فقط CA≥13 یا ≤7.0 قاعده داشت؛ هایپر/هایپوکلسمیِ متوسط (گرید ۱–۲)
  //    به unmatched_abnormal می‌افتاد و «توضیح آماده نداریم» + urgency پایین می‌داد.
  //    حالا هر کلسیمِ غیرطبیعی پوشش دارد، با فوریتِ متناسبِ گرید CTCAE.
  {
    id: "calcium_abnormal",
    // ⚠️ انحصار با محورِ کلسیم/PTH (patterns_mineral_bone.js) — با یک استثنا.
    //
    //    وقتی PTH روی برگه باشد، محور همان کلسیم را با علتش توضیح می‌دهد و
    //    این قاعده باید کنار برود، وگرنه بیمار دو یافتهٔ کلسیمی می‌گیرد که
    //    یکی‌شان کم‌اطلاع‌تر است و پیام را رقیق می‌کند.
    //
    // 🔴 استثنا، و دلیلش: این قاعده تنها جایی است که کلسیمِ بحرانی
    //    (≥۱۴ یا ≤۶.۵) را به اورژانس می‌برد و blocks_others می‌گذارد.
    //    اگر محور بی‌قید آن را خاموش می‌کرد، بیمارِ Ca=۱۵ با PTH بالا
    //    یافتهٔ «این هفته با پزشک وقت بگیرید» می‌گرفت به‌جای «همین حالا
    //    به اورژانس». آن جابه‌جایی، خودِ چیزی است که تورهای ایمنی برای
    //    جلوگیری از آن نوشته شده‌اند. پس در حالت بحرانی هر دو فعال می‌شوند
    //    و blocks_othersِ همین قاعده ترتیب را درست می‌کند.
    match: (e) => {
      const ca = e.graded.find((g) => g.test === "CA");
      if (ca?.abnormal !== true) return false;
      return mineralAxis(e) === null || caCritical(e);
    },
    build: (e) => {
      const ca = e.graded.find((g) => g.test === "CA");
      const v = ca.value;
      const high = ca.dir === "high";
      const grade = levelGrade(ca);
      // ⚠️ از caCritical می‌آید، نه inline. عدد دو مصرف‌کننده دارد (اینجا و
      //    شرطِ انحصارِ match بالا)؛ دو نسخهٔ جدا یعنی اولین ویرایشِ بعدی
      //    یکی را عوض کند و دیگری را نه — و آن حالت، سکوتِ اورژانس است.
      const critical = caCritical(e);            // ≥۱۴ یا ≤۶.۵ → نیاز به اورژانس
      // P148 (تصمیمِ کاربر): عددِ برگه اول؛ تصحیح‌شده «برآورد» است، نه «کلسیمِ شما» (N5). پیش‌تر ۱۱٫۲ «کلسیم خون شما» بود و ۱۰٫۶ِ برگه در
      //   پرانتزِ آخر، که GroupedText آن را به پاراگرافِ کبد برد.
      const corrected = !!e.indices.ca_correction_applied;
      const caLead = corrected
        ? `کلسیمِ روی برگهٔ شما ${e.indices.ca_measured} است؛ چون آلبومینِ شما پایین است، کلسیمِ مؤثر حدود ${v}`
        : `کلسیم خون شما ${v}`;
      // P148 (تصمیمِ کاربر، ATA 2016/Tietz): کلسیمِ کمی بالا کنارِ پرکاریِ آشکارِ تیروئید — گردشِ استخوان؛ PTH می‌ماند، ترتیب عوض می‌شود.
      const thyroCa = high && caThyroCtx(e);
      // فوریت: بحرانی→اورژانس، متوسط/شدید (گرید ۲+)→این هفته، خفیف (گرید ۱)→عادی
      const urgency = critical ? "emergency" : (grade >= 2 ? "this_week" : "routine");
      const mild = urgency === "routine";
      const rangeTxt = ca?.range ? ` (حد طبیعی ${ca.range})` : "";
      return {
        pattern: high ? "hypercalcemia" : "hypocalcemia",
        urgency,
        blocks_others: critical,
        ...(v != null ? { key_number: v } : {}),
        headline: high ? "کلسیم خون شما بالاست" : "کلسیم خون شما پایین است",
        must_say:
          `${caLead}${rangeTxt} ${corrected ? "برآورد می‌شود" : "است"} و ${high ? "بالاتر" : "پایین‌تر"} از حد طبیعی قرار دارد. ` +
          (thyroCa
            ? `پرکاری تیروئید (که روی همین برگه هست) با افزایشِ گردشِ استخوان می‌تواند کلسیم را کمی بالا ببرد؛ اگر پس از کنترلِ تیروئید هم بالا ماند، پرکاریِ غدهٔ پاراتیروئید باید بررسی شود. `
            : high
            ? "شایع‌ترین علت‌های کلسیم بالا پرکاری غدهٔ پاراتیروئید و بعضی بیماری‌ها هستند و حتماً باید علت‌یابی شود. " + uCaCrFa(e)
            : "کلسیم پایین می‌تواند از کمبود ویتامین D، مشکل پاراتیروئید یا کاهش منیزیم باشد. ") +
          // P146: کلسیمِ ۸٫۷ (درجهٔ ۱، داخلِ بازهٔ چاپیِ برگه) با «بی‌نظمی ضربان قلب» بزرگ‌نمایی می‌شد؛ تغییرِ خفیف معمولاً بی‌علامت است.
          (mild
            ? "این تغییرِ خفیف معمولاً علامتی ایجاد نمی‌کند، ولی بهتر است علتش بررسی شود."
            : "کلسیم علاوه بر استخوان، در انقباض عضله، کار اعصاب و ضربان قلب نقش دارد؛ به همین دلیل تغییر زیاد آن می‌تواند باعث گرفتگی عضلانی یا بی‌نظمی ضربان قلب شود" +
              (critical ? " — و در این حد نیاز به رسیدگی فوری دارد." : ".")),
        action: critical
          ? "همین حالا به اورژانس مراجعه کنید."
          : mild
            ? "با پزشک مطرح کنید تا علت بررسی شود."
            : "این هفته با پزشک مطرح کنید. اگر گرفتگی عضلانی، بی‌حسی دور دهان یا تشنج دارید، زودتر.",
        suggest: critical
          ? []
          : high
            ? ["تکرار کلسیم", "آلبومین (برای تصحیح کلسیم)", "هورمون پاراتیروئید (PTH)", "بررسی توسط پزشک"]
            : ["تکرار کلسیم", "آلبومین (برای تصحیح کلسیم)", "ویتامین D", "منیزیم", "بررسی توسط پزشک"],
        warnings: [],
      };
    },
  },

  // ── الگوی زنجیره‌ای منیزیم ──
  // نکته بالینی مهم (کیس Alyssa): منیزیم پایین می‌تواند باعث پتاسیم و
  //   کلسیم پایینِ مقاوم به درمان شود — تا منیزیم اصلاح نشود بقیه درست نمی‌شوند.
  {
    id: "magnesium_depletion",
    // شرط در mgChain (بالای همین فایل) تعریف شده تا با قاعدهٔ منفردِ منیزیم
    // یک منبعِ واحد داشته باشد؛ رفتار عیناً همان است که بود.
    match: (e) => mgChain(e),
    build: (e) => {
      const mg = e.graded.find((g) => g.test === "MG");
      const k = e.graded.find((g) => g.test === "K");
      const ca = e.graded.find((g) => g.test === "CA");
      const kLow = k?.abnormal && k.dir === "low";
      const caLow = ca?.abnormal && ca.dir === "low";
      const both = [kLow && "پتاسیم", caLow && "کلسیم"].filter(Boolean).join(" و ");
      // Table 11.15 (Mistler, «Electrolytes»): کم‌بودِ منیزیم به‌ویژه با پتاسیمِ
      //   پایین، خطرِ آریتمی قلبی و تشدیدِ مسمومیت با دیجوکسین را بالا می‌برد.
      return {
        pattern: "magnesium_depletion_pattern",
        urgency: "this_week",
        headline: "منیزیم خون شما پایین است و ممکن است روی سایر املاح اثر گذاشته باشد",
        must_say:
          `منیزیم خون شما ${mg.value} است (حد طبیعی ${mg.range}) و همراه آن ${both} هم پایین است. ` +
          "نکته‌ی مهم این است که وقتی منیزیم کم باشد، بدن نمی‌تواند این املاح دیگر را به‌درستی متعادل کند — " +
          "و معمولاً تا منیزیم اصلاح نشود، بقیه هم درست نمی‌شوند (اصلاحِ منیزیم اغلب خودش پتاسیم و کلسیم را هم درست می‌کند). این نکته برای پزشک مهم است.",
        action: "این هفته با پزشک مطرح کنید و حتماً به پایین بودن منیزیم اشاره کنید.",
        // «اصلاح منیزیم…» جمله است نه نامِ آزمایش (N8)؛ محتوایش در must_say آمده است.
        suggest: ["تکرار منیزیم", "تکرار پنل الکترولیت", "بررسی توسط پزشک"],
        warnings: [
          ...(kLow
            ? ["پایین بودنِ همزمانِ منیزیم و پتاسیم خطرِ بی‌نظمیِ ضربان قلب را بالا می‌برد؛ اگر تپش قلب، ضربان نامنظم یا سرگیجه دارید زودتر مراجعه کنید."]
            : []),
          "اگر داروی قلبیِ دیگوکسین (دیجیتال) مصرف می‌کنید، منیزیمِ پایین سمّیتِ آن را بیشتر می‌کند — حتماً به پزشک بگویید.",
        ],
        key_number: mg.value,
      };
    },
  },

  // ── منیزیمِ غیرطبیعیِ منفرد ──
  // الگوی زنجیره‌ایِ بالا فقط وقتی می‌گیرد که پتاسیم یا کلسیم هم پایین باشد.
  // پس منیزیمِ پایینِ تنها و هر منیزیمِ بالا بی‌قاعده بودند و به
  // unmatched_abnormal می‌رفتند — یا بدتر، وقتی یافتهٔ دیگری وجود داشت
  // (مثلاً kidney) اصلاً نامی از منیزیم برده نمی‌شد.
  {
    id: "magnesium_abnormal",
    match: (e) => {
      const mg = e.graded.find((g) => g.test === "MG");
      return mg?.abnormal === true && !mgChain(e);   // انحصار با الگوی زنجیره‌ای
    },
    build: (e) => {
      const mg = e.graded.find((g) => g.test === "MG");
      const v = mg.value;
      const high = mg.dir === "high";
      const rangeTxt = mg?.range ? ` (حد طبیعی ${mg.range})` : "";

      // ⚠️ تشدیدِ منیزیمِ *بالا* نمی‌تواند از levelGrade بیاید: CTCAE اصلاً
      //    MG_HIGH ندارد (ctcae.js → high: null)، پس شدت همیشه صفر است.
      //    آستانه‌های کتابیِ ۷.۰/۱۰.۰ هم در این مخزن منبع ندارند. به‌جای
      //    اختراعِ عدد، تشدید از خودِ موتور گرفته می‌شود: کلیه‌ای که منیزیم را
      //    کمتر دفع می‌کند، همان چیزی است که منیزیمِ بالا را خطرناک می‌کند.
      const creat = e.graded.find((g) => g.test === "CREAT");
      const renal = creat?.abnormal && creat.dir === "high";
      // تصمیمِ بازبین ۲۰۲۶-۱۰-۰۴ (P77-۲، جدولِ panicِ APSA): منیزیمِ بالا هر مقداری بالای مرجع ⇒ this_week، و ≥ ۴٫۹ mg/dL ⇒ اورژانس.
      //    (پیش‌تر بی‌نارسایی کلیه routine بود و ۶٫۵ هم اورژانس نمی‌شد.) renal دیگر فوریت را تعیین نمی‌کند، فقط جمله را.
      const urgency = high
        ? (v >= MG_PANIC_HIGH_MGDL ? "emergency" : "this_week")
        : (levelGrade(mg) >= 2 ? "this_week" : "routine");

      // شاخهٔ سه‌حالتهٔ N4 روی پتاسیم و کلسیم — فقط برای منیزیمِ پایین.
      const k = e.graded.find((g) => g.test === "K");
      const ca = e.graded.find((g) => g.test === "CA");
      // P88 (N4): چاپ‌شده ولی بی‌واحد «اندازه‌گیری نشده» نیست — جدا نام برده می‌شود.
      const printedNoGrade = [!k && ungradedFa(e, "K", "پتاسیم"), !ca && ungradedFa(e, "CA", "کلسیم")].filter(Boolean);
      const missing = [!k && !e.ungraded?.K && "پتاسیم", !ca && !e.ungraded?.CA && "کلسیم"].filter(Boolean);
      const chainTxt = high
        ? ""
        : missing.length === 0 && printedNoGrade.length === 0
          ? " پتاسیم و کلسیم شما اندازه‌گیری شده‌اند و طبیعی‌اند."
          : " منیزیمِ پایین می‌تواند پتاسیم و کلسیم را هم پایین بیاورد و تا اصلاح نشود آن‌ها بالا نمی‌آیند؛" +
            (missing.length ? ` ${missing.join(" و ")} روی این برگه اندازه‌گیری نشده است.` : "") +
            (printedNoGrade.length ? ` ${printedNoGrade.join("؛ ")}.` : "");

      const mgLabWithin = high && e.referenceContext?.MG?.labState === "within" && e.referenceContext?.MG?.lab;
      return {
        pattern: high ? "hypermagnesemia" : "hypomagnesemia",
        urgency,
        key_number: v,
        headline: mgLabWithin ? "منیزیم خون شما نزدیک سقف محدوده است" : (high ? "منیزیم خون شما بالاست" : "منیزیم خون شما پایین است"),
        must_say:
          (mgLabWithin
            ? `منیزیم خون شما ${v} است که داخلِ بازهٔ چاپ‌شدهٔ آزمایشگاه (${e.referenceContext.MG.lab}) قرار دارد، ولی کمی بالاتر از سقفِ محدودهٔ مرجعِ آزمایار اپ (${mg.range}) است. در این حدِ مرزی اگر مشکلِ کلیوی یا مصرف مکمل/ضداسید حاوی منیزیم ندارید، معمولاً جای نگرانی فوری نیست. `
            : `منیزیم خون شما ${v}${rangeTxt} است و ${high ? "بالاتر" : "پایین‌تر"} از حد طبیعی قرار دارد. `) +
          (high
            ? "منیزیمِ بالا تقریباً همیشه دو علت را با هم دارد: کلیه‌ها آن را کمتر از معمول دفع می‌کنند، و منبعی از بیرون وارد بدن شده است — " +
              "شایع‌ترین منبع، شربت‌ها و قرص‌های ضداسیدِ معده و ملین‌های حاویِ منیزیم (شیر منیزی) هستند که بسیاری بدونِ نسخه مصرف می‌کنند. " +
              // Henry فصل ۱۶: «هیپرمنیزیمی نادر است و معمولاً ایاتروژنیک. بیشترین
              //   خطر متوجهِ سالمندان و بیمارانِ با اختلالاتِ روده یا نارساییِ کلیه است.»
              //   این جمله کارِ عملی می‌کند: بیمار را به‌جای ترس، به بازبینیِ آنچه مصرف می‌کند می‌برد.
              "این حالت خودبه‌خود کم پیش می‌آید؛ تقریباً همیشه چیزی که مصرف شده یا تجویز شده در آن نقش دارد. " +
              "سالمندان، کسانی که بیماری روده دارند و کسانی که کارِ کلیه‌شان کم شده بیشتر در معرض‌اند."
            : "منیزیم در کارِ عضله، اعصاب و ضربانِ قلب نقش دارد. بیشتر از راهِ اسهالِ طولانی، مصرفِ زیادِ الکل، مصرفِ طولانیِ داروهای معده " +
              "(مهارکننده‌های پمپ پروتون)، داروهای ادرارآور، و دیابتِ کنترل‌نشده کم می‌شود. " +
              // جعبهٔ ۱۶.۴ — دو خانوادهٔ علت که در متنِ قبلی نبودند و روی برگهٔ
              //   ایرانی کم‌یاب نیستند.
              "بیماری‌های رودهٔ باریک و سوءجذب (مثل سلیاک) و بعضی داروهای تزریقی — از جمله چند آنتی‌بیوتیک و داروی شیمی‌درمانی — هم آن را پایین می‌آورند. " +
              // ⚠️ این جمله جهتِ اطمینان‌بخشی *ندارد* و عمداً همین‌طور نوشته شد:
              //    منبع می‌گوید سرم فقط ۱٪ منیزیمِ بدن را دارد، پس منیزیمِ طبیعی
              //    کمبود را رد نمی‌کند — ولی منیزیمِ پایین واقعاً یعنی کمبود.
              //    گفتنِ نیمهٔ دوم به بیمارِ همین قاعده مربوط است و اعتبارِ یافته را می‌رساند.
              "نکته‌ای که ارزشِ دانستن دارد: آزمایشِ خون فقط حدود یک درصدِ منیزیمِ بدن را می‌سنجد، " +
              "به همین دلیل منیزیمِ طبیعی کمبود را رد نمی‌کند — ولی منیزیمِ پایین معمولاً یعنی کمبودِ واقعی. " +
              // آستانهٔ علامت‌دار: منبع «۰.۵ mmol/L یا کمتر» می‌گوید = ۱.۲۲ mg/dL،
              //   و مرزِ G1/G2ی CTCAE هم ۱.۲ است. دو منبعِ مستقل، یک عدد — پس
              //   شرط از همان levelGrade می‌آید و عددِ دومی وارد کد نشد.
              (levelGrade(mg) >= 2
                ? "مقدارِ شما در محدوده‌ای است که معمولاً علامت‌دار می‌شود، پس این یکی را جدی بگیرید."
                : "مقدارِ شما هنوز پایین‌تر از حدی است که معمولاً علامت ایجاد می‌کند.")) +
          chainTxt,
        action: high
          ? (urgency === "emergency"
              ? "همین امروز به اورژانس مراجعه کنید و فهرست داروها و مکمل‌هایتان — به‌ویژه داروهای معده و ملین‌ها — را همراه ببرید."
              : "این هفته با پزشک مطرح کنید و فهرست داروها و مکمل‌هایتان — به‌ویژه داروهای معده و ملین‌ها — را نشان بدهید.")
          : urgency === "this_week"
            ? "این هفته با پزشک مطرح کنید."
            : "نتیجه را با پزشک خود در میان بگذارید تا علت بررسی شود.",
        suggest: high
          ? ["تکرار منیزیم", "عملکرد کلیه", "بررسی توسط پزشک"]
          : ["تکرار منیزیم", "الکترولیت‌ها", "بررسی توسط پزشک"],
        // فهرستِ علائم از خودِ منبع (فصل ۱۶) آمده، نه از عمومیاتِ ما:
        //   بالا  → افتِ فشار، برادی‌کاردی، دپرسیونِ تنفسی، افتِ هوشیاری، اختلالِ ECG
        //   پایین → اسپاسمِ کارپوپدال، تشنج، ضعفِ عضلانی، افسردگی، سایکوز، آریتمی
        //           («عمدتاً ناشی از هیپوکلسمیِ همراه» — به همین دلیل شبیهِ کلسیمِ پایین است)
        // P235 (گزارشِ بازبینی ۱۴۰۵-۰۹-۲۱، f452da18): علائمِ شدیدِ هیپرمنیزیمی (تنفسِ کند، برادی‌کاردی، افتِ فشار) در بالا رفتنِ
        //   خفیف (۲٫۳–۲٫۹ mg/dL) رخ نمی‌دهد؛ مشابه سمتِ پایین که هشدارِ شدیدش شرطِ شدت دارد، اینجا از ۳٫۰ به بالا می‌آید.
        warnings: high
          ? (v >= 3.0
              ? [
                  "اگر سستیِ عضلانی، خواب‌آلودگیِ غیرعادی یا تنفسِ کند پیدا کردید، زودتر مراجعه کنید.",
                  "کند شدنِ ضربان قلب و افتِ فشار خون هم از نشانه‌های منیزیمِ بالاست؛ اگر سرگیجه یا نبضِ کند دارید معطل نکنید.",
                ]
              : [])
          : [
              "اگر داروی قلبیِ دیگوکسین (دیجیتال) مصرف می‌کنید، منیزیمِ پایین سمّیتِ آن را بیشتر می‌کند — حتماً به پزشک بگویید.",
              ...(levelGrade(mg) >= 2
                ? ["اگر گرفتگی یا اسپاسمِ دست و پا، لرزش، ضعفِ عضلانی یا تپشِ قلب دارید زودتر مراجعه کنید؛ در منیزیمِ خیلی پایین تشنج هم ممکن است."]
                : []),
            ],
      };
    },
  },

  {
    id: "hyperammonemia",
    match: (e) => {
      const t = val(e);
      return t.NH3 != null && t.NH3 > 100;
    },
    // P134-G5 (N5): اورژانس بود و نه عدد را می‌گفت نه بازه را.
    build: (e) => ({
      pattern: "hyperammonemia",
      urgency: "emergency",
      headline: "آمونیاک خون شما بالاست",
      must_say:
        valueRangeFa(e, NH3_KEY, "آمونیاکِ خونِ شما") +
        "آمونیاک ماده‌ای است که کبد معمولاً آن را از خون پاک می‌کند. بالا بودن آن (اغلب در مشکلات کبدی) می‌تواند بر هوشیاری اثر بگذارد و نیاز به رسیدگی فوری دارد.",
      action: "همین امروز به پزشک یا اورژانس مراجعه کنید.",
      suggest: [],
      warnings: [],
      blocks_others: true,
    }),
  },

  // ═══════════ قند ═══════════

  // ── کتواسیدوز دیابتی (DKA) — الگوی اورژانسی ──
  // ترکیب: گلوکز خیلی بالا + بی‌کربنات پایین + کتون مثبت.
  // اعتبارسنجی با کیس‌های فصل: John (گلوکز۶۰۰، HCO3=۶، کتون زیاد)،
  //   Myra (گلوکز۵۰۰، کتون مثبت). محتاط: نیاز به چند نشانه با هم.
  {
    id: "dka_pattern",
    // P104 (ADA 2024): بی کتونِ مثبت فقط بی‌کربناتِ < ۱۸ اسیدوزِ DKA است. P173: شرط یک تعریف دارد (dkaOwns)، تا پتاسیم و قندِ بالا
    //   همان چیزی را ببینند که این قاعده می‌بیند؛ پیش‌تر دو نسخه بود و «Beta-hydroxybutyrate» را یکی می‌دید و دیگری نه.
    match: (e) => dkaOwns(e),
    build: (e) => {
      const hco3 = e.graded.find((g) => g.test === "HCO3");
      const hco3Low = hco3?.abnormal && hco3.dir === "low";
      const ketone = ketoneState(e) === "positive";
      // اگر هم بی‌کربنات پایین و هم کتون → تصویر کامل‌تر و جدی‌تر
      const fullPicture = hco3Low && ketone;
      // قند در سورسِ همین قاعده خوانده می‌شود (همان topGlucose): RULE_READS کلیدها را از سورسِ قاعده برمی‌دارد و بی‌این،
      //   یافتهٔ پنهانِ دیابت زیرِ این اورژانس «تکمیلی» برمی‌گشت (CB11، N51/N56).
      const glu = ["GLU_F", "GLU_RANDOM", "GLU_2H"].map((k) => e.graded.find((g) => g.test === k))
        .filter((g) => g?.value != null).reduce((a, b) => (!a || b.value > a.value ? b : a), null);
      return {
        pattern: "dka_pattern",
        urgency: "emergency",
        blocks_others: true,
        headline: "این نتایج ممکن است نشانه‌ی یک وضعیت جدی و فوری باشند",
        must_say: dkaSay(e, glu) + dkaCompanionTail(e),
        // P173: نقلِ بی‌کربنات در متنِ تازه کارتِ پنهانِ شکافِ آنیونی را که با همین عدد برمی‌گشت حذف نکند (همان P171 در severe_acidosis).
        rescue_ignores: ["HCO3"],
        action: "همین حالا به اورژانس مراجعه کنید. این برگه را همراه ببرید. معطل نکنید.",
        suggest: [],
        warnings: fullPicture
          ? ["علائم هشدار: تنفس تند و عمیق، بوی میوه‌ای دهان، تهوع و استفراغ، گیجی — در صورت وجود، فوراً اورژانس."]
          : [],
      };
    },
  },

  // ═══════════ HHS — حالت هایپراسمولارِ هایپرگلیسمیک (کمای غیرکتونی) ═══════════
  // Freeman, «Carbohydrates»، بخش Pathophysiology of Diabetes Mellitus:
  //   تصویرِ شایعِ دیابت تیپ ۲ درمان‌نشده و جدا از DKA — قند از ۶۰۰ می‌گذرد
  //   (گاه >۱۰۰۰)، کم‌آبی شدید، BUN/کراتینین بالا، اسمولالیتهٔ >۳۲۰، و «کتون
  //   دیده نمی‌شود» چون خودِ حالتِ هایپراسمولار جلوی لیپولیزِ گلوکاگون را می‌گیرد.
  //   عین جملهٔ فصل: «Mortality is high with this condition.»
  // ⚠️ باگی که این قاعده رفع می‌کند: قندِ ۹۵۰ با کتونِ منفی هیچ قاعدهٔ اورژانسی را
  //    فعال نمی‌کرد و فقط «diabetes_range / این هفته وقت بگیرید» می‌گرفت.
  {
    id: "hhs_pattern",
    match: (e) => {
      const t = val(e);
      const glu = Math.max(
        t.GLU_F ?? -Infinity,
        t.GLU_RANDOM ?? -Infinity,
        t.GLU_2H ?? -Infinity,
      );
      if (!(glu >= 600)) return false;
      // اگر تصویرِ کتواسیدوز است، به قاعدهٔ اختصاصیِ DKA واگذار کن (پیامش دقیق‌تر است).
      const hco3 = e.graded.find((g) => g.test === "HCO3");
      const hco3Low = hco3?.abnormal && hco3.dir === "low";
      const ketone = ketoneState(e) === "positive";   // P173
      return !(hco3Low || ketone);
    },
    build: (e) => {
      const cand = ["GLU_F", "GLU_RANDOM", "GLU_2H"]
        .map((k) => e.graded.find((g) => g.test === k))
        .filter((g) => g?.value != null);
      const g = cand.reduce((a, b) => (b.value > a.value ? b : a));
      // شواهدِ کم‌آبی/ازوتمیِ پیش‌کلیوی که فصل مشخصهٔ HHS می‌شمارد
      const bun = e.graded.find((x) => x.test === "UREA_N" || x.test === "UREA");
      const cr = e.graded.find((x) => x.test === "CREAT");
      const dehydration =
        (bun?.abnormal && bun.dir === "high") || (cr?.abnormal && cr.dir === "high");
      // آیا کتونِ ادرار اصلاً اندازه‌گیری شده؟ (منفی‌بودنش کتواسیدوز را رد نمی‌کند)
      // P173: قیدِ نوارِ ادرار فقط کنارِ کتونِ منفیِ غیرخونی؛ کتونِ خفیف، ناخوانا یا خونیِ طبیعی جملهٔ خودش را با عددِ برگه می‌گیرد.
      const kr = ketoneReading(e);
      const ketoneTested = ketoneStripNegative(kr);
      const ketoneOwn = kr.state === "mild" || kr.state === "unreadable" || (kr.state === "absent" && !ketoneTested)
        ? " " + ketoneSentenceFa(kr, { mildBelowDka: true }) : "";
      return {
        pattern: "hhs_pattern",
        urgency: "emergency",
        blocks_others: true,
        headline: "قند خون شما در حدی است که وضعیت اورژانسی محسوب می‌شود",
        key_number: g.value,
        must_say:
          `قند خون شما ${g.value} است (حد طبیعی ${g.range}) — چندین برابرِ حد طبیعی. ` +
          "در این حد، کلیه برای دفعِ قند مقدار زیادی آب هم از بدن بیرون می‌کشد؛ بدن به‌شدت کم‌آب " +
          "و خون غلیظ می‌شود. این حالت اسمی دارد: «وضعیت هایپراسمولار»، و می‌تواند به خواب‌آلودگی " +
          "و کاهش سطح هوشیاری برسد. " +
          (dehydration ? "بالا بودنِ اوره/کراتینین شما هم با همین کم‌آبی می‌خواند. " : "") +
          "این با «قند بالا»ی معمولی یکی نیست: درمانش مایعاتِ وریدی و انسولین در بیمارستان است، " +
          "نه تنظیمِ دارو در مطب — پس آن را به نوبتِ بعدی موکول نکنید." +
          // این قید عمداً در must_say است نه warnings: هشدارها ضامنِ سرور ندارند و
          // مدل یک‌بار همین جمله را حذف کرد، ولی must_sayِ اورژانسی force-append می‌شود.
          (ketoneTested
            ? " ضمناً منفی بودنِ کتونِ ادرار اینجا خیال‌تان را راحت نکند: نوارِ ادرار عمدتاً استواستات را می‌سنجد و بتاهیدروکسی‌بوتیرات را — که بخشِ عمدهٔ کتون‌های بدن است — نشان نمی‌دهد، پس رد کردنِ کتواسیدوز کارِ آزمایشِ خون در اورژانس است."
            : "") + ketoneOwn,
        action: "همین حالا به اورژانس مراجعه کنید. این برگه را همراه ببرید. معطل نکنید.",
        suggest: [],
        warnings: [
          "علائم هشدار: خواب‌آلودگی و گیجی، خشکیِ شدید دهان، کم‌شدنِ ادرار، ضعفِ یک طرفِ بدن، تشنج — با هر یک از این‌ها فوراً اورژانس.",
        ],
      };
    },
  },

  {
    // ═══ P93 (۲۰۲۶-۱۰-۰۶، تصمیمِ کاربر): دیابتِ بارداری — IADPSG 2010، Table 1 (متنِ اصلی باز شد) ═══
    // 🔴 پیش از این: زنِ باردار با قندِ دوساعتهٔ ۱۶۰ «پیش‌دیابت … تغییرِ رژیم» و routine می‌گرفت؛ قاعدهٔ بارداری نبود.
    //   فقط با بارداریِ *اعلام‌شده*. ناشتای ≥ ۹۲ فقط با نامِ صریحِ «ناشتا» قطعی است، «Glucose»ِ برهنه شرطی؛
    //   ۲ساعتهٔ ≥ ۱۵۳ فقط با نامِ OGTT قطعی است، «بعد از غذا»/بی‌قید شرطی (تصمیمِ کاربر). ردیفِ ۳ساعته (۱۰۰ گرمی) ⇒ کنار.
    //   در بارداری این قاعده مالکِ قند است: glycemia کنار می‌رود (پیش‌دیابت/تکرار در بارداری معنا ندارد، N20). گارد GD1–GD3.
    id: "gestational_diabetes_range",
    match: (e) => gdmState(e) != null,
    build: (e) => {
      const s = gdmState(e);
      // کلیدها در سورسِ قاعده خوانده می‌شوند تا RULE_READS آن‌ها را پوشش‌داده بشمارد (N18)؛ متن هم نامِ faNameشان را می‌برد.
      const read = (k) => e.graded.find((x) => x.test === k)?.value ?? null;
      const f = read("GLU_F"), h2 = read("GLU_2H"), a1c = read("HBA1C"), rnd = read("GLU_RANDOM");
      const { h1, h3, gct } = s;
      // عددِ چاپ‌شده، و اگر mmol/L بود، برابرِ mg/dLِ آن (N5: عددِ تبدیل‌شده روی برگه نیست).
      const shown = (k) => { const x = e.ungraded?.[k]; return x?.mgdl != null && x.mgdl !== x.value ? `${x.value} ${x.unit} (برابرِ ${x.mgdl} mg/dL)` : `${x?.value}`; };
      const toFa = (n) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
      const met = (v, cut) => v >= cut ? `به معیارِ ${toFa(cut)} رسیده است` : `به معیارِ ${toFa(cut)} نرسیده است`;
      const line = [];
      if (s.kind === "other_test") line.push([f != null && `قند ناشتای شما ${f}`, h1 != null && `قند یک‌ساعته ${shown("GLU_1H")}`, h2 != null && `قند دو ساعتهٔ شما ${h2}`].filter(Boolean).join("، ") + " است.");
      else if (s.test === "100") {
        if (f != null) line.push(s.fastNamed ? `قند ناشتای آزمون ${f} است؛ ${met(f, CC.F)}.`
          : `عددِ قندِ شما ${f} است، ولی روی برگه نیامده که «قند ناشتا» بوده${f >= CC.F ? "؛ اگر ناشتای آزمون است، به معیارِ ۹۵ رسیده است" : ""}.`);
        if (h1 != null) line.push(`قند یک‌ساعتهٔ آزمون ${shown("GLU_1H")} است؛ ${met(h1, CC.H1)}.`);
        if (h2 != null) line.push(`قند دو ساعتهٔ آزمون ${h2} است؛ ${met(h2, CC.H2)}.`);
        if (h3 != null) line.push(`قند سه‌ساعتهٔ آزمون ${shown("GLU_3H")} است؛ ${met(h3, CC.H3)}.`);
      } else if (s.kind === "not_diagnostic") {
        if (s.ppMid) line.push(`قند دو ساعتهٔ شما ${h2} است. در بارداری این عدد با معیارِ «پیش‌دیابت» سنجیده نمی‌شود: اگر از آزمونِ ۷۵ گرمیِ تحملِ قند است، به معیارِ ۱۵۳ نرسیده است، و قندِ دو ساعت بعد از غذا معیارِ تشخیصِ دیابتِ بارداری نیست.`);
      } else {
        if (gct != null) line.push(`قند آزمون چالش ۵۰ گرمیِ شما (یک ساعت پس از نوشیدنِ ۵۰ گرم گلوکز) ${shown("GLU_GCT")} است؛ ${gct >= GCT.DM ? "به ۲۰۰ رسیده است" : gct >= GCT.POS ? "به مرزِ ۱۴۰ رسیده است و به ۲۰۰ نرسیده است" : "به مرزِ ۱۴۰ نرسیده است"}.`);
        if (f != null) line.push(!s.fastNamed
          ? `عددِ قندِ شما ${f} است، ولی روی برگه نیامده که «قند ناشتا» بوده${f >= GDM.F ? "؛ اگر ناشتا گرفته شده، به معیارِ ۹۲ رسیده است" : ""}.`
          : f >= 126 || s.isOgttSheet ? `قند ناشتای شما ${f} است؛ ${met(f, GDM.F)}.`
          // P93-ج: ناشتای ابتدای بارداری — پروتکلِ کشوری (≤ ۹۲ طبیعی، ۹۳–۱۲۵ «پره‌دیابتیک» + تکرار در ۲ هفته) و انجمنِ غدد (≥ ۱۰۰) هر دو گفته می‌شوند.
          : f >= MOH_EARLY_PRE ? `قند ناشتای شما ${f} است. اگر این آزمایشِ ناشتای ابتدای بارداری است، طبقِ پروتکلِ کشوریِ وزارتِ بهداشت در محدودهٔ «پره‌دیابتیک» است و دو هفته بعد قندِ ناشتا و قندِ دو ساعت بعد از غذا تکرار می‌شود؛ طبقِ راهنمای انجمنِ غددِ ایران ${f >= GDM_FAST_EARLY ? "در محدودهٔ دیابتِ بارداری است" : "به معیارِ ۱۰۰ برای دیابتِ بارداری نرسیده است"}. اگر ناشتای آزمونِ ۷۵ گرمیِ تحملِ قند است، به معیارِ ۹۲ برای دیابتِ بارداری رسیده است.`
          : f >= GDM.F ? `قند ناشتای شما ${f} است. اگر ناشتای آزمونِ ۷۵ گرمیِ تحملِ قند است، به معیارِ ۹۲ رسیده است؛ اگر آزمایشِ ناشتای ابتدای بارداری است، طبقِ پروتکلِ کشوریِ وزارتِ بهداشت و راهنمای انجمنِ غددِ ایران هنوز در محدودهٔ طبیعی است.`
          : `قند ناشتای شما ${f} است؛ ${met(f, GDM.F)}.`);
        if (h1 != null) line.push(`قند یک‌ساعتهٔ آزمون ${shown("GLU_1H")} است؛ ${met(h1, GDM.H1)}.`);
        if (h2 != null) line.push(s.h2Ogtt
          ? `قند دو ساعتهٔ آزمون ${h2} است؛ ${met(h2, GDM.H2)}.`
          : `قند دو ساعتهٔ شما ${h2} است${h2 >= GDM.H2 ? "؛ اگر از آزمونِ ۷۵ گرمیِ تحملِ قند است، به معیارِ ۱۵۳ رسیده است، ولی اگر دو ساعت بعد از غذا گرفته شده، این معیار به آن نمی‌خورد" : ""}.`);
      }
      if (a1c != null && a1c >= 6.5) line.push(`HbA1c شما ${a1c} است.`);
      else if (a1c != null && a1c >= 5.7) line.push(`HbA1c شما ${a1c} است؛ در بارداری HbA1c برای تشخیصِ دیابتِ بارداری به کار نمی‌رود.`);
      const UNJ = { GLU_1H: "قند یک‌ساعتهٔ آزمون تحمل قند", GLU_3H: "قند سه‌ساعتهٔ آزمون تحمل قند", GLU_GCT: "قند آزمون چالش ۵۰ گرمی" };
      for (const k of s.unjudged) {
        const { cut, reads } = s.unjReads[k];
        const head0 = `${UNJ[k]} (${e.ungraded[k].value}) روی برگه هست ولی واحدش چاپ نشده`;
        const ok = reads.map((r) => r.mgdl >= cut);
        if (!reads.length) line.push(`${head0}، پس با معیار سنجیده نشد.`);
        else if (ok.every(Boolean) || !ok.some(Boolean)) line.push(`${head0}؛ با هر واحدِ ممکن به معیارِ ${toFa(cut)} ${ok[0] ? "رسیده" : "نرسیده"} است.`);
        else line.push(`${head0}: ` + reads.map((r) => `اگر ${r.unit} باشد${r.unit === "mmol/L" ? ` (برابرِ ${r.mgdl} mg/dL)` : ""} ${met(r.mgdl, cut)}`).join("، و ") + ".");
      }
      if (rnd != null && rnd >= 200) line.push(`قند خونِ تصادفیِ شما ${rnd} است؛ قندِ تصادفیِ ۲۰۰ یا بیشتر همراهِ علامت‌های قندِ بالا (تشنگی، پرادراری) در بارداری در محدودهٔ دیابتِ آشکار است.`);
      const owner = glucoseOwnerFires(e);
      // سنِ بارداری (۲۰۲۶-۱۰-۰۶): فقط وقتی کاربر هفته را وارد کرده. جمله فقط زمان‌بندیِ آزمونِ ۲۴–۲۸ (IR_MOH_GDM) را می‌گوید؛ فوریت را عوض نمی‌کند.
      const gw = e.gestWeeks ?? null;
      const weekLine = gw == null ? ""
        : gw < 24 ? `شما در هفتهٔ ${toFa(gw)} بارداری هستید؛ آزمونِ تحملِ قندِ ۷۵ گرمی طبقِ پروتکلِ کشوری در هفتهٔ ۲۴ تا ۲۸ انجام می‌شود.`
        : gw <= 28 ? `شما در هفتهٔ ${toFa(gw)} بارداری هستید؛ این همان بازهٔ هفتهٔ ۲۴ تا ۲۸ برای آزمونِ تحملِ قندِ ۷۵ گرمی است.`
        : `شما در هفتهٔ ${toFa(gw)} بارداری هستید؛ بازهٔ معمولِ آزمونِ تحملِ قند (هفتهٔ ۲۴ تا ۲۸) گذشته است؛ اگر این آزمون انجام نشده، با ماما یا پزشکتان مطرح کنید.`;
      if (weekLine && s.kind === "conditional" && s.fastEarly) line.push(weekLine);
      const unitCheck = s.kind === "partial" && !s.partialHigh;   // P93-ج: هیچ عددِ بی‌واحدی با *هر* خوانشِ ممکن به معیار نرسید
      const routine = s.kind === "negative" || s.kind === "other_test" || s.kind === "not_diagnostic" || unitCheck;
      const urgency = routine ? "routine" : "this_week";
      // P183: عددی که این‌جا «بالاتر از حد» خوانده شده در فهرستِ «طبیعی‌اند» نمی‌آید.
      const notNormal = routine ? [] : [["GLU_F", f, GDM.F], ["GLU_2H", h2, GDM.H2], ["GLU_RANDOM", rnd, 200]].filter(([, v, cut]) => v != null && v >= cut).map(([k]) => k);
      // P93-ج (۲۰۲۶-۱۰-۰۶، بازبینیِ بیرونی بندِ ۲): در آزمونِ ۱۰۰ گرمی یک عدد = «تأییدنشده، پیگیری لازم»، نه «ممکن است دیابت»؛ فوریت همان.
      const cond100 = s.kind === "conditional" && s.test === "100";
      // P93-ج: ناشتای ۹۳–۱۲۵ِ بی‌نشانِ OGTT — هر دو منبع غیرطبیعی می‌دانند، برچسب‌شان فرق دارد.
      const early = s.kind === "conditional" && s.fastEarly && f >= MOH_EARLY_PRE;
      // «روی برگه نیست» فقط برای ردیفی که نه سنجیده شد نه چاپ شد (N4: ungraded = چاپ‌شده).
      const absent = (v, k) => v == null && !e.ungraded?.[k];
      const missing = s.kind !== "negative" || s.test === "gct" ? [] : [absent(f, "GLU_F") && "ناشتا", absent(h1, "GLU_1H") && "یک‌ساعته",
        absent(h2, "GLU_2H") && "دوساعته", s.test === "100" && absent(h3, "GLU_3H") && "سه‌ساعته"].filter(Boolean);
      const incompleteNeg = s.kind === "negative" && missing.length > 0;
      const head = cond100 ? "دیابتِ بارداری با این آزمون تأیید نشده، ولی پیگیری لازم است"
        : early ? "قندِ ناشتای شما در بارداری بالاتر از حدِ طبیعی است و پیگیری لازم است"
        : incompleteNeg ? "آزمونِ تحملِ قندِ بارداری روی این برگه کامل نیست" : {
        overt: "قندِ شما در بارداری در محدودهٔ دیابت است، نه فقط دیابتِ بارداری",
        definite: "قندِ شما در محدودهٔ دیابتِ بارداری است",
        conditional: "قندِ شما ممکن است در محدودهٔ دیابتِ بارداری باشد",
        gct_positive: "آزمونِ غربالگریِ قندِ بارداریِ شما مثبت است و آزمونِ تکمیلی لازم است",
        negative: "قندِ شما در این آزمون در محدودهٔ دیابتِ بارداری نیست",
        other_test: "آزمونِ تحملِ قندِ شما با معیارِ دیگری خوانده می‌شود",
        not_diagnostic: "این عددِ قند در بارداری معیارِ تشخیصِ دیابتِ بارداری نیست",
        partial: "بخشی از آزمونِ قندِ بارداریِ شما بی‌واحد چاپ شده و سنجیده نشد",
      }[s.kind];
      const T75 = "(ناشتا ۹۲، یک‌ساعته ۱۸۰، دوساعته ۱۵۳)", T100 = "(ناشتا ۹۵، یک‌ساعته ۱۸۰، دوساعته ۱۵۵، سه‌ساعته ۱۴۰)";
      const tail = incompleteNeg
        ? `در آزمونِ ${s.test === "100" ? "۱۰۰" : "۷۵"} گرمی، عددِ اندازه‌گیری‌شده به معیارِ دیابتِ بارداری ${s.test === "100" ? T100 : T75} نرسیده، ولی چون عددِ ${missing.join(" و ")} روی این برگه نیست، نمی‌توان با همین برگه دیابتِ بارداری را رد کرد.`
        : {
        overt: "قندِ ناشتای ۱۲۶ یا بیشتر، یا HbA1c ۶٫۵٪ یا بیشتر، در بارداری در محدودهٔ دیابتِ آشکار است، نه فقط دیابتِ بارداری.",
        definite: {
          "75": `در آزمونِ ۷۵ گرمیِ تحملِ قند، رسیدنِ حتی یکی از این سه عدد ${T75} به معیار برای دیابتِ بارداری کافی است.`,
          "100": `در آزمونِ ۱۰۰ گرمی، رسیدنِ دو عدد یا بیشتر از این چهار عدد ${T100} به معیار برای دیابتِ بارداری کافی است.`,
          gct: "در آزمونِ چالشِ ۵۰ گرمی، قندِ ۲۰۰ یا بیشتر برای دیابتِ بارداری کافی است.",
        }[s.test],
        conditional: s.test === "100"
          ? `در آزمونِ ۱۰۰ گرمی ${T100} تشخیص با رسیدنِ دست‌کم دو عدد به معیار گذاشته می‌شود؛ ` +
            (s.cc === 1 && s.amb ? "در برگهٔ شما یک عدد به‌طورِ قطعی رسیده و ناشتا بودنِ عددِ دوم روی برگه نیامده است. "
              : s.cc === 1 ? "در برگهٔ شما یک عدد رسیده است و برخی راهنماها با یک عدد هم دیابتِ بارداری را مطرح می‌کنند. "
              : "در برگهٔ شما فقط عددِ قندی که ناشتا بودنش روی برگه نیامده به ۹۵ رسیده است. ") +
            "تصمیم با ماما یا پزشکتان است."
          : early ? "ماما یا پزشکتان روشن می‌کند که این عدد از کدام آزمون است و آزمایشِ تکرار را زمان‌بندی می‌کند."
          : "ماما یا پزشکتان روشن می‌کند که این عدد از کدام آزمون است.",
        gct_positive: "این آزمون غربالگری است و به‌تنهایی دیابتِ بارداری را تشخیص نمی‌دهد؛ قدمِ بعد آزمونِ ۱۰۰ گرمیِ تحملِ قند (سه‌ساعته، ناشتا) است.",
        negative: {
          "75": `در آزمونِ ۷۵ گرمی، هیچ‌کدام از عددهای اندازه‌گیری‌شده به معیارِ دیابتِ بارداری ${T75} نرسیده است.`,
          "100": `در آزمونِ ۱۰۰ گرمی، هیچ‌کدام از عددهای اندازه‌گیری‌شده به معیارِ دیابتِ بارداری ${T100} نرسیده است.`,
          gct: "در آزمونِ چالشِ ۵۰ گرمی، عددِ کمتر از ۱۴۰ یعنی غربالگریِ منفی.",
        }[s.test],
        other_test: "برگهٔ شما قندِ سه‌ساعته هم دارد، یعنی احتمالاً آزمونِ ۱۰۰ گرمی بوده که معیارِ دیگری دارد؛ دربارهٔ آن حکمی نمی‌دهیم و ماما یا پزشکتان آن را می‌خواند.",
        not_diagnostic: weekLine || "غربالگریِ دیابتِ بارداری با آزمونِ تحملِ قند در هفتهٔ ۲۴ تا ۲۸ انجام می‌شود؛ اگر هنوز انجام نشده، ماما یا پزشکتان زمانش را می‌گوید.",
        partial: unitCheck && s.partialNone ? "واحدِ این عدد را با آزمایشگاه تأیید کنید."
          : unitCheck ? "واحدِ این عدد را با آزمایشگاه تأیید کنید؛ تا آن وقت نمی‌توان گفت این آزمون منفی است، و ماما یا پزشکتان آن را با برگهٔ آزمایشگاه می‌خواند." : "تا عددِ بی‌واحد با واحدش خوانده نشود، نمی‌توان گفت این آزمون منفی است؛ ماما یا پزشکتان آن را با برگهٔ آزمایشگاه می‌خواند.",
      }[s.kind];
      const printed = (k) => e.ungraded?.[k]?.value ?? null;
      return {
        pattern: "gestational_diabetes_range",
        urgency,
        not_normal: notNormal,
        key_number: s.kind === "negative" ? undefined
          : s.kind === "not_diagnostic" ? (s.ppMid ? h2 : a1c)
          : (printed("GLU_GCT") ?? h2 ?? printed("GLU_1H") ?? printed("GLU_3H") ?? f ?? a1c),
        headline: head,
        must_say: line.join(" ") + " " + tail +
          (s.kind === "definite" || (s.kind === "conditional" && !cond100 && !early) ? " دیابتِ بارداری با کنترلِ قند قابلِ مدیریت است و پیگیری‌اش برای شما و جنین مهم است." : ""),
        action: owner
          ? "زمانِ مراجعه را یافتهٔ «قندِ بسیار بالا» تعیین می‌کند؛ این برگه را همراه ببرید."
          : unitCheck
            ? "واحدِ عدد را از آزمایشگاه بپرسید و نتیجه را در مراقبتِ بعدیِ بارداری همراه ببرید."
          : routine
            ? "این نتیجه را در مراقبتِ بعدیِ بارداری همراه ببرید."
            : "این هفته این نتیجه را به ماما یا پزشکِ زنانِ خود نشان دهید.",
        suggest: s.kind === "gct_positive" ? ["تست تحمل قند ۱۰۰ گرمی"] : early ? ["تکرار قند ناشتا"] : [],
        warnings: [],
        explains: ["GLU_1H", "GLU_3H", "GLU_GCT"].filter((k) => e.ungraded?.[k]),
        sources: s.fastEarly ? ["IADPSG_2010", "IES_GDM_2021", "IR_MOH_GDM"] : ["IADPSG_2010", "IES_GDM_2021"],
      };
    },
  },

  {
    // 🔴 N1 (۲۰۲۶-۱۰-۰۶، اندازه‌گیری‌شده): قندِ تصادفیِ بالای محدوده ولی < ۲۰۰ مالکی نداشت ⇒ «RBS 150» فقط
    //    unmatched_abnormal («توضیحِ آماده نداریم») می‌گرفت. glycemia عمداً آن را نمی‌خواند: قندِ تصادفی معیارِ پیش‌دیابت ندارد.
    //    این قاعده هیچ عددِ تازه‌ای نمی‌سازد: «بالا» از refs.js، ۲۰۰ همان معیارِ ADA در glycemia. فوریت همان routineِ تورِ ایمنی (N29).
    //    عددِ ۲۰۰ و بالاتر مالِ glycemia است — دو یافته دربارهٔ یک عدد نه (N20). گارد RG2.
    id: "random_glucose_above_range",
    match: (e) => {
      const r = e.graded.find((g) => g.test === "GLU_RANDOM");
      return Boolean(r?.abnormal && r.dir === "high" && r.value < 200);
    },
    build: (e) => {
      const r = e.graded.find((g) => g.test === "GLU_RANDOM");
      const t = val(e);
      const f = e.graded.find((g) => g.test === "GLU_F"), a1c = e.graded.find((g) => g.test === "HBA1C");
      // سه‌حالته برای هر کدام (N4/N21): سنجیده / چاپ‌شده ولی سنجیده‌نشده / روی برگه نیست.
      const ctx = (g, fa, k, own) => g ? `${own} روی همین برگه ${g.value} است.`
        : (ungradedFa(e, k, fa) ? `${ungradedFa(e, k, fa)}.` : null);
      const known = [ctx(f, "قندِ ناشتا", "GLU_F", "قندِ ناشتای شما"), ctx(a1c, "HbA1c", "HBA1C", "HbA1c شما")].filter(Boolean);
      const missing = [!f && !ungradedFa(e, "GLU_F", "x") ? "قندِ ناشتا" : null, !a1c && !ungradedFa(e, "HBA1C", "x") ? "HbA1c" : null].filter(Boolean);
      const otherDm = (t.GLU_F != null && t.GLU_F >= 126) || (t.GLU_2H != null && t.GLU_2H >= 200) || (t.HBA1C != null && t.HBA1C >= 6.5);
      return {
        pattern: "random_glucose_above_range",
        urgency: "routine",
        key_number: r.value,
        headline: "قندِ خونِ تصادفیِ شما کمی بالاتر از حد معمول است",
        must_say:
          `قندِ خونِ تصادفیِ شما ${r.value}${r.range ? ` (حد طبیعی ${r.range})` : ""} است و کمی بالاتر از حد معمول. ` +
          "قندِ تصادفی به این بستگی دارد که آخرین غذا را کی خورده‌اید، و عددِ کمتر از ۲۰۰ به‌تنهایی نه دیابت را نشان می‌دهد نه پیش‌دیابت را؛ " +
          "با قندِ تصادفی فقط ۲۰۰ و بالاتر در محدودهٔ دیابت حساب می‌شود. " +
          (known.length ? known.join(" ") + " " : "") +
          (missing.length ? `${missing.join(" و ")} روی این برگه نیست؛ همین ${missing.length === 2 ? "دو آزمایش روشن می‌کنند" : "آزمایش روشن می‌کند"} که این عدد معنایی دارد یا نه.` : ""),
        action: otherDm
          ? "این عدد را در همان مراجعه‌ای که برای قندِ بالا دارید با پزشک مطرح کنید."
          : "این نتیجه را در مراجعهٔ بعدی با پزشک در میان بگذارید.",
        suggest: ["قند ناشتا", "HbA1c"],
        warnings: [],
        sources: ["ADA_SOC"],
      };
    },
  },

  {
    id: "glycemia",
    match: (e) => {
      if (gdmState(e) != null) return false;   // P93: در بارداری مالکِ قند gestational_diabetes_range است (N20)
      const t = val(e);
      // P254 (e6c32024): در شیرخواران زیر ۲ سال معیار «پیش‌دیابتِ بزرگسالان» (قند ناشتای ۱۰۰–۱۲۵ / HbA1c ۵٫۷–۶٫۴)
      // و توصیهٔ «رژیم غذایی و تحرک» کاربرد ندارد؛ فقط مقادیرِ محدودهٔ دیابت (≥۱۲۶ / ≥۶٫۵ / ≥۲۰۰) فعال می‌شوند.
      if (e.age != null && e.age < 2) {
        return (t.GLU_F != null && t.GLU_F >= 126) ||
               (t.HBA1C != null && t.HBA1C >= 6.5) ||
               (t.GLU_2H != null && t.GLU_2H >= 200) ||
               (t.GLU_RANDOM != null && t.GLU_RANDOM >= 200);
      }
      return (t.GLU_F != null && t.GLU_F >= 100) ||
             (t.HBA1C != null && t.HBA1C >= 5.7) ||
             (t.GLU_2H != null && t.GLU_2H >= 140) ||
             // قند تصادفی معیار پیش‌دیابت ندارد؛ فقط ≥۲۰۰ (معیار دیابت ADA) لحاظ می‌شود
             (t.GLU_RANDOM != null && t.GLU_RANDOM >= 200);
    },
    build: (e) => {
      const t = val(e);
      // HbA1c در کم‌خونی/اندیس غیرطبیعی نامعتبر است (به قند نمی‌چسبد → عدد گمراه‌کننده)
      const hgb = e.graded.find((g) => g.test === "HGB");
      const a1cBad = t.HBA1C != null && (hgb?.abnormal || t.MCV < 80 || t.MCV > 100);

      // آستانه‌های تشخیص ADA (Standards of Care 2025, بخش ۲):
      //   ناشتا ≥۱۲۶، دو ساعته ≥۲۰۰، HbA1c ≥۶.۵، تصادفی ≥۲۰۰ → دیابت.
      // هر شرط = یک «آزمایشِ مستقلِ در محدودهٔ دیابت». A1c نامعتبر شمرده نمی‌شود.
      const dmHits = [
        t.GLU_F != null && t.GLU_F >= 126,
        t.HBA1C != null && !a1cBad && t.HBA1C >= 6.5,
        t.GLU_2H != null && t.GLU_2H >= 200,
        t.GLU_RANDOM != null && t.GLU_RANDOM >= 200,
      ].filter(Boolean).length;
      const dm = dmHits >= 1;
      // ADA: دو آزمایشِ متفاوتِ غیرطبیعی روی یک نمونه = تشخیص قطعی، بدون نیاز به تکرار.
      //
      // ⚠️ اینجا یک‌بار به «قندِ ≥۲۰۰ به‌تنهایی هم قطعی است» تغییر کرد و برگردانده
      // شد. ADA Standards of Care، بخش ۲، توصیهٔ 2.1b:
      //   «In the absence of unequivocal hyperglycemia (e.g., hyperglycemic
      //    crises), diagnosis requires confirmatory testing.»
      // و تأیید یعنی: «two abnormal results from different tests which may be
      // obtained at the same time (e.g., A1C and FPG), or the same test at two
      // different time points» — یعنی دقیقاً همین dmHits >= 2.
      //
      // تنها استثنای ADA قندِ تصادفیِ ≥۲۰۰ است، و آن هم فقط «in an individual
      // with classic symptoms of hyperglycemia or hyperglycemic crisis». این
      // موتور فقط عدد می‌بیند و هیچ ورودیِ علامتی ندارد، پس هرگز نمی‌تواند
      // احراز کند که آن استثنا برقرار است. عددِ بالا به‌تنهایی علامت نیست.
      //
      // توجیهِ آن تغییر این بود که «FBS۴۰۰ + A1c۱۲ می‌گفت باید تکرار شود» —
      // ولی آن دو، دو آزمایشِ متفاوت‌اند، یعنی dmHits = 2 و از همان اول قطعی
      // بود. آن باگ وجود نداشت؛ تغییر، یک تشخیصِ قطعیِ تک‌آزمایشی می‌ساخت که
      // ADA آن را نمی‌پذیرد.
      // P229 ردیفِ ۲۷: قندِ دو ساعتهٔ «بعد از غذا» شکِ دیابت را می‌سازد (dm) ولی شاهدِ تأیید نیست.
      const confirmHits = dmHits - (e.glu2hPostprandial && t.GLU_2H >= 200 ? 1 : 0);
      const confirmed = confirmHits >= 2;

      // eAG — میانگین قند سه ماه از HbA1c (فرمول ADAG/Nathan 2008: 28.7×A1c − 46.7)
      const eag = (t.HBA1C != null && !a1cBad) ? Math.round(28.7 * t.HBA1C - 46.7) : null;

      // هایپرگلیسمی شدید → خطر تیپ‌کردن به DKA/HHS. برگه اغلب کتون/بی‌کربنات ندارد،
      // پس نمی‌توان بحران را با آزمایش رد کرد؛ تنها راه، هشدار علائم است.
      const marked = (t.GLU_F != null && t.GLU_F >= 250) ||
                     (t.GLU_2H != null && t.GLU_2H >= 250) ||
                     (t.GLU_RANDOM != null && t.GLU_RANDOM >= 250) ||
                     (t.HBA1C != null && !a1cBad && t.HBA1C >= 10);

      const eagPhrase = eag != null
        ? `HbA1c شما ${t.HBA1C}٪ است؛ یعنی میانگین قند خون شما در سه ماه گذشته حدود ${eag} بوده (میانگین طبیعی حدود ۱۰۰). `
        : "";
      const a1cWarn = a1cBad
        ? ["چون شمارش خون شما طبیعی نیست، عدد HbA1c ممکن است دقیق نباشد. حتماً به پزشک بگویید."]
        : [];

      // N4/N21 (۲۰۲۶-۱۱-۰۸، برگهٔ واقعی: FBS 124 + HbA1c 7.8): قندِ ناشتای چاپ‌شده که زیرِ ۱۲۶ است در متن نه نام برده می‌شد نه تفسیر؛
      //   شاخهٔ «نامطمئن» حتی می‌گفت «قندِ ناشتا را بخواهید». ADA 2.1: دو آزمایشِ ناهم‌خوان ⇒ آزمایشِ بالاتر از حد تکرار می‌شود.
      // P143 (specs/025، D1/D2): دیابتیِ گزارش‌شده (dm2) — عدد برای «تشخیص» یا «پیش‌دیابت» نیست، برای «کنترل» است.
      //   فقط متن؛ فوریت و شاخه‌ها همان. هدفِ ۷٪ (ADA، از طریقِ استخراجِ Tietz؛ منبع در این جلسه باز نشد) — در انتظارِ بازبینی.
      const known = knownDiabetic(e);
      const dmClause = known ? knownDiabeticClause(t, eagPhrase !== "") : "";
      const fbsNote = known ? "" : t.GLU_F != null && t.GLU_F < 126
        ? (t.GLU_F >= 100
          ? ` قندِ ناشتای شما ${t.GLU_F} است؛ این عدد در محدودهٔ پیش‌دیابت (۱۰۰ تا ۱۲۵) است و به حدِ دیابت (۱۲۶) نرسیده. وقتی HbA1c و قندِ ناشتا با هم نمی‌خوانند، پزشک معمولاً همان آزمایشِ بالاتر از حد را تکرار می‌کند.`
          : ` قندِ ناشتای شما ${t.GLU_F} است و در محدودهٔ طبیعی است؛ این با HbA1c نمی‌خواند و پزشک معمولاً آزمایشِ بالاتر از حد را تکرار می‌کند.`)
        : "";

      if (dm) {
        // ۲۰۲۶-۱۰-۰۷ (برگهٔ شفا، ICU، «Blood Sugar 221»): متن نه عددِ قند را می‌گفت نه نوعِ آزمایش را، و سرتیتر «در محدودهٔ دیابت» نبود
        //   با اینکه متن همین را می‌گفت. حکم عوض نمی‌شود (ADA 2.1b: یک آزمایشِ تنها قطعی نیست)، فقط گفته می‌شود چه چیزی در محدودهٔ دیابت است.
        //   قندِ تصادفی تنها در بیماری/استرسِ حاد (بستری، عفونت، جراحی، سرمِ دکستروز، کورتون) موقتاً بالا می‌رود ⇒ جملهٔ جدا، فقط وقتی
        //   تنها شاهد همان است. جهت‌دار نیست: فقط «بالا».
        const glHits = [["GLU_F", "قندِ ناشتای شما", 126], ["GLU_2H", "قندِ دو ساعتهٔ شما", 200], ["GLU_RANDOM", "قندِ تصادفیِ شما", 200]]
          .map(([k, fa, cut]) => ({ g: e.graded.find((x) => x.test === k), fa, cut }))
          .filter((x) => x.g && x.g.value >= x.cut)
          .map((x) => `${x.fa} ${x.g.value} است و در محدودهٔ دیابت قرار می‌گیرد.`);
        const onlyRandom = dmHits === 1 && t.GLU_RANDOM != null && t.GLU_RANDOM >= 200;
        const acuteStress = onlyRandom && !confirmed
          ? " قندِ تصادفی در بیماریِ حاد یا استرسِ جسمی (مثل بستری، عفونت، جراحی، سرمِ دکستروز یا داروهای کورتونی) می‌تواند موقتاً بالا برود؛ برای همین HbA1c و قندِ ناشتا، پس از بهبودیِ بیماریِ حاد، تعیین‌کننده‌اند."
          : "";
        // P195 (S09): در شاخهٔ «قطعی» عددِ قندِ ناشتا هیچ‌جا گفته نمی‌شد (N52) — glHits حالا در هر دو شاخه.
        const dxPhrase = (known ? dmClause : (confirmed
          ? (glHits.length ? glHits.join(" ") + " " : "") + "چون " + (confirmHits > 2 ? "دست‌کم دو آزمایشِ مستقل" : "دو آزمایشِ مستقل هر دو") + " در محدودهٔ دیابت هستند، طبق معیارها این نتیجه به‌تنهایی برای تشخیص دیابت کافی است و برای اثبات نیازی به تکرار ندارد."
          : (glHits.length ? glHits.join(" ") + " " : "") + "برای قطعی‌شدن تشخیص، این آزمایش باید یک بار دیگر تکرار شود — نتیجه را نهایی نگیرید، ولی معطل هم نکنید.") + (confirmed ? "" : fbsNote) + acuteStress)
          + (t.HBA1C != null && t.HBA1C > A1C_VARIANT_ABOVE ? " " + A1C_VARIANT_SENTENCE : "");
        const warnings = [];
        if (marked) {
          warnings.push(
            "قند شما بسیار بالاست. اگر تشنگی و ادرار زیاد، تاری دید، تهوع و استفراغ، تنفس تند و عمیق، یا گیجی دارید، همین امروز به پزشک یا اورژانس مراجعه کنید.",
          );
        }
        warnings.push(...a1cWarn);
        return {
          pattern: "diabetes_range",
          // N20: وقتی «قندِ بسیار بالا» زمان‌بندی را دارد، فوریتِ همین یافته هم همان است (نه فقط جملهٔ action).
          // فقط وقتی صاحبِ قند «soon» است. اگر emergency باشد (DKA/HHS/>۵۰۰) این یافته this_week می‌ماند: دومین emergency برای یک عدد M91c را می‌شکند.
          urgency: glucoseOwnerUrgency(e) === "soon" ? "soon" : "this_week",
          headline: marked ? "قند خون شما بسیار بالاست و در محدودهٔ دیابت قرار دارد"
            : known ? (t.HBA1C != null && !a1cBad ? (t.HBA1C >= A1C_TARGET ? "HbA1c شما بالاتر از هدفِ رایجِ درمان است" : "HbA1c شما در محدودهٔ هدفِ رایجِ درمان است") : "قند خون شما بالاتر از حدِ طبیعی است")
            : confirmed ? "قند خون شما در محدودهٔ دیابت است"
            : "قند خون شما در محدودهٔ دیابت است؛ تشخیص با تکرار آزمایش قطعی می‌شود",
          ...(eag != null ? { key_number: eag } : {}),
          must_say: eagPhrase + dxPhrase,
          // 🔴 N20 (لایهٔ ۲، گروه ۶): FBS 300 ⇒ severe_hyperglycemia «ظرفِ ۲۴ تا ۴۸ ساعت» + این یافته «این هفته». وقتی یکی از سه مالکِ
          //    قندِ بسیار بالا فعال است زمان‌بندی با اوست؛ این یافته فقط محتوا می‌دهد.
          action: glucoseOwnerFires(e)
            ? "زمانِ مراجعه را یافتهٔ «قندِ بسیار بالا» تعیین می‌کند؛ این برگه را همراه ببرید."
            : "این هفته وقت بگیرید" + (marked ? "؛ در صورت داشتن علائم بالا همین امروز." : "."),
          // فهرست پایهٔ دیابتِ تازه‌تشخیص (ADA بخش ۲/۴/۱۲). اگر قطعی است دیگر «تکرار قند» لازم نیست.
          // P196: eGFRِ حساب‌شده (indices) دوباره درخواست نمی‌شود؛ کودک/بی‌جنس eGFR ندارد و پیشنهاد می‌ماند.
          suggest: (confirmed || known
            ? ["HbA1c برای پایش", "ACR ادرار", "eGFR", "پروفایل چربی", "معاینهٔ ته‌چشم"]
            : ["تکرار قند ناشتا", "HbA1c", "ACR ادرار", "eGFR", "پروفایل چربی"]).filter((s) => s !== "eGFR" || (e.indices?.egfr == null && !e.egfrOnSheet)),
          warnings,
          ...(known ? { applied_conditions: ["dm2"] } : {}),
        };
      }
      // N4/N20 (لایهٔ ۲): HbA1c ≥ ۶٫۵ با شمارشِ خونِ غیرطبیعی (a1cBad) از dmHits بیرون می‌ماند و به‌اشتباه به «پیش‌دیابت» می‌افتاد
      //   («HbA1c 8 + Hb 9» ⇒ «در محدودهٔ پیش‌دیابت است»، routine). عدد در محدودهٔ دیابت است ولی دقتش در کم‌خونی مشکوک است: نه «پیش‌دیابت»،
      //   نه حکمِ قطعی — با قندِ ناشتا روشن می‌شود، و فوریتش همان این‌هفته‌ایِ diabetes_range است.
      if (a1cBad && t.HBA1C >= 6.5) {
        return {
          pattern: "a1c_diabetes_range_unreliable",
          urgency: "this_week",
          key_number: t.HBA1C,
          headline: "HbA1c شما در محدودهٔ دیابت است، ولی ممکن است دقیق نباشد",
          must_say: `HbA1c شما ${t.HBA1C}٪ است که در محدودهٔ دیابت (۶٫۵٪ و بالاتر) قرار می‌گیرد. ولی چون شمارش خونِ شما طبیعی نیست (کم‌خونی یا اندازهٔ غیرعادیِ گلبول‌ها)، ${a1cDoubtClause(e, t)}؛ ${known ? "پس برای سنجیدنِ کنترلِ قند به‌تنهایی قابلِ اتکا نیست." : "پس به‌تنهایی نمی‌شود دیابت را با آن قطعی یا رد کرد."}${known ? (t.GLU_F != null ? ` قندِ ناشتای شما ${t.GLU_F} است؛ پزشک این دو را کنار هم می‌سنجد.` : "") : t.GLU_F != null ? (fbsNote || ` قندِ ناشتای شما ${t.GLU_F} هم روی برگه است و در محدودهٔ دیابت (۱۲۶ و بالاتر) است؛ پزشک این دو را کنار هم می‌سنجد.`) : " قندِ خونِ ناشتا این را روشن می‌کند."}${t.HBA1C > A1C_VARIANT_ABOVE ? " " + A1C_VARIANT_SENTENCE : ""}`,
          action: t.GLU_F != null ? "این هفته با پزشک مطرح کنید و HbA1c و قندِ ناشتا را با هم نشان دهید." : "این هفته با پزشک مطرح کنید و قندِ ناشتا را بخواهید.",
          suggest: t.GLU_F != null ? ["تکرار HbA1c و قند ناشتا"] : ["تکرار قند ناشتا", "HbA1c"],
          warnings: a1cWarn,
          ...(known ? { applied_conditions: ["dm2"] } : {}),
        };
      }
      // P148 (برگهٔ گریوز): بی‌HbA1c، متن «این در محدودهٔ پیش‌دیابت است» می‌گفت بی‌آنکه بگوید «این» کدام عدد است (N5)، و همان صفحه
      //   FBS 106 را «در محدودهٔ طبیعی» شمرد. حالا عددِ هر آزمایشِ در محدودهٔ پیش‌دیابت گفته می‌شود.
      // P254 (1b0d2996): وقتی HbA1c طبیعی است (<5.7٪، مثل 5.3٪)، هرگز نباید همراه با قند ناشتای 103
      //   به‌صورت جمع «این عددها در محدودهٔ پیش‌دیابت هستند» بیاید؛ همچنین کلیدهای واقعاً در محدودهٔ پیش‌دیابت
      //   در not_normal می‌آیند تا در پاراگراف «مواردی که در محدودهٔ طبیعی‌اند» تناقض نسازند.
      const preNums = [["GLU_F", "قندِ ناشتای شما", 100, 126], ["GLU_2H", "قندِ دو ساعتهٔ شما", 140, 200]]
        .filter(([k, , lo, hi]) => t[k] != null && t[k] >= lo && t[k] < hi)
        .map(([k, fa]) => `${fa} ${t[k]} است. `);
      const preGlucose = preNums.length > 0;
      const a1cPre = t.HBA1C != null && !a1cBad && t.HBA1C >= 5.7;
      if (t.HBA1C != null && eag == null && t.HBA1C >= 5.7) preNums.push(`HbA1c شما ${t.HBA1C}٪ است. `);
      const a1cLead = eagPhrase
        ? (a1cPre || known
            ? eagPhrase
            : `HbA1c شما ${t.HBA1C}٪ و در محدودهٔ طبیعی است (میانگین قند خون سه‌ماهه حدود ${eag}). `)
        : "";
      const preCount = preNums.length + (a1cPre && eagPhrase ? 1 : 0);
      const preNotNormal = [
        ...(t.GLU_F != null && t.GLU_F >= 100 && t.GLU_F < 126 ? ["GLU_F"] : []),
        ...(t.GLU_2H != null && t.GLU_2H >= 140 && t.GLU_2H < 200 ? ["GLU_2H"] : []),
        ...(a1cPre ? ["HBA1C"] : []),
      ];
      return {
        pattern: "prediabetes_range",
        urgency: "routine",
        ...(preNotNormal.length && !known ? { not_normal: preNotNormal } : {}),
        headline: known && t.HBA1C != null && !a1cBad && t.HBA1C < A1C_TARGET ? "HbA1c شما در محدودهٔ هدفِ رایجِ درمان است" : "بررسی قند ناشتا یا میانگین قند خون نیاز به پیگیری دارد",
        must_say: a1cLead + (known ? dmClause
          : preNums.join("") + (preCount > 1 ? "این عددها در محدودهٔ «پیش‌دیابت» هستند." : "این در محدودهٔ «پیش‌دیابت» است.") + " در این مرحله تغییر رژیم غذایی و تحرک بیشترین اثر را دارد و می‌تواند از پیشرفت به دیابت جلوگیری کند." +
            // P148 (تصمیمِ کاربر): پرکاریِ آشکارِ تیروئید قند را کمی بالا می‌برد (Tietz/Williams)؛ برچسب می‌ماند، با قید.
            (preGlucose && overtThyrotoxicosis(e) ? ` پرکاری تیروئید (که روی همین برگه هست) می‌تواند قند را کمی بالا ببرد؛ قضاوتِ نهایی دربارهٔ قند پس از کنترلِ تیروئید است.` : "")),
        action: "نوبت عادی با پزشک.",
        suggest: known ? (t.HBA1C != null ? [] : ["HbA1c برای پایش"]) : ["تکرار قند ناشتا", "HbA1c"],
        warnings: a1cWarn,
        ...(known ? { applied_conditions: ["dm2"] } : {}),
      };
    },
  },

  // ═══ P143 (specs/025، D5): HbA1c پایین مالک نداشت ⇒ «توضیح آماده‌ای نداریم». عدد از بازهٔ درجه‌بندی (کودک: PED_REFS). ═══
  {
    id: "hba1c_low",
    match: (e) => e.graded.some((g) => g.test === "HBA1C" && g.abnormal && g.dir === "low"),
    build: (e) => {
      const t = val(e);
      const g = e.graded.find((x) => x.test === "HBA1C");
      const hgb = e.graded.find((x) => x.test === "HGB");
      const countOff = !!(hgb?.abnormal || (t.MCV != null && (t.MCV < 80 || t.MCV > 100)));
      const v = hbVariantState(e);
      const variantTxt = v ? ` روی همین برگه ${v.variants.map((x) => HB_VARIANT_FA[x.key]).join(" و ")} هم دیده می‌شود که می‌تواند همین اثر را داشته باشد.` : "";
      return {
        pattern: "hba1c_low",
        urgency: countOff ? "this_week" : "routine",
        key_number: g.value,
        headline: "HbA1c شما پایین‌تر از حد معمول است",
        must_say: `HbA1c شما ${g.value}٪ است که پایین‌تر از حدِ معمول (${g.range}) است. چنین عددی کم پیش می‌آید و بیشتر به عمرِ کوتاه‌ترِ گلبول‌های قرمز (مثلاً همولیز، خون‌ریزیِ اخیر یا تزریقِ خون) یا به نوعی هموگلوبینِ متفاوت مربوط است که روشِ اندازه‌گیری را به هم می‌زند، نه به قندِ پایین. در این حالت HbA1c برای سنجیدنِ قند قابلِ اتکا نیست.${variantTxt}`,
        action: countOff ? "این هفته با پزشک مطرح کنید و شمارشِ خون را همراه ببرید." : "نوبت عادی با پزشک.",
        suggest: ["CBC", "رتیکولوسیت", "الکتروفورز هموگلوبین"],
        warnings: [],
      };
    },
  },

  // ═══ P143 (specs/025، US2-6): انسولین / سی‌پپتیدِ غیرطبیعی بدونِ قندِ پایین ═══
  //   با قندِ < ۵۴ مالکِ این دو hypoglycemia_insulin_not_suppressed است (فضای ورودی تقسیم شده؛ هر دو هم‌زمان نمی‌آیند).
  {
    id: "insulin_result",
    // advisor review: with glucose < 54, a low insulin (correctly suppressed) or a lone C-peptide was ownerless and
    //   landed in «توضیح آماده‌ای نداریم». This rule owns every abnormal row the not-suppressed rule doesn't take.
    match: (e) => !insulinNotSuppressed(e) && e.graded.some((g) => (g.test === "INSULIN" || g.test === "C_PEPTIDE") && g.abnormal),
    build: (e) => {
      const ins = e.graded.find((g) => g.test === "INSULIN");
      const cp = e.graded.find((g) => g.test === "C_PEPTIDE");
      const line = (g, fa) => `${fa} شما ${g.value} است (${g.range}) و ${g.dir === "high" ? "بالاتر از" : g.dir === "low" ? "پایین‌تر از" : "در"} محدوده است.`;
      const parts = [];
      if (ins) parts.push(line(ins, "انسولینِ ناشتای"));
      if (cp) parts.push(line(cp, "سی‌پپتیدِ"));
      if (insulinLowGlucose(e)) {
        const t = val(e);
        parts.push(`قند خونِ همین نمونه ${lowestGlucose(t.GLU_F, t.GLU_2H, t.GLU_RANDOM)} است. وقتی قند پایین است، بدن ترشحِ انسولین را کم می‌کند؛ پایین بودنِ ${ins ? "انسولین" : "سی‌پپتید"} همان چیزی است که در این حالت انتظار می‌رود و نشان می‌دهد علتِ قندِ پایین احتمالاً انسولینی نیست که خودِ بدن زیادی بسازد. علت را پزشک بررسی می‌کند.`);
      } else if (ins) {
        // Second review (N4): «با قندِ طبیعی» was said next to FBS 180 and with no glucose on the sheet. There are three states.
        const glu = e.graded.filter((g) => ["GLU_F", "GLU_2H", "GLU_RANDOM"].includes(g.test));
        const gluHigh = glu.some((g) => g.abnormal && g.dir === "high");
        parts.push(ins.dir !== "high"
          ? "انسولین را باید همراهِ قندِ همان نمونه تفسیر کرد؛ پزشک آن را با قند و وضعیتِ کلیِ شما کنار هم می‌سنجد."
          : !glu.length
            ? "انسولین را باید همراهِ قندِ همان نمونه تفسیر کرد و قندِ همان نمونه روی این برگه نیست؛ انسولینِ بالا اغلب نشانهٔ مقاومت به انسولین است، ولی بی‌قند نمی‌شود درباره‌اش قضاوت کرد. پزشک آن را با قند، وزن، فشار و چربیِ خون کنار هم می‌سنجد."
            : gluHigh
              ? "انسولینِ بالا کنارِ قندِ بالا معمولاً یعنی بدن به انسولین مقاوم شده است (مقاومت به انسولین) و با وجودِ انسولینِ زیاد قند را پایین نگه نمی‌دارد. پزشک آن را با وزن، فشار و چربیِ خون کنار هم می‌سنجد."
              : "انسولین را باید همراهِ قندِ همان نمونه تفسیر کرد؛ انسولینِ بالا با قندِ طبیعی معمولاً یعنی بدن برای نگه داشتنِ قند انسولینِ بیشتری لازم دارد (مقاومت به انسولین). پزشک آن را با وزن، فشار و چربیِ خون کنار هم می‌سنجد.");
      }
      else parts.push("سی‌پپتید همراهِ انسولینی که خودِ بدن می‌سازد ترشح می‌شود و نشان می‌دهد لوزالمعده چقدر انسولین می‌سازد؛ پزشک آن را همراهِ قندِ همان نمونه تفسیر می‌کند.");
      return {
        pattern: "insulin_result",
        urgency: "routine",
        key_number: (ins ?? cp).value,
        headline: ins ? `انسولینِ شما ${ins.dir === "high" ? "بالاتر" : ins.dir === "low" ? "پایین‌تر" : "در محدوده"}${ins.dir ? " از حدِ طبیعی" : ""} است` : "سی‌پپتیدِ شما خارج از محدوده است",
        must_say: parts.join(" "),
        action: "نوبت عادی با پزشک.",
        suggest: [],
        warnings: [],
      };
    },
  },

  // P203: فقط حدِ خودِ آزمایشگاه (adapter ⇒ homaIr)؛ موتور آستانهٔ HOMA ندارد.
  {
    id: "homa_ir_flagged",
    match: (e) => !!e.homaIr,
    build: (e) => ({
      pattern: "homa_ir_flagged",
      urgency: "routine",
      key_number: e.homaIr.value,
      headline: "شاخصِ HOMA-IR بالاتر از حدِ آزمایشگاه است",
      must_say: `HOMA-IR شما (${e.homaIr.value}) از حدی که آزمایشگاه چاپ کرده (کمتر از ${e.homaIr.limit}) بالاتر است. این شاخص از قند و انسولینِ ناشتا حساب می‌شود و بالا بودنش معمولاً نشانهٔ مقاومت به انسولین است. حدِ آن بین آزمایشگاه‌ها فرق دارد.`,
      action: "نوبت عادی با پزشک.",
      suggest: [],
      warnings: [],
    }),
  },

  // ═══ P143 (specs/025، D4): انسولینِ مهارنشده در قندِ پایین — همیشه کنارِ اورژانسِ hypoglycemia، هرگز جای آن ═══
  //   آستانهٔ قند همان سطحِ ۲ِ hypoglycemia (< ۵۴)؛ «مهارنشده» = انسولین زیرِ بازهٔ در حالِ استفاده نیست (در انتظارِ بازبینی).
  //   For a newborn, "low" means the graded low of its own glucose range (P107l), not < 54. A C-peptide that is not low with no insulin row is the same shape.
  {
    id: "hypoglycemia_insulin_not_suppressed",
    match: (e) => insulinNotSuppressed(e),
    build: (e) => {
      const t = val(e);
      const glu = lowestGlucose(t.GLU_F, t.GLU_2H, t.GLU_RANDOM);
      const ins = e.graded.find((g) => g.test === "INSULIN");
      const cp = e.graded.find((g) => g.test === "C_PEPTIDE");
      const exo = !!ins && cp?.dir === "low";
      // advisor review: for a reported diabetic their own treatment is the commonest cause of both shapes; say so before the rarer causes.
      const dmTx = knownDiabetic(e)
        ? (exo ? " اگر برای دیابت انسولین تزریق می‌کنید، دوزِ همان انسولین شایع‌ترین علتِ این الگوست." : " اگر برای دیابت داروی خوراکیِ محرکِ انسولین (مثل گلی‌بنکلامید) مصرف می‌کنید، همان دارو شایع‌ترین علتِ این الگوست.")
        : "";
      const must_say = (exo
        ? `قند خون شما ${glu} است، انسولین ${ins.value} ${ins.dir === "high" ? "بالاست" : "پایین نیامده"} ولی سی‌پپتید ${cp.value} پایین است. سی‌پپتید همراهِ انسولینی که خودِ بدن می‌سازد ترشح می‌شود؛ این الگو بیشتر با انسولینی جور است که از بیرون (تزریق) وارد بدن شده است. پزشک باید آن را هرچه زودتر بررسی کند.`
        : `قند خون شما ${glu} است و در همین نمونه ${[ins ? `انسولین ${ins.value}` : "", cp ? `سی‌پپتید ${cp.value}` : ""].filter(Boolean).join(" و ")} است. وقتی قند این‌قدر پایین است، بدن معمولاً ترشحِ انسولین را تقریباً قطع می‌کند؛ این‌که ${ins ? "انسولین" : "سی‌پپتید"} پایین نیامده یعنی بدن هنوز انسولین می‌سازد. این الگو علت‌های مختلفی دارد و بررسی‌اش کارِ پزشک (معمولاً متخصصِ غدد) است.${cp ? "" : " سنجشِ سی‌پپتید در همان نمونه کمک می‌کند علت روشن‌تر شود."}`) + dmTx;
      return {
        pattern: "hypoglycemia_insulin_not_suppressed",
        urgency: "soon",
        key_number: (ins ?? cp).value,
        headline: `در قندِ پایین، ${ins ? "انسولینِ" : "سی‌پپتیدِ"} شما پایین نیامده است`,
        must_say,
        always_show: true,
        brief: must_say,
        action: "ظرفِ ۲۴ تا ۴۸ ساعت با پزشک (ترجیحاً متخصصِ غدد) مطرح کنید.",
        suggest: [...(cp ? [] : ["سی‌پپتید"]), "پروانسولین", "غربالگری سولفونیل‌اوره"],
        warnings: [],
      };
    },
  },

  // ═══════════ هایپوگلیسمی (قند پایین) ═══════════
  // سطوح از فصل: <۷۰ هشدار، <۵۴ بالینی مهم، <۵۰ علائم معمولاً بارز.
  // اعتبارسنجی با کیس‌های فصل: Angela (۶۰=خفیف)، نوزاد Martha (۲۵=شدید).
  {
    id: "hypoglycemia",
    match: (e) => {
      const t = val(e);
      // هر قندی که پایین باشد: ناشتا، دو ساعته، یا تصادفی
      const g = lowestGlucose(t.GLU_F, t.GLU_2H, t.GLU_RANDOM);   // کلیدها داخلِ سورسِ قاعده می‌مانند: RULE_READS آن‌ها را «خوانده» می‌شمارد (N18)
      // آستانهٔ ۷۰ بزرگسال فقط وقتی که خودِ درجه‌بندی (بازهٔ سنی: PED_REFS) هم «پایین» گفته؛ زیر ۵۴ همیشه (کفِ ایمنی).
      //   نوزادِ ۱۰ روزه با قند ۶۰ (بازهٔ ۴۵–۹۹، طبیعی) پیش‌تر به‌خاطر ۷۰ ثابت «کمی پایین» می‌شنید.
      const gradedLow = e.graded.some((x) => ["GLU_F", "GLU_2H", "GLU_RANDOM"].includes(x.test) && x.abnormal && x.dir === "low");
      //   P107l: نوزادِ < ۲۸ روز بازهٔ خودش را دارد (۴۵–۹۹)؛ کفِ ۵۴ بزرگسال قندِ ۴۵–۵۳ را که درجه‌بندی «طبیعی» می‌گوید soon نکند. زیر ۴۰ مالکش neonatal_hypoglycemia است (و درجه‌بندی «پایین» می‌گوید).
      return g != null && g < 70 && ((g < 54 && !isNeonate(e.age)) || gradedLow);
    },
    build: (e) => {
      const t = val(e);
      const g = lowestGlucose(t.GLU_F, t.GLU_2H, t.GLU_RANDOM);
      const severe = g < 54;   // سطح ۲ ADA (۳٫۰ mmol/L) — تصمیمِ کاربر ۲۰۲۶-۱۰-۰۳: اورژانس (P72 پرسش ۵)
      const emergency = severe && !isNeonate(e.age);
      // نوزادِ < ۲۸ روز با قندِ < ۴۰ mg/dL اورژانسِ واقعی است (تصمیمِ کاربر ۲۰۲۶-۱۰-۰۱؛ آستانه و منبع: P63 — منتظرِ بازبین).
      // اورژانس از شدتِ خودِ عدد می‌آید، نه از کفِ نوزادی؛ جملهٔ بزرگسال («این هفته») برای او ناامن است.
      if (isNeonate(e.age) && g < 40) {
        return {
          pattern: "neonatal_hypoglycemia",
          urgency: "emergency",
          headline: "قند خونِ نوزاد بسیار پایین است",
          must_say: `قند خونِ نوزاد ${g} است و کمتر از ۴۰ میلی‌گرم در دسی‌لیتر است. در نوزاد این خطرناک است، چون مغزِ نوزاد برای انرژی به قند وابسته است و قندِ پایین می‌تواند به آن آسیب بزند. نوزاد باید همین حالا دیده شود تا قندش دوباره اندازه‌گیری و در صورت نیاز درمان شود.`,
          action: "همین حالا نوزاد را به اورژانسِ کودکان یا نزدیک‌ترین بیمارستان ببرید؛ منتظرِ نوبتِ مطب نمانید.",
          suggest: [],
          warnings: [],
        };
      }
      return {
        pattern: severe ? "hypoglycemia_significant" : "hypoglycemia_mild",
        // نوزادِ < ۲۸ روز با قندِ ۴۰ تا ۵۴ همان تصمیمِ قبلی (P63) را دارد — اورژانسِ نوزاد فقط < ۴۰؛ کفِ «همین امروز» از neonatal.js می‌آید.
        urgency: emergency ? "emergency" : severe ? "this_week" : "routine",
        headline: emergency
          ? "قند خون شما خطرناک پایین است"
          : severe
          ? "قند خون شما پایین‌تر از حد طبیعی است"
          : "قند خون شما کمی پایین است",
        must_say: emergency
          ? "قند خون شما کمتر از ۵۴ میلی‌گرم در دسی‌لیتر (۳ میلی‌مول در لیتر) است؛ این حدِ قندِ پایینِ جدی است. قند پایین می‌تواند علائمی مثل لرزش، تعریق، ضعف و گیجی ایجاد کند و اگر پایین بماند به تشنج یا بی‌هوشی برسد. " +
            "علت‌های مختلفی دارد و باید همین امروز بررسی شود — به‌خصوص اگر داروی دیابت مصرف می‌کنید."
          : severe
          ? "قند خون به‌طور قابل‌توجهی پایین است. قند پایین می‌تواند علائمی مثل لرزش، تعریق، ضعف و گیجی ایجاد کند. علت‌های مختلفی دارد و باید بررسی شود — به‌خصوص اگر دارو مصرف می‌شود."
          : "قند خون شما کمی پایین‌تر از حد طبیعی است. این می‌تواند به‌خاطر ناشتا بودن طولانی، فاصله از وعده‌ی غذایی، یا علل دیگر باشد. " +
            // بازبینیِ کدِ P183-R: کنارِ آنزیمِ کبدیِ بالا در بارداری، کارتِ کبد همین قند را نشانهٔ کبدِ چربِ حاد می‌شمارد.
            (e.pregnant === true && ["AST", "ALT"].some((k) => e.graded.find((x) => x.test === k && x.abnormal && x.dir === "high"))
              ? "در بارداری و کنارِ آنزیم‌های کبدیِ بالای همین برگه، این قندِ پایین را نباید نادیده گرفت؛ آن را با پزشکِ زنان مطرح کنید."
              : "گاهی یک اندازه‌گیری تکی پایین اهمیت زیادی ندارد، ولی بهتر است با پزشک مطرح شود."),
        action: emergency
          // جملهٔ دوم شرطی است ⇒ در شدتِ دستورِ نهایی نمی‌شمارد؛ شدتِ این action ۴ است و اورژانسِ فوری‌ترِ همان برگه (K 7 …) برنده می‌ماند.
          ? "همین امروز به اورژانس مراجعه کنید. اگر لرزش، تعریق سرد، ضعف شدید یا گیجی دارید، همین حالا چیزی شیرین بخورید و بدون معطلی به اورژانس بروید."
          : severe
          ? "این هفته با پزشک مطرح کنید. اگر همین حالا علائم شدید (گیجی، ضعف شدید، تعریق سرد) دارید، چیزی شیرین بخورید و در صورت ادامه به پزشک مراجعه کنید."
          : "نوبت عادی. اگر تکرار می‌شود یا همراه با علائم است، با پزشک مطرح کنید.",
        suggest: severe
          ? ["تکرار قند خون", "بررسی توسط پزشک"]
          : ["تکرار قند ناشتا"],
        // N8 (P72، M306): این جمله در suggest بود و «درخواست آزمایش اگر داروی دیابت … از پزشک» می‌شد.
        warnings: [
          ...(severe ? ["اگر داروی دیابت مصرف می‌کنید، حتماً به پزشک بگویید."] : []),
          ...((g != null && g < 40)
            ? ["⚠️ اگر واقعاً چنین قند پایینی دارید و علامت‌دار هستید، این وضعیت جدی است و نیاز به رسیدگی فوری دارد."]
            : []),
        ],
      };
    },
  },

  // ═══════════ پروفایل چربی (کلسترول/LDL/HDL/تری‌گلیسرید) ═══════════
  // طبقه‌بندی TG از NCEP: مرزی ۱۵۰–۲۰۰، بالا ۲۰۰–۵۰۰، خیلی بالا >۵۰۰،
  //   خطر پانکراتیت >۸۸۰. پیام ساده و بدون اصطلاح.
  {
    id: "lipid_profile",
    match: (e) => {
      const t = val(e);
      const chol = e.graded.find((g) => g.test === "CHOL");
      const ldl = e.graded.find((g) => g.test === "LDL");
      const hdl = e.graded.find((g) => g.test === "HDL");
      const cholHigh = chol?.abnormal && chol.dir === "high";
      const ldlHigh = ldl?.abnormal && ldl.dir === "high";
      const hdlLow = hdl?.abnormal && hdl.dir === "low";
      // ۱۵۰ ثابتِ بزرگسال؛ زیر ۱۶ سال حکم با بازهٔ سنیِ درجه‌بندی (کودک ۸ ساله TG 160، حد ۱۸۶، طبیعی است).
      const tg = e.graded.find((g) => g.test === "TG");
      const tgHigh = t.TG != null && ((e.age != null && e.age < 16) ? (tg?.abnormal && tg.dir === "high") : t.TG >= 150);
      return cholHigh || ldlHigh || hdlLow || tgHigh || ldlAboveDmTarget(e);
    },
    build: (e) => {
      const t = val(e);
      const chol = e.graded.find((g) => g.test === "CHOL");
      const ldl = e.graded.find((g) => g.test === "LDL");
      const hdl = e.graded.find((g) => g.test === "HDL");
      const cholHigh = chol?.abnormal && chol.dir === "high";
      const ldlHigh = ldl?.abnormal && ldl.dir === "high";
      const hdlLow = hdl?.abnormal && hdl.dir === "low";
      const dmTarget = ldlAboveDmTarget(e);

      // طبقه‌بندی تری‌گلیسرید — Henry فصل ۱۸، بخش «Hypertriglyceridemia»:
      //   طبیعی <۱۵۰ · مرزی ۱۵۰–۱۹۹ · بالا ۲۰۰–۴۹۹ · خیلی‌بالا ≥۵۰۰ (پس از ۱۲ ساعت ناشتایی).
      // ⚠️ تا امروز آستانهٔ پانکراتیت اینجا ۸۸۰ بود، بدون منبعِ ثبت‌شده و ۳۸۰ mg/dL
      //   بالاتر از عددی که خودِ منبع برایش درمانِ دارویی توصیه می‌کند: «استفاده از
      //   داروی کاهندهٔ تری‌گلیسرید در افراد با TG ≥ ۵۰۰ برای پیشگیری از پانکراتیت
      //   توجیه دارد». نتیجهٔ عملی‌اش این بود که کلِ بازهٔ ۵۰۰–۸۸۰ — همان جایی که
      //   پانکراتیت رخ می‌دهد — یافتهٔ عمومیِ «چربی خون در حد مطلوب نیست» می‌گرفت.
      //   قفل‌شده با M78/M78b.
      const tg = t.TG;
      // زیر ۱۶ سال حدِ TG از بازهٔ سنیِ همان درجه‌بندی می‌آید (N34، N3): کودک ۸ ساله حدش ۱۸۶ است، نه ۱۵۰/۲۰۰.
      const pedTg = e.age != null && e.age < 16 ? e.graded.find((g) => g.test === "TG") : null;
      const pedTgUln = pedTg ? Math.round(parseFloat(String(pedTg.range).split("–")[1])) : null;
      const tgCut = Number.isFinite(pedTgUln) ? String(pedTgUln).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]) : "۱۵۰";
      const tgSevere = tg != null && tg >= 500;      // خیلی‌بالا: خطر پانکراتیت + آستانهٔ درمان دارویی
      const tgHigh = tg != null && (pedTg ? pedTg.abnormal && pedTg.dir === "high" : tg >= 200);        // ۲۰۰–۴۹۹
      const tgBorderline = tg != null && !pedTg && tg >= 150;  // ۱۵۰–۱۹۹ (بزرگسال)

      // خطر پانکراتیت → جدی‌ترین، اولویت دارد
      if (tgSevere) {
        return {
          pattern: "triglyceride_pancreatitis_risk",
          urgency: "this_week",
          // برچسبِ منبع روی خودِ یافته می‌نشیند، نه روی کلِ قاعده — همان کاری که
          // شاخهٔ دیابت پایین‌تر می‌کند. بقیهٔ شاخه‌های این قاعده NCEP‌اند.
          sources: ["HENRY_LIPID"],
          // P150: TG ≥ ۵۰۰ علتِ احتمالیِ آمیلازِ بالا و خودش خطرِ پانکراتیت است؛ زیرِ blockerِ اورژانس (DKA) پنهان نشود.
          keep_under_blocker: true,
          ...(tg != null ? { key_number: tg } : {}),
          headline: "تری‌گلیسرید خون شما بسیار بالاست",
          must_say:
            `تری‌گلیسرید (یک نوع چربی خون) شما ${tg} است، در حالی‌که حد مطلوب زیر ${tgCut} است. ` +
            "از ۵۰۰ به بالا «خیلی بالا» شمرده می‌شود: ذرات چربی می‌توانند لوزالمعده را تحریک کنند و خطر التهاب لوزالمعده (پانکراتیت) بالا می‌رود — وضعیتی جدی و گاهی اورژانسی. در همین سطح است که معمولاً علاوه بر رژیم، دارو هم برای پایین‌آوردن تری‌گلیسرید شروع می‌شود، دقیقاً برای پیشگیری از همین التهاب. چربی خونِ بالا خطر قلبی‌عروقی را هم افزایش می‌دهد." +
            tgPancreasTail(e) +
            // P205: LDLِ مستقیم با TG بالا هم معتبر است و نباید بی‌صدا بماند؛ ≥ ۱۹۰ مالِ severe_hypercholesterolemia است. LDLِ محاسبه‌ای اینجا نقل نمی‌شود.
            (e.ldlDirect && ldlHigh && ldl.value < 190 ? ` کلسترول بد (LDL) که مستقیم اندازه‌گیری شده ${ldl.value} است و آن هم بالاتر از حدِ مطلوب است.` : ""),
          action: "این هفته حتماً با پزشک مطرح کنید. اگر درد شدید شکم همراه تهوع و استفراغ دارید، فوراً به اورژانس بروید.",
          suggest: ["پروفایل چربی ناشتا (۱۲ ساعت)", "بررسی توسط پزشک", "قند خون"],
          warnings: ["تا کنترل تری‌گلیسرید، از الکل و غذاهای خیلی چرب/شیرین به‌شدت پرهیز کنید."],
        };
      }

      // ساخت توضیح ترکیبی با عددِ هر جزء + محدودهٔ مطلوب
      // ⚠️ عددِ «مطلوب» باید همان عددی باشد که تست را غیرطبیعی کرده، وگرنه یافته
      //    با خودش تناقض دارد: کودکِ ۱۰ ساله با کلسترول ۱۸۰ در refs_ped غیرطبیعی
      //    است (آستانهٔ ۱۷۰)، ولی متن به او می‌گفت «مطلوب زیر ۲۰۰» — یعنی هم‌زمان
      //    علامت‌دار و مطمئن. همان کلاسِ N20، یک قاعده بالاتر. قفل: M79e.
      const pedLipid = e.age != null && e.age < 16;
      const infantLipid = e.age != null && e.age < 2;
      const parts = [];
      if (cholHigh) parts.push(`کلسترول تام ${chol.value} (مطلوب زیر ${pedLipid ? "۱۷۰ در این سن" : "۲۰۰"})`);
      if (ldlHigh) parts.push(
        pedLipid
          ? `کلسترول بد (LDL) ${ldl.value} (مطلوب زیر ۱۱۰ در این سن)`
          : `کلسترول بد (LDL) ${ldl.value} (مطلوب زیر ۱۰۰؛ برای افراد پرخطر قلبی زیر ۷۰)`);
      else if (dmTarget) parts.push(`کلسترول بد (LDL) ${ldl.value} (هدف در دیابت: زیر ۱۰۰)`);
      // P195 (S09): به مرد «زنان بالای ۵۰» گفته می‌شد؛ جنسِ معلوم فقط حدِ خودش را می‌شنود.
      // P253 (62056345): در شیرخوار زیر ۲ سال (مثلاً ۴۵ روزه) حدِ بزرگسال HDL (بالای ۵۰) کاربرد ندارد.
      if (hdlLow) parts.push(
        infantLipid
          ? `کلسترول خوب (HDL) ${hdl.value} (کمتر از حدِ بزرگسالِ ${e.sex === "M" ? "۴۰" : e.sex === "F" ? "۵۰" : "۴۰–۵۰"})`
          : `کلسترول خوب (HDL) ${hdl.value} که پایین است (مطلوب: ${e.sex === "M" ? "بالای ۴۰" : e.sex === "F" ? "بالای ۵۰" : "مردان بالای ۴۰، زنان بالای ۵۰"})`,
      );
      // ⚠️ اینجا tg همیشه < ۵۰۰ است — شاخهٔ ≥۵۰۰ بالاتر با return بسته شده.
      if (tgHigh) parts.push(`تری‌گلیسرید ${tg} که بالاست (مطلوب زیر ${tgCut}${pedTg ? " در این سن" : ""})`);
      else if (tgBorderline) parts.push(`تری‌گلیسرید ${tg} که مرزی است (مطلوب زیر ۱۵۰)`);

      const summary = parts.join("، ");
      // اگر فقط مرزی و خفیف → routine؛ اگر LDL/کلسترول واضح بالا یا TG بالا → this_week
      const significant = ldlHigh || cholHigh || tgHigh;
      // LDL ≥۱۹۰ سطحی است که راهنماها مستقل از سایر عوامل خطر، درمان دارویی پرقدرت را توصیه می‌کنند.
      const ldlVeryHigh = ldl != null && ldl.value >= 190;
      const keyNum = ldlHigh || dmTarget ? ldl.value : tgHigh ? tg : cholHigh ? chol.value : null;

      // non-HDL (Kenwright, «Lipids and Lipoproteins»): پیش‌بینی‌کنندهٔ مستقلِ خطر،
      //   به‌ویژه در دیابت و تری‌گلیسریدِ بالا؛ هدف ≈ هدفِ LDL + ۳۰ (یعنی زیر ۱۳۰).
      const nonHdl = e.indices?.non_hdl;
      const nonHdlHigh = nonHdl != null && nonHdl >= 130;
      // تلهٔ فریدوالد: با TG>۴۰۰ محاسبهٔ LDL نامعتبر می‌شود.
      // P205: LDLِ «Direct» محاسبه‌ای نیست.
      const friedewaldInvalid = tg != null && tg > 400 && ldl != null && !e.ldlDirect;

      return {
        pattern: "dyslipidemia",
        urgency: significant ? "this_week" : "routine",
        ...(keyNum != null ? { key_number: keyNum } : {}),
        // منبع فقط وقتی چسبانده می‌شود که واقعاً از آن استفاده شده باشد.
        // RULE_SOURCES عمداً برای لیپید خالی است (آستانه‌ها NCEP‌اند)، پس
        // برچسبِ ADA نباید روی هر یافتهٔ چربی بنشیند — فقط روی این شاخه.
        ...(dmTarget ? { sources: ["ADA_SOC_CVD"] } : {}),
        // specs/011 (FR-016): خطِ «تفسیر بر پایهٔ …» دیابت را فقط وقتی نام می‌برد که همین شاخه واقعاً از آن استفاده کرد.
        ...(dmTarget === "reported" ? { applied_conditions: ["dm2"] } : {}),
        // P195 (S09، N46/P185): LDLِ داخلِ بازهٔ برگه ولی بالای هدفِ دیابت در «طبیعی‌اند» هم می‌آمد.
        ...(dmTarget && !ldlHigh ? { not_normal: ["LDL"] } : {}),
        headline: "چربی خون شما در حد مطلوب نیست",
        must_say:
          `در پروفایل چربی شما ${summary} دیده می‌شود. ` +
          (dmTarget === "sheet"
            ? "عددِ LDL شما در محدودهٔ مرجعِ عمومیِ برگه «طبیعی» است؛ آنچه آن را اینجا مطرح می‌کند قندِ شماست: وقتی قند در محدودهٔ دیابت باشد، رگ‌ها زودتر آسیب می‌بینند و هدفِ LDL از حدِ عمومی پایین‌تر و زیر ۱۰۰ در نظر گرفته می‌شود. این یعنی عددی که برای فردِ دیگری خبرِ خوبی است، برای شما هنوز جای کار دارد. "
            : dmTarget === "reported"
            ? "عددِ LDL شما در محدودهٔ مرجعِ عمومیِ برگه «طبیعی» است؛ آنچه آن را اینجا مطرح می‌کند این است که شما دیابت را به‌عنوانِ بیماریِ زمینه‌ای گزارش کرده‌اید: در دیابت رگ‌ها زودتر آسیب می‌بینند و هدفِ LDL از حدِ عمومی پایین‌تر و زیر ۱۰۰ در نظر گرفته می‌شود. این یعنی عددی که برای فردِ دیگری خبرِ خوبی است، برای شما هنوز جای کار دارد. "
            : "") +
          (nonHdlHigh
            ? `مجموعِ چربی‌های بدِ خون (کلسترول تام منهای HDL) ${nonHdl} است، در حالی‌که مطلوب زیر ۱۳۰ است؛ این عدد همهٔ ذرات چربیِ رسوب‌کننده در رگ را با هم می‌سنجد و پیش‌بینی‌کنندهٔ خوبی برای خطر قلبی است — ${tgHigh ? "به‌ویژه که تری‌گلیسیریدِ شما هم بالاست" : tg != null ? "به‌ویژه اگر دیابت داشته باشید" /* P229 ردیفِ ۵۲: TGِ نه‌بالای همین برگه */ : "به‌ویژه اگر دیابت یا تری‌گلیسرید بالا داشته باشید"}. `
            : "") +
          // P110 (گزارشِ کاربر ۲۰۲۶-۱۰-۱۶): پاراگرافِ «پلاک و سکته» کنارِ LDLِ ۱۱۲ِ طبیعی و فقط TGِ مرزیِ ۱۵۳ می‌آمد. جملهٔ LDL فقط وقتی
          //   LDL/کلسترول واقعاً بالاست یا هدفِ دیابت مطرح است؛ TGِ تنها جملهٔ خودش را دارد، HDLِ تنها هم. non-HDLِ بالا جملهٔ
          //   خطرِ خودش را بالاتر دارد و پاراگرافِ پلاک را تکرار نمی‌کند.
          (ldlHigh || dmTarget
            ? pedLipid && !ldlVeryHigh
              // P233 (گزارشِ باتِ بازبینی ۲۰۲۶-۱۲-۰۷): برای کودک ۶ ساله با LDL ۱۱۷ متنِ «حملهٔ قلبی و سکته» و «استاتین» می‌آمد.
              ? "در سنینِ کودکی و نوجوانی، بالا بودنِ خفیف یا مرزیِ کلسترول بد (LDL) معمولاً خطرِ فوری ندارد و با اصلاحِ تغذیه، تحرکِ منظم و پیگیریِ دوره‌ای زیرِ نظرِ پزشکِ اطفال بررسی می‌شود. "
              : "کلسترول بد (LDL) اضافی به‌مرور در دیوارهٔ رگ‌ها رسوب می‌کند و پلاک می‌سازد؛ این پلاک‌ها رگ را تنگ می‌کنند و خطر حملهٔ قلبی و سکته را بالا می‌برند — معمولاً بدون هیچ علامتی تا سال‌ها بعد. "
            : cholHigh
            // P183 (N4): کلسترولِ تامِ بالا بی‌LDLِ بالا/موجود — از LDL به‌عنوانِ عددِ بیمار حرف زده نمی‌شود.
            ? (pedLipid
              ? "در سنینِ کودکی و نوجوانی، کلسترولِ تامِ بالاتر از حدِ مطلوبِ سنی معمولاً خطرِ فوری ندارد و با تغذیه، تحرک و بررسیِ سابقهٔ خانوادگی پیگیری می‌شود. "
              : "کلسترولِ زیاد در خون به‌مرور می‌تواند در دیوارهٔ رگ‌ها رسوب کند و خطرِ حملهٔ قلبی و سکته را بالا ببرد — معمولاً بی‌علامت. ") + (ldlOnSheet(e) ? "" : "کلسترولِ بد (LDL) روی این برگه نیست و اندازه‌گیریِ آن سهمش را روشن می‌کند. ") +
              // P183-R (برگهٔ آزمایشی): LDL 110 و HDL 95 — بخشی از کلسترولِ تامِ بالا HDLِ «خوب» است و این نگفته می‌ماند (N21).
              // بازبینیِ بالینیِ P184: LDL با TG > ۴۰۰ قابل اعتماد نیست (N5)، و سقفِ چاپیِ برگه (مثلاً «< 100») هم حساب می‌شود.
              (hdl?.value >= 60 && ldl != null && !ldlHigh && !dmTarget && !(tg > 400) && ldl.value < 130 &&
                !(ldl.value >= (parseReference(e.ldlPrintedRef ?? "", e.sex ?? null)?.hi ?? Infinity)) ? `بخشی از این کلسترولِ تام از HDL ${hdl.value} است، که کلسترولِ «خوب» است و رگ‌ها را محافظت می‌کند؛ کلسترولِ بد (LDL) شما ${ldl.value} است و بالا نیست. ` : "")
            : tgHigh || tgBorderline
            ? (infantLipid
              ? "در شیرخواران زیر ۲ سال سطح تری‌گلیسرید به زمانِ آخرین شیردهی و شرایط تغذیه وابسته است و با معیارهای بزرگسالان سنجیده نمی‌شود. "
              : pedLipid
              ? "در سنین کودکی و نوجوانی، تری‌گلیسرید بیش از همه از قند و نوشیدنی‌های شیرین و الگوی تغذیه اثر می‌گیرد و با اصلاحِ تغذیه و تحرک معمولاً پایین می‌آید. "
              : "تری‌گلیسرید بیش از همه از قند و نانِ سفید، نوشیدنیِ شیرین، الکل و اضافه‌وزن اثر می‌گیرد و با اصلاحِ همین‌ها معمولاً پایین می‌آید. ")
            : infantLipid
            ? "در شیرخواران زیر ۲ سال، معیارهای چربی خونِ بزرگسالان (از جمله حدِ HDL) کاربرد ندارد و مقدارِ HDL می‌تواند به‌طورِ طبیعی پایین‌تر از بزرگسالان باشد. "
            : pedLipid
            ? "HDL کلسترولِ اضافی را از رگ‌ها برمی‌دارد؛ در سنین کودکی و نوجوانی مقدار آن زیر نظر پزشک کودکان همراه با تغذیهٔ سالم، فعالیت بدنی و سابقهٔ خانوادگی بررسی می‌شود. "
            : "HDL کلسترولِ اضافی را از رگ‌ها برمی‌دارد؛ وقتی پایین است، خطرِ قلبی کمی بالاتر می‌رود. ورزشِ منظم و ترکِ سیگار بیشترین اثر را بر آن دارند. ") +
          (ldlVeryHigh
            ? "مقدار LDL شما به حدی است که معمولاً فارغ از سایر عوامل، درمان دارویی جدی لازم می‌شود و بهتر است علت ارثی (چربی خون خانوادگی) هم بررسی شود. "
            : "") +
          (infantLipid
            ? "این نتیجه را همراه با محدودهٔ سنیِ برگه با پزشکِ کودکان بررسی کنید."
            : pedLipid && !ldlVeryHigh
            ? "خبر خوب اینکه در این سن، تغذیهٔ سالم و فعالیتِ بدنیِ منظم معمولاً پایهٔ اصلیِ پیگیری هستند."
            : "خبر خوب اینکه با تغییر رژیم غذایی، ورزش، و در صورت لزوم دارو، قابل کنترل است."),
        // M14 (تصمیمِ کاربر ۲۰۲۶-۱۰-۱۳، P106): استاتین در بارداری منع دارد و چربیِ خون در بارداری به‌طورِ طبیعی بالا می‌رود ⇒ نامِ دارو نه.
        // P233: در کودک/نوجوان (<۱۶ سال) نیز بدونِ سابقهٔ FH/LDLِ خیلی بالا، نامِ استاتین و «سطح خطر قلبی» گفته نمی‌شود.
        // P253 (62056345): در شیرخوار زیر ۲ سال توصیهٔ «تحرک و ورزش» یا «ترک سیگار» هرگز داده نمی‌شود.
        action: significant && e.pregnant
          ? "این هفته با پزشک یا مامای خود مطرح کنید. چربیِ خون در بارداری به‌طورِ طبیعی بالاتر می‌رود؛ بدونِ نظرِ پزشک هیچ دارویی برای چربی مصرف نکنید."
          : significant && thyroidFirst(e, cholHigh, ldlHigh, ldlVeryHigh)
          ? "این هفته با پزشک مطرح کنید. اول تیروئید بررسی شود، چون کم‌کاریِ آن می‌تواند چربیِ خون را بالا ببرد؛ دربارهٔ داروی چربی پس از آن تصمیم گرفته می‌شود."
          : significant && infantLipid
          ? "این هفته با پزشکِ کودکان مطرح کنید تا با توجه به سن، تغذیه و سابقهٔ خانوادگی بررسی شود."
          : significant && pedLipid
          ? "با پزشکِ اطفال مطرح کنید تا با توجه به سن و سابقهٔ خانوادگی، برنامهٔ تغذیه، تحرک و زمانِ تکرارِ آزمایش را تعیین کند."
          : significant
          ? "این هفته با پزشک مطرح کنید تا سطح خطر قلبی شما و برنامهٔ مناسب (رژیم، ورزش، احیاناً استاتین) تعیین شود."
          : infantLipid
          ? "در نوبت عادی با پزشکِ کودکان مرور کنید."
          : "نوبت عادی با پزشک. تغذیه و تحرک را جدی بگیرید.",
        // P110: یافتهٔ مرزی (routine) سه بار «ناشتا» می‌گفت (پیشنهاد، هشدار، هشدارِ پیش‌آزمایشی). تکرارِ ناشتا را همان هشدار می‌گوید؛
        //   «مشاوره…» دستور است نه آزمایش، و action همین را دارد.
        // P110-ج (تصمیمِ کاربر، EAS/EFLM 2020): تکرارِ ناشتا فقط وقتی TGِ غیرناشتا > ۴۴۰ است؛ زیرِ آن نمونهٔ غیرناشتا معتبر است و
        //   جملهٔ «ناشتا نبودید، قطعی نیست» حذف شد.
        // P195 (S09): «مشاوره… خطر قلبی‌عروقی» همان action است و در توصیه‌ها دو بار می‌آمد.
        suggest: [...(significant && tg != null && tg > 440 ? ["پروفایل چربی ناشتا (۱۲ ساعت) برای تأیید"] : []), ...(e.graded.some(row => ["GLU_F", "GLU_RANDOM"].includes(row.test)) ? [] : ["قند خون"])],
        warnings: [
          ...(tg != null && tg > 440 ? ["تری‌گلیسرید شما از ۴۴۰ بالاتر است؛ در نمونهٔ غیرناشتا این مقدار با یک نمونهٔ ناشتا تکرار می‌شود (ناشتا ۹ تا ۱۲ ساعت)."] : []),
          ...(friedewaldInvalid
            ? ["چون تری‌گلیسرید شما بالای ۴۰۰ است، عددِ LDL در بیشتر آزمایشگاه‌ها محاسبه‌ای است و در این حالت قابل اعتماد نیست؛ برای تصمیم درمانی بهتر است پزشک به مجموعِ چربی‌های بد (non-HDL) یا LDLِ مستقیم تکیه کند."]
            : []),
        ],
      };
    },
  },

  // P229 ردیفِ ۳۳ (P207، تأییدِ کاربر ۲۰۲۶-۱۲-۰۵): تیکِ «بیماری عروق قلب» ⇒ هدفِ LDL زیرِ ۷۰ (ACC/AHA 2026؛ فقط خبر و خلاصه خوانده شد).
  //   ۵۵ فقط شرطی (پروفایل «بسیار پرخطر» را نمی‌پرسد). فقط متن؛ فوریت routine/none. LDLِ نامعتبر (TG > ۴۰۰ و غیرمستقیم) حکم نمی‌گیرد.
  {
    id: "chd_ldl_target",
    match: (e) => chdOwnsLdl(e),
    build: (e) => {
      const ldl = e.graded.find((g) => g.test === "LDL").value;
      const above = ldl >= CHD_LDL_TARGET;
      return {
        pattern: "chd_ldl_target",
        urgency: above ? "routine" : "none",
        applied_conditions: ["chd"],
        ...(above ? { not_normal: ["LDL"], key_number: ldl } : {}),
        headline: above ? "LDL بالاتر از هدفِ بیمارِ قلبی است" : "LDL زیرِ هدفِ بیمارِ قلبی است",
        must_say: above
          ? `چون بیماری عروق قلب دارید، هدفِ LDL برای شما زیرِ ${CHD_LDL_TARGET} است و عددِ شما ${ldl} بالاتر از آن است. دارو را خودسرانه کم یا زیاد نکنید و با پزشک مطرح کنید.`
          : `LDL شما ${ldl} است و زیرِ هدفِ ${CHD_LDL_TARGET} برای بیمارِ قلبی. اگر پزشک شما را بسیار پرخطر می‌داند، هدف پایین‌تر (زیرِ ۵۵) است.`,
        // P229-R: بی‌زمان‌بندی — کنارِ کارتِ چربیِ «این هفته» «نوبتِ عادی» رقیب نمی‌سازد (N20).
        action: above ? "هدفِ LDL را با پزشکِ قلب یا پزشکِ خود مطرح کنید." : "اقدامِ خاصی لازم نیست؛ داروهایتان را طبقِ دستورِ پزشک ادامه دهید.",
        suggest: [],
        warnings: [],
      };
    },
  },

  // ═══════════ کبد ═══════════
  {
    id: "liver_pattern",
    match: (e) => {
      const alt = e.graded.find((g) => g.test === "ALT");
      const ast = e.graded.find((g) => g.test === "AST");
      const alp = e.graded.find((g) => g.test === "ALP");
      const altHigh = alt?.abnormal && alt.dir === "high";
      const astHigh = ast?.abnormal && ast.dir === "high";
      const alpHigh = alp?.abnormal && alp.dir === "high";
      // اگر فقط ALP بالاست و ALT/AST طبیعی‌اند، این حالت را به الگوی
      // تخصصی ALP واگذار کن (استخوان/بارداری/صفراوی) تا پیام تکراری نشود.
      if (alpHigh && !altHigh && !astHigh) return false;
      return altHigh || astHigh || alpHigh;
    },
    build: (e) => {
      const t = val(e);
      const ck = e.graded.find((g) => g.test === "CK");
      const ast = e.graded.find((g) => g.test === "AST");
      const alt = e.graded.find((g) => g.test === "ALT");
      const alp = e.graded.find((g) => g.test === "ALP");
      const alpHigh = !!(alp?.abnormal && alp.dir === "high");

      // CK بالا + AST بالا + ALT نرمال → عضله، نه کبد
      if (ck?.abnormal && ck.dir === "high" && ast?.abnormal && !alt?.abnormal) {
        // N19/N20 (لایهٔ ۲): «CK 5000 + AST 400» تنها یک یافتهٔ routine با «ورزش سنگین» می‌گرفت، در حالی‌که همان CK تنها (ck_elevated_alone)
        //   this_week/emergency است — یعنی هرچه برگه کامل‌تر، بیمار کم‌تر هشدار می‌گرفت. فوریت از درجهٔ CTCAEِ خودِ CK می‌آید (G3 = > ۵×ULN،
        //   G4 = > ۲۰×ULN؛ همان منبعِ ck_elevated_alone) و action از همان urgency ساخته می‌شود.
        const ckG = levelGrade(ck);
        // بازبینیِ متامورفیک ۲۰۲۶-۱۰-۰۵ (N29): بی‌ALT، «از عضله است» ثابت نشده — پس فوریتِ ASTِ تنها (this_week) کفِ این یافته است؛
        //   پیش‌تر «AST 160 + CK 680» routine می‌شد در حالی که AST 160 تنها this_week بود.
        // P95 (تصمیمِ کاربر، [22]): کودکِ < ۱۶ با CK ≥ ۱۰۰۰ یا ≥ ۵×سقف ⇒ کفِ this_week (نه soon؛ فقط بالا می‌برد؛ اورژانس همان می‌ماند).
        const ckChild = ckChildFlag(e, ck);
        const muscleUrgency = ckG >= 4 ? "emergency" : ckChild || ckG >= 3 || !alt ? "this_week" : "routine";
        return {
          pattern: "muscle_origin_not_liver",
          urgency: muscleUrgency,
          blocks_others: muscleUrgency === "emergency",
          headline: "یکی از آنزیم‌ها بالاست، ولی احتمالاً از عضله می‌آید نه کبد",
          // 🔴 بازبینیِ متامورفیک ۲۰۲۶-۱۰-۰۵ (N4): `!alt?.abnormal` غایب را هم می‌گرفت و «ALT طبیعی مانده» دربارهٔ آزمایشی می‌گفت که روی برگه نبود.
          must_say:
            (alt
              ? "آنزیم AST بالا رفته، ولی چون CK (آنزیم مخصوص عضله) هم بالاست و ALT طبیعی مانده، این الگو بیشتر به عضله می‌خورد تا کبد. "
              : `آنزیم AST بالا رفته و CK (آنزیم مخصوص عضله) هم بالاست، که بیشتر به عضله می‌خورد تا کبد. ${
                  e.ungraded?.ALT || e.noRef?.includes("ALT") ? "ALT روی این برگه هست اما تفسیر نشد" : "ALT روی این برگه اندازه‌گیری نشده است"
                }؛ برای جدا کردنِ کبد از عضله ALT لازم است. `) +
            // باگِ ۶ (LIS ۲۰۲۶-۱۰-۰۶، [22]): زیرِ درجهٔ ۳، CK ِ ۱۴۲۴ ِ کودک هیچ‌جا نقل نمی‌شد (N5) — فقط «ورزش سنگین».
            `AST شما ${ast.value} (حد طبیعی ${ast.range}) است. ` +
            (ckG >= 3
              ? `CK شما ${ck.value} است، یعنی چند برابرِ حدِ بالای طبیعی؛ این بیشتر از اثرِ ورزشِ معمول است و آسیبِ قابل‌توجهِ عضله (رابدومیولیز) می‌تواند به کلیه آسیب بزند، پس باید زود بررسی شود.`
              : ckChild
                ? `CK شما ${ck.value} (حد طبیعی ${ck.range}) است. ${CK_CHILD_SENTENCE}`
                : `CK شما ${ck.value} (حد طبیعی ${ck.range}) است. ورزش سنگین چند روز اخیر هم می‌تواند این را بسازد.`),
          action: muscleUrgency === "emergency"
            ? "همین امروز به اورژانس مراجعه کنید و این برگه را همراه ببرید."
            : ckChild && muscleUrgency === "this_week"
              ? CK_CHILD_ACTION
            : muscleUrgency === "this_week"
              ? "این هفته با پزشک مطرح کنید. اگر ادرارِ تیره (رنگِ چای یا کولا)، دردِ شدیدِ عضلانی یا کم‌شدنِ ادرار دارید، همان روز به اورژانس بروید."
              : "نوبت عادی. اگر ورزش سنگین کرده‌اید حتماً بگویید.",
          suggest: [...(alt ? [] : ["ALT"]), "تکرار CK", "GGT", ...(ckG >= 3 || ckChild ? ["کراتینین"] : []), ...(ckChild ? ["آزمایش کامل ادرار", "پتاسیم"] : [])],
          warnings: [],
        };
      }

      // R (نسبت R) فقط وقتی محاسبه می‌شود که ALT و ALP هر دو باشند.
      // بدون ALP، R === undefined بود و همیشه «mixed» می‌داد؛ حالا صریحاً
      // "unspecified" می‌گذاریم تا اشتباهاً cholestatic/hepatocellular نگوییم.
      const R = e.indices.r_ratio;
      const kind =
        R == null ? "unspecified"
        : R >= 5 ? "hepatocellular"
        : R <= 2 && alpHigh ? "cholestatic"
        : "mixed";
      const maxG = Math.max(levelGrade(alt), levelGrade(ast));

      // شدت آنزیم: خیلی بالا (چند برابر) → اشاره به آسیب حاد کبدی (مثل هپاتیت حاد)
      // کیس Verlita فصل: ALT/AST > ۱۰۰۰. آستانه محتاطانه: >۱۰ برابر سقف مرجع.
      const marked = liverMarked(e);   // ~۱۰× سقف — تعریفِ مشترک با alcoholic_liver_pattern (N20)

      // N20 (P72 پرسش ۱، تصمیمِ کاربر ۲۰۲۶-۱۰-۰۳): «≈۱۰× سقف» پیش‌تر `emergency` بود ولی دستورش «همین چند روز» —
      //   دو نسخه از یک تصمیم. حالا: > ۱۰× ⇒ `soon` (۲۴ تا ۴۸ ساعت، بی‌has_critical) و جملهٔ action از همان فوریت می‌آید؛
      //   CTCAE درجهٔ ۴ (> ۲۰×) همان `emergency` + blocks_others می‌ماند و دستورش حالا اورژانس است. گارد M308.
      // P107 (L1، تصمیمِ کاربر): قانونِ Hy — FDA DILI 2009 (سندِ بازشده): AT > ۳×ULN + بیلی‌روبینِ تام > ۲×ULN + ALP < ۲×ULN
      //   ⇒ آسیبِ سلولی به حدی که دفعِ بیلی‌روبین مختل شده (~۱۰٪ مرگ/پیوند در DILI) و تکرارِ ظرفِ ۴۸–۷۲ ساعت ⇒ soon.
      // P107 (L14، تصمیمِ کاربر): ALT/AST «borderline» = < ۲×ULN (ACG 2017، خلاصهٔ بازشده) و ALP بالا نیست ⇒ routine.
      //   ULN همان سقفِ بازهٔ درجه‌بندی است (بی‌عددِ تازه).
      const hy = hyLawPattern(e);
      const borderline = !hy && liverBorderline(e);
      // P108-ج (تصمیمِ کاربر ۲۰۲۶-۱۰-۱۶): پایداریِ ALT/AST — فقط زیرِ آسیبِ شدید (نه Hy، نه ~۱۰×، نه درجهٔ ۴).
      const yearS = liverYearSentence(e, [alt, ast]);   // P142-الف: سابقهٔ >۲×ULN در یک سال (اول، تا «افزایشِ تازه است» با آن نخواند)
      const visit = !hy && !marked && maxG < 4 ? liverVisit(e, [alt, ast], borderline || !liverAtOver2x(e), !!yearS) : null;
      const thyro = !hy && !marked && maxG < 4 ? liverThyroCtx(e) : null;
      const baseUrgency = maxG >= 4 ? "emergency" : marked || hy ? "soon" : borderline ? "routine" : "this_week";
      const urgency = visit?.kind === "persistent" ? "soon" : baseUrgency;
      // هپاتیت/سونوگرافی/ALP/GGT فقط برای ALTِ تأییدشده (پایدار) یا ≥ ۲×ULN — یعنی نه برای تک‌نوبتِ مرزی.
      const narrowWorkup = visit != null && visit.kind !== "persistent" && borderline;
      const astLead = astLeadNoCk(e, { alt, ast, marked, hy, maxG });
      const ckHigh = ck?.abnormal && ck.dir === "high";
      // P110 (گزارشِ کاربر ۲۰۲۶-۱۰-۱۶): CK هم در این یافته («منشأ عضلانی») و هم در کارتِ جدای ck_elevated_alone می‌آمد. CKِ «کمی» بالا
      //   (بزرگسال، < ۵×سقف، یافتهٔ routine) همین‌جا با عدد و بازه گفته و تکرارش خواسته می‌شود؛ ck_elevated_alone با ck_folded کنار می‌رود
      //   (یک CK، یک یافته — N20). ۵×سقف همان مرزِ «big» ِ ck_elevated_alone است؛ آن‌جا CK یافتهٔ خودش و هشدارِ رابدومیولیز را نگه می‌دارد.
      const ckUl = ck?.range ? parseFloat(String(ck.range).split("–")[1]) : NaN;
      const ckFold = !!(visit && ckHigh && urgency === "routine" && Number.isFinite(ckUl) && ck.value < 5 * ckUl && !(e.age != null && e.age < 16));
      // باگِ ۶ (LIS ۲۰۲۶-۱۰-۰۶، [38]): «این اعداد نشان می‌دهند…» بی‌آنکه هیچ عددی گفته شود (N5). فقط آنزیمِ سنجیده و بالا نقل می‌شود.
      // P188 (برگهٔ S06): GGT ِ ۶۱۰ کنارِ ALP ِ بالا هیچ‌جا نقل نمی‌شد (N18/N52: همین قاعده GGT را می‌خواند و از تور بیرونش می‌برد).
      const liverNums = ["ALT", "AST", "ALP", "GGT"]
        .map((k) => e.graded.find((g) => g.test === k && g.abnormal && g.dir === "high"))
        .filter(Boolean)
        .map((g) => `${faName(g.test)} ${g.value} (حد طبیعی ${g.range})`);
      return {
        pattern: `liver_${kind}`,
        urgency,
        blocks_others: maxG >= 4,
        ...(hy ? { sources: ["FDA_DILI_2009"] } : borderline ? { sources: ["ACG_LIVER"] } : {}),
        headline: marked
          ? "شاخص‌های کبد شما بسیار بالا هستند"
          : "بعضی از شاخص‌های کبد بالاتر از حد طبیعی هستند",
        must_say:
          (liverNums.length ? `${liverNums.join("، ")} بالاتر از حد طبیعی ${liverNums.length > 1 ? "هستند" : "است"}. ` : "") +
          (hy
            ? `بیلی‌روبین تام شما هم ${hy.bili} است، یعنی بیش از دو برابرِ حدِ بالا. وقتی آسیبِ سلول‌های کبد به حدی است که دفعِ بیلی‌روبین هم مختل شده، وضعیت جدی‌تر از هر کدام به‌تنهایی است (به‌ویژه اگر علتش دارو یا مکمل باشد) و آزمایش‌ها باید ظرفِ دو سه روز تکرار و بررسی شوند. `
            : "") +
          (borderline
            ? "این افزایش کمتر از دو برابرِ حدِ بالای طبیعی است (در راهنمای کالج گوارش آمریکا «مرزی» نامیده می‌شود)؛ شایع است و اغلب با چربیِ کبد، وزن، الکل یا دارو مربوط است، ولی باید تکرار و پیگیری شود. "
            : "") +
          // P142-الف: با سابقهٔ >۲×ULN در یک سال، «تنها همین یک نتیجه نزد ماست» دروغ می‌شود؛ جملهٔ سابقه جایش می‌آید.
          // P209: زیرِ زمینهٔ تیروئید «۴ هفته بعد» کنارِ «پس از کنترلِ تیروئید» دو زمان بود؛ جملهٔ «فقط همین یک نتیجه» نمی‌آید.
          (visit && !((yearS || thyro) && visit.kind === "single") ? visit.sentence + " " : "") +
          (yearS ? yearS + " " : "") +
          (astLead ? (isYoungChild(e) ? AST_LEAD_SENTENCE.replace("مصرفِ الکل و ", "") : AST_LEAD_SENTENCE) : "") +
          (visit && ckHigh
            ? ckFold
              // P110-ج (تصمیمِ کاربر ۲۰۲۶-۱۰-۱۶): با منشأ عضلانی AST معمولاً بیشتر از ALT بالا می‌رود؛ AST ِ طبیعی کنارِ ALT ِ بالا یعنی
              //   کبدِ چرب یا دارو هم محتمل است — پس «منشأ عضلانی محتمل است» به‌تنهایی نیمی از ماجرا بود. سه‌حالته روی AST (N4).
              ? `CK (آنزیم مخصوص عضله) هم ${ck.value} است (حد طبیعی ${ck.range}). ${ckPrintedNote(e, ck)}CK ِ بالا اغلب از ورزشِ سنگین یا فعالیتِ عضلانیِ چند روزِ اخیر است؛ بعضی داروها، از جمله استاتین‌ها، هم می‌توانند آن را بالا ببرند. ` + ckAstClause(e) + " "
              : `CK (آنزیم مخصوص عضله) هم بالاست (${ck.value})، پس منشأ عضلانی محتمل است؛ با این حال تکرارِ آزمایشِ کبد لازم است. `
            : "") +
          (marked
            ? "آنزیم‌های کبدی خیلی بالا هستند، که می‌تواند نشانه‌ی یک آسیب فعال و قابل‌توجه کبد باشد (مثلاً التهاب حاد کبد). این حتماً و سریع باید بررسی شود. " +
              (ischemicToxicRange(e) ? ISCHEMIC_TOXIC_SENTENCE : "")
            : "") +
          (thyro
            ? (kind === "cholestatic" ? "" : narrowWorkup && !ckFold ? (liverNums.length > 1 ? "این اعداد نشان می‌دهند" : "این عدد نشان می‌دهد") + " سلول‌های کبد تحریک شده‌اند. " : "") + thyro.sentence
            : kind === "cholestatic"
            ? "این الگو بیشتر به مسیر خروج صفرا مربوط است تا خود سلول‌های کبد."
            : narrowWorkup
              // P110: کنارِ «منشأ عضلانی محتمل است» (ckFold) جملهٔ «سلول‌های کبد تحریک شده‌اند» خلافِ همان را می‌گفت.
              ? (ckFold ? "" : (liverNums.length > 1 ? "این اعداد نشان می‌دهند" : "این عدد نشان می‌دهد") + " سلول‌های کبد تحریک شده‌اند.")
            : kind === "unspecified"
              ? "این اعداد نشان می‌دهند سلول‌های کبد تحریک شده‌اند. برای تعیین دقیق‌تر نوع درگیری، آنزیم ALP هم لازم است."
              : "این اعداد نشان می‌دهند سلول‌های کبد تحریک شده‌اند. علت‌های زیادی دارد."),
        action: urgency === "emergency"
          ? "همین امروز به اورژانس مراجعه کنید و لیست کامل داروها و مکمل‌هایتان را همراه ببرید."
          : urgency === "soon"
            ? "در اسرع وقت، حداکثر ظرفِ ۲۴ تا ۴۸ ساعتِ آینده، به پزشک مراجعه کنید و لیست کامل داروها و مکمل‌هایتان را همراه ببرید. اگر زردی چشم/پوست، گیجی یا استفراغ دارید، به اورژانس بروید."
            : urgency === "routine" && visit
              // P110-ج: با CK ِ بالا تکرار حدودِ یک هفته بعد و بی‌ورزشِ سنگین (اثرِ ورزش روی CK و AST چند روزه است)؛ «پرهیز تا ۴ تا ۱۲ هفته»
              //   حذف شد. الکل/استامینوفن/مکمل فقط یک بار، در هشدار.
              ? (ckFold
                ? "در نوبتِ عادی با پزشک مطرح کنید و آزمایشِ کبد و CK را حدودِ یک هفته بعد تکرار کنید؛ در روزهای پیش از آن ورزشِ سنگین نکنید. فهرستِ داروها و مکمل‌هایتان را همراه ببرید."
                : `در نوبتِ عادی با پزشک مطرح کنید و آزمایشِ کبد را ${LIVER_REPEAT_FA} تکرار کنید. فهرستِ داروها و مکمل‌هایتان را همراه ببرید.`)
            : urgency === "routine"
              ? "در نوبتِ عادی با پزشک مطرح کنید و بخواهید آزمایشِ کبد تکرار شود. لیست کامل داروها و مکمل‌هایتان را همراه ببرید."
              : thyro ? hyperAction(e) : "این هفته وقت بگیرید. لیست کامل داروها و مکمل‌هایتان را همراه ببرید.",
        ...(ckFold ? { ck_folded: true, explains: ["CK"] } : {}),
        suggest: [...(astLead ? ["CK"] : []), ...(thyro
          ? (thyro.alpHigh ? ["GGT"] : [])
          : narrowWorkup
          ? [ckFold ? "تکرار ALT، AST و CK" : "تکرار ALT و AST"]
          : kind === "cholestatic"
            ? ["GGT", "بیلی‌روبین مستقیم و غیرمستقیم", "سونوگرافی شکم"]
            : kind === "unspecified"
              ? ["ALP", "GGT", "هپاتیت B و C", "سونوگرافی شکم"]
              : ["AST", "GGT", "هپاتیت B و C", "سونوگرافی شکم"])],
        // P110-ج: الکل، استامینوفن و مکملِ گیاهی یک بار و فقط همین‌جا (action دیگر تکرارشان نمی‌کند).
        warnings: thyro ? [] : [isYoungChild(e)
          ? "تا وقتی پزشک نگفته، به کودک مکملِ گیاهی یا دوزِ بالای استامینوفن ندهید."
          : "تا تکرارِ آزمایش الکل ننوشید، و تا وقتی پزشک نگفته مکملِ گیاهی یا دوزِ بالای استامینوفن مصرف نکنید.",
          ...(!hy && !marked && maxG < 4 && statinMayContinue(e, [alt, ast], ck) ? [STATIN_KEEP_WARNING] : [])],
        // P110-ج: متنِ تخصصیِ همین برگه (expert.js این را بر rule.pro مقدم می‌گیرد) — افتراقی به ترتیبِ احتمال و پیگیریِ مرحله‌ای، هم‌مرحله با نمای ساده.
        pro: liverPro(e, { ckHigh: !!ckHigh, stage: narrowWorkup ? 0 : 1, ckFold }),
      };
    },
  },

  // ═══════════ افتراق یرقان بر اساس نوع بیلی‌روبین ═══════════
  // غیرمستقیم غالب → پیش‌کبدی (همولیز) یا گیلبرت (خوش‌خیم و شایع).
  // مستقیم غالب → مشکل دفع/انسداد. متن ساده و بدون ترساندن.
  {
    id: "bilirubin_pattern",
    match: (e) => {
      // بیلی‌روبینِ تامِ ≥۱۵ مالکِ اورژانس دارد (`bilirubin_emergency`) — کلاسِ N20.
      if (biliEmergencyOwns(e)) return false;
      const bt = e.graded.find((g) => g.test === "BILI_T");
      // فقط وقتی بیلی‌روبین تام بالاست و اجزا موجودند
      const btHigh = bt?.abnormal && bt.dir === "high";
      const t = val(e);
      if (!btHigh || (t.BILI_D == null && t.BILI_I == null)) return false;
      // اگر تصویر همولیز کامل است (LDH بالا + هاپتوگلوبین پایین)، به الگوی
      // همولیز واگذار کن تا پیام تکراری درباره‌ی بیلی‌روبین غیرمستقیم ندهد.
      const ldh = e.graded.find((g) => g.test === "LDH");
      const hapto = e.graded.find((g) => g.test === "HAPTO");
      const ldhHigh = ldh?.abnormal && ldh.dir === "high";
      const haptoLow = hapto?.abnormal && hapto.dir === "low";
      if (ldhHigh && haptoLow) return false;
      return true;
    },
    build: (e) => {
      const t = val(e);
      const btG = e.graded.find((g) => g.test === "BILI_T");
      // اگر مستقیم نداریم ولی تام و غیرمستقیم داریم، مستقیم را حساب کن
      const direct = t.BILI_D != null ? t.BILI_D
                   : (t.BILI_T != null && t.BILI_I != null ? t.BILI_T - t.BILI_I : null);
      const total = t.BILI_T;
      const indirect = t.BILI_I != null ? t.BILI_I
                     : (total != null && direct != null ? total - direct : null);
      const rangeTxt = btG?.range ? ` (حد طبیعی ${btG.range})` : "";
      // سهم مستقیم از کل
      const directDominant = direct != null && total != null && (direct / total) > 0.5;
      // آیا آنزیم‌های کبدی هم درگیرند؟ (اگر بله، الگوی گیلبرت را نمی‌دهیم)
      const alt = e.graded.find((g) => g.test === "ALT");
      const ast = e.graded.find((g) => g.test === "AST");
      const alp = e.graded.find((g) => g.test === "ALP");
      const enzymesHigh = (alt?.abnormal && alt.dir === "high") ||
                          (ast?.abnormal && ast.dir === "high") ||
                          (alp?.abnormal && alp.dir === "high");
      // یرقانِ قابل‌مشاهده: صلبیهٔ چشم از حدود ۲–۲.۵ و پوست از ~۳ mg/dL زرد می‌شود.
      const visible = total != null && total >= 2.5;
      const visiblePhrase = visible
        ? " — در این حد معمولاً زردیِ سفیدیِ چشم و گاهی پوست هم دیده می‌شود"
        : "";
      // P188 (برگهٔ S06): عددِ بیلی‌روبینِ مستقیمِ چاپ‌شده (۴٫۴) نقل نمی‌شد؛ فقط «بیشترش مستقیم است» (N5).
      const bdG = e.graded.find((g) => g.test === "BILI_D");
      const directTxt = bdG && directDominant ? ` و بیلی‌روبینِ مستقیم ${bdG.value}${bdG.range ? ` (حد طبیعی ${bdG.range})` : ""}` : "";
      const magHead = total != null
        ? `بیلی‌روبین تامِ خون شما ${total}${rangeTxt}${directTxt} است${visiblePhrase}. `
        : "";

      if (directDominant) {
        // بیلی‌روبین مستقیم غالب → مشکل دفع/انسداد
        return {
          pattern: "bilirubin_direct_dominant",
          // P184 (تصمیمِ کاربر ۲۰۲۶-۱۱-۳۰، پیشنهادِ ۴): بیلی‌روبینِ مستقیمِ ≥ ۶ زردیِ آشکار با احتمالِ انسداد است؛ یک هفته انتظار زیاد بود.
          urgency: direct >= DIRECT_BILI_SOON ? "soon" : "this_week",
          ...(total != null ? { key_number: total } : {}),
          headline: "بیلی‌روبین خون شما بالاست (بیشتر از نوع مستقیم)",
          must_say:
            magHead +
            "بیلی‌روبین از تجزیهٔ طبیعیِ گلبول‌های قرمز ساخته می‌شود و کبد آن را به شکل «مستقیم» (کونژوگه، محلول در آب) درمی‌آورد تا از راه صفرا دفع شود. " +
            // P188-باز: سهمِ مستقیم فقط علت‌های غیرمستقیم را کنار می‌گذارد؛ در هپاتیت (از جمله الکلی) هم مستقیم غالب است.
            //   «بیشتر به انسداد» فقط وقتی گفته می‌شود که ALPِ همین برگه الگوی انسدادی دارد (cholestaticJaundice).
            (cholestaticJaundice(e)
              ? "چون در شما بیشترِ بیلی‌روبین از نوع مستقیم است، یعنی کبد آن را پردازش کرده ولی دفعش به صفرا مختل است؛ کنارِ ALPِ بالای همین برگه، این بیشتر به انسداد یا اختلالِ جریان صفرا می‌خورد تا به خودِ سلول‌های کبد. "
              : "چون در شما بیشترِ بیلی‌روبین از نوع مستقیم است، یعنی کبد آن را پردازش کرده ولی دفعش به صفرا مختل است. این، تخریبِ گلبول‌های قرمز و ژیلبر را کنار می‌گذارد، ولی خودش نمی‌گوید مشکل از مجاری صفراست یا از خودِ سلول‌های کبد (مثلاً التهابِ کبد)؛ آنزیم‌های کبد و سونوگرافی این را روشن می‌کنند. ") +
            "در این حالت اغلب ادرار تیره و مدفوع کم‌رنگ/خاکی‌رنگ می‌شود." +
            // specs/006 (FR-021): نوارِ ادرار یافتهٔ دوم نمی‌سازد؛ جمله‌اش اینجاست.
            urineBiliSentence(e),
          action: direct >= DIRECT_BILI_SOON
            ? "در اسرع وقت، حداکثر ظرفِ ۲۴ تا ۴۸ ساعتِ آینده، با پزشک مطرح کنید تا علتِ زردی (به‌ویژه انسدادِ مجاری صفرا) بررسی شود."
            : "این هفته با پزشک مطرح کنید. اگر زردی چشم/پوست، ادرار تیره یا مدفوع کم‌رنگ دارید، زودتر مراجعه کنید.",
          suggest: ["سونوگرافی شکم", "آنزیم‌های کبدی", "ALP و GGT", "بیلی‌روبین مستقیم و غیرمستقیم"],
          warnings: [
            // سه‌گانهٔ شارکو (کیس Felicia): تب + لرز + درد ربع‌فوقانیِ راست + زردی = کلانژیتِ صعودی، اورژانس.
            "اگر همراهِ این زردی، تب و لرز و درد سمت راستِ بالای شکم دارید، همین حالا به اورژانس بروید — می‌تواند نشانهٔ عفونتِ مجاری صفرا باشد.",
          ],
        };
      }

      // بیلی‌روبین غیرمستقیم غالب
      // اگر آنزیم‌ها طبیعی و بیلی‌روبین خیلی بالا نیست → احتمال گیلبرت (خوش‌خیم)
      // specs/006 (بازبینیِ پزشکی B1): بیلی‌روبینِ مثبتِ نوارِ ادرار یعنی بخشِ مستقیم به ادرار رسیده — با ژیلبر جور نیست.
      // P105 (M7، N20/N21): کنارِ hemolysis_likely (LDH/رتیکولوسیتِ بالا) «شایع‌ترین و بی‌خطرترین علت ژیلبر … نوبت عادی» با همان برگه
      //   متناقض بود؛ قاعدهٔ همولیز از خودش پرسیده می‌شود (hemolysisRuleFires)، نه کپیِ آستانه‌اش.
      // P149 (برگهٔ لوپوس، N20): کنارِ hemolytic_anemia_possible (Hbِ پایین + LDHِ بالا) هم ژیلبرِ «بی‌خطرترین … شمارش خون طبیعی باشد» گفته نمی‌شود.
      const hemoTwin = hemolyticAnemiaFires(e);
      // P241 (کد 28ac0e52): وقتی بیلی‌روبین مستقیم هم بالای بازه است و ≥ ۲۰٪ از کل را تشکیل می‌دهد (مثلاً 0.74 از 2.76 = 27٪)،
      //   الگو مختلط است نه غیرمستقیمِ خالص؛ نباید بدون ذکرِ بیلی‌روبین مستقیم آن را صرفاً به سندرم ژیلبر نسبت داد.
      const directFrac = direct != null && total > 0 ? direct / total : 0;
      const mixedDirectHigh = !!(bdG?.abnormal && bdG.dir === "high" && directFrac >= 0.2);
      const mildIndirect = total != null && total < 5 && !enzymesHigh && !mixedDirectHigh && urineBiliState(e) !== "positive" && !hemolysisRuleFires(e) && !hemoTwin;
      // P149 (N4): «وقتی آنزیم‌های کبدی طبیعی‌اند» فقط وقتی ALT/AST روی برگه است؛ CBCِ همین برگه دوباره خواسته نمی‌شود (N8).
      const enzymesShown = !!(alt || ast);
      const cbcOnSheet = e.graded.some((g) => g.test === "HGB");
      const directMixedText = mixedDirectHigh
        ? `بیلی‌روبین مستقیم شما هم ${bdG.value}${bdG.range ? ` (حد طبیعی ${bdG.range})` : ""} و بالاتر از حد طبیعی است (حدود ${Math.round(directFrac * 100)}٪ از کل). چون علاوه بر بخش غیرمستقیم، بخش مستقیم هم افزایش یافته، نمی‌توان این الگو را صرفاً به سندرم ژیلبر نسبت داد؛ بهتر است بیلی‌روبین تام و مستقیم (و در صورت صلاحدید پزشک، بررسی کبد و مجاری صفرا و شمارش خون) تکرار و بررسی شود.`
        : "";
      return {
        pattern: "bilirubin_indirect_dominant",
        urgency: mildIndirect ? "routine" : "this_week",
        ...(total != null ? { key_number: total } : {}),
        headline: mixedDirectHigh ? "بیلی‌روبین خون شما بالاست (هر دو نوع مستقیم و غیرمستقیم)" : "بیلی‌روبین خون شما بالاست (بیشتر از نوع غیرمستقیم)",
        must_say:
          magHead +
          "بیلی‌روبین از تجزیهٔ طبیعیِ گلبول‌های قرمز ساخته می‌شود؛ در شما بیشترِ آن از نوع «غیرمستقیم» (هنوز توسط کبد پردازش‌نشده) است. " +
          (mixedDirectHigh
            ? directMixedText
            : mildIndirect
              ? (enzymesShown ? "وقتی آنزیم‌های کبدی طبیعی‌اند و بالا رفتن هم خفیف است، " : "آنزیم‌های کبدی (ALT و AST) روی این برگه نیستند؛ اگر طبیعی باشند، در این بالا رفتنِ خفیف ") + "شایع‌ترین و بی‌خطرترین علت «سندرم ژیلبر» است — یک ویژگی ارثیِ خیلی رایج (حدود ۱ نفر از هر ۲۰ نفر) که در آن آنزیمِ پردازش بیلی‌روبین کمی کندتر کار می‌کند. در ژیلبر بیلی‌روبین معمولاً زیر ۳ می‌ماند، هنگام گرسنگی/استرس/بیماری کمی بالاتر می‌رود، هیچ آسیبی به کبد نمی‌زند و درمانی لازم ندارد. برای اطمینان کافی است آزمایش در حالت عادیِ بدن تکرار شود و شمارش خون طبیعی باشد. البته تجزیهٔ بیش از حد گلبول‌ها (همولیز) هم می‌تواند همین الگو را بسازد که با چند آزمایش رد می‌شود."
              : hemoTwin
                ? "این با احتمالِ تخریبِ زودرسِ گلبول‌های قرمز (همولیز) که کنارِ کم‌خونیِ شما گفته شد جور است — بیلی‌روبینِ غیرمستقیم از همان گلبول‌های تجزیه‌شده می‌آید."
                : "بالا بودنِ قابل‌توجهِ نوعِ غیرمستقیم بیشتر به تجزیهٔ بیش از حد گلبول‌های قرمز (همولیز) اشاره دارد و بهتر است بررسی شود.") +
          // specs/006 (FR-021): نوارِ ادرار یافتهٔ دوم نمی‌سازد؛ جمله‌اش اینجاست.
          urineBiliSentence(e, { direct: false }),
        action: mildIndirect
          ? "نوبت عادی. برای اطمینان با پزشک مطرح کنید."
          : "این هفته با پزشک مطرح کنید.",
        suggest: mixedDirectHigh
          ? ["تکرار بیلی‌روبین تام و مستقیم", "ALP و GGT", ...(cbcOnSheet ? [] : ["شمارش خون (CBC)"])]
          : mildIndirect
            ? ["تکرار بیلی‌روبین در حالت عادی بدن", cbcOnSheet ? "رتیکولوسیت" : "شمارش خون (CBC) و رتیکولوسیت"]
            : hemoTwin ? [] : ["شمارش خون (CBC)", "رتیکولوسیت", "هاپتوگلوبین", "LDH"],   // P149: آزمایش‌های همولیز را hemolytic_anemia_possible می‌خواهد
        warnings: [],
      };
    },
  },

  // ═══════════ ALP بالای ایزوله (منبع: استخوان/بارداری/صفراوی) ═══════════
  // فقط وقتی ALP بالاست و ALT/AST طبیعی — liver_pattern این حالت را واگذار کرده.
  // GGT منبع را روشن می‌کند: بالا → کبدی/صفراوی، طبیعی → استخوان/بارداری.
  // متن ساده نگه داشته می‌شود؛ بدون واژه‌ی تخصصی.
  {
    id: "alp_isolated",
    match: (e) => {
      const alp = e.graded.find((g) => g.test === "ALP");
      const alt = e.graded.find((g) => g.test === "ALT");
      const ast = e.graded.find((g) => g.test === "AST");
      const alpHigh = alp?.abnormal && alp.dir === "high";
      const altHigh = alt?.abnormal && alt.dir === "high";
      const astHigh = ast?.abnormal && ast.dir === "high";
      return alpHigh && !altHigh && !astHigh;
    },
    build: (e) => {
      const ggt = e.graded.find((g) => g.test === "GGT");
      const ggtHigh = ggt?.abnormal && ggt.dir === "high";
      const ggtKnown = ggt != null;

      if (ggtHigh) {
        // GGT هم بالا → به سمت کبد/مجاری صفراوی
        return {
          pattern: "alp_high_liver_source",
          urgency: "this_week",
          headline: "آنزیم ALP شما بالاست",
          must_say:
            (valueRangeFa(e, "ALP", "آنزیم ALP شما", " و بالاتر از حد طبیعی است. ") || "آنزیم ALP بالاتر از حد طبیعی است. ") +
            "چون آنزیم دیگری به نام GGT هم بالاست، " +
            "این حالت بیشتر به کبد یا مجاری صفراوی مربوط می‌شود تا استخوان. برای بررسی بهتر است با پزشک مطرح شود.",
          action: "این هفته با پزشک مطرح کنید.",
          suggest: ["سونوگرافی شکم", "بیلی‌روبین"],
          warnings: [],
        };
      }

      // GGT طبیعی یا نامشخص → استخوان/بارداری محتمل‌تر، ولی مطمئن نیستیم
      return {
        pattern: "alp_high_nonliver",
        urgency: "routine",
        headline: "آنزیم ALP شما بالاست",
        must_say:
          (valueRangeFa(e, "ALP", "آنزیم ALP شما", " و بالاتر از حد طبیعی است. ") || "آنزیم ALP بالاتر از حد طبیعی است. ") +
          "این آنزیم فقط از کبد نمی‌آید — " +
          "در استخوان هم ساخته می‌شود و بالا بودن آن همیشه به معنی مشکل کبد نیست. " +
          // موتور ورودیِ بارداری ندارد و محدودهٔ مرجع را برای باردار عوض نمی‌کند،
          // پس ALPِ یک بارداریِ کاملاً طبیعی اینجا «بالا» علامت می‌خورد. تنها
          // جبرانِ ممکن همین جمله است؛ بزرگیِ عدد گفته می‌شود تا کسی که مقدارش
          // دو-سه برابر است بفهمد این با بارداری می‌خواند، نه اینکه فقط بداند
          // «ممکن است ربطی داشته باشد».
          (canBePregnant(e)
            ? "اگر باردار هستید، بالا بودن ALP در بارداری معمولاً طبیعی است — جفت خودش این آنزیم را می‌سازد " +
              "و مقدار آن در نیمهٔ دوم بارداری به‌طور طبیعی تا دو تا سه برابر بالا می‌رود. "
            : "") +
          (ggtKnown
            ? "چون آنزیم GGT شما طبیعی است، احتمال منشأ کبدی کمتر است."
            : "یک آزمایش ساده به نام GGT می‌تواند مشخص کند منبع آن کبد است یا نه."),
        action: canBePregnant(e)
          ? "نوبت عادی. اگر باردار هستید یا علامت خاصی دارید، با پزشک مطرح کنید."
          : "نوبت عادی. اگر علامت خاصی دارید، با پزشک مطرح کنید.",
        suggest: ggtKnown ? [] : ["GGT — برای مشخص شدن منبع ALP"],
        warnings: [],
      };
    },
  },

  // ═══════════ GGT بالای تنها (P107-L3: بی‌مالک بود و به «توضیح آماده نداریم» می‌افتاد — N1) ═══════════
  // ALP بالا → alp_isolated مالک است (GGT را همان‌جا می‌خواند)؛ ALT/AST بالا → liver_pattern.
  // شدت از levelGrade (CTCAE GGT: ≥ درجهٔ ۳ ⇒ بیش از ۵ برابر حد بالا) می‌آید، نه عددِ تازه.
  // منبع: ACG 2017 — GGT به‌تنهایی غیراختصاصی است و کارش روشن‌کردنِ منشأ ALP است.
  {
    id: "ggt_isolated",
    match: (e) => {
      const ggt = e.graded.find((g) => g.test === "GGT");
      if (!(ggt?.abnormal && ggt.dir === "high")) return false;
      const hi = (k) => { const g = e.graded.find((x) => x.test === k); return g?.abnormal && g.dir === "high"; };
      // بازبینیِ Opus (L5): GGT در نوزاد (< ۲۸ روز) به‌طور طبیعی بالاتر از ULN بزرگسال است ⇒ جملهٔ اختصاصی با ULN بزرگسال گفته نمی‌شود.
      return !hi("ALP") && !hi("ALT") && !hi("AST") && !isNeonate(e.age);
    },
    build: (e) => {
      const ggt = e.graded.find((g) => g.test === "GGT");
      const marked = levelGrade(ggt) >= 3;
      const ref = ADULT_REFS.GGT.both;
      const alpKnown = e.graded.some((g) => g.test === "ALP");
      const aminoKnown = e.graded.some((g) => g.test === "ALT") && e.graded.some((g) => g.test === "AST");
      return {
        pattern: "ggt_isolated",
        urgency: marked ? "this_week" : "routine",
        headline: "آنزیم GGT شما بالاست",
        must_say:
          `آنزیم GGT شما ${ggt.value} است و از حد بالای طبیعی (${ref[1]}) بیشتر است. ` +
          "GGT به‌تنهایی نشان نمی‌دهد مشکل از کجاست: " + (typeof e.age === "number" && e.age < 16 ? "" : "مصرف الکل، ") + "بعضی داروها (مثل داروهای ضدتشنج)، " +
          "کبد چرب و بیماری‌های مجاری صفراوی می‌توانند آن را بالا ببرند، و گاهی هم بدون هیچ بیماری مشخصی بالا می‌ماند. " +
          (alpKnown && aminoKnown
            ? "ALP، ALT و AST شما بالا نیستند، که این را کمی آرام‌تر می‌کند. "
            : "برای معنی‌دار شدنِ آن، پزشک معمولاً آن را کنار ALP، ALT و AST می‌خواند که روی برگهٔ شما کامل نیست. ") +
          "فهرست داروها و مکمل‌هایی که مصرف می‌کنید را به پزشک بگویید.",
        action: marked
          ? "این هفته با پزشک مطرح کنید و بخواهید آزمایش‌های کبد تکرار شود."
          : "در نوبتِ عادی با پزشک مطرح کنید و بخواهید آزمایش‌های کبد تکرار شود.",
        suggest: [...(alpKnown ? [] : ["ALP"]), ...(e.graded.some((g) => g.test === "ALT") ? [] : ["ALT"]), "سونوگرافی شکم"],
        sources: ["ACG_LIVER"],
        warnings: [],
      };
    },
  },

  // ═══════════ اسید اوریک بالا (job e99696ee: بی‌مالک بود و به «توضیح نداریم» می‌افتاد — N1) ═══════════
  // ⚠️ هیچ آستانهٔ تازه‌ای نیست؛ «بالا» همان محدودهٔ refs.js (URIC، جنس‌محور) است. متن عمومی است و منبعِ بازشده ندارد (P64).
  // کراتینین سه‌حالته است (بالا / بالا نیست / روی برگه نیست) — N4/N21. سنِ < ۱۶ محدودهٔ بزرگسال ندارد ⇒ این قاعده نمی‌گیردش.
  {
    id: "hyperuricemia",
    match: (e) => {
      const u = e.graded.find((g) => g.test === "URIC");
      return !!(u?.abnormal && u.dir === "high") && (e.age == null || e.age >= 16);
    },
    build: (e) => {
      const u = e.graded.find((g) => g.test === "URIC");
      // P113 (۲۰۲۶-۱۰-۲۷، گزارشِ ۲۰ تفسیر): عددی که *داخلِ بازهٔ چاپ‌شدهٔ خودِ آزمایشگاه* است نباید
      //   «بالاتر از حد طبیعی است» اعلام شود. اسید اوریکِ ۸٫۲ با بازهٔ برگهٔ ۳٫۶–۸٫۲ دقیقاً روی سقف است؛
      //   متن قبلی هم بازهٔ برگه را نقل می‌کرد و هم حکمِ «بالا» می‌داد — تناقضِ رو-به-روی بیمار (N3/N8).
      //   سقفِ عمومی (۷٫۲) و سقفِ برگه هر دو گفته می‌شوند و حکم به «روی سقفِ آزمایشگاه» نرم می‌شود.
      const pr = e.printedRanges?.URIC ? parseReference(e.printedRanges.URIC, null) : null;
      const withinPrinted = !!(pr && pr.hi != null && u.value <= pr.hi && (pr.lo == null || u.value >= pr.lo));
      const cr = e.graded.find((g) => g.test === "CREAT");
      const kidney = !cr
        ? "کراتینین روی این برگه نیست؛ برای دیدنِ نقشِ کلیه بهتر است اندازه‌گیری شود."
        : cr.abnormal && cr.dir === "high"
          ? `کراتینین (${cr.value}) هم بالاست و کلیه‌ای که کمتر دفع می‌کند یکی از شایع‌ترین علت‌های اسید اوریکِ بالاست.`
          // P110-ج (تصمیمِ کاربر): «کراتینینِ طبیعی ⇒ نقشِ کلیه کمتر محتمل» استنباطِ بیش از حد بود (دفعِ کمِ اورات با کراتینینِ طبیعی شایع است).
          : "";
      return {
        pattern: "hyperuricemia",
        urgency: "routine",
        headline: withinPrinted
          ? "اسید اوریک شما روی سقفِ بازهٔ آزمایشگاه است"
          : "اسید اوریک خون بالاتر از حد طبیعی است",
        must_say:
          (withinPrinted
            ? `اسید اوریک ${u.value} است (حد طبیعی ${u.range}) و داخلِ بازهٔ چاپ‌شدهٔ خودِ آزمایشگاه است، یعنی آزمایشگاه آن را بالا ندانسته؛ با این حال از سقفِ عمومیِ مرجع بیشتر است و همان سقفِ ۶٫۸ برای بلورسازی مهم است. `
            : `اسید اوریک ${u.value} است (حد طبیعی ${u.range}) و بالاتر از حد طبیعی قرار دارد. `) +
          "اسید اوریک ماده‌ای است که بدن هنگامِ تجزیهٔ پورین‌ها می‌سازد و کلیه دفعش می‌کند. بالاتر از حدودِ ۶٫۸ (حدِ انحلالش در خون) " +
          "می‌تواند بلور بسازد و باعثِ نقرس (درد و التهابِ ناگهانیِ مفاصل، به‌ویژه شستِ پا) یا سنگ کلیه شود. " +
          (u.value < 6.8 ? "عددِ شما زیرِ این حد است. " : "") +
          "شایع‌ترین علت‌ها کم‌شدنِ دفعِ کلیوی، رژیمِ پرپورین (گوشتِ قرمز، احشا، نوشیدنیِ شیرین و الکل)، اضافه‌وزن و بعضی داروهای ادرارآور است. " +
          (kidney ? kidney + " " : "") +
          // P110-ج: ACR 2020 — در هیپراوریسمیِ بی‌علامت داروی کاهندهٔ اسید اوریک شروع نمی‌شود (توصیهٔ مشروط).
          "تا وقتی نقرس یا سنگِ کلیه ندارید، طبقِ راهنمای کالج روماتولوژی آمریکا داروی کاهندهٔ اسید اوریک لازم نیست؛ اصلاحِ رژیم و وزن کمک می‌کند.",
        sources: ["ACR_GOUT_2020"],
        action: "نوبت عادی با پزشک مطرح کنید. اگر مفصلی ناگهان قرمز، داغ و دردناک شد، زودتر مراجعه کنید.",
        suggest: cr ? [] : ["کراتینین"],
        warnings: [],
      };
    },
  },

  // ═══════════ اسید اوریکِ پایین (specs/021، P133، G3) ═══════════
  // بی‌مالک بود و فقط «بعضی از نتایج خارج از محدوده طبیعی هستند» می‌گرفت (N1). «پایین» همان حکمِ refs.js است (جنس‌محور)؛ جنسِ
  //   نامعلوم پیش‌تر به sex_unknown_value می‌رود و graded نمی‌شود (N50). مرزِ «هیپواوریسمی» (< ۲٫۰ mg/dL) از Tietz فصلِ ۲۱ است
  //   (خلاصهٔ NotebookLM، متنِ خام باز نشد) و فقط قابِ متن است، نه آستانهٔ فوریت. شرطِ سنی همان hyperuricemia (بازهٔ کودک نداریم).
  {
    id: "uric_acid_low",
    match: (e) => {
      const u = e.graded.find((g) => g.test === "URIC");
      return !!(u?.abnormal && u.dir === "low") && (e.age == null || e.age >= 16);
    },
    build: (e) => {
      const u = e.graded.find((g) => g.test === "URIC");
      // همان تصمیمِ P113 در hyperuricemia، سمتِ پایین: عددِ داخلِ بازهٔ چاپ‌شدهٔ خودِ آزمایشگاه «پایین‌تر» اعلام نمی‌شود
      //   (کفِ مردِ کیت‌ها ۲٫۵ تا ۳٫۵ فرق می‌کند؛ «۳٫۰ با بازهٔ ۲٫۵–۷٫۰» تناقضِ رو-به-روی بیمار می‌شد).
      const pr = e.printedRanges?.URIC ? parseReference(e.printedRanges.URIC, null) : null;
      const withinPrinted = !!(pr && pr.lo != null && u.value >= pr.lo && (pr.hi == null || u.value <= pr.hi));
      return {
        pattern: "uric_acid_low",
        urgency: "routine",
        key_number: u.value,
        headline: withinPrinted
          ? "اسید اوریک شما داخلِ بازهٔ آزمایشگاه است ولی زیرِ حدِ عمومیِ مرجع"
          : "اسید اوریک شما پایین‌تر از محدودهٔ مرجع است",
        must_say:
          (withinPrinted
            ? `اسید اوریک شما ${u.value} است (حد طبیعی ${u.range}) و داخلِ بازهٔ چاپ‌شدهٔ خودِ آزمایشگاه است، یعنی آزمایشگاه آن را پایین ندانسته؛ فقط از کفِ عمومیِ مرجع کمتر است. `
            : `اسید اوریک شما ${u.value} است (حد طبیعی ${u.range}) و پایین‌تر از آن است. `) +
          "اسید اوریکِ پایین برخلافِ اسید اوریکِ بالا معمولاً مشکلی ایجاد نمی‌کند و اغلب به‌تنهایی معنای بیماری ندارد. " +
          "بعضی داروها، از جمله داروهای کاهندهٔ اسید اوریک، آن را پایین می‌آورند؛ پزشک آن را کنارِ داروهای شما و بقیهٔ برگه می‌سنجد." +
          (u.value < 2.0
            ? " مقدارِ زیرِ ۲ را در منابعِ آزمایشگاهی «هیپواوریسمی» می‌نامند و اگر در تکرار هم پایین ماند، پزشک ممکن است علتش را بررسی کند."
            : ""),
        action: "نوبت عادی؛ فهرستِ داروهایتان را به پزشک بگویید.",
        suggest: [],
        warnings: [],
      };
    },
  },

  // ═══════════ افتراق پانکراتیت (آمیلاز/لیپاز) ═══════════
  // هر دو بالا → پانکراس. فقط آمیلاز بالا → می‌تواند منشأ دیگری داشته باشد.
  {
    id: "pancreas_pattern",
    match: (e) => {
      // آمیلازِ ≥۵۰۰ مالکِ اورژانس دارد (`amylase_emergency`). این الگو آنجا
      // کنار می‌رود، وگرنه «نوبت عادی» کنارِ «فوراً به اورژانس» چاپ می‌شود —
      // کلاسِ N20، توضیحِ کامل روی amylaseEmergencyOwns در patterns_utils.js.
      if (amylaseEmergencyOwns(e)) return false;
      const amy = e.graded.find((g) => g.test === "AMYLASE");
      const lps = e.graded.find((g) => g.test === "LIPASE");
      const amyHigh = amy?.abnormal && amy.dir === "high";
      const lpsHigh = lps?.abnormal && lps.dir === "high";
      return amyHigh || lpsHigh;
    },
    build: (e) => {
      const amy = e.graded.find((g) => g.test === "AMYLASE");
      const lps = e.graded.find((g) => g.test === "LIPASE");
      const amyHigh = amy?.abnormal && amy.dir === "high";
      const lpsHigh = lps?.abnormal && lps.dir === "high";
      // P77-۳ (تصمیمِ بازبین ۲۰۲۶-۱۰-۰۴؛ منبع: CHOP، معیارِ آزمایشگاهیِ ≥ ۳×ULN): لیپازِ ≥ ۳×حدِ بالا ⇒ soon، نه اورژانس.
      const lipaseSoon = !!(lpsHigh && lps.value >= 3 * ADULT_REFS.LIPASE.both[1]);

      const tgTail = tgPancreasTail(e);
      const keep = tgSevereOf(e) ? { keep_under_blocker: true } : {};   // P150

      if (amyHigh && lpsHigh) {
        // هر دو بالا → قوی‌ترین اشاره به پانکراس
        return {
          ...keep,
          pattern: "pancreas_both_high",
          urgency: lipaseSoon ? "soon" : "this_week",
          headline: "دو آنزیم مربوط به لوزالمعده (پانکراس) بالا هستند",
          must_say:
            "آنزیم‌های آمیلاز و لیپاز هر دو بالاتر از حد طبیعی‌اند. این ترکیب بیشتر به " +
            "التهاب لوزالمعده اشاره دارد و باید توسط پزشک بررسی شود." + tgTail,
          action: lipaseSoon
            ? "ظرف ۲۴ تا ۴۸ ساعتِ آینده با پزشک مراجعه کنید. اگر درد شدید شکم (به‌خصوص همراه تهوع و استفراغ) دارید، همان روز به اورژانس بروید."
            : "این هفته با پزشک مطرح کنید. اگر درد شدید شکم (به‌خصوص همراه تهوع و استفراغ) دارید، زودتر مراجعه کنید.",
          suggest: ["سونوگرافی شکم", "بررسی توسط پزشک"],
          warnings: [],
        };
      }

      if (lpsHigh && !amyHigh) {
        // لیپاز بالا (اختصاصی‌تر برای پانکراس)
        return {
          ...keep,
          pattern: "lipase_high",
          urgency: lipaseSoon ? "soon" : "this_week",
          headline: "آنزیم لیپاز شما بالاست",
          must_say:
            "لیپاز آنزیمی است که بیشتر به لوزالمعده مربوط می‌شود. بالا بودن آن باید بررسی شود." +
            (lipaseSoon ? " مقدارِ شما سه برابرِ حدِ بالای طبیعی یا بیشتر است؛ این یکی از معیارهای آزمایشگاهیِ التهابِ حادِ لوزالمعده است و چند روز انتظار منطقی نیست. (میزانِ لیپاز شدتِ بیماری را نشان نمی‌دهد.)" : "") + tgTail,
          action: lipaseSoon
            ? "ظرف ۲۴ تا ۴۸ ساعتِ آینده با پزشک مراجعه کنید. اگر درد شدید شکم (به‌خصوص همراه تهوع و استفراغ) دارید، همان روز به اورژانس بروید."
            : "این هفته با پزشک مطرح کنید.",
          suggest: ["آمیلاز", "سونوگرافی شکم"],
          warnings: [],
        };
      }

      // فقط آمیلاز بالا → می‌تواند منشأ غیرپانکراسی داشته باشد
      // M4 (تصمیمِ کاربر ۲۰۲۶-۱۰-۱۳، P106): آمیلازِ ≥ ۳×حدِ بالا (همان معیارِ آزمایشگاهیِ ≥ ۳×ULN ِ لیپاز، P77-۳) تا زیرِ مالکِ اورژانس
      //   (۵۰۰) «نوبت عادی» بود ⇒ this_week. زیرِ ۳×ULN بی‌تغییر.
      const amy3x = !!(amyHigh && amy.value >= 3 * ADULT_REFS.AMYLASE.both[1]);
      return {
        ...keep,
        pattern: "amylase_isolated",
        urgency: amy3x ? "this_week" : "routine",
        headline: "آنزیم آمیلاز شما بالاست",
        must_say:
          "آمیلاز بالاتر از حد طبیعی است. این آنزیم فقط از لوزالمعده نمی‌آید — " +
          "غدد بزاقی هم آن را می‌سازند (مثلاً در اوریون). " +
          // ۲۰۲۶-۱۰-۰۵: شاخهٔ بی‌لیپاز جملهٔ ناقص می‌ساخت («چون آنزیم لیپاز می‌تواند به روشن شدن منبع کمک کند.»). گارد L5.
          (lps != null ? "چون آنزیم لیپاز شما طبیعی است، احتمال منشأ لوزالمعده کمتر است." : "آزمایشِ آنزیم لیپاز می‌تواند به روشن شدنِ منبع کمک کند.") +
          (amy3x ? ` مقدارِ شما (${amy.value}) سه برابرِ حدِ بالای طبیعی یا بیشتر است، پس بهتر است همین هفته بررسی شود.` : "") + tgTail,
        action: amy3x
          ? "این هفته با پزشک مطرح کنید. اگر درد شدید شکم (به‌خصوص همراه تهوع و استفراغ) دارید، همان روز به اورژانس بروید."
          : "نوبت عادی، مگر علامت خاصی داشته باشید. با پزشک مطرح کنید.",
        suggest: lps != null ? [] : ["لیپاز — برای مشخص شدن منبع"],
        warnings: [],
      };
    },
  },

  // ═══════════ CK-MB بالا (مارکر قلبی — نسخه ساده و محتاط) ═══════════
  // فقط بالای مرجعِ همان برگه را چک می‌کند (بدون محاسبه شاخص نسبی،
  //   چون واحدها متفاوت‌اند و خطر خطا زیاد). پیام محتاط، نه اورژانسِ ترسناک.
  // اگر تروپونین هم بالا باشد، troponin_positive اورژانس می‌دهد و این زیرش می‌رود.
  {
    id: "ckmb_high",
    match: (e) => {
      const mb = e.graded.find((g) => g.test === "CK_MB");
      return mb?.abnormal && mb.dir === "high";
    },
    build: (e) => {
      // اگر CK کل هم خیلی بالاست، احتمال منشأ عضله بیشتر است (نه فقط قلب)
      const ck = e.graded.find((g) => g.test === "CK");
      const ckHigh = ck?.abnormal && ck.dir === "high";
      // P253 (6506dfd5): در شیرخوار زیر ۲ سال (مثلاً ۴۵ روزه)، سطح فیزیولوژیک CK-MB بالاتر از بزرگسالان است
      // و هشدار «درد قفسهٔ سینه» برای شیرخوار معنادار نیست — نشانه‌های خطر شیرخوار جایگزین می‌شود.
      const infant = e.age != null && e.age < 2;
      return {
        pattern: "ckmb_high",
        urgency: "this_week",
        headline: "یکی از آنزیم‌های مرتبط با قلب کمی بالاست",
        must_say:
          "آنزیمی به نام CK-MB بالاتر از حد طبیعی است. این آنزیم بیشتر به عضله‌ی قلب مربوط است، " +
          "ولی بالا بودن آن همیشه به معنی مشکل قلبی نیست و می‌تواند از عضلات بدن هم بیاید" +
          (ckHigh ? " (به‌خصوص چون آنزیم CK کل شما هم بالاست، که بیشتر به عضله اشاره دارد)" : "") +
          (infant ? ". در شیرخواران و نوزادان، مقدار طبیعی CK-MB به‌طور فیزیولوژیک می‌تواند بالاتر از بازهٔ بزرگسالان باشد" : "") +
          ". برای تفسیر درست باید با پزشک بررسی شود." + ckmbTroponinClause(e),
        action: infant
          ? "این هفته با پزشکِ کودکان مطرح کنید. اگر کودک بی‌حال است، خوب شیر نمی‌خورد، تند یا با زحمت نفس می‌کشد یا لب‌هایش کبود می‌شود، فوراً به اورژانس بروید."
          : "این هفته با پزشک مطرح کنید. اگر همین حالا درد قفسه‌ی سینه، تنگی نفس یا تعریق سرد دارید، فوراً به اورژانس بروید.",
        suggest: ["تروپونین — دقیق‌ترین آزمایش برای عضله‌ی قلب", "بررسی توسط پزشک"],
        warnings: [],
      };
    },
  },

  // ═══════════ سیروز / نارسایی مزمن کبد ═══════════
  // الگوی کلاسیک: آلبومین پایین + بیلی‌روبین بالا + پلاکت پایین
  //   (هایپراسپلنیسم) + INR بالا (اختلال ساخت فاکتورهای انعقادی).
  {
    id: "cirrhosis_pattern",
    match: (e) => cirrhosisFires(e),
    // P134-G1 (specs/022، N18/N5): متن هیچ عددی نمی‌گفت و آلبومین (که albumin_low_alone به این قاعده می‌سپارد) به «توضیح نداریم» می‌افتاد.
    //   هر نشانهٔ غیرطبیعیِ این چهار با عدد و بازه نقل می‌شود؛ فوریت دست‌نخورده.
    build: (e) => ({
      pattern: "chronic_liver_disease_pattern",
      urgency: "this_week",
      // P188 (برگهٔ S06، بازبینیِ بالینی): زردیِ انسدادی (cholestaticJaundice: مستقیمِ غالب + الگوی ALP) بی‌پلاکتِ پایین «مشکل مزمن کبد»
      //   و «پلاکت پایین»ی می‌گفت که روی برگه نبود (N4). کارت می‌ماند (فوریت و هشدارها همان)؛ فقط متن هر دو توضیح را می‌گوید.
      ...(cholestaticJaundice(e) && !e.graded.some((g) => g.test === "PLT" && g.abnormal && g.dir === "low")
        ? {
          headline: "چند شاخصِ کبد با هم غیرطبیعی‌اند",
          must_say:
            cirrhosisNumbers(e) +
            "بیشترِ بیلی‌روبینِ این برگه از نوعِ مستقیم است و الگوی آنزیم‌ها به مسیرِ خروجِ صفرا می‌خورد؛ بیلی‌روبینِ بالا و طولانی‌شدنِ زمانِ انعقاد " +
            "می‌توانند از خودِ گیرِ صفرا باشند (بی‌جریانِ صفرا ویتامین K کم جذب می‌شود). همین ترکیب در کاهشِ عملکردِ کبد در طولِ زمان هم دیده می‌شود، " +
            "و پزشک این دو را با سونوگرافی و بررسیِ بیشتر از هم جدا می‌کند. این یک تشخیص قطعی نیست، ولی الگویی است که حتماً باید توسط پزشک بررسی شود.",
        }
        : {
          headline: "چند شاخص با هم به مشکل مزمن کبد اشاره دارند",
          must_say:
            cirrhosisNumbers(e) +
            "ترکیبی از نتایج (پروتئین سازنده کبد پایین، پلاکت پایین، و شاخص‌های دیگر) " +
            "می‌تواند نشانه‌ای از کاهش عملکرد کبد در طول زمان باشد. این یک تشخیص قطعی نیست، " +
            "ولی الگویی است که حتماً باید توسط پزشک بررسی شود.",
        }),
      action: "این هفته با پزشک وقت بگیرید. لیست کامل داروها، مکمل‌ها و سابقه مصرف الکل را همراه ببرید.",
      suggest: ["سونوگرافی کبد", "آنزیم‌های کبدی", "هپاتیت B و C", "فیبرواسکن"],
      warnings: [
        "تا وقتی پزشک بررسی نکرده، از داروهای بدون نسخه (به‌خصوص استامینوفن) و مکمل گیاهی پرهیز کنید.",
      ],
    }),
  },

  {
    id: "liver_synthetic_dysfunction",
    match: (e) => liverSyntheticRows(e) != null,
    build: (e) => {
      const { alb, coag } = liverSyntheticRows(e);
      return {
        pattern: "liver_synthetic_dysfunction",
        urgency: "this_week",
        headline: "آلبومینِ پایین و زمانِ انعقادِ طولانی، کنارِ آنزیم‌های بالای کبد",
        must_say:
          `روی برگهٔ شما ${faName(alb.test)} ${alb.value} (حد طبیعی ${alb.range}) و ${faName(coag.test)} ${coag.value} (حد طبیعی ${coag.range}) است. ` +
          "هر دو را کبد می‌سازد: آلبومین مهم‌ترین پروتئینِ خون است و بیشترِ عواملِ انعقادی هم در کبد ساخته می‌شوند. " +
          "وقتی این دو با هم و کنارِ آنزیم‌های بالای کبد غیرطبیعی باشند، ممکن است توانِ ساختِ کبد کم شده باشد. " +
          "هرکدام علتِ دیگری هم می‌تواند داشته باشد (آلبومین با التهاب یا دفعِ پروتئین از کلیه، زمانِ انعقاد با داروی رقیق‌کنندهٔ خون یا کمبودِ ویتامین K)، پس پزشک آن‌ها را با هم می‌خواند.",
        action: "این هفته با پزشک وقت بگیرید و فهرستِ داروها و مکمل‌هایتان را همراه ببرید.",
        suggest: ["سونوگرافی کبد", "هپاتیت B و C"],
        warnings: [
          // P188 (بازبینیِ بالینی): با بیلی‌روبینِ بالای همین برگه، «اگر زردی دارید… اورژانس» زردیِ مورد انتظار را اورژانس می‌کرد؛ بقیهٔ هشدار می‌ماند.
          (e.graded.some((g) => g.test === "BILI_T" && g.abnormal && g.dir === "high")
            ? "اگر گیجی یا خواب‌آلودگیِ غیرعادی، خونریزی یا تورمِ شکم دارید، همان روز به اورژانس بروید."
            : "اگر زردی، گیجی یا خواب‌آلودگیِ غیرعادی، خونریزی یا تورمِ شکم دارید، همان روز به اورژانس بروید."),
          "تا وقتی پزشک بررسی نکرده، از داروهای بدون نسخه (به‌خصوص استامینوفن) و مکمل گیاهی پرهیز کنید.",
        ],
      };
    },
  },

  // ═══════════ الگوی کبد الکلی ═══════════
  // نسبت De Ritis: AST/ALT ≥ 2 + GGT بالا + گاهی MCV بالا → منشأ الکلی.
  {
    id: "alcoholic_liver_pattern",
    match: (e) => {
      const t = val(e);
      if (t.AST == null || t.ALT == null || t.ALT === 0) return false;
      const ast = e.graded.find((g) => g.test === "AST");
      const alt = e.graded.find((g) => g.test === "ALT");
      // حداقل یکی از آنزیم‌ها باید بالا باشد
      const anyHigh = (ast?.abnormal && ast.dir === "high") ||
                      (alt?.abnormal && alt.dir === "high");
      const deRitis = t.AST / t.ALT >= 2;
      const ggtHigh = (() => {
        const g = e.graded.find((x) => x.test === "GGT");
        return g?.abnormal && g.dir === "high";
      })();
      // نسبت ≥۲ به‌تنهایی گمراه‌کننده است؛ GGT بالا هم لازم است
      return anyHigh && deRitis && ggtHigh;
    },
    build: (e) => {
      const t = val(e);
      const mcvHigh = t.MCV != null && t.MCV > macroMcvCut(e);
      const ratio = t.ALT ? +(t.AST / t.ALT).toFixed(1) : null;
      // P175: برای کودک «الکل» گفته نمی‌شود؛ عددها و زمان‌بندی می‌مانند تا AST/ALT/GGT بی‌توضیح نشوند (N20).
      if (isYoungChild(e)) return {
        pattern: "alcoholic_liver_pattern",
        urgency: "this_week",
        ...(ratio != null ? { key_number: ratio } : {}),
        headline: "الگوی آنزیم‌های کبدی شما نوع خاصی دارد که باید بررسی شود",
        must_say:
          `دو آنزیم کبدی شما AST برابر ${t.AST} و ALT برابر ${t.ALT} است؛ نسبت AST به ALT حدود ${ratio} است و GGT هم بالاست. ` +
          "این الگو علت‌های گوناگونی دارد و پزشک آن را کنارِ معاینه و بقیهٔ آزمایش‌ها بررسی می‌کند.",
        action: liverMarked(e)
          ? "این نتیجه را به پزشک نشان دهید؛ زمانِ مراجعه را یافتهٔ «شاخص‌های کبدِ بسیار بالا» تعیین می‌کند."
          : "این هفته با پزشک وقت بگیرید.",
        suggest: ["GGT", "سونوگرافی کبد", "آنزیم‌های کبدی تکراری"],
        warnings: [],
      };
      return {
        pattern: "alcoholic_liver_pattern",
        urgency: "this_week",
        ...(ratio != null ? { key_number: ratio } : {}),
        headline: "الگوی آنزیم‌های کبدی شما نوع خاصی دارد که باید بررسی شود",
        must_say:
          `دو آنزیم کبدی شما AST برابر ${t.AST} و ALT برابر ${t.ALT} است؛ ` +
          `نسبت AST به ALT حدود ${ratio} می‌شود و همراه با بالا بودن GGT الگویی می‌سازد که ` +
          "وقتی این نسبت بالای ۲ باشد، بیشتر به آسیب کبدیِ ناشی از الکل می‌خورد (هرچند بعضی علل دیگر هم ممکن است). " +
          "نکته: در آسیب کبدیِ الکلی این آنزیم‌ها معمولاً زیر ۳۰۰ می‌مانند؛ اگر خیلی بالاتر (چند هزار) بودند، علت‌های دیگری مثل هپاتیت حاد ویروسی یا مسمومیت مطرح‌تر است." +
          (mcvHigh ? " بزرگ بودن گلبول‌های قرمز (MCV بالا) هم گاهی همراه این الگو دیده می‌شود." : ""),
        // 🔴 N20 (لایهٔ ۲، گروه ۶): AST 500 + GGT بالا ⇒ liver_pattern «ظرفِ ۲۴ تا ۴۸ ساعت» و این یافته «این هفته». وقتی آنزیم‌ها ≈۱۰× سقف‌اند
        //    زمان‌بندی با liver_pattern است؛ این یافته فقط توصیهٔ صادقانه دربارهٔ الکل را نگه می‌دارد.
        action: liverMarked(e)
          ? "درباره مصرف الکل با پزشک صادقانه صحبت کنید — این به تشخیص درست کمک می‌کند؛ زمانِ مراجعه را یافتهٔ «شاخص‌های کبدِ بسیار بالا» تعیین می‌کند."
          : "این هفته با پزشک وقت بگیرید و درباره مصرف الکل صادقانه صحبت کنید — این به تشخیص درست کمک می‌کند.",
        suggest: ["GGT", "سونوگرافی کبد", "آنزیم‌های کبدی تکراری"],
        warnings: [
          "اگر الکل مصرف می‌کنید، قطع ناگهانی در برخی افراد خطرناک است — با پزشک درباره روش ایمن مشورت کنید.",
        ],
      };
    },
  }];

/**
 * آیا LDL «در محدودهٔ مرجعِ عمومی طبیعی، ولی بالاتر از هدفِ دیابت» است؟
 *
 * 🔴 شکافِ اندازه‌گیری‌شده روی یک برگهٔ واقعی: FBS=۲۰۹ با LDL=۱۱۴. بازهٔ LDL
 *    در refs.js تا ۱۳۰ است، پس LDL غیرطبیعی نمی‌شد، lipid_profile فعال
 *    نمی‌شد، و بیمار دربارهٔ چربی خونش هیچ نمی‌خواند — در حالی که قندش در
 *    محدودهٔ دیابت بود و همان عدد برای او بالاتر از هدف است.
 *    «طبیعیِ عمومی» و «در هدف» دو چیزند و برگه فقط اولی را می‌داند.
 *
 * منبع: ADA Standards of Care 2025، بخشِ ۱۰ (ADA_SOC_CVD). هدفِ زیر ۱۰۰
 *    برای دیابت بدونِ بیماریِ قلبی‌عروقیِ شناخته‌شده، و زیر ۷۰ در پرخطر.
 *    این موتور سابقهٔ قلبی نمی‌بیند، پس فقط عددِ محافظه‌کارانه‌ترِ ۱۰۰ را
 *    به کار می‌برد و وجودِ هدفِ سخت‌گیرانه‌ترِ ۷۰ را به پزشک واگذار می‌کند.
 *
 * ⚠️ شرطِ قند عمداً *همان* چهار معیارِ ADA در قاعدهٔ glycemia است، نه یک
 *    آستانهٔ تازه. اگر روزی آن‌ها عوض شوند، این هم با آن‌ها عوض می‌شود؛
 *    آستانهٔ دوم یعنی دو قاعده دربارهٔ یک بیمار دو حرفِ متفاوت — کلاسِ N20.
 * ⚠️ و «قندش در محدودهٔ دیابت است» ≠ «دیابت دارد». متن هم همین را می‌گوید:
 *    تشخیصِ تأییدنشده را قطعی جا نمی‌زند.
 */
// P208 (برگهٔ S22): کنارِ TSHِ بالا توصیهٔ اول «احیاناً استاتین» بود، در حالی که کارتِ پیوند «اول تیروئید» می‌گفت. شرط = همان matchِ
//   hypothyroid_dyslipidemia_link. بیرون: LDL ≥ ۱۹۰ و دیابت (گزارش‌شده یا روی برگه) — تصمیمِ داروی چربیِ آن‌ها عقب نمی‌افتد.
function thyroidFirst(e, cholHigh, ldlHigh, ldlVeryHigh) {
  const tsh = e.graded.find((g) => g.test === "TSH");
  const t = val(e);
  const diabetic = e.conditions?.includes("dm2") || t.GLU_F >= 126 || t.HBA1C >= 6.5 || t.GLU_2H >= 200 || t.GLU_RANDOM >= 200;
  const hormoneHigh = e.graded.some((g) => (g.test === "FT4" || g.test === "FT3") && g.abnormal && g.dir === "high");
  return Boolean(tsh?.abnormal && tsh.dir === "high") && !hormoneHigh && (cholHigh || ldlHigh) && !ldlVeryHigh && !diabetic;
}

const CHD_LDL_TARGET = 70;

// P229-R (N20، یک برچسب برای یک عدد): وقتی هدفِ بیمارِ قلبی (۷۰) برقرار است، صاحبِ هدفِ LDL همان است و بازوی هدفِ دیابت (۱۰۰)
//   کنار می‌رود — هدفِ سخت‌گیرانه‌تر برنده است (فرضِ این تغییر؛ بازبین تأیید کند). LDLِ محاسبه‌ایِ نامعتبر (TG > ۴۰۰) هدف نمی‌گیرد.
function chdOwnsLdl(e) {
  if (!e.conditions?.includes("chd") || e.pregnant || (e.age != null && e.age < 18)) return false;
  const ldl = e.graded.find((g) => g.test === "LDL");
  const tg = val(e).TG;
  return ldl?.value != null && !(tg != null && tg > 400 && !e.ldlDirect);
}

function ldlAboveDmTarget(e) {
  if (chdOwnsLdl(e)) return false;
  const t = val(e);
  const ldl = e.graded.find((g) => g.test === "LDL");
  if (!ldl || ldl.value == null || ldl.value < 100) return false;
  // اگر خودش بالای بازهٔ مرجع است، شاخهٔ عادیِ قاعده صاحبش است، نه این.
  if (ldl.abnormal && ldl.dir === "high") return false;
  const sheetDm = (t.GLU_F != null && t.GLU_F >= 126) ||
         (t.HBA1C != null && t.HBA1C >= 6.5) ||
         (t.GLU_2H != null && t.GLU_2H >= 200) ||
         (t.GLU_RANDOM != null && t.GLU_RANDOM >= 200);
  if (sheetDm) return "sheet";
  // specs/011 (P66): دیابتی که خودِ بیمار گزارش کرده ماشهٔ دومِ *همین* هدف است — همان عدد، همان منبع.
  //   «sheet» اولویت دارد چون متنش به عددِ روی برگه استناد می‌کند؛ «reported» هرگز نمی‌گوید «قند شما در محدودهٔ دیابت است».
  if (e.conditions?.includes("dm2")) return "reported";
  return false;
}

// ═══ merged from patterns_biochem_new.js (2026-09-29): appended verbatim, nothing edited or deduplicated. ═══
// No rule id existed in both files. Array order in patterns.js is unchanged: RULES_BIOCHEM then its _NEW array.

// ═══════════ کمک‌کننده‌های شکِ هایپرکلسترولمی فامیلی (FH) ═══════════
// Henry فصل ۱۸: «به FH باید شک کرد وقتی بزرگسال (≥۲۰ سال) LDL-C ≥ ۱۹۰ mg/dL یا
//   non-HDL-C ≥ ۲۲۰ mg/dL داشته باشد. در کودکان، نوجوانان و جوانانِ زیرِ ۲۰ سال،
//   LDL-C ≥ ۱۶۰ mg/dL یا non-HDL-C ≥ ۱۹۰ mg/dL نشانهٔ FH است.»
//
// ⚠️ سن نامشخص = بزرگسال. اکثریتِ برگه‌ها سن دارند و وقتی ندارند، فرضِ اطفال
//    یعنی چسباندنِ متنِ کودک به یک بزرگسال. عمداً یک‌طرفه است: قاعدهٔ اطفال
//    هرگز بدونِ سنِ صریح فعال نمی‌شود. اثرِ عملی‌اش را M81b قفل کرده است.
const isAdultForFh = (age) => age == null || age >= 20;
const isYouthForFh = (age) => age != null && age < 20;

/** دو سیگنالِ FH: LDL و non-HDL. هرکدام ممکن است روی برگه نباشد. */
const fhLdl = (e) => val(e).LDL;
const fhNonHdl = (e) => e.indices?.non_hdl ?? null;

// ═══════════ کمک‌کننده‌های قندِ بسیار بالا ═══════════
// 🔴 باگ واقعی (رفع‌شده، ۲۰ مرداد ۱۴۰۵): قاعدهٔ قبلیِ این بخش
//    (`dka_hhs_emergency`) شرطش فقط `glu >= 250` بود و فوریتش ثابت
//    `emergency`. یعنی دیابتیِ کنترل‌نشده‌ای با قندِ ۲۶۰ — شایع‌ترین حالتِ
//    ممکن روی یک برگهٔ قند — «فوراً به اورژانس مراجعه کنید» می‌خواند.
//    همان کلاسِ تروپونین در N3: خطا به سمتِ اورژانسِ کاذب، روی حالتِ شایع.
//
// سه چیزِ جدا هم‌زمان غلط بود:
//   ۱) هیچ گیتی برای کتون/بی‌کربنات نداشت، پس روی برگهٔ واقعیِ DKA کنارِ
//      `dka_pattern` می‌نشست و بیمار دو یافتهٔ اورژانسیِ تقریباً یکسان
//      می‌خواند. هیچ dedup ای بینِ دو یافتهٔ هم‌فوریت وجود ندارد —
//      `blocks_others` فقط فوریتِ *پایین‌تر* را می‌پوشاند (کلاسِ N20).
//   ۲) روی قندِ ≥۶۰۰ هم فعال می‌شد و کنارِ `hhs_pattern` می‌نشست، که خودش
//      از قبل با احتیاط نوشته شده و واگذاری‌اش به DKA را هم انجام می‌دهد.
//   ۳) دربارهٔ کتون سکوت می‌کرد، در حالی که تنها سؤالِ تعیین‌کننده همان است.
//
// ⚠️ چرا اصلاً حذف نشد: بدونِ این قاعده، قندِ ۴۸۰ای که کتون/بی‌کربنات کنارش
//    ثبت نشده — یعنی اکثرِ برگه‌های آزمایشگاهی — فقط `glycemia` را می‌گیرد
//    که فوریتش `routine` است. «نوبتِ عادی» جوابِ قندِ ۴۸۰ نیست. حذفِ قاعده
//    یک اورژانسِ کاذب را با یک سکوت عوض می‌کرد (N19).


/** بالاترین قندِ ثبت‌شده روی برگه (ناشتا/تصادفی/دوساعته)، به‌عنوان رکوردِ graded. */
function topGlucose(e) {
  const cand = ["GLU_F", "GLU_RANDOM", "GLU_2H"]
    .map((k) => e.graded.find((g) => g.test === k))
    .filter((g) => g?.value != null);
  if (!cand.length) return null;
  return cand.reduce((a, b) => (b.value > a.value ? b : a));
}

/**
 * وضعیتِ کتون: "positive" | "negative" | "absent".
 * ⚠️ سه‌حالته، نه دوحالته: «اندازه‌گیری‌نشده» با «منفی» یکی نیست. همان چیزی
 *    که N4 دربارهٔ کراتینین می‌گوید — تستِ نبوده، تستِ طبیعی نیست.
 */
// P173: از ketoneReading (patterns_utils.js). ⚠️ نام‌ها برعکس‌اند: آنجا «absent» = سنجیده و منفی، «none» = ردیفی نیست.
//   positive | mild (BHB ۰٫۶ تا زیرِ KETONE_PRESENT_MMOL) | unreadable (بی‌واحد/نامعلوم) | negative | absent (روی برگه نیست)
const KETONE_STATE = { present: "positive", mild: "mild", unreadable: "unreadable", absent: "negative", none: "absent" };
function ketoneState(e) {
  return KETONE_STATE[ketoneReading(e).state];
}

/** وضعیتِ بی‌کربنات: "low" | "high" | "normal" | "absent" — به همان دلیلِ بالا چندحالته.
 *  P107 (L16): «high» جدا شد؛ پیش‌تر ۳۷٫۷ «طبیعی» خوانده می‌شد کنارِ یافتهٔ آلکالوز (N4/N12: !low ≠ normal). */
function hco3State(e) {
  const g = e.graded.find((x) => x.test === "HCO3");
  if (!g || g.value == null) return "absent";
  if (g.abnormal && g.dir === "low") return "low";
  if (g.abnormal && g.dir === "high") return "high";
  return "normal";
}
// P104: معیارِ اسیدوزِ DKA در اجماعِ ADA/EASD/JBDS/AACE/DTS 2024 (Umpierrez و همکاران، Diabetes Care 2024) — بی‌کربنات < ۱۸ mmol/L.
//   یک‌جا تعریف می‌شود و dka_pattern، dkaOwns و severe_hyperglycemia_uncertain_ketosis همین را می‌خوانند (M91e).
const DKA_HCO3_BELOW = 18;
function dkaAcidosis(e) {
  const g = e.graded.find((x) => x.test === "HCO3");
  return g?.value != null && g.value < DKA_HCO3_BELOW;
}

/**
 * آیا `dka_pattern` (در patterns_biochem.js) این برگه را برمی‌دارد؟
 *
 * ⚠️ این *آینهٔ* شرطِ آن قاعده است. اگر آن‌جا عوض شود و اینجا نه، برگه‌ای
 *    بینِ دو قاعده می‌افتد و هیچ‌کدام فعال نمی‌شوند — سکوت روی کتواسیدوز،
 *    که بدترین جهتِ شکستِ این برنامه است. N16 می‌گوید «جایگزین وجود دارد»
 *    یک ادعاست تا وقتی اندازه گرفته نشود؛ `M91d` همین را اندازه می‌گیرد.
 *
 * ⚠️ و دقت کنید که آن قاعده فقط GLU_F و GLU_RANDOM را می‌خواند، نه GLU_2H.
 *    پس قندِ دوساعتهٔ ۳۰۰ با کتونِ مثبت را *برنمی‌دارد*. به همین دلیل شرطِ
 *    واگذاری «آن قاعده واقعاً فعال می‌شود» است، نه «عدد از فلان حد گذشت».
 */
function dkaOwns(e) {
  const t = val(e);
  const gluHigh =
    (t.GLU_F != null && t.GLU_F >= 250) || (t.GLU_RANDOM != null && t.GLU_RANDOM >= 250);
  const hco3Low = hco3State(e) === "low";
  const ketone = ketoneState(e) === "positive";
  return (gluHigh && (ketone || dkaAcidosis(e))) || (hco3Low && ketone);   // همان شرطِ dka_pattern (P104)
}

/** آیا `hhs_pattern` این برگه را برمی‌دارد؟ (قندِ ≥۶۰۰ *و* بدونِ شواهدِ کتواسیدوز) */
function hhsOwns(e) {
  const g = topGlucose(e);
  if (!g || g.value < 600) return false;
  return !(hco3State(e) === "low" || ketoneState(e) === "positive");
}

/** آیا `severe_hyperglycemia_uncertain_ketosis` این برگه را برمی‌دارد؟ (یک تعریف، دو خواننده — M91e) */
function severeGlucoseOwns(e) {
  const g = topGlucose(e);
  return !!g && g.value >= 250 && !dkaOwns(e) && !hhsOwns(e);
}
/** یکی از سه مالکِ قندِ بسیار بالا/کتواسیدوز فعال است ⇒ زمان‌بندیِ مراجعه با اوست، نه با یافتهٔ دیابت. */
// ═══ P93: وضعیتِ دیابتِ بارداری (IADPSG 2010، Table 1؛ دیابتِ آشکار: ناشتا ≥ ۱۲۶ یا HbA1c ≥ ۶٫۵) ═══
const GDM = Object.freeze({ F: 92, H1: 180, H2: 153 });
// P93-ب (۲۰۲۶-۱۰-۰۶): راهنمای انجمنِ غددِ ایران ۲۰۲۱ (Valizadeh و همکاران، IJEM 19(1):e107906؛ متن باز شد):
//   توصیهٔ ۸–۹: ابتدای بارداری ناشتای ۱۰۰ تا ۱۲۵ = دیابتِ بارداری، < ۱۰۰ طبیعی (نه ۹۲)؛ توصیهٔ ۱۵: دومرحله‌ای روشِ ترجیحی؛
//   توصیهٔ ۱۶–۱۸: چالشِ ۵۰ گرمی ≤ ۱۴۰ طبیعی، ۱۴۰–۱۹۹ ⇒ آزمونِ ۱۰۰ گرمی، > ۲۰۰ دیابتِ بارداری (مرزِ ۱۴۰ در متن دوپهلوست ⇒ ≥ ۱۴۰ مثبت،
//   جهتِ امن)؛ توصیهٔ ۱۹ + جدولِ ۵: ۱۰۰ گرمی Carpenter-Coustan ۹۵/۱۸۰/۱۵۵/۱۴۰، دست‌کم دو عدد (ACOG یک عدد را هم می‌پذیرد ⇒ شرطی)؛
//   توصیهٔ ۱۱: HbA1c برای تشخیصِ دیابتِ بارداری نه؛ توصیهٔ ۲۱: ۷۵ گرمی همان IADPSG.
const GDM_FAST_EARLY = 100;
// P93-ج: پروتکلِ کشوری (IR_MOH_GDM) — ناشتای ویزیتِ اول ≤ ۹۲ طبیعی، ۹۳–۱۲۵ «پره‌دیابتیک».
const MOH_EARLY_PRE = 93;
const CC = Object.freeze({ F: 95, H1: 180, H2: 155, H3: 140 });
const GCT = Object.freeze({ POS: 140, DM: 200 });
// ═══ P143 (specs/025، Tietz فصل‌های ۲۲/۳۳ — فقط شکاف‌ها؛ منبع در این جلسه باز نشد، همه در انتظارِ بازبینی) ═══
// D1: هدفِ رایجِ درمانِ HbA1c برای دیابتیِ گزارش‌شده، جدا از بازهٔ مرجع (N22). ≥ ۷ «بالاتر از هدف».
const A1C_TARGET = 7;
// D5: HbA1c خارج از ۴–۱۵٪ نادر است؛ واریانتِ هموگلوبین یا عمرِ کوتاهِ گلبول (مرزها اکید).
const A1C_VARIANT_ABOVE = 15;
const A1C_VARIANT_SENTENCE = "HbA1c بالای ۱۵٪ کم دیده می‌شود؛ پزشک ممکن است بخواهد با قندِ خون یا روشِ دیگری مطمئن شود که هموگلوبینِ متفاوت یا خطای روش در کار نیست.";
/** دیابتِ گزارش‌شده و بیرونِ بارداری (در بارداری gestational_diabetes_range مالک است). */
function knownDiabetic(e) {
  return !!e.conditions?.includes("dm2") && !e.pregnant;
}
/** D1/D2: جملهٔ «کنترل، نه تشخیص». withEag ⇒ «HbA1c شما … است» پیش‌تر گفته شده و تکرار نمی‌شود. */
function knownDiabeticClause(t, withEag) {
  const parts = [];
  if (t.HBA1C != null) {
    const lead = withEag ? "" : `HbA1c شما ${t.HBA1C}٪ است. `;
    parts.push(lead + (t.HBA1C >= A1C_TARGET
      ? "برای کسی که دیابتش از قبل تشخیص داده شده، این عدد بالاتر از هدفِ رایجِ درمان (کمتر از ۷٪) است؛ یعنی قند در چند ماهِ گذشته کمتر از حدِ مطلوب کنترل شده. هدفِ دقیقِ هر نفر و تغییرِ درمان را پزشکِ خودش تعیین می‌کند."
      : "برای کسی که دیابتش از قبل تشخیص داده شده، این عدد در محدودهٔ هدفِ رایجِ درمان (کمتر از ۷٪) است. هدفِ دقیقِ هر نفر را پزشکِ خودش تعیین می‌کند."));
  }
  const gl = [["GLU_F", "قندِ ناشتای شما"], ["GLU_2H", "قندِ دو ساعتهٔ شما"], ["GLU_RANDOM", "قندِ تصادفیِ شما"]]
    .filter(([k]) => t[k] != null && t[k] >= (k === "GLU_F" ? 100 : 140))
    .map(([k, fa]) => `${fa} ${t[k]} است.`);
  const [num, shows, them] = gl.length > 1 ? ["این عددها برای تشخیص نیستند", "نشان می‌دهند", "آن‌ها"] : ["این عدد برای تشخیص نیست", "نشان می‌دهد", "آن"];
  if (gl.length) parts.push(`${gl.join(" ")} چون دیابتِ شما از قبل تشخیص داده شده، ${num}؛ ${shows} قندتان الان چقدر کنترل است. پزشک ${them} را با هدفی که برای شما گذاشته مقایسه می‌کند.`);
  return parts.join(" ");
}
/** D6 (N21): جهتِ تردیدِ HbA1c وقتی خودِ برگه نشان می‌دهد؛ هر دو یا هیچ ⇒ دوسویه (متنِ پیشین). */
function a1cDoubtClause(e, t) {
  const ida = t.MCV != null && t.MCV < 80 && ferritinBelowIdCut(e);
  const retic = e.graded.find((g) => g.test === "RETIC");
  const hemo = !!(retic?.abnormal && retic.dir === "high");
  if (ida && !hemo) return "و چون همین برگه کمبودِ آهن را نشان می‌دهد، HbA1c ممکن است بیشتر از واقع باشد";
  if (hemo && !ida) return "و چون رتیکولوسیت (گلبولِ قرمزِ جوان) بالاست، HbA1c ممکن است کمتر از واقع باشد";
  return "HbA1c ممکن است بیشتر یا کمتر از واقع باشد";
}

function gdmState(e) {
  if (e?.pregnant !== true) return null;
  const g = (k) => e.graded?.find((x) => x.test === k)?.value ?? null;
  const names = e.glucoseNames ?? {};
  const f = g("GLU_F"), h2 = g("GLU_2H"), a1c = g("HBA1C"), rnd = g("GLU_RANDOM");
  // ۱/۳ساعته و چالشِ ۵۰ گرمی: فقط mg/dLِ معلوم (mmol/L تبدیل‌شده) سنجیده می‌شود؛ بی‌واحد ⇒ نام برده می‌شود، سنجیده نه (N3/P48).
  const u = (k) => e.ungraded?.[k]?.mgdl ?? null;
  const h1 = u("GLU_1H"), h3 = u("GLU_3H"), gct = u("GLU_GCT");
  const unjudged = ["GLU_1H", "GLU_3H", "GLU_GCT"].filter((k) => e.ungraded?.[k] && e.ungraded[k].mgdl == null);
  const fastNamed = f != null && /fast|fbs|fpg|gtt|ناشتا|0h/.test(String(names.GLU_F ?? "").toLowerCase().replace(/\s+/g, ""));
  const ogtt = (n) => /gtt|tolerance|تحمل/.test(String(n ?? "").toLowerCase());
  const h2Ogtt = h2 != null && ogtt(names.GLU_2H);
  const isOgttSheet = h1 != null || h2Ogtt || ogtt(names.GLU_F) || e.ungraded?.GLU_1H != null;
  // P93-ج (تصمیمِ کاربر): عددِ بی‌واحد ⇒ this_week فقط اگر *هر* خوانشِ ممکن (mg/dL و mmol/L×۱۸، کفِ SURVIVAL_LIMITS) به معیار برسد؛
  //   وگرنه routine + «واحد را با آزمایشگاه تأیید کنید» (همان قاعدهٔ «هر دو خوانش» در unit_unknown_values، N3).
  const UNJ_CUT = { GLU_1H: GDM.H1, GLU_3H: CC.H3, GLU_GCT: GCT.POS };
  const [lo, hi] = SURVIVAL_LIMITS.GLU_2H;
  const unjReads = Object.fromEntries(unjudged.map((k) => {
    const v = Number(e.ungraded[k].value);
    const reads = [{ unit: "mg/dL", mgdl: v }, { unit: "mmol/L", mgdl: Math.round(v * 18.0182) }]
      .filter((r) => Number.isFinite(r.mgdl) && r.mgdl >= lo && r.mgdl <= hi);
    return [k, { cut: UNJ_CUT[k], reads, allMet: reads.length > 0 && reads.every((r) => r.mgdl >= UNJ_CUT[k]) }];
  }));
  const partialHigh = unjudged.some((k) => unjReads[k].allMet);
  const partialNone = unjudged.length > 0 && unjudged.every((k) => unjReads[k].reads.length > 0 && unjReads[k].reads.every((r) => r.mgdl < UNJ_CUT[k]));
  const base = { f, h1, h2, h3, gct, a1c, rnd, fastNamed, h2Ogtt, isOgttSheet, unjudged, unjReads, partialHigh, partialNone };
  const overt = (fastNamed && f >= 126) || (a1c != null && a1c >= 6.5);
  if (overt) return { ...base, kind: "overt", test: "75" };

  // ── آزمونِ ۱۰۰ گرمی (ردیفِ ۳ساعته) ──
  const has100 = h3 != null || e.ungraded?.GLU_3H != null;
  if (has100) {
    const cc = [fastNamed && f >= CC.F, h1 != null && h1 >= CC.H1, h2 != null && h2 >= CC.H2, h3 != null && h3 >= CC.H3].filter(Boolean).length;
    const amb = f != null && !fastNamed && f >= CC.F;
    const kind = cc >= 2 ? "definite" : cc + (amb ? 1 : 0) >= 1 ? "conditional" : unjudged.length ? "partial" : "negative";
    return { ...base, kind, test: "100", cc, amb };
  }
  // ردیفِ ۳ساعته‌ای که نامش شناخته نشد ⇒ آزمونِ ۱۰۰ گرمی بی‌حکم (همان رفتارِ P93).
  if (e.ogtt100g) return { ...base, kind: "other_test", test: "100" };

  // ── آزمونِ ۷۵ گرمی / ناشتای ابتدای بارداری ──
  // P93-ج (تصمیمِ کاربر «هر دو، شرطی»): ناشتای بی‌نشانِ OGTT تا ۱۲۵ قطعی نیست — پروتکلِ کشوری ۹۳–۱۲۵ را «پره‌دیابتیک» می‌داند،
  //   انجمنِ غدد ≥ ۱۰۰ را دیابتِ بارداری؛ متن هر دو را می‌گوید. فوریت همان this_week.
  const fastDefinite = fastNamed && f >= GDM.F && isOgttSheet;
  const fastEarly = fastNamed && !isOgttSheet && f >= GDM.F;
  const defBy75 = (h1 != null && h1 >= GDM.H1) || (h2Ogtt && h2 >= GDM.H2) || (fastDefinite && isOgttSheet);
  const definite = defBy75 || fastDefinite;
  const conditional = fastEarly || (f != null && !fastNamed && f >= GDM.F) || (h2 != null && !h2Ogtt && h2 >= GDM.H2);
  const judged75 = f != null || h1 != null || h2 != null;

  // ── چالشِ ۵۰ گرمی ──
  if (gct != null) {
    const kind = gct >= GCT.DM ? "definite" : definite ? "definite" : gct >= GCT.POS ? "gct_positive" : conditional ? "conditional" : unjudged.length ? "partial" : "negative";
    const test = gct >= GCT.DM ? "gct" : definite ? "75" : gct >= GCT.POS ? "gct" : conditional ? "75" : "gct";
    return { ...base, kind, test, fastEarly };
  }
  if (definite) return { ...base, kind: "definite", test: "75" };   // P93-ج: ناشتای بی‌نشانِ OGTT دیگر «قطعی» نیست
  if (conditional) return { ...base, kind: "conditional", test: "75", fastEarly };
  // عددِ بی‌واحدِ آزمون (مثلاً «GTT 1h 10.5» = ۱۸۹ اگر mmol/L) ⇒ «منفی» نمی‌گوییم (N4)؛ همان فوریتِ شرطی.
  if (unjudged.length) return { ...base, kind: "partial", test: "75" };
  if (isOgttSheet && judged75) return { ...base, kind: "negative", test: "75" };
  // P93-ب: عددی که در بارداری معیارِ تشخیص نیست ولی بیرونِ بارداری «پیش‌دیابت» می‌گرفت (۲ساعتهٔ بعد از غذا ۱۴۰–۱۵۲، HbA1c ۵٫۷–۶٫۴).
  //   قندِ تصادفیِ ≥ ۲۰۰ مالکِ خودش (glycemia) را نگه می‌دارد.
  const ppMid = h2 != null && !h2Ogtt && h2 >= 140 && h2 < GDM.H2;
  const a1cMid = a1c != null && a1c >= 5.7;
  if ((ppMid || a1cMid) && !(rnd != null && rnd >= 200)) return { ...base, kind: "not_diagnostic", test: "none", ppMid, a1cMid };
  return null;
}

function glucoseOwnerFires(e) { return dkaOwns(e) || hhsOwns(e) || severeGlucoseOwns(e); }

/**
 * فوریتِ قاعدهٔ severe_hyperglycemia_uncertain_ketosis — یک تعریف، دو خواننده (خودِ قاعده و glycemia). تا پیش از این glycemia
 * فقط *متنِ* action را به آن واگذار می‌کرد و فیلدِ urgencyاش «این هفته» می‌ماند؛ نمای تخصصی برچسبِ هر یافته را جدا می‌نویسد و
 * یک برگه هم «۲۴ تا ۴۸ ساعت» می‌گرفت هم «این هفته» (گزارشِ کاربر ۲۰۲۶-۱۰-۱۳، N20).
 */
function glucoseOwnerUrgency(e) {
  if (dkaOwns(e) || hhsOwns(e)) return "emergency";   // هر دو emergency اند
  return severeGlucoseOwns(e) ? severeGlucoseUrgency(e) : null;
}
function severeGlucoseUrgency(e) {
  const g = topGlucose(e);
  const ket = ketoneState(e);
  const ketoacidosisHint = ket === "positive" || dkaAcidosis(e);
  return ketoacidosisHint || g.value > 500 ? "emergency" : "soon";
}

export const RULES_BIOCHEM_NEW = [
  // ── دیابت و قند ──
  // N20/N16 (لایهٔ ۲): `diabetes_a1c_diagnostic` حذف شد. هر پنلِ HbA1c ≥ ۶٫۵ را `glycemia` هم می‌گیرد (dmHits)، پس دو یافته دربارهٔ یک عدد با دو
  //   زمان‌بندیِ رقیب بیرون می‌آمد: diabetes_range «این هفته» + این قاعده «با پزشک … برای شروعِ درمان» (routine). محتوای یکتایش (پیشنهادِ
  //   پنل چربی/آلبومینِ ادرار، جملهٔ «۶٫۵ نشان‌دهندهٔ دیابت») در diabetes_range هست. بی‌واسطه‌ترین اثر: HbA1c 8 با Hb 9 دیگر «پیش‌دیابت» نمی‌گیرد.
  {
    id: "severe_hyperglycemia_uncertain_ketosis",
    match: (e) => {
      // واگذاری به قاعده‌های اختصاصی‌تر — پیامِ آن‌ها دقیق‌تر است و دو یافتهٔ
      // هم‌فوریت دربارهٔ یک عدد، گزارش را متناقض می‌کند نه کامل‌تر (N20).
      return severeGlucoseOwns(e);
    },
    build: (e) => {
      const g = topGlucose(e);
      const ket = ketoneState(e);
      const kr = ketoneReading(e);   // P173: نوعِ نمونه و عددِ روی برگه برای جملهٔ کتون
      const bic = hco3State(e);

      // شواهدِ کتواسیدوز که با این حال `dka_pattern` برشان نداشته — عملاً یعنی
      // قند فقط دوساعته ثبت شده. اینجا نباید در سکوت بیفتد.
      // P104: بی‌کربناتِ کمی پایین (۱۸ تا حدِ پایینِ بازه) بی کتون شاهدِ کتواسیدوز نیست؛ فقط < ۱۸ (ADA 2024).
      const ketoacidosisHint = ket === "positive" || dkaAcidosis(e);

      // ⚠️ فوریت از عددی که اینجا ساخته شده باشد نمی‌آید. نقاطِ برشِ همین
      //    آنالیت در ctcae.js (`GLU_HIGH`) است: گریدِ ۳ = ۲۵۰ تا ۵۰۰،
      //    گریدِ ۴ = بالای ۵۰۰. پس «بالای ۵۰۰ → اورژانس» بازخوانیِ جدولِ
      //    موجود است، نه آستانهٔ تازه. (P42 در MEDICAL_RULES.md)
      const urgency = severeGlucoseUrgency(e);   // بازبینیِ متخصص ۲۰۲۶-۰۹-۳۰: ۲۵۰–۵۰۰ بی‌علامت ⇒ ارزیابی ۲۴–۴۸ ساعته

      // ⚠️ عمداً `blocks_others` ندارد: `glycemia` باید کنارش بماند. آن یافته
      //    چیزِ دیگری می‌گوید («این عدد در محدودهٔ دیابت است و تشخیص تکرار
      //    می‌خواهد») و پوشاندنش یعنی بیمار خبرِ اصلی را از دست بدهد.

      // ═══ سه‌حالته بودنِ کتون و بی‌کربنات، صریح ═══
      // N21: وقتی یافته‌ای علت می‌شمارد، هر علتی که *همین برگه* دربارهٔ آن
      // حرفی دارد باید سه شاخه داشته باشد — تأییدکننده / ردکننده / اندازه‌گیری‌نشده.
      let evidence;
      if (ket === "positive" && bic === "low") {
        evidence =
          "کتونِ ادرارِ شما مثبت و بی‌کربناتِ خونتان پایین است. این دو کنارِ این قند، تصویرِ کتواسیدوزِ دیابتی را مطرح می‌کنند و همین حالا باید بررسی شود.";
      } else if (ket === "positive" && kr.source === "urine") {
        evidence =
          "کتونِ ادرارِ شما مثبت است. کتونِ مثبت کنارِ قندِ بالا یعنی بدن به‌جای قند، چربی می‌سوزاند و اسیدِ حاصل در خون جمع می‌شود — همان کتواسیدوزِ دیابتی.";
      } else if (ket === "positive") {
        // P173: کتونِ خون (یا ردیفِ بی‌نامِ نمونه) «ادرار» خوانده نمی‌شود (N5)؛ عددِ برگه نقل می‌شود (N52).
        evidence =
          ketoneSentenceFa(kr) + " کتون کنارِ قندِ بالا یعنی بدن به‌جای قند، چربی می‌سوزاند و اسیدِ حاصل در خون جمع می‌شود — همان کتواسیدوزِ دیابتی.";
      } else if (bic === "low" && !dkaAcidosis(e)) {
        const hv = e.graded.find((x) => x.test === "HCO3")?.value;
        // P173: کتونی که روی برگه هست دوباره خواسته نمی‌شود (N8)؛ جملهٔ خودش با عددِ برگه.
        evidence =
          `بی‌کربناتِ خونِ شما ${hv} است، کمی پایین‌تر از حدِ طبیعی، ولی به حدی که در کتواسیدوزِ دیابتی دیده می‌شود (زیرِ ۱۸) نرسیده. ` +
          (ket === "absent" ? "برای کنار گذاشتنِ کتواسیدوز، کتونِ خون یا ادرار باید اندازه‌گیری شود."
            : ketoneStripNegative(kr) ? bicarbKetoneClauseFa(kr)
            : ketoneSentenceFa(kr, { mildBelowDka: true }));
      } else if (bic === "low") {
        evidence =
          `بی‌کربناتِ خونِ شما پایین است${bloodNotAcid(e) ? "" : "، یعنی خون به سمتِ اسیدی رفته"}. این کنارِ قندِ بالا مطرح‌کنندهٔ کتواسیدوز است، حتی اگر کتون اندازه‌گیری نشده باشد.` +
          (ket === "absent" ? "" : " " + ketoneSentenceFa(kr, { mildBelowDka: true }));
      } else {
        // هیچ شاهدی به نفعِ کتواسیدوز نیست. اینجا دقیقاً همان جایی است که
        // یک جملهٔ آرام‌بخشِ بی‌قید، خطرناک می‌شود.
        // P173: کتونِ خفیف، ناخوانا یا خونی جملهٔ خودش را با عددِ برگه می‌گیرد؛ قیدِ نوارِ ادرار فقط کنارِ منفیِ غیرخونی.
        const stripNeg = ketoneStripNegative(kr);
        const ketPart =
          stripNeg
            ? "کتونِ ادرارِ شما منفی است"
            : ket === "absent"
              ? "کتونِ ادرار روی این برگه اندازه‌گیری نشده"
              : null;
        const bicPart =
          bic === "normal"
            ? "بی‌کربناتِ خونتان طبیعی است"
            : bic === "high"
              ? "بی‌کربناتِ خونتان پایین نیست (بالاتر از حدِ طبیعی است)"
              : "بی‌کربناتِ خون هم اندازه‌گیری نشده";
        evidence =
          (ketPart ? `${ketPart} و ${bicPart}. ` : `${ketoneSentenceFa(kr, { mildBelowDka: true })} ${bicPart}. `) +
          (stripNeg
            ? "این خبرِ خوبی است ولی کتواسیدوز را قطعی رد نمی‌کند: نوارِ ادرار عمدتاً استواستات را می‌سنجد و بتاهیدروکسی‌بوتیرات را — که بخشِ عمدهٔ کتون‌های بدن است — نشان نمی‌دهد. "
            : ket === "absent" ? "پس از روی همین برگه نمی‌شود کتواسیدوز را رد کرد. " : "") +
          "بنابراین این عدد را با علائمِ خودتان کنار هم بگذارید، نه به‌تنهایی.";
      }

      const rangeTxt = g.range ? ` (حد طبیعی ${g.range})` : "";

      return {
        pattern: "severe_hyperglycemia_uncertain_ketosis",
        urgency,
        key_number: g.value,
        headline:
          urgency === "emergency"
            ? "قند خون شما در حدی است که همین حالا باید بررسی شود"
            : "قند خون شما بسیار بالاتر از حد طبیعی است",
        must_say:
          `قند خون شما ${g.value}${rangeTxt} است. ` +
          evidence +
          " " +
          // ⚠️ فوریت و جملهٔ بعدی از یک متغیر مشتق می‌شوند، نه دو بار نوشته
          //    می‌شوند. N20: عددی که محاسبه شده، هر جمله‌ای که بازگویش می‌کند
          //    باید از خودش بیاید وگرنه دو نسخه از یک تصمیم می‌شود.
          (urgency === "emergency"
            ? "در این حد، این عدد را به نوبتِ بعدی موکول نکنید."
            : "این حد از قند را نمی‌شود تا نوبتِ بعدیِ معمول رها کرد."),
        action:
          urgency === "emergency"
            ? "همین حالا به اورژانس مراجعه کنید و این برگه را همراه ببرید."
            : "ظرف ۲۴ تا ۴۸ ساعتِ آینده با پزشک وقت بگیرید و این برگه را همراه ببرید.",
        // ⚠️ «کتون» فقط وقتی پیشنهاد می‌شود که روی برگه نباشد. برخلافِ
        //    «الکترولیت‌ها» و «HbA1c»، کتون کلیدِ گرید‌شده نیست و در
        //    SUGGEST_TESTS جایی ندارد، پس `alreadyMeasured` نمی‌تواند حذفش
        //    کند — یعنی وگرنه به بیماری که کتونش روی همان برگه چاپ شده
        //    «کتون بدهید» گفته می‌شد. همان کلاسِ «درخواست آزمایش فریتین» در N8.
        suggest: [...(ket === "absent" || ket === "unreadable" ? ["کتون"] : []), "الکترولیت‌ها", "HbA1c"],
        warnings: [
          "علائم هشدار: تهوع و استفراغ، دردِ شکم، تنفسِ عمیق و تند، بوی میوه در نفس، خواب‌آلودگی یا گیجی — با هر کدام از این‌ها همین حالا اورژانس، فارغ از عددِ روی برگه.",
        ],
      };
    }
  },
  
  // ── چربی خون ──
  {
    // ⚠️ دو چیز اینجا عوض شد و هر دو زیرخوانیِ خاموش بودند (کلاسِ N2):
    //   ۱) شرط فقط LDL را می‌دید. روی برگه‌ای که LDL چاپ نشده ولی کلسترول تام و
    //      HDL هست — رایج است، چون LDL معمولاً محاسبه‌ای است — هیچ‌چیز فعال
    //      نمی‌شد، با اینکه non-HDL از همان دو عدد در adapter.js ساخته می‌شود و
    //      منبع صریحاً ≥۲۲۰ را هم‌ارزِ LDL ≥ ۱۹۰ می‌داند.
    //   ۲) قید سنی نداشت، پس نوجوانِ ۱۴ ساله با LDL ۱۹۵ متنِ بزرگسال («استاتین
    //      با دوز بالا») را می‌گرفت، که نسخهٔ درستِ او نیست.
    //   قفل‌شده با M80 / M80b / M80c.
    id: "severe_hypercholesterolemia",
    match: (e) =>
      isAdultForFh(e.age) &&
      ((fhLdl(e) != null && fhLdl(e) >= 190) || (fhNonHdl(e) != null && fhNonHdl(e) >= 220)),
    build: (e) => {
      const ldl = fhLdl(e);
      const nonHdl = fhNonHdl(e);
      const ldlHits = ldl != null && ldl >= 190;
      const nonHdlHits = nonHdl != null && nonHdl >= 220;
      // عددی که به بیمار نشان داده می‌شود همانی است که شرط را برآورده کرده —
      // نه هر عددی که دمِ دست بود. (N5: عددِ نقل‌شده باید همانِ عددِ تصمیم باشد.)
      const keyNum = ldlHits ? ldl : nonHdl;
      const measured = ldlHits
        ? `مقدار کلسترول بد (LDL) شما ${ldl} است`
        : `مجموعِ چربی‌های بدِ خون شما (کلسترول تام منهای HDL، که به آن non-HDL می‌گویند) ${nonHdl} است`;
      const threshold = ldlHits ? "۱۹۰" : "۲۲۰";
      return {
        pattern: "severe_hypercholesterolemia",
        urgency: "this_week",
        headline: "چربی بدِ خون در سطحی است که به بررسیِ علتِ ارثی نیاز دارد",
        must_say:
          `${measured}، در حالی که عددِ ${threshold} و بالاتر در بزرگسال سطحی است که راهنماها ` +
          (e.pregnant
            ? "مستقل از سایر عوامل خطر، درمانِ دارویی را توصیه می‌کنند — ولی در بارداری داروهای چربی معمولاً تا بعد از زایمان کنار گذاشته می‌شوند و تصمیمش با پزشک است. "
            : "مستقل از سایر عوامل خطر، درمانِ دارویی جدی (استاتینِ پرقدرت) را توصیه می‌کنند. ") +
          (ldlHits && nonHdlHits
            ? `هر دو شاخص هم‌جهت‌اند — non-HDL شما هم ${nonHdl} است — و این هم‌خوانی، احتمالِ خطای آزمایشگاهی را کم می‌کند. `
            : "") +
          (!ldlHits
            ? "این عدد به LDL محاسبه‌ای وابسته نیست و در نمونهٔ غیرناشتا یا با تری‌گلیسریدِ بالا هم معتبر می‌ماند، پس همین‌طور که هست قابل اتکاست. "
            : "") +
          "در این سطح، یکی از علت‌های شایع «هایپرکلسترولمی فامیلی» است: یک اختلالِ ارثی که در آن گیرندهٔ برداشتِ کلسترول در کبد درست کار نمی‌کند، پس کلسترول از بدو تولد بالا می‌ماند و رگ‌ها زودتر از سنِ معمول آسیب می‌بینند. " +
          "این اختلال در هر ۲۰۰ تا ۵۰۰ نفر یک نفر را درگیر می‌کند و از والد به فرزند می‌رسد، بنابراین بررسیِ چربیِ خونِ والدین، خواهر و برادر و فرزندان هم توصیه می‌شود — نه فقط شما.",
        action:
          "این هفته با پزشک (داخلی یا قلب) وقت بگیرید تا شروعِ داروی کاهندهٔ چربی و بررسیِ علتِ ارثی مطرح شود.",
        suggest: [
          "پروفایل چربی ناشتا (۱۲ ساعت) برای تأیید",
          "بررسی چربی خون در بستگان درجه یک",
          "مشاوره با پزشک دربارهٔ خطر قلبی‌عروقی",
        ],
        warnings: [
          "پیش از هر تصمیمِ دارویی، علت‌های ثانویه باید کنار گذاشته شوند: کم‌کاری تیروئید، سندرم نفروتیک، بیماری کلستاتیک کبد و برخی داروها (تیازید، استروئید) همگی می‌توانند کلسترول را بالا ببرند.",
        ],
        ...(keyNum != null ? { key_number: keyNum } : {}),
      };
    }
  },

  {
    // FH در زیرِ ۲۰ سال — آستانه‌های خودِ منبع، نه آستانهٔ بزرگسال.
    // بدون این قاعده، نوجوانِ ۱۴ ساله با LDL ۱۷۰ فقط یافتهٔ عمومیِ چربیِ بالا
    // می‌گرفت، در حالی که همان عدد در همان سن، معیارِ شکِ FH است.
    // قفل‌شده با M81 / M81b / M81c.
    id: "familial_hypercholesterolemia_youth",
    match: (e) =>
      isYouthForFh(e.age) &&
      ((fhLdl(e) != null && fhLdl(e) >= 160) || (fhNonHdl(e) != null && fhNonHdl(e) >= 190)),
    build: (e) => {
      const ldl = fhLdl(e);
      const nonHdl = fhNonHdl(e);
      const ldlHits = ldl != null && ldl >= 160;
      const keyNum = ldlHits ? ldl : nonHdl;
      const measured = ldlHits
        ? `کلسترول بد (LDL) ${ldl}`
        : `مجموعِ چربی‌های بدِ خون (non-HDL) ${nonHdl}`;
      const threshold = ldlHits ? "۱۶۰" : "۱۹۰";
      return {
        pattern: "familial_hypercholesterolemia_youth",
        urgency: "this_week",
        headline: "چربی خون در این سن بالاتر از حدی است که باید بررسی شود",
        must_say:
          `${measured} در سنِ زیر ۲۰ سال، حدی است که منابع آن را نشانهٔ احتمالیِ «هایپرکلسترولمی فامیلی» می‌دانند (آستانه در این سن ${threshold} است، نه عددِ بزرگسال). ` +
          "این یک اختلالِ ارثی است: گیرنده‌ای که کلسترول را از خون به کبد برمی‌گرداند درست کار نمی‌کند، پس کلسترول از بدو تولد بالا می‌ماند. چون از همان کودکی بالاست، آسیبِ رگ‌ها هم زودتر شروع می‌شود؛ و دقیقاً به همین دلیل پیدا کردنش در این سن ارزش دارد، نه اینکه نگران‌کننده باشد. " +
          "از آنجا که از والد به فرزند می‌رسد، معمولاً یکی از والدین هم همین وضعیت را دارد و بی‌خبر است — پس بررسیِ چربیِ خونِ پدر و مادر و خواهر و برادر بخشی از همین کار است. " +
          "درمان در این سن معمولاً با تغذیه و تحرک شروع می‌شود و تصمیم دربارهٔ دارو را پزشک پس از چند ماه پیگیریِ سبک زندگی می‌گیرد.",
        action:
          "این هفته با پزشک کودکان یا پزشک خانواده وقت بگیرید و این عدد را نشان دهید.",
        suggest: [
          "پروفایل چربی ناشتا (۱۲ ساعت) برای تأیید",
          "بررسی چربی خون در والدین و خواهر و برادر",
          "TSH",
        ],
        warnings: [
          "پیش از نتیجه‌گیری، علت‌های ثانویه باید کنار گذاشته شوند — به‌ویژه کم‌کاری تیروئید و بیماری کلیه، که در همین سن هم چربی خون را بالا می‌برند.",
          "این آزمایش باید ناشتا (۱۲ ساعت) گرفته شده باشد؛ در غیر این صورت با یک نمونهٔ ناشتا تکرار شود.",
        ],
        ...(keyNum != null ? { key_number: keyNum } : {}),
      };
    }
  },

  {
    // آپولیپوپروتئین B — «تشدیدکنندهٔ خطر» در Henry فصل ۱۸ با آستانهٔ ≥۱۳۰ mg/dL.
    // ارزشش وقتی است که LDL طبیعی به نظر می‌رسد ولی تری‌گلیسرید بالا یا HDL پایین
    // است: در آن حالت LDL-C تعدادِ ذرات را کم‌برآورد می‌کند و apoB نمی‌کند.
    // قفل‌شده با M82 / M82b.
    id: "apob_elevated",
    match: (e) => val(e).APOB != null && val(e).APOB >= 130,
    build: (e) => {
      const apob = val(e).APOB;
      const t = val(e);
      // LDLِ «به‌ظاهر طبیعی» کنارِ apoBِ بالا همان حالتی است که منبع نام می‌برد.
      const ldlLooksOk = t.LDL != null && t.LDL < 130;
      return {
        pattern: "apob_elevated",
        urgency: "routine",
        headline: "شمارِ ذراتِ چربیِ رسوب‌کننده در رگ بالاست",
        must_say:
          `آپولیپوپروتئین B (Apo B) شما ${apob} است، در حالی که حدِ مطلوب زیر ۱۳۰ میلی‌گرم بر دسی‌لیتر است (غلظتِ معمول در افراد سالم ۸۰ تا ۱۰۰ است). ` +
          "روی هر ذرهٔ چربیِ رسوب‌کننده در دیوارهٔ رگ دقیقاً یک مولکول Apo B نشسته است، بنابراین این عدد برخلاف کلسترول، *تعدادِ* آن ذرات را می‌شمارد نه بارِ کلسترولشان را. " +
          (ldlLooksOk
            ? `همین است که اینجا اهمیت دارد: کلسترول بد (LDL) شما ${t.LDL} و در محدودهٔ متعارف است، ولی وقتی ذرات کوچک و متراکم باشند، عددِ LDL تعدادشان را کمتر از آنچه هست نشان می‌دهد — و Apo B همان چیزی است که این کم‌برآورد را آشکار می‌کند. `
            : "") +
          "این عدد یک تشخیص نیست؛ یکی از عواملی است که پزشک در برآوردِ خطر قلبی‌عروقی و در تصمیم دربارهٔ شروع یا تشدید درمان در نظر می‌گیرد.",
        action: "در نوبت عادی با پزشک مطرح کنید تا در کنار بقیهٔ عوامل خطر سنجیده شود.",
        suggest: ["پروفایل چربی ناشتا (۱۲ ساعت)", "قند خون", "مشاوره با پزشک دربارهٔ خطر قلبی‌عروقی"],
        key_number: apob,
      };
    }
  },

  // ── اورژانس‌های گوارش و کبد (آمیلاز و بیلی‌روبین) ──
  {
    id: "amylase_emergency",
    // ⚠️ آستانه از patterns_utils.js می‌آید، چون `pancreas_pattern` هم برای
    //    کنار رفتن همان عدد را می‌خواند. دو کپی از یک تصمیم = کلاسِ N20.
    match: amylaseEmergencyOwns,
    build: (e) => {
      const amy = val(e).AMYLASE;
      // ⚠️ لیپاز آنزیمِ اختصاصی‌ترِ پانکراس است و اغلب روی همین برگه چاپ شده.
      //    این قاعده پیش‌تر فقط آن را «پیشنهاد» می‌داد و نتیجه‌اش را نمی‌خواند،
      //    پس بیمارِ آمیلازِ ۸۰۰ با لیپازِ طبیعی تنها جملهٔ مطمئن‌کنندهٔ برگه‌اش
      //    را نمی‌شنید — کلاسِ N21. سه‌شاخه: بالا / طبیعی / اندازه‌گیری‌نشده.
      //
      //    فوریت عوض نمی‌شود: لیپازِ طبیعی به‌تنهایی پانکراتیتِ حاد را رد
      //    نمی‌کند، و پایین‌آوردنِ یک اورژانس بر پایهٔ یک آنزیم تصمیمی است که
      //    بازبینِ بالینی باید بگیرد، نه این کامیت. ثبت‌شده در P45.
      const lps = e.graded.find((g) => g.test === "LIPASE");
      let lipasePhrase;
      if (lps == null || lps.value == null) {
        lipasePhrase = " آنزیم لیپاز روی برگهٔ شما نیست؛ لیپاز اختصاصی‌ترین آزمایش برای لوزالمعده است و در اورژانس درخواست می‌شود.";
      } else if (lps.abnormal && lps.dir === "high") {
        lipasePhrase = ` آنزیم لیپاز شما هم بالاست (${lps.value})، که اختصاصی‌ترین نشانهٔ درگیریِ لوزالمعده است و این احتمال را بیشتر می‌کند.`;
      } else {
        lipasePhrase = ` در مقابل، آنزیم لیپاز شما طبیعی است (${lps.value}) — لیپاز برای لوزالمعده اختصاصی‌تر است، پس طبیعی بودنش می‌تواند به منشأِ دیگری برای آمیلاز اشاره کند (مثلاً غدد بزاقی یا کلیه). این احتمال را رد نمی‌کند و همین حالا باید بررسی شود، ولی این عدد را به پزشک نشان دهید.`;
      }
      return {
        pattern: "amylase_emergency",
        urgency: "emergency",
        headline: "آمیلاز بسیار بالا (خطر التهاب حاد لوزالمعده/پانکراتیت)",
        must_say: `مقدار آمیلاز خون شما ${amy} است که افزایش شدیدی داشته است. این میزان بالا به‌شدت مطرح‌کننده التهاب حاد لوزالمعده (پانکراتیت) است که یک وضعیت اورژانسی با خطر جانی است.` + lipasePhrase,
        action: "فوراً به بخش اورژانس مراجعه کنید.",
        suggest: lps == null ? ["لیپاز", "CBC", "سونوگرافی شکم"] : ["CBC", "سونوگرافی شکم"],
        key_number: amy
      };
    }
  },
  {
    id: "bilirubin_emergency",
    match: biliEmergencyOwns,
    build: (e) => {
      const t = val(e);
      const bili = t.BILI_T;
      // ⚠️ سه علتی که این جمله نام می‌برد (کبد، انسداد، همولیز) را می‌توان با
      //    جزءِ غالب از هم تفکیک کرد — و آن جزء اغلب روی همین برگه چاپ شده.
      //    نگفتنش دقیقاً کلاسِ N21 است. پس سه‌شاخه‌ای، نه دوشاخه‌ای: مستقیمِ
      //    غالب / غیرمستقیمِ غالب / اندازه‌گیری‌نشده — «اندازه‌گیری‌نشده» هم
      //    یک اقدام است نه سکوت (N4).
      const direct = t.BILI_D != null ? t.BILI_D
                   : (bili != null && t.BILI_I != null ? bili - t.BILI_I : null);
      let fractionPhrase;
      if (direct == null) {
        fractionPhrase = " اجزای بیلی‌روبین (مستقیم و غیرمستقیم) روی برگهٔ شما نیست؛ این دو عدد تعیین می‌کنند که علت از سمتِ مجاری صفراوی است یا از تجزیهٔ گلبول‌ها، پس در اورژانس درخواست می‌شود.";
      } else if (bili != null && direct / bili > 0.5) {
        fractionPhrase = ` بیشترِ این بیلی‌روبین از نوع «مستقیم» است (${direct})، یعنی کبد آن را پردازش کرده ولی در دفعش به صفرا مانعی هست — این بیشتر به انسدادِ مجاری صفراوی یا آسیبِ شدیدِ کبد می‌خورد تا به تجزیهٔ گلبول‌ها.`;
      } else {
        fractionPhrase = ` بیشترِ این بیلی‌روبین از نوع «غیرمستقیم» است (${bili != null && direct != null ? Math.round((bili - direct) * 10) / 10 : ""})، یعنی هنوز پردازش‌نشده — این بیشتر به تجزیهٔ وسیعِ گلبول‌های قرمز (همولیز) اشاره دارد تا به انسدادِ صفراوی.`;
      }
      return {
        pattern: "bilirubin_emergency",
        urgency: "emergency",
        headline: "بیلی‌روبین بسیار بالا (زردی بحرانی)",
        // عددِ آستانه از همان ثابت می‌آید که `match` و گیتِ `bilirubin_pattern`
        // می‌خوانند — جملهٔ بازگوکنندهٔ یک تصمیم نباید کپیِ دستیِ آن باشد (N20).
        must_say: `بیلی‌روبین تام شما ${bili} است. مقادیر بالای ${BILI_T_EMERGENCY_MGDL} در بزرگسالان نشان‌دهنده نارسایی حاد کبد، انسداد شدید مجاری صفراوی یا تخریب وسیع گلبول‌های قرمز است.` + fractionPhrase +
          // specs/006 (FR-021): نوارِ ادرار یافتهٔ دوم نمی‌سازد؛ جمله‌اش اینجاست.
          urineBiliSentence(e, { direct: false }),
        action: "بدون تأخیر به اورژانس مراجعه کنید.",
        suggest: direct == null ? ["AST", "ALT", "ALP", "بیلی‌روبین مستقیم"] : ["AST", "ALT", "ALP"],
        key_number: bili
      };
    }
  },

  // ── کبد ──
  // 🔴 حذف‌شده (۲۰ مرداد ۱۴۰۵): `liver_injury_pattern`.
  //
  // این قاعده زیرمجموعهٔ محضِ `liver_pattern` در patterns_biochem.js بود و
  // هر بار که فعال می‌شد، آن یکی هم فعال می‌شد — یعنی بیمار دو یافته دربارهٔ
  // یک جفت آنزیم می‌خواند. سه نقصِ جدا داشت و هیچ‌کدام قابلِ رفع در جای خودش نبود:
  //
  //   ۱) آستانهٔ هاردکدِ `> 40`. حدِ بالای ALT در refs.js برای زن ۳۳ است و
  //      برای مرد ۴۱، و برای کودکان جدولِ RCPCH عددِ دیگری دارد. پس این قاعده
  //      هم‌زمان زنِ با ALT ۳۸ را جا می‌انداخت و کودکِ با ALT ۴۵ را با
  //      مقیاسِ بزرگسال می‌سنجید — همان کلاسِ N3.
  //   ۲) `urgency` را از `alt > 400 || ast > 400` می‌گرفت ولی `action` را از
  //      `alt > 400` تنها. با AST ۶۰۰ و ALT ۱۰۰ فوریت `this_week` می‌شد و
  //      جمله‌ای که بیمار می‌خواند لحنِ «نوبتِ عادی» داشت — کلاسِ N20.
  //   ۳) متنش می‌گفت «آنزیم‌های کبدی شما (ALT=…, AST=…) بالا هستند» حتی وقتی
  //      فقط یکی بالا بود؛ و روی پنلِ CK-بالا/AST-بالا/ALT-طبیعی دقیقاً کنارِ
  //      `muscle_origin_not_liver` می‌نشست که می‌گوید «این از عضله است نه کبد».
  //      دو یافته، دو حرفِ متضاد، پشتِ سرِ هم.
  //
  // `liver_pattern` همهٔ این‌ها را از قبل درست انجام می‌دهد: آستانه از refs.js
  // (جنس‌محور و سن‌محور)، نسبتِ R واقعی از `e.indices.r_ratio` برای افتراقِ
  // هپاتوسلولار/کلستاتیک، فوریت از `levelGrade`، و واگذاری به عضله و به ALP.
  // طبقِ N16 پیش از حذف اندازه‌گیری شد که جایگزین *واقعاً* فعال می‌شود؛
  // قفلِ آن `M92`–`M92c` است.
];

// ═══ P110-ج (تصمیمِ کاربر ۲۰۲۶-۱۰-۱۶؛ ACG 2017، AASLD 2023) — بیرون از قاعده تا RULE_READS پوشش را عوض نکند (M156) ═══
const gOf = (e, k) => e.graded?.find((g) => g.test === k);
const isHigh = (g) => !!(g?.abnormal && g.dir === "high");
const isLow = (g) => !!(g?.abnormal && g.dir === "low");
// P206 (برگهٔ S19): بیمارِ روی استاتین نباید آنزیمِ کمی‌بالا را دلیلِ قطعِ خودسرانه بگیرد. فقط وقتی «ادامه» حرفِ امنی است:
//   ALT/AST زیرِ ۳×سقف، CK زیرِ ۵×سقف، بیلی‌روبین طبیعی، بزرگسال و غیرباردار (استاتین در بارداری منع دارد، P106).
const STATIN_KEEP_WARNING = "اگر داروی چربی (استاتین) می‌خورید، بدونِ نظرِ پزشک قطعش نکنید. درد یا ضعفِ بی‌دلیلِ عضله یا ادرارِ تیره را زود خبر بدهید.";
function statinMayContinue(e, enzymes, ck) {
  const times = (g) => (isHigh(g) ? g.value / parseFloat(String(g.range).split("–")[1]) : 0);
  const aminos = enzymes.filter(isHigh);
  return !e.pregnant && !(e.age != null && e.age < 18) && aminos.length > 0 && aminos.every((g) => times(g) < 3)
    && !(times(ck) >= 5) && !isHigh(gOf(e, "BILI_T")) && !isHigh(gOf(e, "BILI_D"));
}
/** جملهٔ AST کنارِ CK ِ بالا: طبیعی / بالا و بیشتر از ALT / بالا ولی کمتر از ALT / روی برگه نیست. */
function ckAstClause(e) {
  const ast = gOf(e, "AST"), alt = gOf(e, "ALT");
  if (!ast) return "AST روی این برگه نیست تا منشأ عضلانی سنجیده شود؛ کبدِ چرب یا اثرِ دارو و مکمل هم محتمل است. تکرارِ آزمایش لازم است.";
  if (!ast.abnormal) return `ولی وقتی منشأ عضلانی است AST معمولاً بیشتر از ALT بالا می‌رود و این‌جا AST (${ast.value}) طبیعی است، پس کبدِ چرب یا اثرِ دارو و مکمل هم محتمل است. تکرارِ آزمایش روشن می‌کند.`;
  if (isHigh(ast) && alt && ast.value >= alt.value) return `AST (${ast.value}) هم بالاست و از ALT بیشتر، که با منشأ عضلانی جور است؛ با این حال تکرارِ آزمایش لازم است.`;
  return `AST (${ast.value}) هم بالاست ولی کمتر از ALT، پس منشأ کبدی هم محتمل است؛ تکرارِ آزمایش لازم است.`;
}
/** pro ِ پویای liver_pattern: افتراقی به ترتیبِ احتمال (عضله، MASLD، دارو/مکمل/الکل، …) با «کم‌احتمال» برای آنچه همین برگه رد می‌کند،
 *  و پیگیریِ مرحله‌ای. مرحلهٔ ۰ = تک‌نوبتِ مرزی (همان «تکرار ALT/AST» ِ نمای ساده). بی‌عددِ تازه (X15). */
function liverPro(e, { ckHigh, stage, ckFold }) {
  const ck = gOf(e, "CK"), alp = gOf(e, "ALP"), fer = gOf(e, "FERRITIN"), iron = gOf(e, "IRON"), tibc = gOf(e, "TIBC"), tsatG = gOf(e, "TSAT");
  const inr = gOf(e, "INR"), bili = gOf(e, "BILI_T"), alb = gOf(e, "ALB");
  const tsatNormal = tsatG ? !tsatG.abnormal : iron && tibc && tibc.value > 0 ? (iron.value / tibc.value) * 100 <= 45 : null;
  const differential = [
    ckHigh ? "منشأ عضلانی (ورزشِ سنگین یا فعالیتِ عضلانیِ اخیر) — CK ِ همین برگه بالاست"
      : ck ? "منشأ عضلانی — کم‌احتمال (CK ِ همین برگه طبیعی است)" : "منشأ عضلانی (CK سنجیده نشده)",
    "کبدِ چربِ مرتبط با اختلالِ متابولیک (MASLD)",
    "دارو، مکمل یا گیاه، و الکل",
    "هپاتیتِ ویروسی (B و C)",
    "هپاتیتِ خودایمنی؛ بیماریِ ویلسون (نادر)",
    fer && !fer.abnormal && tsatNormal === true ? "هموکروماتوز — کم‌احتمال (فریتین و اشباعِ ترانسفرینِ همین برگه طبیعی‌اند)"
      : fer || tsatNormal != null ? "هموکروماتوز (فریتین و اشباعِ ترانسفرینِ همین برگه را ببینید)" : "هموکروماتوز (فریتین و اشباعِ ترانسفرین سنجیده نشده)",
    alp && !alp.abnormal ? "بیماریِ مجاریِ صفراوی (کلستاز) — کم‌احتمال (ALP ِ همین برگه طبیعی است)"
      : isHigh(alp) ? "بیماریِ مجاریِ صفراوی (کلستاز) — ALP بالاست" : "بیماریِ مجاریِ صفراوی (ALP سنجیده نشده)",
  ];
  const synthOk = inr && bili && alb && !isHigh(inr) && !isHigh(bili) && !isLow(alb);
  const cautions = [
    "با منشأ عضلانی (ورزش، آسیبِ عضله) AST معمولاً بیشتر از ALT بالا می‌رود و CK بالاست؛ ALT ِ بالا با AST ِ طبیعی بیشتر کبدی است.",
    "نسبتِ R (ALT به ALP، هر دو نسبت به سقفِ طبیعی) الگوی سلولی، کلستاتیک یا مختلط را از هم جدا می‌کند.",
    ...(synthOk ? ["INR، بیلی‌روبین و آلبومینِ همین برگه طبیعی‌اند؛ اختلالِ ساختیِ کبد (بیماریِ پیشرفته) کم‌احتمال است."] : []),
  ];
  const ironMissing = !fer || tsatNormal == null;
  const stage1 = `HBsAg، Anti-HCV و سونوگرافیِ کبد${ironMissing ? "؛ فریتین و اشباعِ ترانسفرین" : ""}`;
  const workup = stage === 0
    ? [
      `اکنون (مرحلهٔ ۰): مرورِ داروها، مکمل‌ها و الکل؛ تکرارِ ALT و AST${ckFold ? " و CK حدودِ یک هفته بعد، بی‌ورزشِ سنگین" : ""}`,
      `فقط اگر ALT در تکرار بالا ماند (مرحلهٔ ۱): ${stage1}`,
      "افزایشِ پایدار و بی‌علت (مرحلهٔ ۲): ANA و IgG، سرولوپلاسمین",
    ]
    : [
      `اکنون (مرحلهٔ ۱): مرورِ داروها، مکمل‌ها و الکل؛ ${stage1}`,
      "افزایشِ پایدار و بی‌علت (مرحلهٔ ۲): ANA و IgG، سرولوپلاسمین",
    ];
  return { cautions, differential, workup, sources: ["ACG_LIVER", "AASLD"] };
}

// specs/028 US4 (N21): علت‌های شایعِ شکافِ آنیونیِ بالا در برابرِ همین برگه — پشتیبان / مخالف / اندازه‌گیری‌نشده؛ غایب «طبیعی» نیست (N4).
//   پیش‌تر فهرستِ ثابتِ «قند خیلی بالا، کاهش کار کلیه، اسید لاکتیک» کنارِ قند و کراتینین و لاکتاتِ طبیعیِ همین برگه گفته می‌شد.
//   pHِ بالا ⇒ «تجمعِ اسید» گفته نمی‌شود (N12). بیرون از build است (RULE_READS، N56). متن‌ها: contracts/findings.md.
function agCausesFa(e) {
  const row = (k) => e.graded.find((g) => g.test === k);
  const ph = row("PH");
  const out = ph?.abnormal && ph.dir === "high" ? [] : ["این می‌تواند نشانهٔ تجمع اسید در بدن باشد."];
  const missing = [];
  const glu = topGlucose(e);
  if (!glu) {
    const u = ["GLU_F", "GLU_RANDOM"].map((k) => ungradedFa(e, k, "قند خون")).find(Boolean);
    if (u) out.push(u + "."); else missing.push("قند خون");
  } else if (glu.value >= 250) {
    // بازبینیِ T041: «کتواسیدوز را مطرح می‌کند» فقط از ۲۵۰ (همان مرزِ مالکانِ DKA)؛ ناشتای ۱۱۲ کتواسیدوز را مطرح نمی‌کند.
    out.push(`قند خونِ همین برگه ${glu.value} و بالاست، که کتواسیدوز را هم مطرح می‌کند.`);
  } else {
    out.push((glu.abnormal && glu.dir === "high"
      ? `قند خونِ همین برگه ${glu.value} است؛ بالاتر از حد طبیعی، ولی نه در حدی که معمولاً در کتواسیدوزِ دیابتی دیده می‌شود.`
      : `قند خونِ همین برگه ${glu.value} است و بالا نیست، پس کتواسیدوزِ دیابتی کم‌احتمال‌تر است.`) +
      // قندِ پایین دقیقاً همان جایی است که کتواسیدوزِ گرسنگی یا الکل محتمل‌تر است، پس این جمله آن‌جا هم می‌ماند.
      " این قند کتواسیدوزِ ناشی از گرسنگی یا الکل را رد نمی‌کند.");
  }
  for (const [k, fa, hiTxt, notTxt] of [
    ["CREAT", "کراتینین", "بالاست و کاهشِ کارِ کلیه می‌تواند در این شکاف سهم داشته باشد.", "کاهشِ کارِ کلیه توضیحِ محتملی نیست."],
    ["LACTATE", "لاکتات", "بالاست و می‌تواند توضیحِ این شکاف باشد.", "اسیدِ لاکتیک توضیحِ محتملی نیست."],
  ]) {
    const x = row(k);
    if (!x) { const u = ungradedFa(e, k, fa); if (u) out.push(u + "."); else missing.push(fa); continue; }
    out.push(x.abnormal && x.dir === "high" ? `${fa} ${x.value} ${hiTxt}` : `${fa} ${x.value} ${x.abnormal ? "بالا نیست" : "در محدوده است"}، پس ${notTxt}`);
  }
  if (missing.length) out.push(`${missing.length > 1 ? missing.slice(0, -1).join("، ") + " و " + missing.at(-1) : missing[0]} روی این برگه نیست.`);
  out.push("پزشک باید علت‌های کمتر شایع را هم در نظر بگیرد.", "از آن جمله‌اند الکلِ صنعتی یا ضدیخ، مسمومیت با سالیسیلات (آسپرین) و مصرفِ طولانیِ استامینوفن.");
  return out.join(" ");
}

// P171: متنِ severe_acidosis. فوریت و شرطِ فعال‌شدن دست نمی‌خورد؛ فقط وقتی برگه خلافِ متنِ قبلی را می‌گوید جمله عوض می‌شود.
//   تابع عمداً بیرون از build است (RULE_READS، N56). عددِ pHِ غیرطبیعی را applyPhCitation می‌افزاید.
// P183 (N8). بیرون از build قاعده‌ها تا RULE_READS سدیم و کلر را «خوانده‌شدهٔ» آلکالوز نشمارد (N56).
function electrolytesSuggest(e) {
  return ["NA", "K", "CL"].every((k) => e.graded.some((g) => g.test === k)) ? [] : ["الکترولیت‌ها"];
}
function ldlOnSheet(e) { return e.graded.some((g) => g.test === "LDL") || !!e.ungraded?.LDL; }
// نوزاد، بی‌کربناتِ زیرِ ۱۵ ولی نه «پایین» برای سن، و pH نه پایین: متنِ severe_acidosis همین عدد را نقل می‌کند.
function neonateHco3Quoted(e) {
  const row = (k) => e.graded.find((g) => g.test === k);
  const ph = row("PH"), h = row("HCO3");
  return isNeonate(e.age) && h?.value != null && h.value < 15 && !(h.abnormal && h.dir === "low") && !(ph?.abnormal && ph.dir === "low");
}
// P184 (تصمیمِ کاربر ۲۰۲۶-۱۱-۳۰، پیشنهادِ ۲): نوزاد با بی‌کربناتِ ۱۲ تا ۱۵ و pHِ نه‌پایین (یا بی pH) «همین امروز»، نه اورژانسِ خودکار:
//   نمونهٔ کم‌حجم یا دیررس بی‌کربنات را کاذب پایین می‌آورد. اورژانس با pH < ۷٫۳۰ یا بی‌کربنات < ۱۲. بزرگسال و کودک دست نخورد.
const NEONATE_ACIDOSIS_PH = 7.30, NEONATE_ACIDOSIS_HCO3 = 12;
function neonateAcidosisUrgent(e) {
  if (!isNeonate(e.age)) return true;
  const ph = e.graded.find((g) => g.test === "PH"), h = e.graded.find((g) => g.test === "HCO3");
  // بازبینیِ P184: تصمیم «pH نه‌پایین یا بی pH ⇒ soon» بود؛ pHِ ۷٫۳۲ِ «پایین» اسیدمیِ تأییدشده است و اورژانس می‌ماند.
  const phLow = !!(ph?.abnormal && ph.dir === "low");
  return phLow || (ph?.value != null && ph.value < NEONATE_ACIDOSIS_PH) || (h?.value != null && h.value < NEONATE_ACIDOSIS_HCO3);
}
// بستری: زمان را صدای بخش تعیین می‌کند («همین حالا … پرستار»)؛ متن زمانِ دیگری نمی‌گوید.
// P225 (S10): کنارِ قندِ زیرِ ۴۰ (neonatal_hypoglycemia_acidosis، اورژانس «همین حالا») «همین امروز» زمانِ دومِ رقیب بود (N20).
const neonateGluEmergency = (e) => isNeonate(e.age) && (e.graded ?? []).some((g) => ["GLU_F", "GLU_2H", "GLU_RANDOM"].includes(g.test) && g.value != null && g.value < 40);
const neonateAcidosisSeenFa = (e) => (onInpatient(e) ? "" : neonateAcidosisUrgent(e) || neonateGluEmergency(e) ? "همین حالا " : "همین امروز ");
// نوزاد با pHِ نه‌پایین (یا بی pH): یک متن برای هر بی‌کربنات — بی «اسیدوز… دیابت… رسیدگیِ فوری» (بازبینیِ P184، N20).
function neonateNotAcidSay(e) {
  const ph = e.graded.find((g) => g.test === "PH"), h = e.graded.find((g) => g.test === "HCO3");
  const pr = e.printedRanges?.HCO3 ? parseReference(e.printedRanges.HCO3, null) : null;
  const where = pr?.lo != null && h.value < pr.lo ? ` است و زیرِ بازهٔ چاپ‌شدهٔ برگه (${e.printedRanges.HCO3}) است`
    : h.abnormal && h.dir === "low" ? `${h.range ? ` (حد طبیعی ${h.range})` : ""} و پایین است` : "";
  return `بی‌کربناتِ خون شما ${h.value}${where || " است"}. بی‌کربناتِ پایین در نوزاد می‌تواند نشانهٔ اسیدی‌شدنِ خون باشد؛ ` +
    // pHِ غیرطبیعی را applyPhCitation با عدد نقل می‌کند؛ اینجا فقط جهتش.
    (!ph ? "برای روشن‌شدنش گازِ خون (pH) لازم است و "
      : ph.abnormal && ph.dir === "high" ? "ولی pHِ همین برگه بالاتر از حد طبیعی است، یعنی خون به سمتِ قلیایی رفته و نه اسیدی؛ با این حال "
      : `pHِ خون ${ph.value}${ph.range ? ` (حد طبیعی ${ph.range})` : ""} پایین نیست؛ با این حال `) +
    `نوزاد باید ${neonateAcidosisSeenFa(e)}دیده شود.`;
}
// P183-R بازبینیِ دوم (B1): نوزاد با pHِ پایین و بی‌کربناتِ زیرِ بازهٔ چاپ‌شده، ولی داخلِ ۱۴–۲۸ِ موتور، در «طبیعی‌اند» می‌آمد.
function neonateHco3BelowPrinted(e) {
  const h = e.graded.find((g) => g.test === "HCO3");
  const pr = e.printedRanges?.HCO3 ? parseReference(e.printedRanges.HCO3, null) : null;
  // بی بازهٔ چاپی، همان مرزِ ۱۵ که severe_acidosis با آن روشن می‌شود (بازبینیِ کدِ P183-R).
  return isNeonate(e.age) && h?.value != null && !(h.abnormal && h.dir === "low") && (pr?.lo != null ? h.value < pr.lo : h.value < 15);
}
function severeAcidosisSay(e) {
  const METABOLIC_CAUSES_FA = "مثلاً دیابتِ کنترل‌نشده، مشکلِ کلیه یا کاهشِ اکسیژن‌رسانی به بافت‌ها";
  const row = (k) => e.graded.find((g) => g.test === k);
  const ph = row("PH"), h = row("HCO3"), p = pco2Row(e);
  const hLow = h?.abnormal && h.dir === "low";
  if (ph?.abnormal && ph.dir === "low" && p?.abnormal && p.dir === "high") {
    const hTxt = !h ? ""
      : hLow ? `بی‌کربنات خون هم ${h.value} (حد طبیعی ${h.range}) و پایین است، پس یک علتِ غیرتنفسی (متابولیک؛ ${METABOLIC_CAUSES_FA}) هم می‌تواند هم‌زمان باشد. `
      : `بی‌کربنات خون ${h.value} (حد طبیعی ${h.range}) ${h.abnormal && h.dir === "high" ? "بالاتر از حد طبیعی است" : "در محدوده است"}. `;
    return "خون شما بیش از حد اسیدی شده است. " + pco2QuoteFa(p) +
      "یعنی ممکن است دی‌اکسیدِ کربن با تنفس به‌اندازهٔ کافی دفع نشود (علتِ تنفسی). " + hTxt + `${SAMPLE_TYPE_FA} این وضعیت نیاز به رسیدگی فوری دارد.`;
  }
  if (isNeonate(e.age) && h?.value != null && !(ph?.abnormal && ph.dir === "low")) return neonateNotAcidSay(e);
  // فقط با HCO3 < ۱۵ به اینجا می‌رسد: pH در محدوده یا بالا.
  // بی‌کربناتِ طبیعی برای سن (نوزاد، بازهٔ ۱۴ تا ۲۸) «پایین» خوانده نمی‌شود؛ آن‌جا متنِ قبلی می‌ماند.
  if (ph && !(ph.abnormal && ph.dir === "low") && hLow) {
    return acidBaseNeutralFa(e) + ` بی‌کربناتِ این‌قدر پایین می‌تواند از اسیدوزِ متابولیک باشد (${METABOLIC_CAUSES_FA}) و نیاز به رسیدگی فوری دارد.`;
  }
  // P173 (specs/028 US3): pHِ تنها، بی بی‌کربنات و PCO2؛ علتِ متابولیک (دیابت، کلیه) از این برگه برنمی‌آید (N12/N21).
  if (!h && !p) return "خون شما بیش از حد اسیدی شده است و نیاز به رسیدگی فوری دارد. علت می‌تواند تنفسی یا متابولیک باشد؛ برای جداکردنِ آن بی‌کربنات و فشارِ دی‌اکسیدِ کربنِ خون لازم است که روی این برگه نیست.";
  // P183-R: pHِ پایین با بی‌کربناتِ نه‌پایین — علت نام برده نمی‌شود، و (بازبینیِ P184، N21) رد هم نمی‌شود: کتون/لاکتاتِ بالا
  //   کنارِ بی‌کربناتِ «طبیعی» اختلالِ مختلط است.
  if (!isNeonate(e.age) && ph?.abnormal && ph.dir === "low" && h && !hLow) {
    const pTxt = !p ? "برای روشن‌شدنِ علت، فشارِ دی‌اکسیدِ کربنِ خون (PCO2) لازم است که روی این برگه نیست. "
      : `${pco2QuoteFa(p)}این ترکیب با هم جور نیست و ممکن است از خطای نمونه یا چند اختلالِ هم‌زمان باشد؛ گازِ خون باید تکرار شود. `;
    return `خون شما بیش از حد اسیدی شده است. بی‌کربنات خون ${h.value}${h.range ? ` (حد طبیعی ${h.range})` : ""} پایین نیست، پس علتِ این اسیدی‌شدن از این عدد روشن نمی‌شود و پزشک آن را کنارِ دی‌اکسیدِ کربن و بقیهٔ اعدادِ برگه می‌سنجد. ` +
      pTxt + "این وضعیت نیاز به رسیدگی فوری دارد.";
  }
  // P183: نوزاد با بی‌کربناتِ ۱۴٫۵ِ داخلِ بازهٔ سنش «خون بیش از حد اسیدی… دیابتِ کنترل‌نشده» می‌خواند. فوریت دست‌نخورده (تصمیمِ ثبت‌شده، P171).
  if (isNeonate(e.age)) {
    // بازبینیِ بالینیِ P183: بازهٔ موتور (۱۴–۲۸) «محدودهٔ مرجع» گفته نمی‌شود وقتی برگه بازهٔ خودش را چاپ کرده و عدد زیرِ آن است (N5/N46)؛
    //   و متن دلیلِ بالینیِ اورژانس را می‌گوید، نه «این برنامه می‌خواهد».
    return "خون شما بیش از حد اسیدی شده است (بی‌کربنات خیلی پایین یا pH پایین). علتِ آن باید فوری بررسی شود." +
      (neonateHco3BelowPrinted(e) ? ` بی‌کربناتِ خون شما ${h.value} است و ${e.printedRanges?.HCO3 ? `زیرِ بازهٔ چاپ‌شدهٔ برگه (${e.printedRanges.HCO3})` : "پایین"} است.` : "");
  }
  return "خون شما بیش از حد اسیدی شده است (بی‌کربنات خیلی پایین یا pH پایین). این می‌تواند از دیابت کنترل‌نشده، مشکل کلیه، یا کاهش اکسیژن‌رسانی به بافت‌ها باشد و نیاز به رسیدگی فوری دارد.";
}
