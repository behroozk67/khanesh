// ============================================================
// patterns_p73_gaps.js — شکاف‌های پوششِ تک‌آزمایشی (P73، ۲۰۲۶-۱۰-۰۳)
// ------------------------------------------------------------
// ۱۲ ترکیبِ «کلید×جهت» که در ممیزیِ لایهٔ ۱ (P72) فقط «توضیحِ آماده نداریم» می‌گرفتند (N1/N18):
//   HCT↑، RBC↑، BILI_T↑، CK↑، ALB↓، FERRITIN↑، TSAT↑، T4 (هر دو جهت)، HCO3↓، PCT↑، NH3↑، Hb↓ تنها.
// ده قاعده؛ هر کدام آستانه‌اش را از یک منبعِ ثبت‌شده در guidelines.js می‌گیرد (کنارِ هر قاعده نوشته شده).
// ⚠️ منبع‌ها «باز» شدند مگر جایی که صریحاً نوشته «خلاصهٔ ثانویه». هیچ‌کدام تأییدِ بازبینِ انسانی نیست (MEDICAL_RULES.md P73).
// ⚠️ هیچ عددِ تازه‌ای اینجا ساخته نشده؛ فوریت از levelGrade (CTCAE/شدتِ موتور) یا از آستانهٔ منبع می‌آید.
// ⚠️ هر قاعده فقط وقتی فعال می‌شود که مالکِ قبلیِ همان آزمایش فعال نباشد (N20: دو یافته دربارهٔ یک عدد ممنوع).
//    مالک‌ها صریحاً فهرست شده‌اند، نه با «قاعده این کلید را خواند» (N18: خواندن ≠ گفتن) — `M313` وجودشان را می‌سنجد.
// ⚠️ هر جمله‌ای که از آزمایشِ دیگر حرف می‌زند سه‌حالته است (بالا/پایین/طبیعی/غایب) — `comp()` (N4، M156).
// ============================================================
import { isPedAge, CHILD_RBC_CAUSES_FA, TEEN_RBC_CAUSES_FA, mayMenstruate, ckPrintedNote } from "./patterns_utils.js";
import { onCancer, CHEMO_COUNTS_FA, ONCO_ACTION_WEEK } from "./oncology.js";
import { isYoungChild } from "./neonatal.js";
import { acidBaseDoubt, acidBaseNeutralFa, levelGrade, anemiaInflammationFa, anemiaInflammationSuggest, anemiaSeverityFa, infantAnemiaNoGrade, ckChildFlag, CK_CHILD_SENTENCE, CK_CHILD_ACTION, ungradedFa, ketoneReading, bicarbKetoneClauseFa } from "./patterns_utils.js";
import { isNeonate } from "./neonatal.js";
import { faName } from "./names.js";

const g = (e, k) => e.graded?.find((x) => x.test === k);
const hi = (x) => !!(x?.abnormal && x.dir === "high");
const lo = (x) => !!(x?.abnormal && x.dir === "low");

// N20: زمان‌بندیِ جمله از خودِ urgency می‌آید.
// کلیدِ آزمایش‌ها که به comp() می‌روند: ثابتِ سطحِ ماژول، نه literal داخلِ build — M38 هر literalِ داخلِ build را «متنِ کاربر» می‌شمارد.
const K = {
  MCV: "MCV", HGB: "HGB", BILI_D: "BILI_D", CREAT: "CREAT", FERRITIN: "FERRITIN", TSAT: "TSAT", CRP: "CRP_Q",
  IRON: "IRON", GGT: "GGT", HCO3: "HCO3", BILI_T: "BILI_T", TSH: "TSH", FT4: "FT4", WBC: "WBC", ALT: "ALT", AST: "AST", ALP: "ALP",
};

const ACT = {
  routine: "در نوبتِ عادی با پزشک مطرح کنید.",
  this_week: "این هفته با پزشک مطرح کنید.",
  emergency: "همین حالا به اورژانس مراجعه کنید.",
};

// فوریتی که تورِ «unmatched_abnormal» تا امروز به همین آزمایش می‌داد: critical ⇒ emergency، marked/G≥3 ⇒ this_week، بقیه routine.
// عمداً کپیِ همان منطق (patterns.js، تور ایمنی): قاعدهٔ تازه نباید فوریتِ امروزِ یک عدد را پایین بیاورد (M129: بیلی‌روبین ۱۴ ⇒ اورژانس).
// استثنا (همان تور): بیلی‌روبینِ نوزادِ < ۲۸ روز با بازهٔ بزرگسال سنجیده می‌شود، پس «بحرانی» شمرده نمی‌شود.
export function netUrgency(e, x, neoBili = false) {
  if (x?.level === "critical" && !neoBili) return "emergency";
  if (!neoBili && (x?.level === "marked" || x?.level === "critical" || levelGrade(x) >= 3)) return "this_week";
  return "routine";
}

// سقفِ بازه از رشتهٔ «55–170» (en dash) — عددِ جدا از refs.js نمی‌سازیم.
const upperLimit = (x) => {
  const n = String(x?.range ?? "").split(/[–-]/).map(Number).filter(Number.isFinite);
  return n.length >= 2 ? n[n.length - 1] : null;
};

// سه‌حالتهٔ N4: غایب / طبیعی / بالا-پایین. فقط برای اشاره به آزمایشِ دیگر.
function comp(e, key, fa) {
  const x = g(e, key);
  if (!x) {
    return e.ungraded?.[key] || e.noRef?.includes(key)
      ? `${fa} روی برگه هست ولی بازهٔ مرجعِ قابل‌اتکا ندارد، پس اینجا ارزیابی نشد.`
      : `${fa} روی این برگه نیست.`;
  }
  if (!x.abnormal) {
    const rc = e.referenceContext?.[key];
    if (x.printedNormal || (rc && (rc.labState !== "within" || rc.engineState !== "within"))) {
      return `${fa} ${x.value} است (بازهٔ چاپ‌شدهٔ آزمایشگاه و محدودهٔ مرجعِ آزمایار اپ درباره‌اش تفاوت دارند).`;
    }
    return `${fa} ${x.value} و در محدودهٔ طبیعی است.`;
  }
  return `${fa} ${x.value} است و ${x.dir === "high" ? "بالاتر" : "پایین‌تر"} از حد طبیعی (${x.range}).`;
}

// ── مالک‌ها: قاعده‌هایی که واقعاً دربارهٔ همان عدد حرف می‌زنند ──
export const P73_OWNERS = {
  erythro: ["erythrocytosis", "erythrocytosis_who_screen", "thal_trait_no_anemia", "microcytosis_no_anemia", "rbc_indices_implausible"],
  bilirubin: ["bilirubin_pattern", "bilirubin_emergency", "hemolysis_pattern", "cirrhosis_pattern"],
  ck: ["rhabdomyolysis_pattern", "myoglobin_abnormal", "ckmb_high", "troponin_positive", "troponin_hs_above_99th", "liver_pattern"],
  albumin: ["total_protein_abnormal", "cirrhosis_pattern", "nephrotic_pattern", "liver_synthetic_dysfunction"],
  iron: ["iron_deficiency_panel", "anemia_chronic_disease"],
  hco3: ["severe_acidosis", "high_anion_gap", "normal_ag_acidosis", "dka_pattern", "hhs_pattern"],
  pct: ["sepsis_markers"],
  ammonia: ["hyperammonemia"],
  anemia: [
    "severe_anemia_crisis", "macrocytic_anemia", "anemia_macrocytic_mds", "microcytic_anemia", "normocytic_anemia",
    "pancytopenia", "iron_deficiency_panel", "anemia_chronic_disease", "spherocytosis_likely", "overt_b12_deficiency",
    "mds_suspicion", "acute_leukemia_suspicion", "leukocytosis_with_cytopenia", "reactive_leukocytosis_with_cytopenia",
    "maha_ttp_suspicion", "hemolysis_pattern", "hgb_sex_unknown", "rbc_indices_implausible", "low_rbc_hct_without_anemia",
  ],
};

// patterns.js پس از ساختنِ RULES این را صدا می‌زند (import مستقیمِ RULES دور می‌ساخت و در TDZ می‌خورد).
let ALL = [];
export function bindP73Owners(rules) { ALL = rules; }
function anyFires(e, ids) {
  for (const id of ids) {
    const r = ALL.find((x) => x?.id === id);
    if (!r) continue;
    try { if (r.match(e)) return true; } catch { /* قاعدهٔ مالک شکست خورد ⇒ مالک حساب نمی‌شود */ }
  }
  return false;
}

const URG_RANK = { emergency: 0, soon: 1, this_week: 2, routine: 3, none: 4 };
/** خروجیِ ساخته‌شدهٔ قاعدهٔ زنده (یا null) — شاخه و فوریت را از خودِ قاعده می‌پرسیم، نه از کپیِ شرطش (M91e). */
function liveBuild(e, id) {
  const r = ALL.find((x) => x?.id === id);
  if (!r) return null;
  try { return r.match(e) ? r.build(e) : null; } catch { return null; }
}

// P110: liver_pattern CKِ «کمی» بالا را خودش گفته (ck_folded) ⇒ کارتِ جدای CK تکرار است. از قاعدهٔ زنده می‌پرسیم (M91e).
function liverFoldsCk(e) {
  const r = ALL.find((x) => x?.id === "liver_pattern");
  if (!r) return false;
  try { return !!r.match(e) && r.build(e)?.ck_folded === true; } catch { return false; }
}
function livePatternIsMuscle(e) {
  const r = ALL.find((x) => x?.id === "liver_pattern");
  if (!r) return false;
  try { return !!r.match(e) && r.build(e)?.pattern === "muscle_origin_not_liver"; } catch { return false; }
}

