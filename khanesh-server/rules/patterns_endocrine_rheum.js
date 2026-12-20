import { serologyReactive, qualPositive, qualValue, titreFa, hasInflammation, whoFerritinThreshold, whoInflamIronDeficiency, urinePositive, urineCellCount, urineGrade, isNephrotic, isGlomerulonephritis, isDIC, val, rankOf, CRP_RE, RF_RE, has, macroMcvCut } from "./patterns_utils.js";
import { faName } from "./names.js";
import { canBePregnant, qualVerdict } from "./patterns_utils.js";
import { pregnancyHint, hcgNegative } from "./patterns_reproductive.js";
import { thyroidAbState, isThyroglobulinKey, autoAbState } from "./serology.js";
import { ccpPositive, celiacHit, raStrongSerology, RA_STRONG_ACTION } from "./patterns_autoimmune.js";   // P210، P212
import { getPedRef, PED_REFS } from "./refs_ped.js";
import { TSH_PREGNANCY_SOURCE, ADULT_REFS } from "./refs.js";
// P179: بازهٔ بارداری روی برگه چاپ نشده؛ هر جمله‌ای که آن را نقل می‌کند «در بارداری» می‌گوید (N5).
const tshRangeFa = (tsh) => (tsh?.refSource === TSH_PREGNANCY_SOURCE ? "حد طبیعی در بارداری" : "حد طبیعی");
import { preanalyticalCaveats, attachPreanalytical } from "./preanalytical.js";
import { repeatDeltaFa } from "./biovar.js";
import { normUnit } from "./units.js";

// P72 پرسش ۴ (تصمیمِ کاربر ۲۰۲۶-۱۰-۰۳): TSHِ تنها که از این حد بالاتر باشد ارجاعِ این‌هفته‌ای به متخصص غدد می‌گیرد.
// منبع (بازشده، تأییدِ کاربر ۲۰۲۶-۱۰-۰۳): ETA 2013 توصیهٔ ۱۳ — «TSH > 10 mU/l» در < ۶۵ سال حتی بی‌علامت ⇒ لووتیروکسین (PMC3923601).
// ⚠️ ETA «>۱۰» می‌نویسد، موتور «≥۱۰» — ۱۰٫۰ دقیق هم ارجاع می‌گیرد (محتاط‌تر؛ فقط ارجاع است نه درمان).
const TSH_ENDO_REFER = 10;
// TSHِ پایین‌تر از این (mU/L) = «سرکوب‌شده». منبع: ATA 2016 توصیه‌های ۷۳–۷۴ (Thyroid 2016;26:1343) — «persistently <0.1 mU/L».
// ATA «پایدار» می‌خواهد؛ یک عدد پایدار نیست، پس متن تکرار را می‌گوید و فقط ارجاعِ این‌هفته‌ای می‌دهد.
const TSH_SUPPRESSED = 0.1;

// ═══ P148 (تصمیمِ کاربر ۲۰۲۶-۱۱-۱۴؛ ATA 2016، توصیه‌های ۱۵ و ۱۶، متنِ بازشده در همین جلسه) ═══
// ۱۵: «Prior to initiating ATD therapy for GD, we suggest that patients have a baseline complete blood count, including white blood cell
//   (WBC) count with differential, and a liver profile including bilirubin and transaminases.» ۱۶: «A differential WBC count should be
//   obtained during febrile illness and at the onset of pharyngitis in all patients taking antithyroid medication.»
// جملهٔ پایه فقط وقتی گلبولِ سفید یا آنزیمِ کبد روی همین برگه غیرطبیعی است. بیرونِ قاعده تا کلیدها در RULE_READS نیایند (N56).
// بازبینیِ advisor: در بارداری (به‌ویژه سه‌ماههٔ اول) PTU ترجیح دارد ⇒ مثالِ «متی‌مازول» حذف می‌شود.
// P185: تستِ مثبتِ روی برگه هم کافی است — پیش‌تر زنِ تیک‌نزده با hCGِ ۹۸۰۰۰ «متی‌مازول» می‌گرفت.
const atdExample = (e) => (e?.context?.pregnant || pregnancyHint(e) ? "" : " (مثل متی‌مازول)");

// ═══ P185: TSHِ پایین کنارِ نشانِ بارداری — «شایع‌ترین علت گریوز» بی‌نامِ هورمونِ بارداری گمراه‌کننده بود ═══
// عددِ ۲۰ بازبینیِ انسانی می‌خواهد: خلاصهٔ کنفرانسِ PMC3618061 «usually limited to the first 12–16 weeks»؛ راهنمای ATA/RCOG باز نشد (P185-R).
const GTT_BEFORE_WEEK = 20;
const THYROID_AB_NAME_RE = /tpo|thyroid ?peroxidase|thyroperoxidase|trab|tsh ?receptor|(?<![a-z])tsi(?![a-z])/i;
const GRAVES_COMMON_FA = "شایع‌ترین علت آن بیماری خودایمنی گریوز است. ";
// null ⇒ متنِ پیشین می‌ماند: بی نشانِ بارداری، hCGِ منفیِ همین برگه، هفتهٔ دیرتر، برگه به نفعِ خودایمنی (TPO/TRAb)، یا زمینهٔ سرطانِ تیروئید (N58).
// P185-R: سازوکار مشروط به «خیلی بالا»ست (آستانهٔ منبع‌دار نداریم، N62) و «گذراست» گفته نمی‌شود — hCGِ ۸ تیروئید را تحریک نمی‌کند.
//   با تستِ مثبتِ بی اعلام، جملهٔ گریوز می‌ماند و بارداری فقط یک احتمالِ دیگر است.
function gestationalThyroidFa(e, tpoHigh, urgent) {
  const hint = pregnancyHint(e);
  if (!hint || hcgNegative(e) || e.gestWeeks >= GTT_BEFORE_WEEK || tpoHigh || thyroidCancerContext(e)) return null;
  if (["above", "pos"].includes(thyroidAbState(e, "TRAB").state)) return null;
  // P185-R: TPOِ مثبتِ کیفی در tpoHigh نیست؛ و آنتی‌بادی‌ای که خوانده نشد «منفی» نیست.
  if (Object.entries(e.qual ?? {}).some(([n, v]) => THYROID_AB_NAME_RE.test(n) && qualVerdict(v).state === "pos")) return null;
  if ((e.unmapped ?? []).some((n) => THYROID_AB_NAME_RE.test(String(n)))) return null;
  const mech = "هورمونِ بارداری (اچ‌سی‌جی)، اگر خیلی بالا باشد، می‌تواند تیروئید را تحریک کند";
  if (hint === "hcg") {
    return GRAVES_COMMON_FA + "تستِ بارداریِ روی همین برگه مثبت است؛ اگر باردار هستید، در نیمهٔ اولِ بارداری علتِ دیگری هم ممکن است: " + mech + ". " +
      (urgent ? "در بارداری باید این دو زود از هم جدا شوند. " : "پزشک باید این دو را از هم جدا کند. ");
  }
  return "در نیمهٔ اولِ بارداری " + mech + "، ولی پرکاریِ واقعیِ تیروئید (مثل بیماری گریوز) هم همین شکل را دارد و " +
    (urgent ? "در بارداری باید زود از هم جدا شوند. " : "پزشک باید این دو را از هم جدا کند. ");
}
const atdFeverWarning = (e) => `اگر بعد از شروعِ داروی ضدتیروئید${atdExample(e)} تب یا گلودرد گرفتید، همان روز شمارشِ خون با شمارشِ افتراقی بدهید.`;
function atdBaselineSentence(e) {
  if (!overtThyrotoxicosis(e)) return "";   // N58: نه کم‌کاریِ ثبت‌شده، نه زمینهٔ سرطانِ تیروئید
  const f = (k) => e.graded.find((g) => g.test === k);
  const lo = (x) => x?.abnormal && x.dir === "low", hi = (x) => x?.abnormal && x.dir === "high";
  const wbcLow = lo(f("WBC")) || lo(f("NEUT_ABS")), liverHigh = hi(f("ALT")) || hi(f("AST"));
  if (!wbcLow && !liverHigh) return "";
  // P209 (برگهٔ S24): «این آنزیم‌های کبد» پیش از آنکه کبد گفته شود می‌آمد؛ شمارشِ طبیعیِ همین برگه هم عددِ پایه است (ATA 2016 توصیهٔ ۱۵).
  const parts = [liverHigh && "آنزیم‌های کبدِ همین برگه (که بالاتر از حد طبیعی‌اند)",
    wbcLow ? "شمارشِ گلبول سفیدِ همین برگه (که پایین‌تر از حد طبیعی است)" : f("WBC") && "شمارشِ گلبول‌های سفیدِ همین برگه"].filter(Boolean);
  return ` اگر قرار است داروی ضدتیروئید${atdExample(e)} شروع کنید، ${parts.join(" و ")} را به پزشک نشان دهید؛ این داروها به‌ندرت روی کبد و گلبول‌های سفید اثر می‌گذارند و عددِ پیش از درمان مبنای مقایسه است.`;
}

// P209 (برگهٔ S24): دستورِ نهایی نامی از تیروئید نداشت (کارتِ کبد هم‌وزن و اول بود). کارتِ تیروئید و کارتِ کبدِ زمینهٔ تیروئید همین یک رشته را می‌گویند.
export function hyperAction(e) {
  return e.pregnant === true
    ? "این هفته با پزشکِ زنان و متخصص غدد برای پرکاریِ تیروئید وقت بگیرید. فهرستِ کامل داروها و مکمل‌هایتان را همراه ببرید."
    : "این هفته برای پرکاریِ تیروئید وقت بگیرید، ترجیحاً با متخصص غدد. فهرستِ کامل داروها و مکمل‌هایتان را همراه ببرید.";
}
// P209: پرکاریِ آشکار و امکانِ بارداری — متنِ این برگه از متی‌مازول می‌گفت و از بارداری هیچ. هشدار است تا حتماً به بیمار برسد.
function hyperPregnancyWarning(e) {
  if (!overtThyrotoxicosis(e) || !canBePregnant(e)) return [];
  return [e.pregnant === true
    // بازبینی (S04، هفتهٔ ۱۰ با hCGِ بالا): متنِ کارت هنوز اثرِ بارداری را از گریوز جدا نکرده ⇒ نه «واضح»، نه ارجاعِ دوباره؛ فقط نکتهٔ دارو.
    ? "پیش از شروع یا تغییرِ هر دارو بگویید باردارید؛ انتخابِ دارو به سنِ بارداری بستگی دارد."
    : "اگر باردار هستید، احتمالِ بارداری دارید یا قصدش را دارید، پیش از شروعِ هر درمان به پزشک بگویید و زودتر مراجعه کنید؛ انتخابِ دارو در بارداری فرق می‌کند و بعضی درمان‌ها (مثل یدِ رادیواکتیو) ممنوع است. تا روشن شدنِ برنامه، دربارهٔ جلوگیری از بارداری با پزشک صحبت کنید."];
}

// ── P49-ب (تأییدِ عاملی ۲۰۲۶-۱۰-۰۳، نه بازبینِ انسانی): MMAِ بالا کنارِ B12ِ پایین/مرزی شاهدِ کمبودِ بافتی است ──
// حدِ بالا ۰.۴۰ µmol/L (= nmol/mL): حدِ مرجعِ آزمایشگاه‌ها (≤ ۰.۴۰؛ مراجعِ دیگر ۳۷۰ nmol/L). فقط با واحدِ چاپ‌شده (N3).
// نارساییِ کلیه هم MMA را بالا می‌برد و باید گفته شود. Stabler (NEJM 2013) را از خلاصه‌های ثانویه دیدم، نه متنِ اصلی.
const MMA_HIGH_UMOL = 0.4;
function mmaUmolL(u) {
  if (!u || typeof u.value !== "number") return null;
  const un = normUnit(String(u.unit ?? "")).replace(/[µμ]/g, "u");
  if (/^(umol\/l|nmol\/ml)$/.test(un)) return u.value;
  if (/^nmol\/l$/.test(un)) return +(u.value / 1000).toFixed(3);
  return null;
}
// سه‌حالته + واحدِ نامعلوم (N4، N21): بالا / طبیعی / واحدش خوانده نشد / روی برگه نیست.
function mmaClause(e, borderline) {
  const u = e.ungraded?.MMA;
  const entry = u && u.reason === "no_range" ? u : null;
  if (!entry) return { text: "", suggest: ["MMA"], explains: [] };
  const v = mmaUmolL(entry);
  if (v == null) {
    return { text: " MMAِ شما روی برگه هست ولی واحدش خوانده نشد، پس دربارهٔ آن قضاوت نمی‌کنیم؛ آن را به پزشک نشان دهید.", suggest: [], explains: [] };
  }
  if (v > MMA_HIGH_UMOL) {
    return {
      text: ` MMAِ شما ${v} و از ${MMA_HIGH_UMOL} (µmol/L) بیشتر است. MMA در کمبودِ بافتیِ B12 زودتر از خودِ B12 بالا می‌رود، پس ${borderline ? "کنارِ B12ِ مرزی" : "کنارِ B12ِ پایین"} این عدد کمبود را تأیید می‌کند؛ نارساییِ کلیه هم MMA را بالا می‌برد و پزشک آن را در نظر می‌گیرد.`,
      suggest: [], explains: ["MMA"],
    };
  }
  return {
    text: ` MMAِ شما ${v} است و از ${MMA_HIGH_UMOL} (µmol/L) بیشتر نیست؛ این کمبودِ بافتیِ B12 را ${borderline ? "بعید می‌کند" : "رد نمی‌کند ولی کم‌احتمال‌تر می‌کند"}، و تصمیم با پزشک است.`,
    suggest: [], explains: ["MMA"],
  };
}

const THYROID_HYPER_PRO = {
  cautions: [
    "TSH در بیماریِ حادِ غیرتیروئیدی، دورهٔ بهبود و با داروها (کورتیکواستروئید، دوپامین، آمیودارون) تغییرِ گذرا می‌کند.",
    "مکملِ بیوتین برخی سنجش‌های تیروئید را مخدوش می‌کند؛ قطعِ آن پیش از تکرار.",
    "در بارداری بازه‌های مرجعِ تیروئید با سه‌ماهه فرق می‌کند و پرکاریِ گذرای ناشی از hCG باید از گریوز تفکیک شود.",
  ],
  differential: ["بیماریِ گریوز", "گواترِ چندندولیِ سمی یا آدنومِ سمی", "تیروئیدیتِ گذرا (تحت‌حاد یا پس از زایمان)", "مصرفِ بیش‌ازحدِ هورمونِ تیروئید یا ید"],
  workup: ["آنتی‌بادیِ گیرندهٔ TSH (TRAb) در صورتِ نبودن روی برگه", "اسکنِ تیروئید یا سونوگرافیِ داپلر برای افتراقِ گریوز از تیروئیدیت", "شمارشِ خون و آنزیم‌های کبد پیش از شروعِ داروی ضدتیروئید"],
  sources: ["ATA_HYPER_2016", "MERCK_PRO"],
};