// ── ۱) HCT↑ / RBC↑ — WHO 2016 (معیارِ بزرگِ اولِ پلی‌سیتمی ورا): Hct > 49٪ مرد / > 48٪ زن ──
const hctRbcHigh = {
  id: "hct_rbc_high",
  // Hbِ پایین کنارِ HCT/RBCِ بالا ناهم‌خوان است (پرخونی با کم‌خونی نمی‌آید)؛ آن حالت را کم‌خونی/N18 دارد، نه این قاعده (M179c، M189c، M191b).
  match: (e) => (hi(g(e, "HCT")) || hi(g(e, "RBC"))) && !lo(g(e, "HGB")) && !anyFires(e, P73_OWNERS.erythro),
  build: (e) => {
    const hct = g(e, "HCT"), rbc = g(e, "RBC");
    const hctHi = hi(hct), rbcHi = hi(rbc);
    const cut = e.sex === "M" ? 49 : e.sex === "F" ? 48 : null;
    const urgency = hctHi ? "this_week" : "routine";
    // P175: گزارشِ کاربر — کودکِ ۴ ساله «سیگار/تستوسترون» می‌خواند. همان دروازهٔ سنیِ erythrocytosis؛ آستانهٔ WHO هم مخصوصِ بزرگسال است.
    // نوزاد جداست: نه علت‌های بزرگسال، نه علت‌های کودک، نه آستانهٔ WHO دربارهٔ او گفته می‌شود.
    const newborn = isNeonate(e.age);
    const child = isPedAge(e) && !newborn;
    // P254 (42b7e6e2): زیر ۱۲ سال خطاب به والد («کودک»)، ۱۲ تا ۱۵ سال خطاب به خود نوجوان («شما» + علت‌های اطفال بدون سیگار/تستوسترون).
    const youngChild = child && e.age < 12;
    const hctText = hctHi
      ? `هماتوکریت شما ${hct.value}٪ است (حد طبیعی ${hct.range}). هماتوکریت یعنی چند درصدِ حجمِ خون را گلبول‌های قرمز تشکیل می‌دهند؛ مقدارِ بالا یعنی خون غلیظ‌تر از معمول است. ` +
        (child || newborn ? "" : cut == null
          ? "آستانهٔ سازمان جهانی بهداشت (۲۰۱۶) برای غربالگریِ پرخونیِ مغز استخوان (پلی‌سیتمی ورا) ۴۹٪ در مرد و ۴۸٪ در زن است و جنسِ شما روی برگه معلوم نیست. "
          : hct.value > cut
            ? `این عدد از آستانهٔ ${cut}٪ هم بالاتر است که سازمان جهانی بهداشت (۲۰۱۶) برای غربالگریِ پلی‌سیتمی ورا به کار می‌برد. `
            : `این عدد از بازهٔ آزمایشگاه بالاتر است ولی از آستانهٔ ${cut}٪ سازمان جهانی بهداشت برای غربالگریِ پلی‌سیتمی ورا پایین‌تر است. `)
      : "";
    const rbcText = rbcHi
      ? `تعداد گلبول قرمز ${rbc.value} است (حد طبیعی ${rbc.range}) و بالاتر از حد طبیعی است. `
      : "";
    return {
      pattern: "hct_rbc_high",
      urgency,
      sources: ["WHO_MPN_2016"],
      headline: hctHi ? "هماتوکریت شما بالاتر از حد طبیعی است" : "تعداد گلبول قرمز شما بالاتر از حد طبیعی است",
      must_say:
        hctText + rbcText +
        (newborn ? "" : youngChild ? CHILD_RBC_CAUSES_FA + " " : child ? TEEN_RBC_CAUSES_FA + " " : "شایع‌ترین علت‌ها کم‌آبی، سیگار، آپنهٔ خواب، زندگی در ارتفاع و بعضی داروها (مثل تستوسترون) هستند؛ کمتر پیش می‌آید علت یک اختلالِ مغز استخوان باشد. ") +
        (rbcHi && !hctHi
          ? `اگر گلبول‌ها کوچک باشند، صفتِ تالاسمی هم می‌تواند تعدادشان را بالا ببرد؛ ${comp(e, K.MCV, "حجم گلبول قرمز (MCV)")} `
          : "") +
        comp(e, K.HGB, "هموگلوبین") + (hctHi ? " هماتوکریتِ خیلی بالا خون را غلیظ می‌کند و خطرِ لخته را بالا می‌برد." : ""),
      action: ACT[urgency] + (youngChild ? " اگر کودک کم‌آب بوده، آزمایش پس از آب‌رسانیِ کافی تکرار شود." : " اگر کم‌آب بودید، آزمایش پس از آب‌رسانیِ کافی تکرار شود."),
      suggest: ["تکرار CBC", "اریتروپویتین"],
      warnings: hctHi && !newborn
        ? [youngChild
          ? "اگر کودک سردردِ شدید، تاری دید، دردِ قفسهٔ سینه، تنگیِ نفس یا ضعف و بی‌حسیِ ناگهانی دارد، همان لحظه به اورژانس بروید."
          : "اگر سردردِ شدید، تاری دید، دردِ قفسهٔ سینه، تنگیِ نفس یا ضعف و بی‌حسیِ ناگهانی دارید، همان لحظه به اورژانس بروید."]
        : [],
    };
  },
};

// ── ۲) بیلی‌روبین تامِ بالا تنها — ACG 2017: بیلی‌روبینِ بالا ⇒ تفکیکِ مستقیم/غیرمستقیم و مقایسه با الگوی آنزیم‌ها ──
const bilirubinTotalAlone = {
  id: "bilirubin_total_alone",
  match: (e) => hi(g(e, "BILI_T")) && !anyFires(e, P73_OWNERS.bilirubin),
  build: (e) => {
    const b = g(e, "BILI_T");
    // P107 (L1، N20): کنارِ liver_pattern دو زمان‌بندیِ رقیب می‌آمد («این هفته» و «نوبتِ عادی») دربارهٔ یک کبد.
    //   حالا فوریت = فوری‌ترِ دو (تور و liver_pattern)، و اگر liver_pattern تعیین‌کننده است، همان دستورش.
    const own = netUrgency(e, b, isNeonate(e.age));
    const liver = liveBuild(e, "liver_pattern");
    const liverWins = liver && URG_RANK[liver.urgency] <= URG_RANK[own];
    const urgency = liverWins ? liver.urgency : own;
    const enz = [g(e, "ALT"), g(e, "AST"), g(e, "ALP")];
    const allNormal = enz.every((x) => x && !x.abnormal);
    const anyAbn = enz.some((x) => x?.abnormal);
    return {
      pattern: "bilirubin_total_alone",
      urgency,
      blocks_others: urgency === "emergency",   // همان رفتارِ تورِ بی‌توضیح برای عددِ بحرانی
      sources: ["ACG_LIVER"],
      headline: "بیلی‌روبینِ شما بالاتر از حد طبیعی است",
      must_say:
        `بیلی‌روبین تام شما ${b.value} است (حد طبیعی ${b.range}). بیلی‌روبین رنگدانه‌ای است که از تجزیهٔ گلبول‌های قرمز ساخته می‌شود، در کبد پردازش می‌شود و با صفرا دفع می‌شود؛ پس بالا بودنش سه دسته علت دارد: تخریبِ بیش‌ازحدِ گلبول قرمز، کندیِ پردازش در کبد (مثلاً سندرم ژیلبر که شایع و بی‌خطر است)، یا بیماری یا انسدادِ کبد و مجاریِ صفراوی. ` +
        "برای تفکیک، اولین قدم سنجشِ بیلی‌روبینِ مستقیم و غیرمستقیم و مقایسه با آنزیم‌های کبدی است. " +
        [comp(e, K.BILI_D, "بیلی‌روبین مستقیم"), comp(e, K.ALT, "ALT"), comp(e, K.AST, "AST"), comp(e, K.ALP, "ALP")].join(" ") + " " +
        (allNormal
          ? "طبیعی بودنِ هر سه آنزیم، افزایشِ جدا از بیلی‌روبین را بیشتر به علتِ غیرکبدی یا ژیلبر نزدیک می‌کند، ولی اثباتش نمی‌کند."
          : anyAbn
            ? "چون آنزیم‌های کبد هم خارج از محدوده‌اند، ارزیابیِ کبد و مجاریِ صفراوی اولویت دارد."
            : ""),
      action: liverWins ? liver.action : ACT[urgency],
      suggest: ["بیلی‌روبین مستقیم و غیرمستقیم", "AST", "ALP"],
      warnings: ["اگر زردیِ چشم یا پوست، ادرارِ تیره همراه با مدفوعِ کم‌رنگ، تب یا دردِ شکم دارید، منتظرِ نوبت نمانید و همان روز مراجعه کنید."],
    };
  },
};