export const RULES_ENDOCRINE_RHEUM = [

  // ── فاکتور روماتوئید مثبت ──
  // ⚠️ RF مثبت ≠ آرتریت روماتوئید. ارزشِ اخباریِ مثبتِ آن در جمعیتِ عمومی
  //    حدود ۲۴٪ است؛ ۵٪ بزرگسالان و ۱۰–۲۵٪ سالمندانِ سالم مثبت‌اند.
  //    ACR/EULAR 2010 «مثبتِ کم» را ≤۳×ULN و «مثبتِ زیاد» را >۳×ULN می‌گیرد،
  //    و می‌گوید RFِ گزارش‌شده به‌صورت صرفاً «مثبت» باید «مثبتِ کم» شمرده شود.
  {
    id: "rf_positive",
    match: (e) => {
      const rf = e.graded.find((g) => g.test === "RF");
      if (rf?.abnormal && rf.dir === "high") return true;
      return qualPositive(e, RF_RE);
    },
    build: (e) => {
      const rf = e.graded.find((g) => g.test === "RF");
      const uln = rf ? Number(String(rf.range).split(/[–-]/).pop()) : null;
      const high = rf && uln ? rf.value > 3 * uln : false;
      const crpPos = e.graded.some((g) => g.test === "CRP_Q" && g.abnormal) ||
                     qualPositive(e, CRP_RE);
      const ccp = ccpPositive(e);   // P210
      const ccpOnSheet = autoAbState(e, "ANTI_CCP").state !== "absent";
      // CRPِ کیفیِ مثبت کنارِ ESRِ طبیعی مالِ acute_inflammation_recent است نه crp_elevated؛ آن دستور جملهٔ مفصل ندارد.
      const esr = e.graded.find((g) => g.test === "ESR");
      const crpSaysJoints = ccp && crpPos && (e.graded.some((g) => g.test === "CRP_Q" && g.abnormal) || !(esr && !esr.abnormal));
      const ra = raStrongSerology(e);   // P229 ردیفِ ۳۶: هم‌زمان با کارتِ Anti-CCP
      return {
        pattern: "rf_positive",
        urgency: ra ? "this_week" : "routine",
        headline: "فاکتور روماتوئید (RF) شما مثبت است",
        must_say:
          (rf ? `فاکتور روماتوئید شما ${rf.value} است (حد طبیعی ${rf.range})` : "فاکتور روماتوئید شما مثبت گزارش شده") +
          (high ? " — بیش از سه برابرِ حد بالای طبیعی، که در طبقه‌بندی‌های تخصصی «مثبتِ قوی» شمرده می‌شود. " : ". ") +
          "نکته‌ای که باید بدانید: RFِ مثبت به‌تنهایی به‌معنای روماتیسم مفصلی نیست. " +
          "حدود ۵ درصد بزرگسالانِ سالم و تا یک‌چهارمِ سالمندانِ سالم RF مثبت دارند، و بیماری‌های دیگری مثل سندرم شوگرن، لوپوس، هپاتیت مزمن و عفونت‌های طولانی هم آن را بالا می‌برند. " +
          (crpPos && !ccp ? "شاخص التهاب (CRP) شما هم مثبت است؛ این ترکیب یعنی التهابی وجود دارد، اما همچنان علتش را مشخص نمی‌کند. " : "") +
          (ccpOnSheet
            ? "Anti-CCP هم روی همین برگه سنجیده شده است."
            : "تشخیصِ روماتیسم مفصلی بر پایهٔ علائم (تورم و خشکیِ صبحگاهیِ مفاصل)، معاینه و آزمایشِ اختصاصی‌ترِ Anti-CCP گذاشته می‌شود، نه RF تنها."),
        // P210: با Anti-CCPِ مثبت و CRPِ بالا دستورِ نهایی همین جملهٔ مفصل را می‌گوید؛ دو بار نه.
        action: ra && crpSaysJoints ? RA_STRONG_ACTION
          : ra ? RA_STRONG_ACTION + " اگر تورم، خشکی صبحگاهی بیش از نیم‌ساعت، یا درد قرینه در مفاصل کوچک دست دارید، حتماً مطرح کنید."
          : crpSaysJoints ? "نوبت عادی با پزشک."
          : "نوبت عادی با پزشک. اگر تورم، خشکی صبحگاهی بیش از نیم‌ساعت، یا درد قرینه در مفاصل کوچک دست دارید، حتماً مطرح کنید — این علائم تعیین‌کننده‌ترند تا خودِ عدد.",
        suggest: ["Anti-CCP", "CRP کمی (mg/L)", "ESR"],
        warnings: [],
      };
    },
  },

  // ═══════════ تیروئید ═══════════
  {
    id: "thyroid",
    match: (e) => {
      const tsh = e.graded.find((g) => g.test === "TSH");
      const ft4 = e.graded.find((g) => g.test === "FT4");
      const ft3 = e.graded.find((g) => g.test === "FT3");
      const t3 = e.graded.find((g) => g.test === "T3");
      const tpo = e.graded.find((g) => g.test === "ANTI_TPO");
      // P144: تیروگلوبولینِ روی برگه هم یافته می‌سازد (unmapped نمی‌ماند — N2).
      return tsh?.abnormal || ft4?.abnormal || ft3?.abnormal || t3?.abnormal || tpo?.abnormal || thyroidAbNotable(e) ||
        e.ungraded?.THYROGLOBULIN?.reason === "assay_printed";
    },
    // specs/012 (P68): Anti-Tg و TRAb در همین یافته — یک یافته برای تیروئید (N20). بدنهٔ قبلی دست‌نخورده و درون‌خطی می‌ماند
    //   (RULE_READS منبعِ خودِ قاعده را می‌خواند؛ بیرون بردنش پوشش را عوض می‌کرد — N23). بی‌آنتی‌بادی، خروجی بایت‌به‌بایت همان است (S08).
    build: (e) => thyroidWithAntibodies(e, (e) => {
      const tsh = e.graded.find((g) => g.test === "TSH");
      const ft4 = e.graded.find((g) => g.test === "FT4");
      const ft3 = e.graded.find((g) => g.test === "FT3");
      const t3 = e.graded.find((g) => g.test === "T3");
      const tpo = e.graded.find((g) => g.test === "ANTI_TPO");
      const tshLow = tsh?.abnormal && tsh.dir === "low";
      const tshHigh = tsh?.abnormal && tsh.dir === "high";
      const tshNormal = tsh != null && !tsh.abnormal;
      const ft4Low = ft4?.abnormal && ft4.dir === "low";
      const ft4High = ft4?.abnormal && ft4.dir === "high";
      const ft3Low = ft3?.abnormal && ft3.dir === "low";
      const t3High = (ft3?.abnormal && ft3.dir === "high") || (t3?.abnormal && t3.dir === "high");
      const t3Low = (ft3?.abnormal && ft3.dir === "low") || (t3?.abnormal && t3.dir === "low");
      const tpoHigh = tpo?.abnormal && tpo.dir === "high";
      // N4 (ممیزیِ لایهٔ ۱، P72): «سنجیده‌نشده» طبیعی نیست. `!tshLow` و `!ft4Low` غایب را هم می‌گرفتند و
      //   متن «TSH طبیعی است» / «FT4 هنوز طبیعی است» دربارهٔ آزمایشی می‌گفت که روی برگه نبود. ردیفِ
      //   چاپ‌شده‌ای که سنجیده نشد (ungraded/noRef) هم «غایب» نیست — جمله‌اش جداست. گاردهای M304، M305.
      // بازبینیِ متامورفیک ۲۰۲۶-۱۰-۰۵ (N18): هر شاخه‌ای که FT3/T3ِ غیرطبیعی را «می‌خواند» باید عددش را هم بگوید.
      const hormoneRowsFa = (dir) => [["FT4", ft4], ["FT3", ft3], ["T3", t3]]
        .filter(([, g]) => g?.abnormal && (!dir || g.dir === dir))
        .map(([k, g]) => `${k} ${g.value} (حد طبیعی ${g.range})`).join(" و ");
      const lowRowsFa = hormoneRowsFa("low"), highRowsFa = hormoneRowsFa("high");
      const missingFa = (k) => (e.ungraded?.[k] || e.noRef?.includes(k))
        ? `${k} روی این برگه هست اما تفسیر نشد، چون واحد یا محدوده‌اش معلوم نبود`
        : `${k} روی این برگه اندازه‌گیری نشده است`;

      // ── سندرم بیماری غیرتیروئیدی (euthyroid sick) ──
      // TSH نرمال/پایین + FT4 پایین + T3 پایین → لزوماً کم‌کاری واقعی نیست؛
      // اغلب در بیماری‌های شدید غیرتیروئیدی دیده می‌شود.
      // 🔴 بازبینیِ متامورفیک ۲۰۲۶-۱۰-۰۵ (N12): T3 *تام*ِ پایین (نه FT3) کنارِ TSHِ پایین شرطِ قدیم را نمی‌گرفت و به شاخهٔ پرکاری
      //    می‌رسید — «TSH 0.15 + T3 24» ⇒ «غده تیروئید شما پرکارتر از حد معمول است» کنارِ هورمونی که یک‌سوم حدِ پایین است.
      if ((tshNormal || tshLow) && t3Low && !ft4High && !t3High && !tshHigh) {
        return {
          pattern: "thyroid_nonthyroidal_illness",
          // N29: بی‌FT4، همان فوریتِ FT3/T3ِ پایینِ تنها (this_week) می‌ماند — افزودنِ TSH آن را پایین نمی‌آورد.
          urgency: ft4 == null ? "this_week" : "routine",
          headline: "الگوی هورمون‌های تیروئید شما غیرمعمول است",
          must_say:
            `برخی هورمون‌های تیروئید پایین هستند — ${lowRowsFa} — در حالی که TSH ${tshLow ? "پایین" : "طبیعی"} است (${tsh.value}؛ حد طبیعی ${tsh.range}). ` +
            // ۲۰۲۶-۱۰-۱۶ (P108، N4/N21): T4ِ تامِ چاپ‌شده نادیده گرفته می‌شد و متن فقط «FT4 اندازه‌گیری نشده» می‌گفت. فوریت دست نخورد (N29).
            (ft4 == null ? `${missingFa("FT4")}؛ ${totalT4CentralClause(e)} ` : "") +
            "این الگو گاهی به‌جای مشکل خود تیروئید، در جریان یک بیماری یا استرس جسمی دیگر دیده می‌شود و ممکن است موقت باشد. " +
            "برای تفسیر درست بهتر است در زمان مناسب و توسط پزشک بررسی شود.",
          // بازبینیِ کد (P84، L5): TSHِ < ۰٫۱ بی‌FT4 ارجاعِ تأییدشدهٔ P72 (پرسش ۳) را نگه می‌دارد — همان شرطِ شاخهٔ پرکاری.
          action: ft4 == null && tshLow && Number(tsh.value) < TSH_SUPPRESSED
            ? "این هفته با پزشک مطرح کنید و ارجاع به متخصص غدد و آزمایش FT4 را بخواهید؛ TSHِ بسیار پایین باید تکرار و پیگیری شود."
            : ft4 == null
            ? "این هفته با پزشک مطرح کنید و آزمایش FT4 را بخواهید؛ اگر اخیراً بیماری شدیدی داشته‌اید بگویید."
            : "نوبت عادی. اگر اخیراً بیماری شدیدی داشته‌اید به پزشک بگویید؛ معمولاً آزمایش بعداً تکرار می‌شود.",
          suggest: [...(ft4 == null ? ["FT4"] : []), "تکرار پنل تیروئید پس از بهبود", "بررسی توسط پزشک",
            ...(ft4 == null && tshLow && Number(tsh.value) < TSH_SUPPRESSED ? ["بررسی توسط متخصص غدد"] : [])],
          warnings: [],
        };
      }

      // ── تیروتوکسیکوز T3 (فقط T3 بالا، FT4 نرمال) ──
      if (t3High && !ft4High && !ft4Low && (tshLow || tshNormal)) {
        return {
          pattern: "thyroid_t3_toxicosis",
          urgency: "this_week",
          headline: "یکی از هورمون‌های تیروئید (T3) شما بالاست",
          must_say:
            (ft4
              ? "هورمون T3 بالاست در حالی که هورمون دیگر (T4) طبیعی است. "
              : `هورمون T3 بالاست؛ ${missingFa("FT4")}. `) +
            // بازبینیِ متامورفیک ۲۰۲۶-۱۰-۰۵ (N18): عددها و TPO — این شاخه هر دو را می‌خواند، پس تور آن‌ها را پوشیده می‌دانست.
            `مقدار روی برگه: ${highRowsFa}. ` +
            "این می‌تواند نوعی پرکاری تیروئید باشد " +
            "که باید توسط پزشک بررسی شود." +
            (tpoHigh ? ` آنتی‌بادی TPO هم بالاست (${tpo.value})، که نشانهٔ درگیریِ خودایمنیِ تیروئید است.` : ""),
          // P209 بازبینی: پرکاریِ «فقط T3» (FT3 بالا، TSH پایین) هم همان دستور و هشدارِ بارداری را می‌گیرد؛ T3ِ تام نه (overtThyrotoxicosis).
          action: overtThyrotoxicosis(e) ? hyperAction(e) : "این هفته با پزشک مطرح کنید.",
          suggest: ["TSH", "FT4", "بررسی توسط پزشک"],
          warnings: hyperPregnancyWarning(e),
          pro: THYROID_HYPER_PRO,
        };
      }

      // ── حالت ثانویه (هیپوفیزی): TSH پایین + FT4 پایین ──
      // در حالت عادی اگر تیروئید کم‌کار باشد TSH بالا می‌رود؛ اگر TSH هم
      // پایین باشد یعنی مشکل از هیپوفیز است، نه خود تیروئید. این پرکاری نیست.
      if (tshLow && ft4Low) {
        return {
          pattern: "thyroid_central_hypo",
          urgency: "this_week",
          headline: "الگوی تیروئید شما غیرمعمول است و نیاز به بررسی دقیق‌تر دارد",
          must_say:
            "هم هورمون تیروئید (FT4) و هم هورمون تنظیم‌کننده‌ی آن (TSH) پایین هستند. " +
            "این ترکیب غیرمعمول است و می‌تواند نشان‌دهنده‌ی مشکلی در غده‌ی تنظیم‌کننده در مغز (هیپوفیز) باشد، نه خود تیروئید. " +
            "حتماً باید توسط پزشک بررسی شود.",
          action: "این هفته با پزشک مطرح کنید و این نکته را بگویید که هر دو هورمون پایین هستند.",
          suggest: ["بررسی توسط پزشک (احتمالاً غدد)", "سایر هورمون‌های هیپوفیز در صورت صلاحدید"],
          warnings: [],
        };
      }

      // ── FT4 بالا ولی TSH پایین نیست (ناهماهنگ) ──
      // باید پیش از شاخهٔ «TSH بالا» بررسی شود، وگرنه FT4ِ بالا با TSHِ بالا
      // اشتباهاً «کم‌کاریِ تحت‌بالینی» برچسب می‌خورد (باگ).
      //  • TSH بالا + FT4 بالا → پرکاریِ ثانویه (تومورِ ترشح‌کنندهٔ TSH در هیپوفیز)
      //    یا مقاومت به هورمونِ تیروئید، یا تداخلِ آزمایش (Table 13.3، Moore؛ Table 14.1).
      //  • TSH طبیعی + FT4 بالا → در پرکاریِ واقعیِ اولیه TSH سرکوب می‌شود؛ پس
      //    اغلب خطای پیش‌تحلیلی (خون‌گیری ۶–۹ ساعت پس از لووتیروکسین) یا بیوتین است.
      // 🔴 بازبینیِ متامورفیک ۲۰۲۶-۱۰-۰۵ (N12): «TSH 5.85 + FT3 17.6» به شاخهٔ «TSH بالا» می‌رسید و «تیروئید کندتر کار
      //    می‌کند» می‌گفت، بی‌آنکه FT3ِ چهار برابرِ حد را نام ببرد. FT3/T3ِ بالا کنارِ TSHِ بالا همان الگوی ناهماهنگِ FT4 است.
      // بازبینیِ کد (P84، M4): فقط FT3 (آزاد)، یا T3ِ *تام* وقتی FT4 روی برگه نیست. T3ِ تامِ بالا با FT4ِ طبیعی اغلب از پروتئینِ
      //   حاملِ خون است (بارداری، قرصِ ضدبارداری) و «تومورِ هیپوفیز» برایش بیش‌خوانی است — آن حالت در شاخهٔ TSHِ بالا نام برده می‌شود.
      const ft3HighFree = ft3?.abnormal && ft3.dir === "high";
      const t3TotalHigh = t3?.abnormal && t3.dir === "high";
      if ((ft4High || (tshHigh && !ft4Low && (ft3HighFree || (t3TotalHigh && ft4 == null)))) && !tshLow && tsh != null) {
        const bothHigh = tshHigh;
        const highFa = ft4High ? `هورمون تیروئید FT4 بالاست (${ft4.value}؛ حد طبیعی ${ft4.range})` : `هورمون تیروئید ${hormoneRowsFa("high")} بالاست`;
        const keyHigh = ft4High ? ft4.value : [ft3, t3].find((g) => g?.abnormal && g.dir === "high").value;
        // P179 (بازبینیِ کد): در بارداری کفِ TSH ۰٫۱ است، پس TSH 0.15 با FT4 بالا به این شاخه می‌رسد. «اغلب خطای آزمایش» و «نوبتِ عادی»
        //   در بارداری غلط است: پرکاریِ گذرای بارداری (hCG) یا گریوز باید زود از هم جدا شوند ⇒ this_week، بی‌جملهٔ «خطا».
        if (!bothHigh && e.pregnant === true) {
          // بازبینیِ بالینیِ دور ۲: جملهٔ hCG/گریوز فقط وقتی TSH واقعاً پایین است (زیرِ کفِ غیربارداری) — هر دو TSH را سرکوب می‌کنند.
          //   با TSHِ میانهٔ بازه، FT4ِ بالا بیشتر تداخلِ سنجش است (کیت‌های FT4 در بارداری، بیوتین، آنتی‌بادی)، به‌ندرت هیپوفیز یا مقاومت.
          const tshSuppressed = Number(tsh.value) < ADULT_REFS.TSH.both[0];
          return {
            pattern: "thyroid_discordant_ft4_high",
            urgency: "this_week",
            headline: "هورمون تیروئید (FT4) شما بالاست — در بارداری باید زود بررسی شود",
            must_say:
              `هورمون تیروئید FT4 بالاست (${ft4.value}؛ حد طبیعی ${ft4.range}) و TSH شما ${tsh.value} است (${tshRangeFa(tsh)} ${tsh.range}). ` +
              (tshSuppressed
                ? "TSH شما پایین‌تر از حدِ معمولِ خارج از بارداری است. در ماه‌های اولِ بارداری هورمونِ بارداری خودش تیروئید را تحریک می‌کند و این حالت اغلب گذراست، " +
                  "ولی پرکاریِ واقعیِ تیروئید (مثل گریوز) هم همین شکل را دارد و در بارداری باید زود از هم جدا شوند. مکمل بیوتین هم می‌تواند عدد را به‌اشتباه بالا نشان دهد."
                : "در حالت طبیعی وقتی هورمون تیروئید بالا می‌رود TSH پایین می‌آید، ولی TSH شما پایین نیست. در بارداری، کیت‌های اندازه‌گیریِ FT4 به تغییرِ پروتئین‌های خون حساس‌اند و مکمل بیوتین یا بعضی آنتی‌بادی‌ها هم می‌توانند عدد را به‌اشتباه بالا نشان دهند؛ " +
                  "به‌ندرت علتی در غدهٔ هیپوفیز یا مقاومتِ بدن به هورمونِ تیروئید در کار است. چون باردار هستید، این را زود با پزشک بررسی کنید تا آزمایش با روشِ مناسب تکرار شود."),
            action: "این هفته با پزشکِ زنان یا پزشکِ خود مطرح کنید.",
            suggest: ["تکرار FT4 و TSH", "بررسی توسط متخصص غدد"],
            warnings: ["اگر تپش قلب، لرزش دست، کاهش وزن یا استفراغِ شدید و مداوم دارید، زودتر مراجعه کنید."],
            key_number: keyHigh,
          };
        }
        return {
          pattern: bothHigh ? "thyroid_secondary_hyper" : "thyroid_discordant_ft4_high",
          urgency: bothHigh ? "this_week" : "routine",
          headline: bothHigh
            ? "هم هورمون تیروئید و هم TSH بالا هستند — یک الگوی نادر که باید بررسی شود"
            : "هورمون تیروئید (FT4) بالاست ولی TSH طبیعی است — نیاز به بررسی",
          must_say: bothHigh
            ? `${highFa} و TSH هم بالاست (${tsh.value}؛ ${tshRangeFa(tsh)} ${tsh.range}). ` +
              (ft4High ? "" : ft4 == null ? `${missingFa("FT4")}. ` : `FT4 در محدوده است (${ft4.value}؛ حد طبیعی ${ft4.range}). `) +
              "در حالت طبیعی وقتی هورمون تیروئید بالا می‌رود TSH باید پایین بیاید؛ بالا بودنِ هر دو یک الگوی غیرمعمول است که می‌تواند نشان‌دهندهٔ علتی در غدهٔ هیپوفیز (مثلاً تومورِ خوش‌خیمِ ترشح‌کنندهٔ TSH)، مقاومتِ بدن به هورمون تیروئید، یا تداخلِ آزمایشگاهی باشد. " +
              "این نیاز به بررسی تخصصیِ غدد دارد؛ اولین گام، تکرارِ آزمایش برای رد کردنِ تداخل است."
            : `هورمون تیروئید FT4 بالاست (${ft4.value}؛ حد طبیعی ${ft4.range}) اما TSH طبیعی است. ` +
              "در پرکاریِ واقعیِ تیروئید معمولاً TSH پایین می‌آید؛ بنابراین این ترکیب اغلب به‌جای بیماری، ناشی از خطای آزمایشگاهی یا تداخل است — " +
              "مثلاً خون‌گیری ۶ تا ۹ ساعت پس از دوز لووتیروکسین، یا مصرف مکمل بیوتین. به‌ندرت می‌تواند علتی نادر داشته باشد. " +
              "بهتر است آزمایش در شرایط استاندارد تکرار و توسط پزشک بررسی شود.",
          action: bothHigh
            ? "این هفته با پزشک مطرح کنید؛ احتمالاً به متخصص غدد ارجاع می‌شوید و آزمایش نخست تکرار می‌شود."
            : "نوبت عادی. اگر مکمل بیوتین می‌خورید چند روز پیش از آزمایش با نظر پزشک قطع کنید؛ در صورت مصرف لووتیروکسین، خون‌گیری را پیش از دوز روزانه انجام دهید.",
          suggest: bothHigh
            ? ["تکرار FT4 و TSH", "بررسی توسط متخصص غدد", "FT3"]
            : ["تکرار FT4 و TSH در شرایط استاندارد"],
          warnings: [],
          key_number: keyHigh,
        };
      }

      // ── کم‌کاری اولیه: TSH بالا ──
      if (tshHigh) {
        const overt = ft4Low;
        // یافته‌های آزمایشگاهیِ همراه که کم‌کاری تیروئید می‌تواند خودش توضیح‌شان دهد
        // (Nishizawa-Brennen, «Thyroid Function»): هیپوناترمی، CK بالا، کم‌خونی، چربی بالا.
        const naG = e.graded.find((g) => g.test === "NA");
        const ckG = e.graded.find((g) => g.test === "CK");
        const hgbG = e.graded.find((g) => g.test === "HGB");
        const secondaryHits = [];
        if (naG?.abnormal && naG.dir === "low") secondaryHits.push("سدیم پایین");
        if (ckG?.abnormal && ckG.dir === "high") secondaryHits.push("آنزیم عضلانی CK بالا");
        if (hgbG?.abnormal && hgbG.dir === "low") secondaryHits.push("کم‌خونی");
        const ft4Missing = !overt && ft4 == null;
        // تصمیمِ کاربر ۲۰۲۶-۱۰-۰۳ (P72 پرسش ۴): TSHِ خیلی بالا وقتی FT4 روی برگه نیست ⇒ ارجاع به متخصص غدد، این هفته.
        //   «خیلی بالا» = TSH ≥ ۱۰ mIU/L؛ آستانهٔ رایجِ راهنماها (ATA/ETA) برای ملاحظهٔ درمان فارغ از FT4 — عددِ بازبینیِ انسانی.
        //   فقط وقتی FT4 غایب است: با FT4ِ طبیعیِ چاپ‌شده همان تحت‌بالینی می‌ماند (M305)، ولی از P144 (پرسشِ ۱) آن هم this_week است (sevSub پایین‌تر).
        const referEndo = ft4Missing && Number(tsh.value) >= TSH_ENDO_REFER;
        // بازبینیِ متامورفیک ۲۰۲۶-۱۰-۰۵ (N18 + N29): «TSH 5.85 + T3 24» عددِ T3 را نمی‌گفت و فوریتِ T3ِ تنها (this_week) را پایین می‌آورد.
        const t3LowFa = t3Low ? hormoneRowsFa("low").split(" و ").filter((s) => !s.startsWith("FT4")).join(" و ") : "";
        const t3Floor = ft4Missing && t3Low;
        const known = knownHypothyroid(e);
        // P144 (تصمیمِ کاربر ۲۰۲۶-۱۱-۱۳، پرسشِ ۱ِ بازبین): TSH ≥ TSH_ENDO_REFER با FT4ِ *طبیعی* هم this_week — پیش‌تر routine بود، در حالی که
        //   همان TSH بی‌FT4 this_week می‌گرفت (برگهٔ کامل‌تر ⇒ فوریتِ کمتر، N29). ارجاعِ اجباری به متخصص غدد نه؛ منبعِ آستانه همان ETA 2013.
        const sevSub = !overt && !ft4Missing && Number(tsh.value) >= TSH_ENDO_REFER;
        // P179: در بارداری TSHِ بالاتر از سقفِ بارداری (ATA 2017) «اغلب فقط پیگیری» نیست — this_week، و بازه «در بارداری» نام می‌گیرد،
        //   چون عددِ ۰٫۱–۴ روی برگه چاپ نشده (N5). فقط وقتی بارداری اعلام شده (pregnant === true)، نه «ممکن است باردار باشد».
        const pregnantTsh = e.pregnant === true;
        // بازبینیِ کد: بیمارِ «کم‌کاریِ شناخته‌شده» متنِ دوزِ خودش را دارد (knownHypoHighText) ⇒ «دربارهٔ درمان تصمیم می‌گیرد» نه؛
        //   TPOِ روی برگه دوباره خواسته نمی‌شود (N8).
        const tpoOnSheet = tpo != null || e.ungraded?.ANTI_TPO != null;
        const pregSubFa = pregnantTsh && !overt && !known && !sevSub
          ? " در بارداری این عدد اهمیتِ بیشتری دارد، چون جنین در ماه‌های اول به هورمونِ تیروئیدِ مادر وابسته است؛ پزشک " +
            (tpoOnSheet ? "" : "معمولاً آنتی‌بادی TPO را هم می‌خواهد و ") + "دربارهٔ درمان زودتر از معمول تصمیم می‌گیرد."
          : "";
        return {
          pattern: `thyroid_hypo_${overt ? "overt" : ft4Missing ? "ft4_unmeasured" : "subclinical"}`,
          urgency: overt || referEndo || t3Floor || sevSub || pregnantTsh ? "this_week" : "routine",
          sources: referEndo || sevSub ? ["ETA_SCH_2013"] : undefined,
          ...(known ? { applied_conditions: ["hypothyroid"] } : {}),
          headline: "غده تیروئید شما کندتر از حد معمول کار می‌کند",
          must_say:
            (known
              ? knownHypoHighText(tsh, ft4, overt, missingFa)
              : `TSH شما ${tsh.value} است (${tshRangeFa(tsh)} ${tsh.range})` +
            (overt && ft4 != null ? ` و هورمون تیروئید FT4 پایین است (${ft4.value}؛ حد طبیعی ${ft4.range})` : "") +
            ". تیروئید غده‌ای در گردن است که سرعت سوخت‌وساز بدن را تنظیم می‌کند؛ TSH بالا یعنی بدن دارد غدهٔ کم‌کار را بیشتر تحریک می‌کند. " +
            (overt
              ? "چون هورمون تیروئید (FT4) هم پایین است، این یک کم‌کاری واضح است و معمولاً با علائمی مثل خستگی، سرمایی‌شدن، یبوست، خشکی پوست و افزایش وزن همراه است."
              : ft4Missing
                ? (() => {
                    // N4/N21: T4ِ تامِ چاپ‌شده و طبیعی نادیده گرفته می‌شد و متن می‌گفت «بدون هورمون تیروئید نمی‌توان گفت».
                    const t4 = e.graded.find((x) => x.test === TOTAL_T4);
                    return t4 && !t4.abnormal
                      ? `${missingFa("FT4")}، ولی T4 تامِ شما ${t4.value} (حد طبیعی ${t4.range}) در محدوده است؛ همراه با TSHِ بالا این الگو بیشتر به کم‌کاریِ خفیف («تحت‌بالینی») می‌خورد تا کم‌کاریِ واضح. FT4 دقیق‌تر است و برای تأیید همین را بخواهید.`
                      : `${missingFa("FT4")}؛ بدونِ این هورمونِ تیروئید نمی‌توان گفت این کم‌کاری خفیف است یا واضح، پس قدمِ بعد اندازه‌گیریِ FT4 است.`;
                  })()
                // P144 (US2، C3): TSH ≥ TSH_ENDO_REFER با FT4ِ طبیعی «خفیف… اغلب فقط پیگیری» نیست؛ فوریت this_week (پرسشِ ۱، sevSub).
                // P179 (بازبینیِ بالینی): در بارداری TSH ≥ ۱۰ فارغ از FT4 درمان می‌شود (ATA 2017) — «چند هفته بعد تکرار» نه.
                : Number(tsh.value) >= TSH_ENDO_REFER && pregnantTsh && !known
                  ? "هورمون تیروئید (FT4) هنوز طبیعی است، ولی TSHِ ۱۰ یا بالاتر در بارداری حدی است که معمولاً بدونِ صبر برای تکرارِ آزمایش درمان شروع می‌شود؛ تصمیم با پزشک است."
                : Number(tsh.value) >= TSH_ENDO_REFER
                  ? "هورمون تیروئید (FT4) هنوز طبیعی است، پس این کم‌کاریِ «تحت‌بالینی» است؛ ولی TSHِ ۱۰ یا بالاتر حدی است که پزشکان معمولاً در آن درمان را در نظر می‌گیرند. برای تأیید معمولاً چند هفته بعد تکرار می‌شود و تصمیم با پزشک است."
                  : pregnantTsh
                    ? "چون هورمون تیروئید (FT4) هنوز طبیعی است، این کم‌کاری خفیف («تحت‌بالینی») است."
                    : "چون هورمون تیروئید (FT4) هنوز طبیعی است، این کم‌کاری خفیف («تحت‌بالینی») است؛ برای تأیید معمولاً چند هفته بعد تکرار می‌شود و اغلب فقط پیگیری لازم دارد.")) +
            pregSubFa +
            (t3LowFa ? ` ${t3LowFa} هم پایین است، که با کم‌کاریِ تیروئید جور است.` : "") +
            // بازبینیِ کد (P84، M4): T3ِ تامِ بالا با FT4ِ سنجیده به این شاخه می‌رسد — نامش بیاید و جهتش انکار نشود (N12/N18).
            (t3TotalHigh && !ft3HighFree
              ? ` ${highRowsFa} بالاست، که با کم‌کاریِ تیروئید جور نیست؛ T3ِ تام با پروتئین‌های حاملِ خون (مثلاً در بارداری یا با قرصِ ضدبارداری) هم بالا می‌رود، و پزشک باید آن را کنارِ بقیهٔ برگه ببیند.`
              : "") +
            (tpoHigh
              ? " آنتی‌بادی TPO هم بالاست، که اغلب نشان می‌دهد علت، نوعی التهاب خودایمنی تیروئید (هاشیموتو) است — این شایع‌ترین علت کم‌کاری تیروئید است."
              : "") +
            (secondaryHits.length
              ? ` ضمناً ${secondaryHits.join(" و ")} هم در نتایج شما دیده می‌شود؛ کم‌کاری تیروئید می‌تواند خودش عاملِ این‌ها باشد و با درمانِ تیروئید اغلب بهتر می‌شوند — این را با پزشک مطرح کنید.`
              : "") +
            // تنها محتوای منحصربه‌فردِ `overt_hypothyroidism` که با حذفِ آن قاعده
            // (patterns_endocrine_new.js) نباید از بین می‌رفت. مقید به جنسیت، وگرنه
            // به بیمارِ مرد هم گفته می‌شد. فقط در کم‌کاریِ واضح، نه تحت‌بالینی.
            (overt && pregnantTsh
              ? " چون باردار هستید، این یافته اهمیت بیشتری دارد و باید زودتر با پزشک مطرح شود."
              : overt && canBePregnant(e)
              ? " اگر باردار هستید یا قصد بارداری دارید، این یافته اهمیت بیشتری دارد و باید زودتر با پزشک مطرح شود."
              : "") +
            // P208 (برگهٔ S22): قصدِ بارداری فقط در کم‌کاریِ واضح گفته می‌شد.
            (!overt && !known && e.pregnant !== true && canBePregnant(e) && (tpoHigh || sevSub)
              ? " اگر باردار هستید یا قصد بارداری دارید، منتظرِ تکرارِ آزمایش نمانید و زودتر با پزشک مطرح کنید."
              : "") +
            // P144 (US5، C8): فقط زمانِ غربالگری. ردیفِ «زیرِ ۳ روز» خودش جهشِ پس از تولد را حساب کرده؛ عددِ بالاتر از آن توضیح‌داده‌شده نیست.
            (gradedOnNewbornTshRow(e) ? " " + NEWBORN_TSH_TIMING : ""),
          action: overt ? "این هفته وقت بگیرید."
            : referEndo ? "این هفته با پزشک مطرح کنید و ارجاع به متخصص غدد و آزمایش FT4 را بخواهید."
            : t3Floor ? "این هفته با پزشک مطرح کنید و آزمایش FT4 را بخواهید تا معلوم شود کم‌کاری خفیف است یا واضح."
            // بازبینیِ دوم: TSH نام برده می‌شود — این جمله در فهرستِ توصیه‌ها بی‌یافته‌اش هم می‌آید (کنارِ چربی، «آزمایش» مبهم بود).
            : pregnantTsh && ft4Missing ? "این هفته با پزشکِ زنان یا پزشکِ خود مطرح کنید و آزمایش FT4 را بخواهید."
            : pregnantTsh ? "این هفته با پزشکِ زنان یا پزشکِ خود مطرح کنید."
            : sevSub ? "این هفته با پزشک مطرح کنید؛ معمولاً آزمایشِ TSH برای تأیید تکرار می‌شود و پزشک دربارهٔ درمانِ تیروئید تصمیم می‌گیرد."
            : ft4Missing ? "نوبت عادی با پزشک؛ آزمایش FT4 را بخواهید تا معلوم شود کم‌کاری خفیف است یا واضح."
            : "نوبت عادی. معمولاً آزمایشِ TSH چند هفته بعد تکرار می‌شود.",   // P225 (S13): «این آزمایش» بی‌مرجع می‌ماند وقتی «نوبت عادی.» زیرِ دستورِ دیگر حذف می‌شود
          suggest: [...(tpoHigh ? ["FT4"] : ["FT4", "آنتی‌بادی TPO"]), ...(referEndo ? ["بررسی توسط متخصص غدد"] : [])],
          warnings: [],
          key_number: tsh.value,
        };
      }

      // ── پرکاری اولیه: TSH پایین (± FT4 بالا) ──
      // FT4ِ بالا فقط وقتی «واضح» است که TSH هم سرکوب شده باشد (پرکاریِ اولیه).
      if (tshLow) {
        const overt = ft4High;
        const ft4Missing = !overt && ft4 == null;
        // تصمیمِ کاربر ۲۰۲۶-۱۰-۰۳ (P72 پرسش ۳، قرینهٔ TSH ≥ ۱۰): TSHِ < ۰٫۱ بی‌FT4 ⇒ این هفته + ارجاع به متخصص غدد.
        const referEndo = ft4Missing && Number(tsh.value) < TSH_SUPPRESSED;
        const known = knownHypothyroid(e);
        return {
          pattern: `thyroid_hyper_${overt ? "overt" : ft4Missing ? "ft4_unmeasured" : "subclinical"}`,
          urgency: overt || referEndo ? "this_week" : "routine",
          // P148: جملهٔ پایه و هشدارِ تب/گلودرد از ATA 2016 (توصیه‌های ۱۵ و ۱۶).
          sources: referEndo || overtThyrotoxicosis(e) ? ["ATA_HYPER_2016"] : undefined,
          ...(known ? { applied_conditions: ["hypothyroid"] } : {}),
          headline: known || ft4Missing ? "TSH شما پایین‌تر از حد طبیعی است" : "غده تیروئید شما پرکارتر از حد معمول است",
          must_say: known ? knownHypoLowText(tsh, ft4, overt, ft4Missing, missingFa) :
            `TSH شما ${tsh.value} است (${tshRangeFa(tsh)} ${tsh.range})` +
            (overt && ft4 != null ? ` و هورمون تیروئید FT4 بالاست (${ft4.value}؛ حد طبیعی ${ft4.range})` : "") +
            // P148 (برگهٔ گریوز): FT3ِ ۱۱٫۲ درجه‌بندی می‌شد و هیچ‌جای متن نبود (N52).
            (overt && ft3?.abnormal && ft3.dir === "high" ? `، FT3 هم بالاست (${ft3.value}؛ حد طبیعی ${ft3.range})` : "") +
            ". TSH پایین به‌تنهایی برای تشخیص پرکاری تیروئید کافی نیست. پرکاری تیروئید می‌تواند باعث تپش قلب، لاغری، لرزش، تعریق، گرمایی‌شدن و بی‌قراری شود. " +
            (gestationalThyroidFa(e, tpoHigh, overt || referEndo) ?? (ft4Missing ? "" : GRAVES_COMMON_FA)) +
            // P148: TPOِ ۴۲۰ در شاخهٔ پرکاری هیچ‌جا گفته نمی‌شد (فقط شاخه‌های کم‌کاری)؛ و چون قاعده کلید را می‌خواند تور هم نجاتش نمی‌داد (N18).
            (tpoHigh ? `آنتی‌بادی TPO هم بالاست (${tpo.value}؛ حد طبیعی ${tpo.range})؛ این آنتی‌بادی در بیماری گریوز هم شایع است و نشان می‌دهد علت خودایمنی است. ` : "") +
            // P229 ردیفِ ۵۱ (تأییدِ کاربر ۲۰۲۶-۱۲-۰۵): در شاخهٔ بارداری «پرکاریِ واضح» علت را پیش‌داوری می‌کرد؛ اثرِ hCG هم نام برده می‌شود.
            (overt && gestationalThyroidFa(e, tpoHigh, true) ? "چون هورمون تیروئید (FT4) هم بالاست، هورمونِ تیروئید واقعاً بالاست؛ این‌که علتش هورمونِ بارداری است یا گریوز را پزشک تعیین می‌کند." + atdBaselineSentence(e)
              : overt ? "چون هورمون تیروئید (FT4) هم بالاست، این یک پرکاری واضح است." + atdBaselineSentence(e)
              : ft4Missing ? `${missingFa("FT4")}؛ برای بررسی علت پایین بودن TSH، اندازه‌گیری FT4 و ارزیابی پزشک لازم است.`
              // P144 (US2، C4): TSH < TSH_SUPPRESSED با FT4ِ طبیعی «خفیف» نیست؛ فوریت همان routine.
              : Number(tsh.value) < TSH_SUPPRESSED
                ? "FT4 هنوز طبیعی است، پس این پرکاریِ «تحت‌بالینی» است؛ ولی TSHِ کمتر از ۰٫۱ یعنی کاملاً سرکوب شده و این دیگر نوعِ خفیف نیست. برای تأیید معمولاً تکرار می‌شود و پزشک باید آن را بررسی کند."
                : "چون FT4 هنوز طبیعی است، این پرکاری خفیف («تحت‌بالینی») است؛ برای تأیید معمولاً چند هفته بعد تکرار می‌شود."),
          action: overt ? (overtThyrotoxicosis(e) ? hyperAction(e) : "این هفته وقت بگیرید.")
            : referEndo ? "این هفته با پزشک مطرح کنید و ارجاع به متخصص غدد و آزمایش FT4 را بخواهید؛ TSHِ بسیار پایین باید تکرار و پیگیری شود."
            : ft4Missing ? "نوبت عادی با پزشک؛ آزمایش FT4 را بخواهید تا معلوم شود پرکاری خفیف است یا واضح."
            : "نوبت عادی. معمولاً آزمایشِ TSH چند هفته بعد تکرار می‌شود.",   // P225 (S13): «این آزمایش» بی‌مرجع می‌ماند وقتی «نوبت عادی.» زیرِ دستورِ دیگر حذف می‌شود
          suggest: ["FT4", "FT3", "آنتی‌بادی گیرندهٔ TSH (TRAb)", ...(referEndo ? ["بررسی توسط متخصص غدد"] : [])],
          warnings: overt
            ? [
                ...hyperPregnancyWarning(e),
                "اگر تپش قلب شدید یا نامنظم، تنگی نفس یا درد سینه دارید، زودتر مراجعه کنید.",
                "اگر تب بالا همراه ضربان قلب بسیار تند و بی‌قراری یا گیجی شدید پیدا کردید، فوراً به اورژانس بروید (می‌تواند نشانهٔ «طوفان تیروئیدی»، یک وضعیت اورژانسی، باشد).",
                // P148 (ATA 2016 توصیهٔ ۱۶): شمارشِ افتراقی در تب/گلودرد در هر بیمارِ تحتِ داروی ضدتیروئید.
                ...(overtThyrotoxicosis(e) ? [atdFeverWarning(e)] : []),
              ]
            : [],
          key_number: tsh.value,
          pro: THYROID_HYPER_PRO,
        };
      }

      // ── anti-TPO بالا با تیروئید ظاهراً طبیعی ──
      // 🔴 بازبینیِ متامورفیک ۲۰۲۶-۱۰-۰۵ (N18): FT3/T3ِ غیرطبیعی هم شرط است — «FT3 17.6 + TPO 36» اینجا «اگر بقیهٔ هورمون‌ها
      //    طبیعی باشند» و «نوبتِ عادی» می‌گرفت و ۱۷٫۶ هیچ‌جا نمی‌آمد. حالا به شاخهٔ TSHِ سنجیده‌نشده (this_week، TPO را هم می‌گوید) می‌رود.
      if (tpoHigh && !tshHigh && !tshLow && !ft4Low && !ft4High && !t3High && !t3Low) {
        const known = knownHypothyroid(e);
        return {
          pattern: "thyroid_tpo_positive",
          urgency: "routine",
          ...(known ? { applied_conditions: ["hypothyroid"] } : {}),
          headline: "آنتی‌بادی تیروئید (TPO) شما بالاست",
          must_say:
            // specs/023 (P136، N5): عدد و بازه نقل می‌شود؛ بازه از برگه وقتی چاپ شده (PRINTED_FIRST_KEYS در adapter).
            `آنتی‌بادی TPO شما ${tpo.value} است (حد طبیعی ${tpo.range}) و بالاتر از آن است. ` + "این نشان می‌دهد سیستم ایمنی بدن با تیروئید تعامل دارد که می‌تواند به نوعی التهاب خودایمنی تیروئید مربوط باشد. " +
            // P144 (C5/C6): «گاهی به کم‌کاری می‌انجامد» برای کسی که کم‌کاری دارد غلط است، و «اغلب فقط پیگیری» در بارداری با توصیهٔ پایش تناقض دارد.
            //   بازبینیِ کد (P144-R7a، B5/N20): در زمینهٔ پیگیریِ سرطان (سرطانِ ثبت‌شده یا تیروگلوبولینِ روی برگه) هیچ‌کدام — نه «هاشیموتو، یافتهٔ
            //   تازه‌ای نیست» و نه «اغلب فقط پیگیری»؛ همان قاعدهٔ شاخهٔ فقط-آنتی‌بادی.
            (thyroidCancerContext(e) ? ""
              : known || e.pregnant === true
              ? antibodyContextTail(e)
              : "در این مرحله اگر بقیه‌ی هورمون‌ها طبیعی باشند، اغلب فقط پیگیری لازم است، چون گاهی با گذر زمان به کم‌کاری تیروئید می‌انجامد."),
          action: "نوبت عادی با پزشک. معمولاً تیروئید به‌صورت دوره‌ای پایش می‌شود.",
          suggest: ["پایش دوره‌ای TSH", "بررسی توسط پزشک"],
          warnings: [],
        };
      }

      // ── FT4/FT3 پایین با TSH طبیعی → ارجاع محتاط ──
      // Table 14.1 (Nishizawa-Brennen): TSHِ طبیعی + FT4ِ پایین می‌تواند کم‌کاریِ
      //   ثانویه (هیپوفیزی) یا اثرِ بیماریِ شدیدِ غیرتیروئیدی باشد؛ گاهی هم خطای
      //   آزمایشگاهی/تداخل (مثل بیوتین) — نه لزوماً کم‌کاریِ اولیهٔ تیروئید.
      // ── TSH سنجیده نشده (P72): به این‌جا فقط با TSHِ طبیعی یا غایب می‌رسیم. پیش‌تر غایب «طبیعی» خوانده
      //    می‌شد و FT3ِ بالا متنِ «در کم‌کاریِ معمولِ تیروئید…» می‌گرفت (N4 + N12). بی‌TSH هر دو جهت ممکن است
      //    واضح باشد (پرکاری/کم‌کاری)، پس فوریت this_week است — همان فوریتِ شاخه‌های واضح، نه عددِ تازه.
      if (!tshNormal) {
        const rows = [["FT4", ft4], ["FT3", ft3], ["T3", t3]].filter(([, g]) => g?.abnormal);
        const anyHigh = rows.some(([, g]) => g.dir === "high");
        const anyLow = rows.some(([, g]) => g.dir === "low");
        const tshPrinted = Boolean(e.ungraded?.TSH || e.noRef?.includes("TSH"));
        return {
          pattern: "thyroid_tsh_unmeasured",
          urgency: "this_week",
          headline: "هورمون تیروئید شما خارج از محدوده است و برای تفسیرش TSH لازم است",
          must_say:
            rows.map(([k, g]) => `${k} شما ${g.dir === "high" ? "بالاتر" : "پایین‌تر"} از حد طبیعی است (${g.value}؛ حد طبیعی ${g.range})`).join(" و ") +
            `، و ${missingFa("TSH")}. TSH مهم‌ترین آزمایشِ تیروئید است و معنای ${rows.length > 1 ? "این عددها" : "این عدد"} به آن بستگی دارد: ` +
            (anyHigh && !anyLow
              ? "هورمونِ تیروئیدِ بالا همراه با TSHِ پایین معمولاً یعنی پرکاریِ تیروئید، و همراه با TSHِ طبیعی بیشتر یعنی خطای آزمایشگاهی یا تداخل (مثلاً مکمل بیوتین، یا خون‌گیری کمی پس از قرصِ لووتیروکسین). "
              : anyLow && !anyHigh
                ? "هورمونِ تیروئیدِ پایین همراه با TSHِ بالا معمولاً یعنی کم‌کاریِ تیروئید، و همراه با TSHِ طبیعی یا پایین می‌تواند از غدهٔ هیپوفیزِ مغز، اثرِ یک بیماریِ دیگر، یا خطای آزمایشگاهی باشد. "
                : "چون یکی بالا و دیگری پایین است، بدونِ TSH نمی‌توان این الگو را تفسیر کرد. ") +
            "پس قدمِ بعد اندازه‌گیریِ TSH است." +
            // بازبینی: این شاخه ANTI_TPO را در منبعش می‌خواند ⇒ تورِ «توضیح داده نشدند» آن را پوشیده می‌داند؛ پس باید نامش بیاید (N18).
            (tpoHigh ? ` آنتی‌بادی TPO هم بالاست (${tpo.value})، که اغلب نشانهٔ التهابِ خودایمنیِ تیروئید (هاشیموتو) است.` : ""),
          action: "این هفته با پزشک مطرح کنید و آزمایش TSH را بخواهید.",
          suggest: [...(tshPrinted ? ["تکرار TSH"] : ["TSH"]), ...(ft4 ? [] : ["FT4"])],
          warnings: [],
        };
      }
      // P107 (L18، تصمیمِ کاربر ۲۰۲۶-۱۰-۱۳): FT4ِ پایین با TSHِ طبیعی (کم‌کاریِ مرکزی را باید رد کرد) routine بود، در حالی که همان FT4
      //   بی‌TSH یا با TSHِ پایین this_week بود — هرچه برگه کامل‌تر، فوریت کمتر (N29/N31). حالا this_week + ارجاع به متخصصِ غدد.
      //   N12: شاخهٔ «FT4ِ بالا با TSHِ طبیعی» متنِ کم‌کاری می‌گرفت؛ حالا جهت از dir است و فوریتش همان routine.
      return {
        pattern: "thyroid_ft4_abnormal",
        urgency: ft4Low ? "this_week" : "routine",
        headline: "الگوی هورمون‌های تیروئید شما ناهماهنگ است و نیاز به بررسی دارد",
        must_say:
          (ft4Low && ft4 != null
            ? `هورمون تیروئید FT4 پایین است (${ft4.value}؛ حد طبیعی ${ft4.range}) در حالی که TSH طبیعی مانده است. ` +
              "در کم‌کاریِ معمولِ تیروئید انتظار می‌رود TSH بالا برود؛ وقتی TSH بالا نرفته، این الگو می‌تواند نشانهٔ کم‌کاریِ ثانویه (مشکل در غدهٔ هیپوفیزِ مغز) یا اثرِ یک بیماریِ شدیدِ غیرتیروئیدی باشد، یا خطای آزمایشگاهی/تداخل (مثلاً مکمل بیوتین). " +
              "چون کم‌کاریِ ناشی از هیپوفیز را فقط با TSH نمی‌شود رد کرد، بهتر است متخصصِ غدد آن را ببیند."
            : ft4High && ft4 != null
              ? `هورمون تیروئید FT4 بالاتر از حد طبیعی است (${ft4.value}؛ حد طبیعی ${ft4.range}) در حالی که TSH طبیعی است. ` +
                "در پرکاریِ معمولِ تیروئید انتظار می‌رود TSH پایین بیاید؛ وقتی پایین نیامده، شایع‌ترین علت خطای آزمایشگاهی یا تداخل است (مثلاً مکمل بیوتین، یا خون‌گیری کمی پس از قرصِ لووتیروکسین)، و کمتر یک اختلالِ هیپوفیز یا هورمونی. " +
                "برای تفسیر درست، آزمایش در شرایط استاندارد تکرار و با پزشک بررسی شود."
              : "یکی از هورمون‌های تیروئید خارج از محدودهٔ طبیعی است در حالی که TSH طبیعی است. این الگو گاهی از خطای آزمایشگاهی یا تداخل (مثلاً مکمل بیوتین) است و گاهی از اختلالِ هیپوفیز؛ برای تفسیر درست باید با پزشک بررسی شود."),
        action: ft4Low
          ? "این هفته با پزشک مطرح کنید و ارجاع به متخصصِ غدد را بخواهید. بخواهید آزمایش تکرار شود و داروها و بیماریِ حادِ اخیرتان هم بررسی شود."   // P107h (ردیف ۴)
          : "نوبت عادی با پزشک. در صورت لزوم آزمایش در شرایط استاندارد تکرار می‌شود.",
        suggest: ft4Low ? ["تکرار پنل تیروئید", "TSH و FT4", "بررسی توسط متخصص غدد"] : ["تکرار پنل تیروئید", "TSH و FT4"],
        warnings: [],
      };
    }),
  },

  // ═══════════ کم‌کاری تیروئید + چربی بالا (نکته‌ی کیس ابونی) ═══════════
  // اگر کم‌کاری تیروئید و چربی بالا با هم باشند، ممکن است چربی ثانویه به
  //   تیروئید باشد و با درمان تیروئید بهتر شود. یک بینش مکمل (نه جایگزین).
  {
    id: "hypothyroid_dyslipidemia_link",
    match: (e) => {
      const tsh = e.graded.find((g) => g.test === "TSH");
      const tshHigh = tsh?.abnormal && tsh.dir === "high";
      if (!tshHigh) return false;
      // P208 بازبینی: TSH و FT4/FT3ِ هر دو بالا کم‌کاری نیست (الگوی ناهماهنگ) ⇒ «کم‌کاری چربی را بالا برده» نه.
      if (e.graded.some((g) => (g.test === "FT4" || g.test === "FT3") && g.abnormal && g.dir === "high")) return false;
      // چربی بالا؟ کلسترول یا LDL بالا
      const chol = e.graded.find((g) => g.test === "CHOL");
      const ldl = e.graded.find((g) => g.test === "LDL");
      const cholHigh = chol?.abnormal && chol.dir === "high";
      const ldlHigh = ldl?.abnormal && ldl.dir === "high";
      return cholHigh || ldlHigh;
    },
    build: () => ({
      pattern: "hypothyroid_dyslipidemia_link",
      urgency: "this_week",
      headline: "کم‌کاری تیروئید و چربی خون بالا ممکن است به هم مربوط باشند",
      must_say:
        "هم نشانه‌ی کم‌کاری تیروئید و هم چربی خون بالا در نتایج شما دیده می‌شود. " +
        "نکته‌ی مهم این است که کم‌کاری تیروئید خودش می‌تواند باعث بالا رفتن چربی خون شود — " +
        "و در این حالت، با درمان تیروئید اغلب چربی هم بهتر می‌شود. این نکته را حتماً با پزشک در میان بگذارید.",
      action: "این هفته با پزشک مطرح کنید و بگویید کم‌کاریِ تیروئید ممکن است علتِ بالا بودنِ چربیِ خونتان باشد.",
      suggest: ["FT4", "پیگیری تیروئید پیش از تصمیم‌گیری نهایی درباره‌ی داروی چربی"],
      warnings: [],
    }),
  },

  // ═══════════ ویتامین D ═══════════
  // تک‌تست، ولی بدون این قاعده کمبود ویتامین D (شایع‌ترین اختلال این جمعیت)
  // به unmatched_abnormal می‌افتاد و به بیمار می‌گفت «توضیح آماده‌ای نداریم».
  // آستانه‌ها Endocrine Society 2011 (در interpret.js/refs.js مستند شده).
  {
    id: "vitamin_d_abnormal",
    match: (e) => {
      const d = e.graded.find((g) => g.test === "VIT_D");
      return ["deficiency", "insufficiency", "above_target", "possible_toxicity"].includes(d?.tag);
    },
    build: (e) => {
      const d = e.graded.find((g) => g.test === "VIT_D");
      const high = d.tag === "above_target" || d.tag === "possible_toxicity";
      if (high) {
        const toxic = d.tag === "possible_toxicity";
        // M15 (تصمیمِ کاربر ۲۰۲۶-۱۰-۱۳، P106): ویتامین D بالای ۱۵۰ ng/mL (خطرِ مسمومیت/کلسیمِ بالا) «نوبتِ عادی» بود ⇒ this_week.
        const veryHigh = d.value > 150;
        return {
          pattern: "vitamin_d_high",
          urgency: veryHigh ? "this_week" : "routine",
          headline: "ویتامین D خون شما بالاتر از حد مطلوب است",
          must_say: toxic
            ? `سطح ویتامین D شما ${d.value} است (محدودهٔ مطلوب حدود ۳۰ تا ۱۰۰). این معمولاً ناشی از مصرف زیاد مکمل است، نه بیماری. ` +
              "ویتامین D خیلی زیاد می‌تواند باعث بالا رفتن کلسیم خون شود، پس بهتر است بررسی شود."
            : `سطح ویتامین D شما ${d.value} است (محدودهٔ مطلوب حدود ۳۰ تا ۱۰۰) — کمی بالاتر از حد مطلوب. این معمولاً از مصرف مکمل است و نگران‌کننده نیست.`,
          action: veryHigh
            ? "این هفته با پزشک مطرح کنید و تا آن زمان مکملِ ویتامین D مصرف نکنید. اگر تهوع، استفراغ، تشنگی و ادرارِ زیاد یا گیجی دارید، زودتر مراجعه کنید."
            : "مصرف مکمل ویتامین D و دوز آن را با پزشک در میان بگذارید.",
          suggest: veryHigh ? ["کلسیم خون"] : [],
          warnings: [],
        };
      }
      const deficient = d.tag === "deficiency";
      const celiac = celiacHit(e);   // P212: «معمولاً جدی نیست» و آفتاب کنارِ سلیاکِ مثبت دلگرمیِ بی‌جا بود
      return {
        pattern: "vitamin_d_deficiency",
        urgency: "routine",
        headline: deficient
          ? "ویتامین D خون شما کم است"
          : "ویتامین D خون شما کمی کمتر از حد مطلوب است",
        must_say: celiac
          ? `سطح ویتامین D شما ${d.value} است (محدودهٔ مطلوب حدود ۳۰ تا ۱۰۰) — ${deficient ? "یعنی کمبود" : "کمی کمتر از حد مطلوب"}. ` +
            `آنتی‌بادیِ سلیاکِ همین برگه (${celiac}) هم مثبت است؛ سلیاک جذبِ ویتامین D را کم می‌کند. بهتر است اصلاح شود، چون ویتامین D برای سلامت استخوان و عضله لازم است.`
          : deficient
          ? `سطح ویتامین D شما ${d.value} است (محدودهٔ مطلوب حدود ۳۰ تا ۱۰۰) — یعنی کمبود. ` +
            "کمبود ویتامین D بسیار شایع است و معمولاً با قرار گرفتن کم در معرض آفتاب و دریافت ناکافی از غذا ارتباط دارد. این وضعیت " +
            "معمولاً جدی نیست ولی بهتر است اصلاح شود، چون ویتامین D برای سلامت استخوان و عضله لازم است."
          : `سطح ویتامین D شما ${d.value} است (محدودهٔ مطلوب حدود ۳۰ تا ۱۰۰) — کمی کمتر از حد مطلوب. ` +
            "این یافتهٔ رایجی است و معمولاً با اصلاح تغذیه و نور آفتاب یا مکمل قابل بهبود است.",
        action:
          "دربارهٔ مصرف مکمل ویتامین D و دوز مناسب با پزشک مشورت کنید — دوز خودسرانه‌ی بالا لازم نیست و می‌تواند مضر باشد.",
        suggest: [],
        warnings: [],
      };
    },
  }];