// ── ۳) CK↑ تنها — رابدومیولیز: CK > ۵×ULN (Merck/MSD؛ مرورِ Chavez, Crit Care 2016 فقط از خلاصهٔ ثانویه) ──
const ckElevatedAlone = {
  id: "ck_elevated_alone",
  // بازبینی ۲۰۲۶-۱۰-۱۳ (N21/N4): liver_pattern فقط وقتی مالکِ CK است که شاخهٔ «از عضله نه کبد» ساخته شود؛ وگرنه (CK بالا + ALT هم بالا)
  //   رابدومیولیز زیرِ «سلول‌های کبد» می‌رفت و CK هیچ‌جا گفته نمی‌شد. شاخه را از خودِ قاعدهٔ زنده می‌پرسیم، آستانه را کپی نمی‌کنیم.
  match: (e) => hi(g(e, "CK")) && !anyFires(e, P73_OWNERS.ck.filter((id) => id !== "liver_pattern")) && !livePatternIsMuscle(e) && !liverFoldsCk(e),
  build: (e) => {
    const ck = g(e, "CK");
    const ul = upperLimit(ck);
    const mult = ul ? ck.value / ul : null;
    const big = mult != null && mult >= 5;
    // کفِ فوریت = همان نگاشتِ تورِ بی‌توضیح (CK ۳۰۰۰ «critical» ⇒ emergency بود)؛ ۵×ULN فقط بالا می‌برد، پایین نمی‌آورد (N29).
    const netU = netUrgency(e, ck, isNeonate(e.age));
    // P95 (تصمیمِ کاربر، [22]): کودکِ < ۱۶ با CK ≥ ۱۰۰۰ یا ≥ ۵×سقف ⇒ کفِ this_week (نه soon) — فقط بالا می‌برد (N29).
    const ckChild = ckChildFlag(e, ck);
    const urgency = netU === "emergency" ? "emergency" : ckChild || big || netU === "this_week" ? "this_week" : "routine";
    return {
      pattern: "ck_elevated_alone",
      urgency,
      blocks_others: urgency === "emergency",
      sources: ["MERCK_PRO"],
      headline: big ? "CK شما چند برابرِ حد طبیعی است" : "CK شما کمی بالاتر از حد طبیعی است",
      must_say:
        `CK شما ${ck.value} است (حد طبیعی ${ck.range})` + (big ? `، یعنی حدودِ ${Math.round(mult)} برابرِ حدِ بالای طبیعی` : "") + ". " + (big ? "" : ckPrintedNote(e, ck)) + "CK آنزیمی در عضله‌هاست که با آسیبِ عضله به خون می‌ریزد. " +
        (big
          ? "وقتی از حدودِ ۵ برابرِ حدِ بالا بیشتر شود، در حدِ آسیبِ قابل‌توجهِ عضله (رابدومیولیز) است که می‌تواند به کلیه آسیب بزند. "
          : "") +
        (ckChild
          ? CK_CHILD_SENTENCE + " "
          : "شایع‌ترین علت‌ها ورزشِ سنگین یا ناآشنا، ضربه، تزریقِ عضلانی، تشنج، گرمازدگی و داروهایی مثل استاتین‌ها هستند؛ " +
            (big ? "" : "اغلب با استراحتِ چند روزه و تکرارِ آزمایش پایین می‌آید. ")) +
        comp(e, K.CREAT, "کراتینین (برای سنجشِ اثر بر کلیه)"),
      action: ckChild && urgency === "this_week" ? CK_CHILD_ACTION : ACT[urgency],
      suggest: ["تکرار CK", "کراتینین", ...(ckChild ? ["آزمایش کامل ادرار", "پتاسیم"] : [])],
      // کودک: همین هشدار در CK_CHILD_ACTION هست — تکرار نشود.
      warnings: big && !ckChild
        ? ["اگر ادرارِ تیره (رنگِ چای یا کولا)، دردِ شدیدِ عضلانی، ضعفِ شدید یا کم‌شدنِ ادرار دارید، منتظرِ نوبت نمانید و همان روز به اورژانس بروید."]
        : [],
    };
  },
};

// ── ۴) آلبومین↓ تنها — Soeters, JPEN 2019: نشانه است نه بیماری؛ درمان = رفعِ علت (التهاب، کبد، دفعِ پروتئین، سوءتغذیه) ──
// مشترک با total_protein_abnormal (مالکِ آلبومینِ پایین وقتی پروتئینِ تام هم غیرطبیعی است) — یک رشته، دو خواننده (N20).
export const ALBUMIN_LOW_WARNING = "اگر تورمِ پا یا صورت، افزایشِ وزنِ ناگهانی، بزرگ‌شدنِ شکم یا تنگیِ نفس دارید، زودتر مراجعه کنید.";
const albuminLowAlone = {
  id: "albumin_low_alone",
  match: (e) => lo(g(e, "ALB")) && !anyFires(e, P73_OWNERS.albumin),
  build: (e) => {
    const a = g(e, "ALB");
    const urgency = netUrgency(e, a);
    return {
      pattern: "albumin_low_alone",
      urgency,
      blocks_others: urgency === "emergency",   // همان رفتارِ تورِ بی‌توضیح برای عددِ بحرانی
      sources: ["SOETERS_HYPOALB_2019"],
      headline: "آلبومینِ شما پایین‌تر از حد طبیعی است",
      must_say:
        `آلبومین شما ${a.value} است (حد طبیعی ${a.range}). آلبومین مهم‌ترین پروتئینِ خون است و آب را داخل رگ نگه می‌دارد. پایین بودنش خودش بیماری نیست؛ نشانه‌ای است از یک علتِ دیگر: التهاب یا بیماریِ مزمن و عفونت (شایع‌ترین علت)، بیماریِ کبد (کبد آلبومین می‌سازد)، دفعِ پروتئین از راهِ کلیه یا روده، سوءتغذیه، و رقیق‌شدنِ خون با مایعاتِ زیاد. ` +
        "آلبومین به‌تنهایی نمی‌گوید کدام‌یک؛ پزشک معمولاً پروتئینِ ادرار، آنزیم‌های کبد، CRP و وضعیتِ تغذیه را کنارش می‌بیند. درمانِ اصلی رفعِ علت است، نه تزریقِ آلبومین.",
      action: ACT[urgency],
      suggest: ["CRP", "AST"],
      warnings: [ALBUMIN_LOW_WARNING],
    };
  },
};

// ── P110: آلبومین↑ تنها — گزارشِ کاربر ۲۰۲۶-۱۰-۱۶ (آلبومینِ ۵٫۳ با حدِ ۵ به «توضیحِ آماده نداریم» می‌رفت، N1/N18) ──
// آلبومینِ بالا علتِ بیماری‌زای مستقلی ندارد: معمولاً از غلیظ‌شدنِ خون است (کم‌آبی، یا بستنِ طولانیِ تورنیکه هنگامِ خون‌گیری؛
//   همان stasis_protein در preanalytical.js). پروتئینِ تامِ غیرطبیعی مالکِ خودش را دارد (total_protein_abnormal). فوریت = کفِ تور (N29).
const albuminHighAlone = {
  id: "albumin_high_alone",
  match: (e) => hi(g(e, "ALB")) && !anyFires(e, ["total_protein_abnormal"]),
  build: (e) => {
    const a = g(e, "ALB");
    const urgency = netUrgency(e, a);
    return {
      pattern: "albumin_high_alone",
      urgency,
      headline: "آلبومینِ شما کمی بالاتر از حد طبیعی است",
      must_say: `آلبومین شما ${a.value} است (حد طبیعی ${a.range}). آلبومینِ بالا معمولاً از غلیظ‌شدنِ خون است — کم‌آبی هنگامِ نمونه‌گیری، بستنِ طولانیِ بند (تورنیکه)، ورزشِ اخیر یا ناشتاییِ طولانی — و به‌تنهایی نشانهٔ بیماری نیست.`,
      // P110-ج (تصمیمِ کاربر): کمتر از ۱۰٪ بالای حد ⇒ فقط جدول (table_only: جدولِ «همهٔ آزمایش‌ها» عددش را دارد، خطِ جدا نه).
      ...(urgency === "routine" && a.value <= 1.1 * parseFloat(String(a.range).split("–")[1]) ? { table_only: true } : {}),
      ...(urgency === "routine" ? { info: true, minor_line: `آلبومین ${a.value} (حد طبیعی ${a.range}): کمی بالا؛ معمولاً از کم‌آبیِ هنگامِ نمونه‌گیری است و به‌تنهایی معنای بیماری ندارد` } : {}),
      action: ACT[urgency],
      suggest: [],
      warnings: [],
      explains: ["ALB"],
    };
  },
};

// ── P110-ب: آهنِ سرمِ پایینِ تنها — تصمیمِ کاربر ۲۰۲۶-۱۰-۱۶ («پیشنهادِ آهن اجرا کن») ──
// «Fe 40، Hb 15» به «برای این ترکیب توضیح آماده‌ای نداریم» می‌رفت (N1/N18). آهنِ سرم به‌تنهایی کمبود را نشان نمی‌دهد: در طولِ روز
// و بعد از غذا زیاد نوسان دارد و در التهاب پایین می‌آید؛ ذخیره را فریتین می‌گوید. بی‌عدد و بی‌آستانهٔ تازه — «پایین» از refs.js.
// مالکانِ آهن و کم‌خونی (iron_deficiency_panel، anemia_chronic_disease، قاعده‌های کم‌خونی) اولویت دارند (N20). فوریت = کفِ تور (N29).
const ironLowAlone = {
  id: "iron_low_alone",
  match: (e) => lo(g(e, K.IRON)) && !anyFires(e, [...P73_OWNERS.iron, ...P73_OWNERS.anemia]),
  build: (e) => {
    const fe = g(e, K.IRON), fer = g(e, K.FERRITIN);
    const urgency = netUrgency(e, fe);
    // فریتینِ نمره‌دار اینجا پایین نیست (وگرنه iron_deficiency_panel مالک بود)؛ چاپ‌شدهٔ بی‌نمره ⇒ ungradedFa (N4)؛ غایب ⇒ درخواست.
    const ferU = !fer ? ungradedFa(e, K.FERRITIN, "فریتین") : null;
    const ferSentence = fer
      ? `فریتینِ همین برگه ${fer.value} است (حد طبیعی ${fer.range}) و ذخیرهٔ آهن را کم نشان نمی‌دهد؛ آهنِ سرمِ پایین کنارِ فریتینِ غیرِپایین بیشتر از نوسانِ روزانه، نمونهٔ غیرناشتا یا التهاب و عفونتِ اخیر است.`
      : ferU ? `${ferU}؛ فریتین ذخیرهٔ آهن را نشان می‌دهد و برای قضاوت لازم است.`
        : "فریتین (ذخیرهٔ آهن) روی این برگه نیست؛ همان است که روشن می‌کند واقعاً کمبودِ آهن هست یا نه.";
    const needFer = !fer;
    const quiet = !needFer && urgency === "routine";
    return {
      pattern: "iron_low_alone",
      urgency,
      headline: "آهنِ سرمِ شما پایین‌تر از حد طبیعی است",
      must_say: `آهنِ سرمِ شما ${fe.value} است (حد طبیعی ${fe.range}). آهنِ سرم به‌تنهایی کمبودِ آهن را نشان نمی‌دهد: در طولِ روز و بعد از غذا زیاد بالا و پایین می‌رود و در التهاب یا عفونت هم پایین می‌آید. ${ferSentence}`,
      ...(quiet ? { info: true, minor_line: `آهنِ سرم ${fe.value} (حد طبیعی ${fe.range}): پایین، ولی فریتینِ ${fer.value} ِ همین برگه کمبودِ ذخیره را نشان نمی‌دهد` } : {}),
      action: needFer ? (urgency === "routine" ? "در نوبتِ عادی با پزشک مطرح کنید و آزمایش فریتین را بخواهید." : ACT[urgency]) : ACT[urgency],
      suggest: needFer && !ferU ? ["فریتین"] : [],
      warnings: needFer ? ["بدون تجویز پزشک قرص آهن نخورید؛ تا فریتین معلوم نشود، معلوم نیست کمبودی هست."] : [],
      explains: ["IRON"],
    };
  },
};

// P134-۴/۵ (specs/022؛ Tietz فصلِ ۳۷ ص ۷۱۳–۷۱۴، خلاصهٔ تأییدنشده): TSAT > ۴۵٪ زودترین نشانهٔ انباشتِ آهن؛ در هموکروماتوز،
//   فریتینِ < ۱۰۰۰ با ASTِ طبیعی سیروز را بعید می‌کند ⇒ بالای ۱۰۰۰ یک جملهٔ کبد (فوریت دست‌نخورده).
const TSAT_EARLY_OVERLOAD_ABOVE = 45;
const FERRITIN_LIVER_CHECK_ABOVE = 1000;
const tsatUpperBorder = (ts) => !!(ts && !ts.abnormal && ts.value > TSAT_EARLY_OVERLOAD_ABOVE);
function ferritinLiverClause(e) {
  const ast = g(e, "AST");
  const astTxt = !ast ? "AST روی این برگه نیست." : hi(ast) ? `AST شما هم ${ast.value} (حد طبیعی ${ast.range}) و بالاست.` : `AST شما ${ast.value} و در محدودهٔ طبیعی است.`;
  return `فریتینِ شما از ${FERRITIN_LIVER_CHECK_ABOVE} بیشتر است. اگر علتِ آن انباشتِ آهن باشد، فریتینِ زیرِ ${FERRITIN_LIVER_CHECK_ABOVE} همراه با AST طبیعی آسیبِ جدیِ کبد را بعید می‌کند، ولی بالای این حد چنین اطمینانی نیست و پزشک کبد را هم بررسی می‌کند. ${astTxt} `;
}

// ── ۵+۶) فریتین↑ / TSAT↑ — EASL 2022: TSAT > 45٪ و فریتین > 200 (زن) | TSAT > 50٪ و فریتین > 300 (مرد) ⇒ بارِ آهنِ احتمالی ──
const ironMarkersHigh = {
  id: "iron_markers_high",
  // P134-۴ (specs/022، تصمیمِ کاربر ۲۰۲۶-۱۱-۱۱؛ Tietz فصلِ ۳۷ ص ۷۱۳، خلاصهٔ تأییدنشده): اشباعِ ترانسفرینِ > ۴۵٪ ولی داخلِ بازهٔ موتور
  //   (۲۰–۵۵) هیچ یافته‌ای نمی‌گرفت. شاخهٔ دومِ match، نه تغییرِ refs.js (N22). فوریت routine.
  match: (e) => (hi(g(e, "FERRITIN")) || hi(g(e, "TSAT")) || tsatUpperBorder(g(e, "TSAT"))) && !anyFires(e, P73_OWNERS.iron),
  build: (e) => {
    const fer = g(e, "FERRITIN"), ts = g(e, "TSAT");
    const feHi = hi(fer), tsHi = hi(ts), tsBorder = tsatUpperBorder(ts);
    const feCut = e.sex === "M" ? 300 : e.sex === "F" ? 200 : null;
    const tsCut = e.sex === "M" ? 50 : e.sex === "F" ? 45 : null;
    const provisional = feCut != null && fer && ts && fer.value > feCut && ts.value > tsCut;
    const urgency = provisional ? "this_week" : "routine";
    return {
      pattern: "iron_markers_high",
      urgency,
      sources: ["EASL_HH_2022"],
      headline: feHi && tsHi ? "فریتین و اشباعِ ترانسفرینِ شما بالاترند" : feHi ? "فریتینِ شما بالاتر از حد طبیعی است"
        : tsBorder ? "اشباعِ ترانسفرینِ شما در بخشِ بالای محدوده است" : "اشباعِ ترانسفرینِ شما بالاتر از حد طبیعی است",
      must_say:
        (feHi
          ? `فریتین شما ${fer.value} است (حد طبیعی ${fer.range}). فریتین علاوه بر ذخیرهٔ آهن، با التهاب، عفونت، بیماریِ کبد (مثل کبد چرب${isYoungChild(e) ? "" : " یا الکل"})، چاقی و سندرمِ متابولیک و بعضی سرطان‌ها هم بالا می‌رود؛ در بیشترِ موارد علتش همین‌هاست نه انباشتِ آهن. `
          : "") +
        (tsHi
          ? `اشباعِ ترانسفرین شما ${ts.value}٪ است (حد طبیعی ${ts.range}). این عدد نشان می‌دهد چند درصد از ظرفیتِ آهن‌بریِ خون پر است و برخلافِ فریتین با التهاب بالا نمی‌رود؛ ولی تغییرپذیریِ زیادی دارد (مصرفِ قرصِ آهن و خون‌گیریِ غیرناشتا اثر می‌گذارند)، پس برای تفسیر بهتر است ناشتا و بدونِ مکملِ آهن تکرار شود. `
          : "") +
        (feHi && fer.value > FERRITIN_LIVER_CHECK_ABOVE ? ferritinLiverClause(e) : "") +
        (tsBorder
          ? (() => {
            const rc = e.referenceContext?.TSAT;
            const labNote = rc?.lab
              ? (rc.labState === "high"
                ? `بالاتر از بازهٔ چاپ‌شدهٔ آزمایشگاه (${rc.lab}) و بالای ${TSAT_EARLY_OVERLOAD_ABOVE}٪`
                : `داخلِ بازهٔ چاپ‌شدهٔ آزمایشگاه (${rc.lab}) ولی بالای ${TSAT_EARLY_OVERLOAD_ABOVE}٪`)
              : `داخلِ محدودهٔ مرجعِ آزمایار اپ (${ts.range}) ولی بالای ${TSAT_EARLY_OVERLOAD_ABOVE}٪`;
            return `اشباعِ ترانسفرین شما ${ts.value}٪ است؛ ${labNote}، که در منابعِ بیوشیمیِ بالینی حساس‌ترین نشانهٔ زودرسِ انباشتِ آهن شمرده می‌شود. یک نوبتِ تنها کافی نیست: این عدد با قرصِ آهن و نمونهٔ غیرناشتا هم بالا می‌رود، پس بهتر است ناشتا و بدونِ مکملِ آهن تکرار شود. `;
          })()
          : "") +
        (!feHi ? comp(e, K.FERRITIN, "فریتین") + " " : "") + (!tsHi && !tsBorder ? comp(e, K.TSAT, "اشباعِ ترانسفرین") + " " : "") +
        (provisional
          ? `هر دو عدد از آستانه‌های راهنمای EASL (اشباعِ ترانسفرین > ${tsCut}٪ و فریتین > ${feCut}) بالاترند، که یعنی بارِ آهنِ احتمالی (مثلاً هموکروماتوز ارثی)؛ قدمِ بعد آزمایشِ ژنِ HFE و بررسیِ کبد است. `
          : feHi && tsHi
            ? "وقتی هر دو بالا باشند، بررسیِ بارِ آهن (و آزمایشِ ژنِ HFE اگر آستانه‌های راهنما رد شود) مطرح می‌شود؛ جنسِ شما روی برگه معلوم نیست پس آستانه‌ها را نمی‌سنجیم. "
            : "") +
        comp(e, K.CRP, "CRP"),
      action: ACT[urgency],
      suggest: provisional ? ["پنل کامل آهن", "ژن HFE (هموکروماتوز)"] : ["پنل کامل آهن"],
      warnings: feHi ? ["اگر تب، لرز، کاهشِ وزنِ ناخواسته، زردی یا دردِ شکم دارید، زودتر مراجعه کنید."] : [],
    };
  },
};