// ═══ merged from patterns_endocrine_new.js (2026-09-29): appended verbatim, nothing edited or deduplicated. ═══
// No rule id existed in both files. Array order in patterns.js is unchanged: RULES_ENDOCRINE_RHEUM then its _NEW array.

// P229 ردیفِ ۲۸ (تأییدِ کاربر ۲۰۲۶-۱۲-۰۵): با دیابتِ ثبت‌شده، جملهٔ شرطیِ متفورمین کنارِ B12ِ پایین/مرزی (ADA Standards of Care:
//   سنجشِ دوره‌ایِ B12 در مصرفِ طولانیِ متفورمین؛ از حافظه، متن در این نشست باز نشد). فقط متن؛ فوریت دست‌نخورده.
const METFORMIN_B12_FA = "اگر متفورمین (داروی دیابت) مصرف می‌کنید، این دارو در مصرفِ طولانی می‌تواند B12 را پایین بیاورد؛ این را به پزشک بگویید و دارو را خودسرانه قطع نکنید.";
const metforminB12 = (e) => e.conditions?.includes("dm2")
  ? { warnings: [METFORMIN_B12_FA], applied: { applied_conditions: ["dm2"] } }
  : { warnings: [], applied: {} };

export const RULES_ENDOCRINE_NEW = [
  // ── تیروئید ──
  // 🔴 حذف‌شده (۲۰۲۶-۰۹-۱۷): `overt_hypothyroidism` و `overt_thyrotoxicosis`.
  //
  // هر دو زیرمجموعهٔ محضِ قاعدهٔ `thyroid` در patterns_endocrine_rheum.js بودند
  // و هر بار که فعال می‌شدند آن یکی هم فعال می‌شد. اندازه‌گیری‌شده روی کدِ
  // پیش از حذف، نه استنتاج‌شده:
  //
  //   TSH ۶.۰ / FT4 ۰.۷ → thyroid_hypo_overt  «این هفته وقت بگیرید.»        (this_week)
  //                      + overt_hypothyroidism «…مشورت کنید.»              (routine)
  //   TSH ۰.۰۵ / FT4 ۲.۵ → thyroid_hyper_overt + overt_thyrotoxicosis       (هر دو this_week)
  //
  // موردِ اول از موردِ دوم بدتر است: دو فوریتِ متفاوت روی عددِ یکسان، و
  // فوریتی که بیمار روی آن کارت می‌خواند کم‌گویی است — بدترین جهتِ خطا در
  // این پروژه. `overall_urgency` درست می‌ماند چون بیشینه گرفته می‌شود، پس
  // هیچ گاردی آن را نمی‌دید. کلاسِ N20.
  //
  // ⚠️ پیش از حذف، طبقِ N16، پوششِ هر دو اندازه‌گیری شد (حذف تنها ویرایشی است
  //    که اثری از خود به جا نمی‌گذارد):
  //  • `thyroid` هر چیزی که این دو می‌گفتند را دارد و بیشتر: بازهٔ مرجع را
  //    نقل می‌کند، سازوکار را توضیح می‌دهد، anti-TPO و یافته‌های همراه
  //    (سدیم/CK/هموگلوبین) را اضافه می‌کند و هشدارِ «طوفانِ تیروئیدی» دارد.
  //  • شاخهٔ FT3ِ `overt_thyrotoxicosis` پوششِ تازه نبود: `thyroid_t3_toxicosis`
  //    از قبل در همان قاعده وجود دارد و روی FT4ِ طبیعی + FT3ِ بالا با فوریتِ
  //    this_week فعال می‌شود. گاردِ M99c همین را قفل می‌کند.
  //  • «لووتیروکسین» عمداً منتقل نشد: تجویزِ دارو کارِ این موتور نیست — همان
  //    تصمیمی که در N22 برای استاتین گرفته شد.
  //  • تنها محتوای منحصربه‌فرد، جملهٔ بارداری بود که به شاخهٔ کم‌کاریِ واضحِ
  //    `thyroid` منتقل شد (گاردِ M99d) — و آنجا به جنسیت مقید شد، وگرنه به
  //    بیمارِ مرد هم گفته می‌شد.
  //  • `ft4 > 1.8` و `ft3 > 4.4` هاردکد بودند در حالی که refs.js سقفِ FT4 را
  //    ۲.۳ و FT3 را ۴.۴ می‌داند؛ یعنی FT4ِ ۱.۹–۲.۳ (که «طبیعی» است) را
  //    «پرکاریِ واضح» می‌خواند — کلاسِ N3. حذف این را هم می‌بندد، ولی برای آن
  //    بازه فوریت از this_week به routine می‌آید؛ در MEDICAL_RULES.md بندِ
  //    P45 برای بازبین ثبت شد. گاردها: M99، M99b، M99c، M99d.

  // ── ویتامین B12 ──
  // 🔴 باگ واقعی (اندازه‌گیری‌شده، ۲۰۲۶-۰۸-۰۶): قاعدهٔ مرزیِ زیر بازهٔ
  //    ۱۵۰–۳۹۹ را می‌گیرد و هیچ قاعده‌ای زیرِ ۱۵۰ نداشت. یعنی موتور موردِ
  //    *مرزی* را توضیح می‌داد و دربارهٔ کمبودِ *آشکار* ساکت بود: B12=۸۰ روی
  //    یک پنلِ کامل فقط unmatched_abnormal می‌گرفت («توضیح آماده‌ای نداریم»).
  //
  // ⚠️ آستانهٔ ۱۵۰ عددِ تازه‌ای نیست: همان مرزِ پایینِ باندی است که قاعدهٔ
  //    مرزیِ زیر خودش اعلام می‌کند و در متنش به بیمار هم می‌گوید. این قاعده
  //    فقط ناحیه‌ای را می‌پوشاند که آن یکی صراحتاً بیرون گذاشته. منبعِ
  //    منتشرشدهٔ این عدد هنوز در مخزن ثبت نشده — P21 در MEDICAL_RULES.md.
  {
    id: "overt_b12_deficiency",
    match: (e) => {
      const b12 = val(e).B12;
      return b12 != null && b12 < 150;
    },
    build: (e) => {
      const b12 = val(e).B12;
      const mcv = val(e).MCV;
      const hgb = e.graded.find((g) => g.test === "HGB");

      // شاخهٔ سه‌حالتهٔ N4 — «اندازه‌گیری نشده» نباید با «طبیعی» یکی شود.
      // مهم‌تر: آسیبِ عصبیِ کمبود B12 می‌تواند *بدون* کم‌خونی رخ دهد، پس
      // شمارش خونِ طبیعی این احتمال را رد نمی‌کند و گفتنش لازم است.
      let bloodTxt;
      if (mcv == null && !hgb) {
        bloodTxt = " شمارش خون (CBC) روی این برگه نیست؛ برای دیدن اثر این کمبود روی گلبول‌های قرمز لازم است.";
      } else if (mcv != null && mcv > macroMcvCut(e)) {
        bloodTxt = ` گلبول‌های قرمز شما هم بزرگ‌تر از حد طبیعی هستند (MCV=${mcv})، که با همین کمبود می‌خواند.`;
      } else if (mcv == null) {
        // 🔴 N4 (لایهٔ ۲): Hb هست ولی MCV نیست ⇒ «شمارش خون این اثر را نشان نمی‌دهد» دربارهٔ شاخصی بود که اندازه‌گیری نشده.
        bloodTxt = " حجمِ گلبول قرمز (MCV) روی این برگه نیست و بدونِ آن نمی‌شود اثرِ این کمبود را روی اندازهٔ گلبول‌های قرمز دید؛ آسیب عصبی ناشی از کمبود B12 هم می‌تواند پیش از هر تغییری در گلبول‌های قرمز شروع شود.";
      } else {
        bloodTxt = " شمارش خون شما این اثر را نشان نمی‌دهد، ولی این کمبود را رد نمی‌کند: آسیب عصبی ناشی از کمبود B12 می‌تواند پیش از هر تغییری در گلبول‌های قرمز شروع شود.";
      }

      // P49-ج (تأییدِ ۲۰۲۶-۰۹-۱۹): آنتی‌بادیِ «مثبت» کنارِ B12ِ پایین ⇒ «احتمالِ پرنیشیوز؛ تشخیص با پزشک».
      // کیفی می‌ماند (N6). فهرستِ سفید روی *کلِ* مقدار، نه جست‌وجوی زیررشته: بازبینی (C1، C2) نشان داد
      // «Undetected» و «+/-» با /detected|\+/ «مثبت است» می‌شدند. مثبتِ ضعیف، مبهم، «1+»، عدد و منفی
      // تفسیر نمی‌شوند و در خطِ «تفسیر نشدند» می‌مانند — فقط «Positive»ِ صریح تأیید شده است.
      const POSITIVE_WORDS = new Set(["positive", "pos", "مثبت", "reactive", "detected"]);
      const pos = (k) => {
        const s = String(e.ungraded?.[k]?.value ?? "").trim().toLowerCase().replace(/[.!]+$/, "");
        return POSITIVE_WORDS.has(s);
      };
      const ifPos = pos("ANTI_IF"), apcaPos = pos("APCA");
      const abTxt =
        (ifPos
          ? " آنتی‌بادیِ ضدِ فاکتورِ داخلیِ شما مثبت است. همراهِ B12ِ پایین، این احتمالِ کم‌خونیِ پرنیشیوز را " +
            "مطرح می‌کند — بیماریِ خودایمنی‌ای که جذبِ B12 از روده را مختل می‌کند. تشخیص با پزشک است."
          : "") +
        (apcaPos
          ? " آنتی‌بادیِ ضدِ سلولِ جداریِ معدهٔ شما مثبت است. این آنتی‌بادی در کم‌خونیِ پرنیشیوز شایع است " +
            "ولی اختصاصی نیست و در افرادِ دیگر هم دیده می‌شود؛ تشخیص با پزشک است."
          : "");
      const mm = mmaClause(e, false);
      const explains = [...(ifPos ? ["ANTI_IF"] : []), ...(apcaPos ? ["APCA"] : []), ...mm.explains];

      return {
        pattern: "overt_b12_deficiency",
        urgency: "this_week",
        headline: "کمبود آشکار ویتامین B12",
        must_say:
          `سطح ویتامین B12 شما ${b12} است — نه مرزی، بلکه پایین‌تر از محدوده‌ای که ` +
          `کمبود در آن قطعی در نظر گرفته می‌شود (زیر ۱۵۰).${bloodTxt}${abTxt}${mm.text}`,
        ...(explains.length ? { explains } : {}),
        action:
          "این هفته با پزشک وقت بگیرید. تعیین علتِ کمبود (تغذیه، جذب، دارو) پیش از شروع درمان اهمیت دارد.",
        warnings: [
          "خودسرانه فولات یا اسید فولیک مصرف نکنید. فولات می‌تواند کم‌خونیِ ناشی از کمبود B12 را بهتر کند در حالی که آسیب عصبی ادامه پیدا می‌کند و دیرتر دیده شود.",
          "اگر گزگز یا بی‌حسیِ دست و پا، تعادلِ نامطمئن، یا فراموشیِ تازه دارید، همین را به پزشک بگویید — این‌ها می‌توانند به همین کمبود مربوط باشند.",
          ...metforminB12(e).warnings,
        ],
        ...metforminB12(e).applied,
        suggest: [...mm.suggest, "فولات", "شمارش خون (CBC)"],
        key_number: b12,
      };
    },
  },
  {
    id: "borderline_b12_deficiency",
    match: (e) => {
      const b12 = val(e).B12;
      return b12 != null && b12 >= 150 && b12 <= 399;
    },
    build: (e) => {
      const b12 = val(e).B12;
      const mcv = val(e).MCV;
      const mm = mmaClause(e, true);
      // P110 (گزارشِ کاربر ۲۰۲۶-۱۰-۱۶): B12ِ ۲۵۱ در بازهٔ برگه (۲۰۰–۸۳۵)، بی‌کم‌خونی و بی‌گلبولِ درشت، MMA را سه بار می‌آورد (متن، دستور،
      //   فهرست) و فولات را هم. BSH 2014 آزمونِ دوم (MMA) را برای B12ِ نامعین فقط با شکِ بالینی می‌خواهد ⇒ مشروط به علامت، بی‌پیشنهاد.
      const hgbLow = e.graded.some((g) => g.test === "HGB" && g.abnormal && g.dir === "low");
      // P229 ردیفِ ۲۸: دیابتیِ ثبت‌شده کارتِ کامل می‌گیرد (خطِ کوتاهِ minor هشدارِ متفورمین را می‌انداخت).
      if (!(mcv != null && mcv > 95) && !hgbLow && !mm.text && !e.conditions?.includes("dm2")) {
        return {
          pattern: "borderline_b12_deficiency",
          urgency: "routine",
          info: true,
          not_normal: ["B12"],
          headline: "سطح مرزی ویتامین B12",
          must_say: `سطح B12 شما ${b12} است که در ناحیهٔ مرزی (۱۵۰ تا ۳۹۹) قرار دارد؛ گاهی بافت‌ها در این سطح کمبود دارند، ولی بی‌علامت و بی‌کم‌خونی معمولاً اقدامی لازم نیست. اگر گزگز یا بی‌حسیِ دست و پا، خستگیِ بی‌دلیل یا زخمِ زبان دارید، پزشک ممکن است آزمایشِ MMA و فولات را بخواهد.`,
          minor_line: `ویتامین B12 ${b12}: مرزی؛ فقط اگر گزگز یا بی‌حسیِ دست و پا یا خستگیِ بی‌دلیل دارید پیگیری شود`,
          action: "در نوبتِ عادی با پزشک مطرح کنید.",
          suggest: [],
          warnings: [...metforminB12(e).warnings],
          ...metforminB12(e).applied,
        };
      }
      return {
        pattern: "borderline_b12_deficiency",
        urgency: "routine",
        not_normal: ["B12"],
        headline: "سطح مرزی ویتامین B12",
        must_say: `سطح B12 شما ${b12} است که در محدوده مرزی (۱۵۰ تا ۳۹۹) قرار دارد.` + (mcv != null && mcv > 95 ? ` با توجه به بزرگ بودن گلبول‌های قرمز (MCV=${mcv})، احتمال کمبود بافتی این ویتامین بالا است.` : " ممکن است بافت‌های بدن دچار کمبود باشند حتی اگر عدد در محدوده طبیعی آزمایشگاه باشد.") + mm.text,
        ...(mm.explains.length ? { explains: mm.explains } : {}),
        action: mm.suggest.length
          ? "با پزشک مشورت کنید. برای تشخیص دقیق‌تر کمبود بافتی ممکن است آزمایش MMA توصیه شود."
          : "با پزشک مشورت کنید.",
        suggest: [...mm.suggest, "فولات"],
        warnings: [...metforminB12(e).warnings],
        ...metforminB12(e).applied,
        key_number: b12
      };
    }
  }
];