// ── ۷) T4 تام (هر دو جهت) — ATA 2016: T4 تام به پروتئینِ حامل (TBG)، بارداری، بیوتین حساس است؛ تفسیر با TSH و FT4 ──
const totalT4Abnormal = {
  id: "total_t4_abnormal",
  match: (e) => !!g(e, "T4")?.abnormal,
  build: (e) => {
    const t = g(e, "T4");
    const high = t.dir === "high";
    const tshFt4Abn = !!(g(e, "TSH")?.abnormal || g(e, "FT4")?.abnormal);
    return {
      pattern: "total_t4_abnormal",
      urgency: "routine",
      sources: ["ATA_HYPER_2016"],
      headline: `T4 تامِ شما ${high ? "بالاتر" : "پایین‌تر"} از حد طبیعی است`,
      must_say:
        `T4 تام شما ${t.value} است (حد طبیعی ${t.range}) و ${high ? "بالاتر" : "پایین‌تر"} از حد طبیعی است. T4 تام مجموعِ T4ِ آزاد و T4ِ چسبیده به پروتئین‌های حامل است (بیش از ۹۹٪ آن چسبیده است)؛ پس هم با بیماریِ تیروئید و هم با مقدارِ پروتئینِ حامل (TBG) عوض می‌شود. ` +
        (high
          ? "بارداری، استروژن و بعضی حالت‌های ارثی TBG را بالا می‌برند و T4 تام را بالا نشان می‌دهند بی‌آنکه تیروئید پرکار باشد؛ مکملِ بیوتین هم می‌تواند نتیجه را کاذب کند. " +
            (e.pregnant === true ? "چون باردار هستید، T4 تام به‌طور طبیعی از بازهٔ عموم بالاتر می‌رود. " : "")
          : "بیماریِ شدید، از دست رفتنِ پروتئین (مثلاً در بیماریِ کلیه) و بعضی داروها آن را پایین می‌آورند؛ البته کم‌کاریِ تیروئید هم یک علت است. ") +
        "برای تفسیرِ درست TSH و T4ِ آزاد (FT4) لازم‌اند: " + comp(e, K.TSH, "TSH") + " " + comp(e, K.FT4, "FT4"),
      action: tshFt4Abn ? "" : "در نوبتِ عادی با پزشک مطرح کنید و آزمایش TSH و FT4 را بخواهید.",
      suggest: ["TSH و FT4"],
      warnings: [],
    };
  },
};

// ── ۸) HCO3↓ متوسط (بالای آستانهٔ اورژانس) — KDIGO 2024: اسیدوزِ CKD ≤ 22؛ قلیا فقط < 18 ──
// بازبینیِ Opus (M1، N29): فوریتِ بی‌کربناتِ پایین یک تعریف دارد؛ blood_ph_abnormal وقتی جای این قاعده را می‌گیرد (pHِ بالا) همین را کف می‌گیرد.
function bicarbUrgency(e, h) {
  // ۱۸ آستانهٔ KDIGOِ بزرگسال است؛ زیر ۱۶ سال بازهٔ کودکان از PED_REFS می‌آید و عددِ ثابت نمی‌خورد (N23).
  const adult = e.age == null || e.age >= 16;
  return adult && h.value < 18 ? "this_week" : "routine";
}
// P173 (specs/028 US2): کتونی که روی همین برگه هست از فهرستِ آزمایش‌های پزشک بیرون می‌رود (N8) و گفته می‌شود چه نشان می‌دهد (N21).
//   بیرون از build است (RULE_READS، N56).
function bicarbWorkupFa(e, lead) {
  const kr = ketoneReading(e);
  if (kr.state === "none") return `${lead}کراتینین و قند و کتون`;
  return `${lead}کراتینین و قند`;
}
function bicarbKetoneTail(e) {
  const c = bicarbKetoneClauseFa(ketoneReading(e));
  return c ? c + " " : "";
}
// ── specs/028 US5: کلرِ غیرطبیعیِ بی‌مالک — پیش‌تر «توضیح آماده‌ای نداریم» (N1/N18). فوریت = کفِ تور (N29). ──
// متن‌ها: specs/028-acid-base-ch36/contracts/findings.md. همراه‌ها بیرون از build (RULE_READS، N56)، سه‌حالته (N4).
const CL_PARTNERS = [["NA", "سدیم"], ["HCO3", "بی‌کربنات"]];
function clPartnersFa(e) {
  return CL_PARTNERS.map(([k, fa]) => {
    const x = g(e, k);
    if (!x) return `${fa} روی این برگه نیست`;
    return x.abnormal ? `${fa} ${x.value} ${x.dir === "high" ? "بالاتر" : "پایین‌تر"} از حد طبیعی است` : `${fa} ${x.value} در محدوده است`;
  }).join(" و ");
}
// مالک‌هایی که کلر را در متنِ خودشان نقل می‌کنند: اسیدوزِ با شکافِ طبیعی (کلرِ بالا) و آلکالوزِ متابولیک (کلرِ پایین).
const chlorideAlone = {
  id: "chloride_abnormal_alone",
  match: (e) => {
    const cl = g(e, "CL");
    if (!cl?.abnormal) return false;
    return !(hi(cl) && anyFires(e, ["normal_ag_acidosis"])) && !(lo(cl) && anyFires(e, ["metabolic_alkalosis"]));
  },
  build: (e) => {
    const cl = g(e, "CL");
    const urgency = netUrgency(e, cl);
    const high = cl.dir === "high";
    return {
      pattern: "chloride_abnormal_alone",
      urgency,
      headline: high ? "کلرِ خونِ شما بالاتر از حد طبیعی است" : "کلرِ خونِ شما پایین‌تر از حد طبیعی است",
      must_say:
        `کلرِ خون شما ${cl.value} است (حد طبیعی ${cl.range}) و ${high ? "بالاتر" : "پایین‌تر"} از حد طبیعی. ` +
        (high
          ? "از علت‌های آن کم‌آبی، اسهال، دریافتِ سرمِ نمکی، دیابتِ بی‌مزه و تنفسِ بیش از حد است. "
          : "از علت‌های آن استفراغِ طولانی، تخلیهٔ معده با سوند، دفع از راهِ کلیه و جبرانِ یک مشکلِ تنفسی است. ") +
        "این عدد به‌تنهایی تشخیصی نمی‌دهد. " +
        `کلر همراهِ سدیم و بی‌کربنات معنا پیدا می‌کند؛ ${clPartnersFa(e)}.`,
      action: ACT[urgency],
      suggest: [],
      warnings: [],
      explains: ["CL"],
    };
  },
};

const BICARB_WARNING = "اگر تنفسِ تند و عمیق، تهوع و استفراغِ مداوم، خواب‌آلودگیِ غیرعادی یا گیجی پیدا شد، همان لحظه به اورژانس بروید.";
const bicarbonateLow = {
  id: "bicarbonate_low_moderate",
  // P107 (L13): کنارِ pHِ خونِ بالا، بی‌کربناتِ پایین جبران است نه «اسیدوزِ متابولیک»؛ blood_ph_abnormal عددش را نقل می‌کند.
  match: (e) => lo(g(e, "HCO3")) && !hi(g(e, "PH")) && !anyFires(e, P73_OWNERS.hco3),
  build: (e) => {
    const h = g(e, "HCO3");
    const urgency = bicarbUrgency(e, h);
    // P171: pHِ در محدوده (یا PCO2ِ پایین بی‌pH) ⇒ «اسیدوزِ متابولیک» گفته نمی‌شود و pHِ روی برگه دوباره خواسته نمی‌شود (N8).
    if (acidBaseDoubt(e)) {
      return {
        pattern: "bicarbonate_low_moderate",
        urgency,
        headline: "بی‌کربناتِ خونِ شما پایین‌تر از حد طبیعی است",
        must_say:
          `${acidBaseNeutralFa(e)} نمونه‌ای که دیر به آزمایشگاه برسد هم بی‌کربنات را کمی پایین نشان می‌دهد. ` +
          bicarbWorkupFa(e, "برای معلوم‌شدنِ علت، پزشک معمولاً سدیم و کلر (برای شکافِ آنیونی)، ") + " را هم می‌سنجد. " + bicarbKetoneTail(e) +
          comp(e, K.CREAT, "کراتینین"),
        action: ACT[urgency],
        suggest: ["الکترولیت‌ها", "کراتینین و eGFR"],
        warnings: [BICARB_WARNING],
      };
    }
    return {
      pattern: "bicarbonate_low_moderate",
      urgency,
      sources: ["KDIGO_CKD"],
      headline: "بی‌کربناتِ خونِ شما پایین‌تر از حد طبیعی است",
      must_say:
        `بی‌کربنات خون شما ${h.value} است (حد طبیعی ${h.range}). بی‌کربنات «بافرِ» خون است و کاهشش یعنی ممکن است بدن اسیدِ اضافه داشته باشد (اسیدوزِ متابولیک). شایع‌ترین علت‌ها بیماریِ کلیه، اسهالِ شدید، کتواسیدوز (در دیابتِ کنترل‌نشده)، تجمعِ لاکتات و بعضی داروها یا مسمومیت‌هاست. ` +
        "راهنمای KDIGO در بیماریِ مزمنِ کلیه بی‌کربناتِ ۲۲ و کمتر را اسیدوز می‌شمارد. نمونه‌ای که دیر به آزمایشگاه برسد هم بی‌کربنات را کمی پایین نشان می‌دهد. " +
        bicarbWorkupFa(e, "برای معلوم‌شدنِ علت، پزشک معمولاً pHِ خون، سدیم و کلر (برای شکافِ آنیونی)، ") + " را می‌خواهد. " + bicarbKetoneTail(e) +
        comp(e, K.CREAT, "کراتینین"),
      action: ACT[urgency],
      suggest: ["الکترولیت‌ها", "کراتینین و eGFR"],
      warnings: [BICARB_WARNING],
    };
  },
};

// ── ۹) PCT بینابینی (≥ بازه و < ۲) — سازندهٔ کیت (B·R·A·H·M·S): 0.5–<2 «ممکن»؛ تکرار پس از ۶–۲۴ ساعت ──
const pctIntermediate = {
  id: "pct_intermediate",
  match: (e) => hi(g(e, "PCT_SEPSIS")) && !anyFires(e, P73_OWNERS.pct),
  build: (e) => {
    const p = g(e, "PCT_SEPSIS");
    return {
      pattern: "pct_intermediate",
      urgency: "this_week",
      sources: ["BRAHMS_PCT"],
      headline: "پروکلسی‌تونینِ شما کمی بالاتر از حد طبیعی است",
      must_say:
        `پروکلسی‌تونین (PCT) شما ${p.value} است (حد طبیعی ${p.range}). PCT پروتئینی است که در عفونت‌های باکتریاییِ منتشر در خون بالا می‌رود. مقدارِ ۰٫۵ تا کمتر از ۲ یعنی عفونتِ منتشر ممکن است، ولی حالت‌های دیگر (جراحی یا ضربهٔ اخیر، سوختگی، بیماریِ کلیه و گاهی التهاب‌های غیرعفونی) هم PCT را کمی بالا می‌برند؛ پس این عدد به‌تنهایی حکم نیست و با علائم و معاینه خوانده می‌شود. ` +
        "اگر نمونه خیلی زود پس از شروعِ عفونت گرفته شده باشد، توصیهٔ سازندهٔ کیت سنجشِ دوبارهٔ PCT پس از ۶ تا ۲۴ ساعت است. " +
        [comp(e, K.WBC, "گلبول سفید (WBC)"), comp(e, K.CRP, "CRP")].join(" "),
      action: ACT.this_week,
      suggest: ["تکرار PCT", "CRP", "CBC کامل با شمارش گلبول‌های سفید"],
      warnings: ["اگر تب، لرز، تپشِ قلبِ تند یا تنگیِ نفس دارید، منتظرِ نوبت نمانید و همان روز به پزشک یا اورژانس مراجعه کنید."],
    };
  },
};

// ── ۱۰) NH3↑ خفیف (زیرِ آستانهٔ اورژانس) — AASLD/EASL 2014: آمونیاکِ بالا به‌تنهایی ارزشِ تشخیصی ندارد؛ نمونه‌گیری حساس است ──
const ammoniaMildHigh = {
  id: "ammonia_mild_high",
  match: (e) => hi(g(e, "NH3")) && !anyFires(e, P73_OWNERS.ammonia),
  build: (e) => {
    const a = g(e, "NH3");
    return {
      pattern: "ammonia_mild_high",
      urgency: "routine",
      sources: ["AASLD_EASL_HE_2014"],
      headline: "آمونیاکِ خونِ شما کمی بالاتر از حد طبیعی است",
      must_say:
        `آمونیاکِ خون شما ${a.value} است (حد طبیعی ${a.range}). آمونیاک را کبد از خون پاک می‌کند. راهنمای انجمن‌های کبد (AASLD و EASL) می‌گوید آمونیاکِ بالا به‌تنهایی برای تشخیص یا مرحله‌بندیِ آسیبِ مغزیِ ناشی از کبد (انسفالوپاتیِ کبدی) ارزشی ندارد و قضاوت بر پایهٔ علائم است. ` +
        "نتیجه به شیوهٔ نمونه‌گیری هم حساس است: نمونه باید فوراً روی یخ برود و ظرفِ ۱۵ دقیقه جدا شود، وگرنه عدد کاذب بالا می‌رود (در دمای اتاق ظرفِ دو ساعت می‌تواند دو برابر شود)؛ " + (isYoungChild(e) ? "مشت‌کردنِ دست و بستنِ تورنیکه" : "مشت‌کردنِ دست، بستنِ تورنیکه و سیگار") + " هم اثر دارند. " +
        "پس این عدد را با علائم و آنزیم‌های کبد بخوانید و اگر شک دارید با نمونه‌گیریِ درست تکرارش کنید. " +
        [comp(e, K.ALT, "ALT"), comp(e, K.AST, "AST")].join(" "),
      action: ACT.routine,
      suggest: ["تکرار آمونیاک با نمونه‌گیریِ استاندارد"],
      warnings: ["اگر گیجی، خواب‌آلودگیِ غیرعادی، تغییرِ ناگهانیِ رفتار یا ناتوانی در تمرکز دارید (به‌ویژه با بیماریِ کبد)، همان روز به اورژانس بروید."],
    };
  },
};

// ── ۱۱) Hb↓ تنها (بی‌شاخصِ MCV؛ مسیرِ ورودِ دستی) — WHO: آستانهٔ کم‌خونی و شدت (بزرگسالِ غیرباردار) ──
// بازبینیِ ۲۰۲۶-۱۰-۰۴: همان تابعِ مشترکِ patterns_utils.js؛ سنِ نامعلوم هنوز درجه نمی‌دهد (N4: درجه از سنِ حدسی نمی‌آید).
function whoSeverity(e, hb) {
  return e.age == null ? null : anemiaSeverityFa(e, hb);
}
// برگهٔ HIS (۲۰۲۶-۱۱-۱۱، P137): Hctِ پایینِ همان برگه زیرِ کارتِ کم‌خونی در «توضیح نداریم» می‌افتاد (N18).
//   «هم‌سو» فقط وقتی دو عدد با هم جورند (Hb÷Hct×۱۰۰ = MCHC در ۲۸–۳۸)؛ Hct ۱۸ کنارِ Hb ۹ جور نیست و در تورِ بی‌توضیح می‌ماند (M179c).
//   ⚠️ عمداً بیرون از build: RULE_READS سورسِ قاعده را می‌خواند و نامِ کلید در آن، Hctِ ناسازگار را هم «پوشش‌داده» می‌کرد؛
//   این‌جا پوشش فقط از متنِ دیده‌شده می‌آید.
function concordantLowHctLine(e, hb) {
  const h = g(e, "HCT");
  if (!lo(h) || !(h.value > 0)) return "";
  const mchc = hb.value / h.value * 100;
  return mchc >= 28 && mchc <= 38 ? `هماتوکریت هم ${h.value} است (حد طبیعی ${h.range}) و هم‌سو با هموگلوبینِ پایین است. ` : "";
}
const anemiaHbAlone = {
  id: "anemia_hb_alone",
  match: (e) => lo(g(e, "HGB")) && !anyFires(e, P73_OWNERS.anemia),
  build: (e) => {
    const hb = g(e, "HGB");
    // شیرخوارِ زیرِ ۶ ماه درجه ندارد ⇒ دست‌کم this_week (بازبینیِ ۲۰۲۶-۱۰-۰۴)؛ اورژانسِ عددِ بحرانی دست‌نخورده.
    let urgency = netUrgency(e, hb);
    if (urgency === "routine" && infantAnemiaNoGrade(e)) urgency = "this_week";
    // M8 (تصمیمِ کاربر ۲۰۲۶-۱۰-۱۳، P106): Hb ≤ ۸٫۵ِ تنها «نوبتِ عادی» بود، حال آن‌که همان عدد کنارِ MCV this_week می‌گرفت
    //   (normocytic_anemia) — هرچه برگه ناقص‌تر، فوریت کمتر (N19). کف، نه سقف.
    // P107 (L12، تصمیمِ کاربر ۲۰۲۶-۱۰-۱۳): کف از ۸٫۵ به زیرِ ۱۰ رفت (WHO: Hb < ۱۰ دست‌کم «متوسط» است، برای همهٔ گروه‌ها جز
    //   زیرِ ۵ سال/بارداری که ۷–۹٫۹ است). کف، نه سقف.
    if (urgency === "routine" && hb.value < 10) urgency = "this_week";
    // P107 (L12): در بارداری Hb < ۹ ⇒ ارجاعِ صریح به پزشکِ زنان/ماما در همین هفته (جمله، نه فوریتِ تازه).
    const pregLow = !!e.pregnant && hb.value < 9;
    const sev = whoSeverity(e, hb.value);
    const hctLine = concordantLowHctLine(e, hb);
    return {
      pattern: "anemia_hb_alone",
      urgency,
      blocks_others: urgency === "emergency",   // همان رفتارِ تورِ بی‌توضیح برای عددِ بحرانی
      sources: ["WHO_ANAEMIA"],
      headline: "هموگلوبینِ شما پایین‌تر از حد طبیعی است (کم‌خونی)",
      must_say:
        `هموگلوبین شما ${hb.value} است (حد طبیعی ${hb.range})؛ یعنی کم‌خونی. ` +
        (sev ? `بر پایهٔ طبقه‌بندیِ سازمان جهانی بهداشت برای سن${e.pregnant ? " و بارداریِ" : "ِ"} شما، این کم‌خونیِ ${sev} است. ` : "") +
        hctLine +
        (onCancer(e) ? `${CHEMO_COUNTS_FA} ` : "") +   // P219
        "هموگلوبین به‌تنهایی علت را نمی‌گوید. برای پیدا کردنِ علت معمولاً حجمِ گلبول قرمز (MCV) و بقیهٔ شاخص‌های CBC، فریتین (ذخیرهٔ آهن)، رتیکولوسیت، و در صورتِ لزوم B12 و فولات خواسته می‌شود؛ چون درمانِ هر نوع فرق دارد و بدونِ دانستنِ علت نباید خودسرانه قرصِ آهن شروع کرد. " +
        comp(e, K.MCV, "حجم گلبول قرمز (MCV)") + " " + comp(e, K.FERRITIN, "فریتین") +
        (anemiaInflammationFa(e) ? ` ${anemiaInflammationFa(e).trim()}` : ""),
      action: pregLow && urgency === "this_week"
        ? "این هفته با پزشکِ زنان یا مامای خود مطرح کنید؛ کم‌خونی در این حد در بارداری نیاز به بررسی و درمانِ زودتر دارد."
        : onCancer(e) && urgency === "this_week" ? ONCO_ACTION_WEEK
        : ACT[urgency],
      ...(onCancer(e) ? { applied_conditions: ["cancer"] } : {}),
      suggest: ["شاخص‌های گلبول قرمز (MCV، MCH)", "فریتین", "رتیکولوسیت", ...anemiaInflammationSuggest(e)],
      warnings: [`اگر ضعفِ شدید، تپشِ قلبِ تند، تنگیِ نفس، سرگیجه یا دردِ قفسهٔ سینه دارید، یا خونریزی (مدفوعِ سیاه${mayMenstruate(e) || isNeonate(e.age) ? "، قاعدگیِ بسیار زیاد" : ""}) دارید، زودتر مراجعه کنید.`],
    };
  },
};