// ═══════════ specs/012 (P68): Anti-Tg و TRAb در قاعدهٔ thyroid ═══════════
// ۲۰۲۶-۱۰-۱۶ (P108، N4/N21): در شاخهٔ thyroid_nonthyroidal_illness بی‌FT4، T4ِ تامِ چاپ‌شده نادیده گرفته می‌شد و متن فقط «FT4 اندازه‌گیری
//   نشده … نمی‌توان کنار گذاشت» می‌گفت. فوریت دست نخورد (N29). کلید عمداً بیرون از متنِ قاعده است تا RULE_READS آن را «خوانده‌شده» نشمارد (M156).
const TOTAL_T4 = "T4";
function totalT4CentralClause(e) {
  const g = e.graded.find((x) => x.test === TOTAL_T4);
  if (g && !g.abnormal) return `T4 تامِ شما ${g.value} (حد طبیعی ${g.range}) در محدوده است که کم‌کاریِ ناشی از غدهٔ هیپوفیز را کم‌احتمال‌تر می‌کند، ولی FT4 برای این تصمیم دقیق‌تر است.`;
  if (g?.dir === "low") return `T4 تامِ شما ${g.value} (حد طبیعی ${g.range}) هم پایین است، پس کم‌کاریِ ناشی از غدهٔ هیپوفیز را نمی‌توان کنار گذاشت.`;
  if (g) return `T4 تامِ شما ${g.value} بالاتر از حد طبیعی (${g.range}) است و با پایین‌بودنِ T3 هم‌خوان نیست؛ پزشک آن را کنارِ بقیهٔ نتایج می‌سنجد.`;
  return "بدونِ آن کم‌کاریِ ناشی از غدهٔ هیپوفیز را نمی‌توان کنار گذاشت.";
}