// ── ۱۲) RDW-CV/RDW-SD بالا (بی‌کم‌خونی/الگوی گلبول قرمزِ دیگر) — تصمیمِ کاربر ۲۰۲۶-۱۰-۰۴ (P83) ──
// ⚠️ هیچ آستانهٔ تازه‌ای نیست: «بالا» یعنی بالای بازهٔ مرجعِ موتور. متنِ علت‌ها دانشِ عمومیِ درسنامه‌ای است و منبعِ بازشده ندارد
//    (`sources` خالی؛ MEDICAL_RULES.md P83). وقتی هر قاعدهٔ کم‌خونی/گلبول قرمز فعال باشد، همان مالک است (M313).
const rdwHigh = {
  id: "rdw_high",
  match: (e) =>
    (hi(g(e, "RDW_CV")) || hi(g(e, "RDW_SD"))) &&
    !anyFires(e, [...P73_OWNERS.anemia, ...P73_OWNERS.erythro]),
  build: (e) => {
    const xs = [g(e, "RDW_CV"), g(e, "RDW_SD")].filter(hi);
    const urgency = "routine";
    const list = xs.map((x) => `${faName(x.test)} ${x.value} (حد طبیعی ${x.range})`).join(" و ");
    return {
      pattern: "rdw_high",
      urgency,
      no_neonatal_floor: true,   // تصمیمِ P57 (M221f): RDW تنها کفِ نوزادی نمی‌گیرد
      headline: "پهنای توزیعِ گلبول قرمز (RDW) شما بالاتر از حد طبیعی است",
      must_say:
        `${list} بالاتر از حد طبیعی است. RDW نشان می‌دهد اندازهٔ گلبول‌های قرمز چقدر با هم فرق دارد؛ عدد بالا یعنی گلبول‌ها یک‌اندازه نیستند. ` +
        "این شاخص به‌تنهایی بیماری را نشان نمی‌دهد. شایع‌ترین علت‌ها کمبود آهن (گاهی پیش از آنکه هموگلوبین پایین بیاید)، کمبود ویتامین B12 یا فولات، و کمبودِ هم‌زمانِ چند ماده است؛ " +
        "تزریق خونِ اخیر و بعضی بیماری‌های کبد و مغز استخوان هم می‌توانند آن را بالا ببرند. " +
        [comp(e, K.HGB, "هموگلوبین"), comp(e, K.MCV, "حجم گلبول قرمز (MCV)"), comp(e, K.FERRITIN, "فریتین")].join(" "),
      action: ACT[urgency],
      suggest: ["فریتین", "ویتامین B12", "رتیکولوسیت"],
      warnings: [],
    };
  },
};

// ── ۱۳) TIBC بالا / پایین — تصمیمِ کاربر ۲۰۲۶-۱۰-۰۴ (P83). مالک: الگوی فقر آهن و کم‌خونیِ بیماری مزمن (هر دو TIBC را می‌خوانند) ──
const tibcText = (e, isHigh) => {
  const t = g(e, "TIBC");
  const head = `TIBC شما ${t.value} است (حد طبیعی ${t.range}). TIBC نشان می‌دهد خون چقدر ظرفیتِ حملِ آهن دارد (به میزانِ پروتئینِ ترانسفرین بستگی دارد). `;
  const body = isHigh
    ? "عدد بالا شایع‌ترین نشانهٔ کمبود آهن است، چون بدن برای جذبِ آهنِ بیشتر ترانسفرین می‌سازد. در بارداری و با مصرفِ قرص‌های ضدبارداری یا استروژن هم بالا می‌رود" +
      (e.pregnant ? "؛ شما باردار هستید و این به‌تنهایی می‌تواند عدد را توضیح دهد. " : ". ")
    : "عدد پایین معمولاً با التهاب یا بیماریِ مزمن، کم‌پروتئینی و سوءتغذیه، بعضی بیماری‌های کبد و کلیه، یا زیادیِ آهنِ بدن دیده می‌شود. ";
  return head + body + "برای معنی‌دادن به این عدد باید کنارِ آهن، فریتین و اشباع ترانسفرین (TSAT) خوانده شود. " +
    [comp(e, K.IRON, "آهن سرم"), comp(e, K.FERRITIN, "فریتین"), comp(e, K.TSAT, "اشباع ترانسفرین (TSAT)"), comp(e, K.HGB, "هموگلوبین")].join(" ");
};
const tibcHigh = {
  id: "tibc_high",
  match: (e) => hi(g(e, "TIBC")) && !anyFires(e, P73_OWNERS.iron),
  build: (e) => {
    const urgency = netUrgency(e, g(e, "TIBC"));
    return {
      pattern: "tibc_high",
      urgency,
      headline: "TIBC شما بالاتر از حد طبیعی است",
      must_say: tibcText(e, true),
      action: ACT[urgency],
      suggest: ["فریتین", "آهن سرم"],
      warnings: [],
    };
  },
};
const tibcLow = {
  id: "tibc_low",
  match: (e) => lo(g(e, "TIBC")) && !anyFires(e, P73_OWNERS.iron),
  build: (e) => {
    const urgency = netUrgency(e, g(e, "TIBC"));
    return {
      pattern: "tibc_low",
      urgency,
      headline: "TIBC شما پایین‌تر از حد طبیعی است",
      must_say: tibcText(e, false),
      action: ACT[urgency],
      suggest: ["فریتین", "آهن سرم"],
      warnings: [],
    };
  },
};

// ── ۱۴) بیلی‌روبین مستقیم↑ / غیرمستقیم↑ (تنها، یعنی الگوی بیلی‌روبین تام+اجزا فعال نیست) — تصمیمِ کاربر ۲۰۲۶-۱۰-۰۴ (P83) ──
// ⚠️ بی‌آستانهٔ تازه: «بالا» = بیرونِ بازهٔ مرجعِ موتور. متنِ علت‌ها دانشِ عمومیِ درسنامه‌ای است، بی‌منبعِ بازشده (`sources` خالی).
// مالک‌ها: خودِ الگوی بیلی‌روبین (تام بالا + اجزا)، اورژانس، همولیز/سیروز و `bilirubin_total_alone` — N20: یک عدد، یک یافته.
const biliOwners = [...P73_OWNERS.bilirubin, "bilirubin_total_alone", "bilirubin_direct_high", "bilirubin_indirect_high"];
const BILI_WARN = "اگر زردیِ چشم یا پوست، ادرارِ تیره همراه با مدفوعِ کم‌رنگ، تب یا دردِ شکم دارید، منتظرِ نوبت نمانید و همان روز مراجعه کنید.";
const biliDirectHigh = {
  id: "bilirubin_direct_high",
  match: (e) => hi(g(e, "BILI_D")) && !anyFires(e, biliOwners.filter((i) => i !== "bilirubin_direct_high" && i !== "bilirubin_indirect_high")),
  build: (e) => {
    const d = g(e, "BILI_D");
    const urgency = netUrgency(e, d, isNeonate(e.age));
    // P238 (کد 4f4304bb): ادغامِ جمله‌های پشت‌سرهم «... روی این برگه نیست.» در یک جمله.
    const comps = [
      [K.BILI_T, "بیلی‌روبین تام"], [K.ALP, "ALP"], [K.GGT, "GGT"], [K.ALT, "ALT"], [K.AST, "AST"],
    ].map(([k, fa]) => ({ fa, s: comp(e, k, fa) }));
    const present = comps.filter((c) => !c.s.endsWith("روی این برگه نیست.")).map((c) => c.s);
    const absent = comps.filter((c) => c.s.endsWith("روی این برگه نیست.")).map((c) => c.fa);
    const absentLine = absent.length === 1
      ? `${absent[0]} روی این برگه نیست.`
      : absent.length > 1
        ? `${absent.slice(0, -1).join("، ")} و ${absent[absent.length - 1]} روی این برگه نیستند.`
        : "";
    return {
      pattern: "bilirubin_direct_high",
      urgency,
      blocks_others: urgency === "emergency",
      headline: "بیلی‌روبینِ مستقیمِ شما بالاتر از حد طبیعی است",
      must_say:
        `بیلی‌روبین مستقیم شما ${d.value} است (حد طبیعی ${d.range}). بیلی‌روبین مستقیم همان بخشی است که کبد پردازش کرده و باید با صفرا دفع شود؛ بالا رفتنش معمولاً به مشکل در کبد یا مسیرِ خروجِ صفرا (مثل سنگ یا انسداد مجاری صفراوی) مربوط است. ` +
        "برای پیدا کردنِ علت، پزشک معمولاً آن را کنارِ ALP، GGT و آنزیم‌های کبد (ALT و AST) می‌خواند. " +
        [...present, absentLine].filter(Boolean).join(" "),
      action: ACT[urgency],
      suggest: ["ALP", "GGT", "AST"],
      warnings: [BILI_WARN],
    };
  },
};
const biliIndirectHigh = {
  id: "bilirubin_indirect_high",
  match: (e) =>
    hi(g(e, "BILI_I")) &&
    !anyFires(e, [...biliOwners.filter((i) => i !== "bilirubin_direct_high" && i !== "bilirubin_indirect_high"), "hemolysis_likely"]),
  build: (e) => {
    const b = g(e, "BILI_I");
    const urgency = netUrgency(e, b, isNeonate(e.age));
    const hb = g(e, "HGB"), alt = g(e, "ALT"), ast = g(e, "AST");
    const quiet = [hb, alt, ast].every((x) => x && !x.abnormal);
    return {
      pattern: "bilirubin_indirect_high",
      urgency,
      blocks_others: urgency === "emergency",
      headline: "بیلی‌روبینِ غیرمستقیمِ شما بالاتر از حد طبیعی است",
      must_say:
        `بیلی‌روبین غیرمستقیم شما ${b.value} است (حد طبیعی ${b.range}). این بخش هنوز در کبد پردازش نشده و از تجزیهٔ گلبول‌های قرمز می‌آید؛ بالا رفتنش معمولاً یا به خاطرِ تخریبِ سریعِ گلبول‌های قرمز (همولیز) است، یا به خاطرِ کندیِ پردازش در کبد، مثل سندرم ژیلبر که شایع و بی‌خطر است (روزه‌داریِ طولانی یا بیماریِ حاد هم آن را بالا می‌برد). ` +
        [comp(e, K.HGB, "هموگلوبین"), comp(e, K.ALT, "ALT"), comp(e, K.AST, "AST")].join(" ") + " " +
        (quiet ? "طبیعی بودنِ هموگلوبین و آنزیم‌های کبد، افزایشِ جدا را بیشتر به ژیلبر یا علتِ بی‌خطر نزدیک می‌کند، ولی اثباتش نمی‌کند." : ""),
      action: ACT[urgency],
      suggest: ["رتیکولوسیت", "هاپتوگلوبین", "LDH"],
      warnings: [BILI_WARN],
    };
  },
};

// ── P107 (L13، تصمیمِ کاربر ۲۰۲۶-۱۰-۱۳): pHِ خونِ شریانی ──
// pH فقط وقتی به اینجا می‌رسد که adapter آن را pHِ خون شناخته (شاهدِ گازِ خون). درجه از ctcae.js (PH_LOW/PH_HIGH): < ۷٫۲۰ یا
//   > ۷٫۵۵ بحرانی. قاعده‌های اسید-باز (severe_acidosis، …) مالک‌اند؛ این قاعده وقتی است که هیچ‌کدام فعال نیست، یا pH بحرانی است
//   (بی‌آن، کفِ تور اورژانس را با دستورِ «تماس بگیرید» روی کارتِ بی‌توضیح می‌نشاند). فوریت = netUrgency (N29).
const PH_OWNERS = ["severe_acidosis", "high_anion_gap", "normal_ag_acidosis", "metabolic_alkalosis", "dka_pattern", "hhs_pattern"];
// بازبینیِ Opus (L1، N20؛ پیشنهادِ تأییدشده): یک اختلالِ اسید-باز، یک یافته. قاعدهٔ اسید-باز مالک است و pH را patterns.js در متنش
//   نقل می‌کند (applyPhCitation)؛ این یافته فقط وقتی می‌ماند که هیچ مالکی دست‌کم هم‌فوریتِ آن نباشد (کف، N29).
export const PH_STANDDOWN_OWNERS = [...PH_OWNERS, "bicarbonate_low_moderate"];
const bloodPhAbnormal = {
  id: "blood_ph_abnormal",
  match: (e) => {
    const ph = g(e, "PH");
    if (!ph?.abnormal) return false;
    const need = URG_RANK[netUrgency(e, ph)];
    return !PH_STANDDOWN_OWNERS.some((id) => { const b = liveBuild(e, id); return b && URG_RANK[b.urgency] <= need; });
  },
  build: (e) => {
    const ph = g(e, "PH");
    const low = ph.dir === "low";
    const h = g(e, "HCO3");
    // M1: pHِ بالا + بی‌کربناتِ پایین (مختلط/جبران) — bicarbonate_low_moderate کنار رفته؛ فوریت و هشدارش نباید گم شود.
    const mixed = !!(lo(h) && !anyFires(e, P73_OWNERS.hco3));
    const netU = netUrgency(e, ph);
    const urgency = mixed && URG_RANK[bicarbUrgency(e, h)] < URG_RANK[netU] ? bicarbUrgency(e, h) : netU;
    return {
      pattern: "blood_ph_abnormal",
      urgency,
      headline: low ? "pHِ خونِ شما پایین‌تر از حد طبیعی است (خون اسیدی‌تر شده)" : "pHِ خونِ شما بالاتر از حد طبیعی است (خون قلیایی‌تر شده)",
      must_say:
        `pHِ خونِ شما ${ph.value} است (حد طبیعی ${ph.range})؛ یعنی خون ${low ? "اسیدی‌تر" : "قلیایی‌تر"} از حدِ طبیعی است. ` +
        (urgency === "emergency"
          ? `این حد از ${low ? "اسیدی" : "قلیایی"} شدنِ خون می‌تواند کارِ قلب، مغز و عضلات را مختل کند و نیاز به رسیدگیِ فوری دارد. `
          : "") +
        // specs/028 US7: وقتی acid_base_reading جهت را گفته، «تا معلوم شود …» تکرارِ سؤالی است که جواب داده شده.
        (anyFires(e, ["acid_base_reading"]) ? "pH را باید کنارِ بی‌کربنات و فشارِ دی‌اکسیدِ کربن (pCO2) همان گازِ خون تفسیر کرد. "
          : "pH را باید کنارِ بی‌کربنات و فشارِ دی‌اکسیدِ کربن (pCO2) همان گازِ خون تفسیر کرد تا معلوم شود علت تنفسی است یا متابولیک. ") +
        comp(e, K.HCO3, "بی‌کربنات"),
      action: ACT[urgency],
      suggest: mixed ? ["الکترولیت‌ها", "کراتینین و eGFR"] : [],
      warnings: mixed ? [BICARB_WARNING] : [],
    };
  },
};

// ── P138-۲ (تصمیمِ بازبین ۲۰۲۶-۱۱-۱۱، «د»): Mixed/MXDِ بالاتر از بازهٔ چاپیِ همان آزمایشگاه ──
// Mixed جمعِ مونوسیت، ائوزینوفیل و بازوفیل است؛ عدد نمی‌گوید کدام بالاست. پس حکمِ تازه‌ای نیست، فقط گامِ بعد. پایین‌بودن یافته نمی‌سازد.
// موقعیت از بازهٔ خودِ برگه است (adapter، P96)؛ آستانهٔ موتور ندارد.
const mixedCellsHigh = {
  id: "mixed_cells_high",
  match: (e) => e.ungraded?.MIXED?.reason === "diff_mixed" && e.ungraded.MIXED.position === "above",
  build: (e) => {
    const m = e.ungraded.MIXED;
    return {
      pattern: "mixed_cells_high",
      urgency: "routine",
      headline: "ردیفِ «Mixed» در شمارشِ گلبول‌های سفید بالاتر از بازهٔ برگه است",
      must_say:
        `ردیفِ «Mixed» شما ${m.value}${m.unit ? ` ${m.unit}` : ""} است و بالاتر از بازهٔ چاپ‌شدهٔ همان آزمایشگاه (${m.reference}). ` +
        "Mixed جمعِ مونوسیت، ائوزینوفیل و بازوفیل است که این دستگاه جدا نشمرده؛ پس از روی همین عدد معلوم نیست کدام‌یک بالاست. " +
        "شمارشِ افتراقیِ کامل یا بررسیِ لامِ خونِ محیطی این را روشن می‌کند.",
      action: ACT.routine,
      suggest: ["لام خون محیطی (شمارش افتراقی دستی)"],
    };
  },
};

export const RULES_P73_GAPS = [
  hctRbcHigh, bilirubinTotalAlone, ckElevatedAlone, albuminLowAlone, albuminHighAlone, ironMarkersHigh,
  totalT4Abnormal, bicarbonateLow, pctIntermediate, ammoniaMildHigh, anemiaHbAlone, ironLowAlone,
  rdwHigh, tibcHigh, tibcLow, biliDirectHigh, biliIndirectHigh, bloodPhAbnormal, mixedCellsHigh, chlorideAlone,
];