// ⚠️ C1: فقط در برابرِ بازهٔ چاپ‌شدهٔ همان ردیف یا واژهٔ آزمایشگاه (thyroidAbState در serology.js). هیچ عددِ ثابتی
//    (مثلاً «۳ برابرِ حدِ بالا در بارداری») این‌جا نیست؛ بارداری فقط یک جمله اضافه می‌کند و فوریت را عوض نمی‌کند.
// منبع: ATA 2016 (Ross و همکاران) — حساسیت/ویژگیِ TRAb برای گریوز، توصیه‌های ۹۲–۹۳ دربارهٔ TRAb در بارداری.
function thyroidAbNotable(e) {
  return ["ANTI_TG", "TRAB"].some((k) => ["above", "pos"].includes(thyroidAbState(e, k).state));
}

// CR5: عدد + واحدِ چاپ‌شده یک بار، با همان شکلِ برگه (نه raw که خودش واحد دارد).
function abValueFa(a) {
  return a.state === "above" || a.state === "within"
    ? `${a.shown ?? `${a.cmp ?? ""}${a.value}`}${a.unit ? " " + a.unit : ""}`
    : `«${a.raw}»`;
}

// B5 (بازبینیِ پزشکی): Anti-Tg در ایران بیشتر کنارِ تیروگلوبولین و برای پیگیریِ پس از درمانِ سرطانِ تیروئید درخواست می‌شود.
//   آن‌جا «هاشیموتو» و «اغلب فقط پیگیری» اطمینانِ کاذب است. نشانه: سرطانِ ثبت‌شده (فعال در conditions.js) یا ردیفِ تیروگلوبولین روی برگه.
function thyroidCancerContext(e) {
  if ((e.conditions ?? []).includes("cancer")) return true;
  // P144 (FR-004a): تیروگلوبولینِ نگاشت‌شده دیگر در unmapped نیست؛ بی این خط «Tg + Anti-Tg بالا» به متنِ «هاشیموتو… اغلب فقط پیگیری» می‌افتاد.
  if (e.ungraded?.THYROGLOBULIN?.reason === "assay_printed") return true;
  return [...(e.unmapped ?? []), ...Object.keys(e.qual ?? {})].some((n) => isThyroglobulinKey(n));
}

// ── P144 (specs/026) ──
// کم‌کاریِ تیروئیدِ ثبت‌شده (ACTIVE_CONDITIONS). گزینه «بیماری» را ثبت می‌کند نه «دارو»، پس هر جمله شرطی است.
function knownHypothyroid(e) {
  return !!e.conditions?.includes("hypothyroid");
}

// P148: پرکاریِ آشکارِ تیروئید روی همین برگه — TSH پایین و FT4 یا FT3 بالا (جهت از graded.dir، N12). زمینهٔ کبد/کلسیم/WBC/قند/MCV.
//   ⚠️ گاردِ N58 (بازبینیِ advisor): کم‌کاریِ ثبت‌شده (لووتیروکسینِ زیاد) و زمینهٔ سرطانِ تیروئید (سرکوبِ عمدیِ TSH) «پرکاریِ گریوزی»
//   نیستند؛ متنِ «به‌ویژه بیماری گریوز» و «پس از کنترلِ تیروئید» آن‌جا غلط است. کلیدها بیرونِ منبعِ قاعده‌ها (RULE_READS، N56).
export function overtThyrotoxicosis(e) {
  if (knownHypothyroid(e) || thyroidCancerContext(e)) return false;
  const g = (k) => e?.graded?.find((x) => x.test === k);
  const tsh = g("TSH");
  if (!(tsh?.abnormal && tsh.dir === "low")) return false;
  return ["FT4", "FT3"].some((k) => { const x = g(k); return x?.abnormal === true && x.dir === "high"; });
}

// C1: TSHِ پایین در کم‌کاریِ ثبت‌شده. FT4 سه‌حالته (بالا / در محدوده / روی برگه نیست).
function knownHypoLowText(tsh, ft4, overt, ft4Missing, missingFa) {
  return `TSH شما ${tsh.value} است (${tshRangeFa(tsh)} ${tsh.range}). ` +
    (Number(tsh.value) < TSH_SUPPRESSED ? "TSHِ شما بسیار پایین (کمتر از ۰٫۱) است. " : "") +
    "چون کم‌کاری تیروئید دارید: اگر لووتیروکسین (قرص تیروئید) مصرف می‌کنید، شایع‌ترین علتِ TSHِ پایین این است که دوزِ قرص بیش از نیازِ بدن است. " +
    "اگر دارو مصرف نمی‌کنید، پزشک علت‌های دیگر را بررسی می‌کند. دوز را فقط پزشک تغییر می‌دهد؛ خودسرانه قرص را کم یا قطع نکنید." +
    (overt && ft4 ? ` FT4 هم بالاست (${ft4.value}؛ حد طبیعی ${ft4.range}).`
      : ft4Missing ? ` ${missingFa("FT4")}.`
      : ft4 ? ` FT4 در محدوده است (${ft4.value}؛ حد طبیعی ${ft4.range}).` : "");
}

// C2: TSHِ بالا در کم‌کاریِ ثبت‌شده. جای جملهٔ C3 (≥ ۱۰) را هم می‌گیرد؛ دو متن روی هم نمی‌آیند.
function knownHypoHighText(tsh, ft4, overt, missingFa) {
  return `TSH شما ${tsh.value} است (${tshRangeFa(tsh)} ${tsh.range}). ` +
    (Number(tsh.value) >= TSH_ENDO_REFER ? "TSHِ شما خیلی بالاتر از حد است. " : "") +
    // بازبینیِ کد (P144-R7b): هیچ جمله‌ای وجودِ دوز را مسلم نمی‌گیرد — هر دو شاخه (مصرف می‌کنید / نمی‌کنید) گفته می‌شود.
    "چون کم‌کاری تیروئید دارید، این یعنی بدن هنوز هورمونِ تیروئیدِ کافی ندارد. اگر لووتیروکسین مصرف می‌کنید، شایع‌ترین علت این است که دوزِ فعلی کافی نیست یا قرص به‌طورِ منظم خورده نشده است؛ " +
    "پزشک دوز را با همین عدد تنظیم می‌کند و معمولاً چند هفته پس از هر تغییرِ دوز آزمایش تکرار می‌شود. اگر دارو مصرف نمی‌کنید، پزشک دربارهٔ لزومِ درمان تصمیم می‌گیرد." +
    (overt && ft4 ? ` FT4 هم پایین است (${ft4.value}؛ حد طبیعی ${ft4.range}).`
      : ft4 ? ` FT4 در محدوده است (${ft4.value}؛ حد طبیعی ${ft4.range}).`
      : ` ${missingFa("FT4")}؛ اندازه‌گیریِ FT4 به تفسیرِ دقیق‌ترِ این عدد کمک می‌کند.`);
}

// C5/C6: دنبالهٔ آنتی‌بادیِ TPO/Anti-Tg به‌جای «اغلب فقط پیگیری». فقط با شرطِ ثبت‌شده یا بارداریِ قطعی (=== true).
function antibodyContextTail(e) {
  return [
    knownHypothyroid(e) && "چون کم‌کاری تیروئید دارید، این آنتی‌بادی به احتمالِ زیاد همان علتِ کم‌کاریِ شماست (التهابِ خودایمنیِ تیروئید، هاشیموتو) و یافتهٔ تازه‌ای نیست.",
    e.pregnant === true && "چون باردار هستید، این یافته اهمیتِ بیشتری دارد: آنتی‌بادی‌های تیروئید حتی وقتی TSH طبیعی است با خطرِ بیشتری برای بارداری و با التهابِ تیروئید پس از زایمان همراه‌اند. معمولاً TSH (و FT4) در طولِ بارداری و پس از زایمان دوباره سنجیده می‌شود؛ این نتیجه را به پزشکِ زنانِ خود نشان دهید.",
  ].filter(Boolean).join(" ");
}

// C8: TSH روی ردیفِ «زیرِ ۳ روزِ» اطفال سنجیده شد (همان ردیف، نه سنِ بازمحاسبه‌شده — N53).
const NEWBORN_TSH_TIMING = "غربالگریِ تیروئیدِ نوزاد معمولاً روزِ ۳ تا ۵ پس از تولد انجام می‌شود؛ این نتیجه باید در همان بازه، طبقِ نظرِ پزشک یا برنامهٔ غربالگری، تکرار یا تأیید شود.";
function gradedOnNewbornTshRow(e) {
  // بازبینیِ کد (P144-R7c): سنِ ۰ می‌تواند «0 Y»ِ برگهٔ یک شیرخوار باشد، نه روزِ تولد — جمله فقط با سنِ مثبتِ زیرِ ۳ روز.
  return e.age > 0 && getPedRef("TSH", e.age) === PED_REFS.TSH[0].range;
}

// C7: تیروگلوبولین — فقط نقلِ عدد و بازهٔ چاپ‌شده، بی‌حکم (بازهٔ جمعیتی پس از برداشتنِ تیروئید بی‌معناست؛ N49: خوانندهٔ آنتی‌بادی نه).
//   Anti-Tg سه‌حالته؛ حالتِ «بالا/مثبت» را جملهٔ زمینهٔ سرطانِ Anti-Tg (thyroidAbSentences) می‌گوید، این‌جا تکرار نمی‌شود.
const ANTI_TG_SUGGEST = "آنتی‌بادی ضد تیروگلوبولین (Anti-Tg)";
function thyroglobulinSentence(e) {
  const t = e.ungraded?.THYROGLOBULIN;
  if (t?.reason !== "assay_printed") return { text: "", suggest: [] };
  const ref = t.reference && String(t.reference).trim() && String(t.reference) !== "undefined" ? ` (محدودهٔ چاپ‌شده: ${t.reference})` : "";
  let text = `تیروگلوبولینِ شما ${t.shown}${t.unit ? " " + t.unit : ""} است${ref}. ` +
    "تیروگلوبولین بیشتر برای پیگیریِ کسانی به کار می‌رود که برای سرطانِ تیروئید درمان شده‌اند؛ معنای عددش به این بستگی دارد که تیروئید برداشته شده یا نه و آزمایش در چه شرایطی انجام شده، پس تفسیرش با پزشکِ معالج است. " +
    "این آزمایش به‌تنهایی آزمایشِ تشخیصِ سرطان نیست.";
  const ab = thyroidAbState(e, "ANTI_TG");
  const suggest = [];
  if (ab.state === "neg" || ab.state === "within") {
    text += ` آنتی‌بادی ضد تیروگلوبولین (Anti-Tg) روی همین برگه ${ab.state === "neg" ? "منفی" : "داخلِ محدودهٔ چاپ‌شده"} است، پس بعید است این آنتی‌بادی عددِ تیروگلوبولین را به هم زده باشد.`;
  } else if (ab.state === "absent") {
    text += ` برای تفسیرِ تیروگلوبولین، ${ANTI_TG_SUGGEST} هم باید سنجیده شود؛ روی این برگه نیست.`;
    suggest.push(ANTI_TG_SUGGEST);
  }
  return { text, suggest };
}

function thyroidAbSentences(e, { tsh, ft4 }) {
  const tg = thyroidAbState(e, "ANTI_TG");
  const tr = thyroidAbState(e, "TRAB");
  const tshHigh = tsh?.abnormal && tsh.dir === "high";
  const cancerCtx = thyroidCancerContext(e);
  const hyper = (tsh?.abnormal && tsh.dir === "low") || (ft4?.abnormal && ft4.dir === "high");
  const out = [];

  if (tg.state !== "absent") {
    const name = "آنتی‌بادی ضد تیروگلوبولین (Anti-Tg)";
    if ((tg.state === "above" || tg.state === "pos") && cancerCtx) {
      out.push((tg.state === "above"
        ? `${name} ${abValueFa(tg)} است و بالاتر از محدودهٔ چاپ‌شدهٔ آزمایشگاه (${tg.reference}). `
        : `${name} روی برگه ${abValueFa(tg)} گزارش شده. `) +
        "در پیگیریِ پس از درمانِ سرطانِ تیروئید، این آنتی‌بادی را پزشکِ معالج دنبال می‌کند: وجودش می‌تواند نتیجهٔ تیروگلوبولین را نامعتبر (کاذب پایین) کند، " +
        "و تغییرِ آن در طولِ زمان اهمیت دارد. تفسیرش با پزشکِ معالجِ شماست.");
    } else if (tg.state === "above") {
      out.push(`${name} ${abValueFa(tg)} است و بالاتر از محدودهٔ چاپ‌شدهٔ آزمایشگاه (${tg.reference}). ` +
        // P148 (برگهٔ گریوز): «هاشیموتو» کنارِ پرکاریِ آشکار گمراه‌کننده است — این آنتی‌بادی در گریوز هم شایع است.
        (hyper ? "این آنتی‌بادی در التهابِ خودایمنیِ تیروئید دیده می‌شود و در بیماری گریوز هم شایع است" : "این آنتی‌بادی، مثلِ آنتی‌بادی TPO، در التهابِ خودایمنیِ تیروئید (مثلاً هاشیموتو) دیده می‌شود") +
        (tshHigh ? " و کنارِ TSHِ بالای همین برگه با همین علت جور است." : "."));
    } else if (tg.state === "pos") {
      out.push(`${name} روی برگه ${abValueFa(tg)} گزارش شده؛ ${hyper ? "این آنتی‌بادی در التهابِ خودایمنیِ تیروئید دیده می‌شود و در بیماری گریوز هم شایع است." : "این آنتی‌بادی در التهابِ خودایمنیِ تیروئید (مثلاً هاشیموتو) دیده می‌شود."}`);
    } else if (tg.state === "within") {
      out.push(`${name} ${abValueFa(tg)} است و در محدودهٔ چاپ‌شدهٔ آزمایشگاه (${tg.reference}).`);
    } else {
      out.push(`${name} ${abValueFa(tg)} (منفی) است.`);
    }
  }

  if (tr.state !== "absent") {
    const name = "آنتی‌بادی گیرندهٔ TSH (TRAb/TSI)";
    if (tr.state === "above" || tr.state === "pos") {
      let t = tr.state === "above"
        ? `${name} ${abValueFa(tr)} است و بالاتر از محدودهٔ چاپ‌شدهٔ آزمایشگاه (${tr.reference}).`
        : `${name} روی برگه ${abValueFa(tr)} گزارش شده.`;
      if (hyper) t += " کنارِ نشانه‌های پرکاریِ تیروئید در همین برگه، این الگو با بیماری گریوز جور است؛ تأییدِ تشخیص با پزشک است.";
      else if (tsh || ft4) t += " ولی روی این برگه نشانهٔ پرکاریِ تیروئید (TSHِ پایین یا FT4ِ بالا) دیده نمی‌شود؛ معنای این آنتی‌بادی را پزشک کنارِ بقیهٔ آزمایش‌ها تفسیر می‌کند.";
      else t += " TSH و FT4 روی این برگه نیستند؛ برای دانستنِ این‌که تیروئید پرکار است یا نه، این دو لازم‌اند.";
      if (e.pregnant === true) t += " چون باردار هستید، این نتیجه را به پزشکِ زنانِ خود هم نشان دهید؛ پزشک دربارهٔ تکرارِ این آزمایش در بارداری تصمیم می‌گیرد.";
      out.push(t);
    } else if (tr.state === "within") {
      out.push(`${name} ${abValueFa(tr)} است و در محدودهٔ چاپ‌شدهٔ آزمایشگاه (${tr.reference}).`);
    } else {
      out.push(`${name} ${abValueFa(tr)} (منفی) است.`);
    }
  }
  return { text: out.join(" "), tg, tr, cancerCtx };
}

function thyroidWithAntibodies(e, core) {
  const tgPresent = thyroidAbState(e, "ANTI_TG").state !== "absent";
  const trPresent = thyroidAbState(e, "TRAB").state !== "absent";
  const tglob = thyroglobulinSentence(e);   // P144 (C7)
  if (!tgPresent && !trPresent && !tglob.text) return core(e);   // بی‌آنتی‌بادی و بی‌تیروگلوبولین: همان خروجیِ قبلی (S08)

  const g = (k) => e.graded.find((x) => x.test === k);
  const tsh = g("TSH"), ft4 = g("FT4");
  const coreAbnormal = ["TSH", "FT4", "FT3", "T3", "ANTI_TPO"].some((k) => g(k)?.abnormal);
  const { text: abText, tr, tg, cancerCtx } = thyroidAbSentences(e, { tsh, ft4 });
  // تیروگلوبولین پیش از Anti-Tg می‌آید: جملهٔ Anti-Tg دربارهٔ اثرش روی همین عدد است.
  const text = [tglob.text, abText].filter(Boolean).join(" ");
  const trNotable = ["above", "pos"].includes(tr.state);
  const abNotable = trNotable || ["above", "pos"].includes(tg.state);
  const sources = trNotable ? ["ATA_HYPER_2016"] : [];

  if (coreAbnormal) {
    const f = core(e);
    return {
      ...f,
      must_say: `${f.must_say} ${text}`,
      // TRAb روی همین برگه است — پیشنهادِ «آنتی‌بادی گیرندهٔ TSH (TRAb)» درخواستِ دوبارهٔ آزمایشِ انجام‌شده است (N8).
      suggest: [...(trPresent ? (f.suggest ?? []).filter((s) => !/TRAb/.test(s)) : (f.suggest ?? [])), ...tglob.suggest],
      ...(sources.length ? { sources: [...(f.sources ?? []), ...sources] } : {}),
    };
  }

  // فقط تیروگلوبولین (بی آنتی‌بادیِ بالا/مثبت و بی هورمونِ غیرطبیعی) — P144 (C7): یافتهٔ جدا، بی‌حکم، بی‌نمره.
  if (!abNotable) {
    return {
      pattern: "thyroid_thyroglobulin",
      urgency: "routine",
      headline: "نتیجهٔ تیروگلوبولینِ شما",
      must_say: text,
      action: "در نوبتِ پیگیریِ خود به پزشکِ معالج نشان دهید.",
      suggest: tglob.suggest,
      warnings: [],
      explains: ["THYROGLOBULIN"],
      score_neutral: true,
    };
  }

  // فقط آنتی‌بادی غیرطبیعی است (match تضمین می‌کند دست‌کم یکی بالا/مثبت است).
  const suggest = [...(tsh ? [] : ["TSH"]), ...(ft4 ? [] : ["FT4"]), ...tglob.suggest];
  // یادداشتِ ۶ِ بازبینی: فقط آنچه سنجیده شده را «طبیعی» می‌گوییم؛ و در زمینهٔ سرطان اطمینانِ «فقط پیگیری» نمی‌دهیم (B5).
  // P144 (C5/C6): با کم‌کاریِ ثبت‌شده یا بارداری، «اغلب فقط پیگیری» جایش را به دنبالهٔ همان زمینه می‌دهد.
  const measured = [tsh && "TSH", ft4 && "FT4"].filter(Boolean);
  const ctxTail = antibodyContextTail(e);
  const tail = trNotable || cancerCtx ? ""
    : measured.length
      ? ` ${measured.join(" و ")}ِ این برگه ${measured.length > 1 ? "طبیعی‌اند" : "طبیعی است"}` + (ctxTail ? `. ${ctxTail}` : "؛ اغلب فقط پیگیریِ دوره‌ای لازم است.")
      : " TSH روی این برگه نیست؛ برای دانستنِ این‌که تیروئید درست کار می‌کند یا نه، TSH لازم است." + (ctxTail ? ` ${ctxTail}` : "");
  const known = knownHypothyroid(e) && !trNotable && !cancerCtx;
  return {
    pattern: "thyroid_antibody_positive",
    urgency: "routine",
    headline: "آنتی‌بادی تیروئید در خون شما بالاتر از حد است",
    must_say: text + tail,
    action: "در نوبتِ عادی با پزشک مطرح کنید.",
    suggest,
    warnings: [],
    ...(known ? { applied_conditions: ["hypothyroid"] } : {}),
    ...(sources.length ? { sources } : {}),
  };
}
