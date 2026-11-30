// ============================================================
// patterns_pregnancy.js — specs/029 (Tietz فصل ۴۴، P176): بارداریِ اعلام‌شده
// ------------------------------------------------------------
// ⚠️ متنِ فصل باز نشد؛ عددها از خروجیِ استخراجِ کاربر و تصمیم‌های D1–D7 (تأییدِ مالکِ محصول ۲۰۲۶-۱۱-۲۸، نه پزشک).
// ⚠️ فقط بارداریِ اعلام‌شده (e.pregnant === true)، هرگز حدس از برگه (P53).
// ⚠️ مالکِ واحد (spec، «One owner per value»): HELLP و پروتئینِ ۲۴ساعته مقدم‌اند (دومی در applyPregnancyOwners، تا این فایل کانالِ نمونه را نخواند، U14)؛ بعد pregnancy_preeclampsia_labs
//    (پلاکت/کراتینین/پروتئینِ ادرار)، بعد pregnancy_liver (فقط خانوادهٔ کبد). یافته‌های بزرگسالِ جایگزین‌شده را
//    applyPregnancyOwners (patterns.js) برمی‌دارد و فوریتِ مالک هرگز از آن‌ها پایین‌تر نمی‌شود (N29).
// ⚠️ هیچ آستانه‌ای «شرطِ تشخیص» نیست: بیلی‌روبینِ > ۶ فقط فوریت را بالا می‌برد؛ سقفِ «۲ تا ۱۰ برابر» و «AST > ALT» عمداً نیامده‌اند (N19).
// ============================================================
import { faName } from "./names.js";
import { urineGrade, pco2Row, pco2QuoteFa } from "./patterns_utils.js";
import { RULES_BIOCHEM } from "./patterns_biochem.js";
import { RULES_REVIEW1013 } from "./patterns_review1013.js";

// کلیدها بیرون از build (M38).
const K = { PLT: "PLT", CREAT: "CREAT", AST: "AST", ALT: "ALT", ALP: "ALP", BILI_T: "BILI_T", BILI_D: "BILI_D", GGT: "GGT", UREA: "UREA", UREA_N: "UREA_N", BILE: "BILE_ACID", URIC: "URIC" };
const GLU_KEYS = ["GLU_F", "GLU_RANDOM", "GLU"];
const PROT_RE = /protein|پروتئین/i;   // CRP را خودِ urineGrade رد می‌کند (N25)
const CRP_RE = /reactive|واکنش/i;

export const PE_WEEK = 20;        // پره‌اکلامپسی از هفتهٔ ۲۰ (همان مرزِ HELLP)
export const LATE_WEEK = 28;      // D2
export const MID_WEEK = 14;       // متن‌های «تغییرِ طبیعیِ بارداری» از سه‌ماههٔ دوم
const PLT_FEAT = 100;             // ×10³/µL، D1 (< ۱۰۰)
const CR_FEAT = 1.1;              // mg/dL، D1 (> ۱٫۱)
const LIVER_X = 2;                // ≥ ۲ × حدِ بالای بازهٔ سنجیده‌شده (همان upper() ِ HELLP)
const VOMIT_X = 4;                // فصل: در ویارِ شدید آنزیم‌ها زیرِ ۴ برابر
const BILI_AFLP = 6;              // mg/dL، D2 (فقط فوریت)

const g = (e, k) => e.graded?.find((x) => x.test === k);
const hi = (x) => !!(x?.abnormal && x.dir === "high");
const lo = (x) => !!(x?.abnormal && x.dir === "low");
const upper = (x) => { const m = String(x?.range ?? "").match(/[–-]\s*([\d.]+)\s*$/); return m ? parseFloat(m[1]) : null; };
const twice = (x) => !!(x && x.value != null && upper(x) && x.value >= LIVER_X * upper(x));

export const pregnant = (e) => e?.pregnant === true;
const weekUnknown = (e) => e.gestWeeks == null;
export const fromWeek = (e, w) => weekUnknown(e) || e.gestWeeks >= w;

const ruleById = (arr, id) => arr.find((r) => r?.id === id);
const fires = (r, e) => { try { return !!r?.match(e); } catch { return false; } };
const hellpFires = (e) => fires(ruleById(RULES_REVIEW1013, "pregnancy_hellp_severe_features"), e);
// AST/ALTِ از عضله (قاعدهٔ زندهٔ liver_pattern، نه کپیِ آستانه‌اش) ⇒ مالکِ کبدِ بارداری آن‌ها را کبدی نمی‌خواند.
const liverFromMuscle = (e) => { const r = ruleById(RULES_BIOCHEM, "liver_pattern"); try { return !!r?.match(e) && r.build(e)?.pattern === "muscle_origin_not_liver"; } catch { return false; } };
/** عنوان برای فوریتی که applyPregnancyOwners بالا برده (N20: عنوان و دستور هم‌تصمیم). */
export const PREG_HEADLINE = {
  emergency: "در بارداری، این نتیجه بررسیِ فوری می‌خواهد",
  soon: "در بارداری، این نتیجه باید همین امروز با پزشکِ زنان بررسی شود",
  this_week: "در بارداری، این نتیجه را این هفته با پزشکِ زنان بررسی کنید",
};

/** نشانه‌های آزمایشگاهیِ D1؛ هر کدام سه‌حالته (برقرار / ردیف هست ولی نه / روی برگه نیست). */
export function peFeatures(e) {
  const plt = g(e, K.PLT), cr = g(e, K.CREAT), ast = g(e, K.AST), alt = g(e, K.ALT);
  const prot = urineGrade(e, PROT_RE);
  const f = {
    plt: plt && plt.value != null && plt.value < PLT_FEAT ? plt : null,
    cr: cr && cr.value != null && cr.value > CR_FEAT ? cr : null,
    liver: [ast, alt].filter(twice),
    prot: prot != null && prot >= 1 ? prot : null,
    rows: { plt, cr, ast, alt },
  };
  f.count = (f.plt ? 1 : 0) + (f.cr ? 1 : 0) + (f.liver.length ? 1 : 0);
  return f;
}

const RANK = { none: 0, routine: 1, this_week: 2, soon: 3, emergency: 4 };
export const urgMax = (a, b) => (RANK[a] ?? 0) >= (RANK[b] ?? 0) ? a : b;

// N20: دستور از خودِ فوریت. D7: soon ⇒ «همین امروز».
export const PREG_ACTION = {
  emergency: "همین حالا به اورژانسِ زنان و زایمان مراجعه کنید و این برگه را همراه ببرید.",
  soon: "همین امروز با پزشکِ زنان یا مامای خود تماس بگیرید یا به درمانگاهِ زنان بروید تا شما را ببیند و فشارِ خونتان را بسنجد.",
  this_week: "این هفته این نتیجه را به پزشکِ زنان یا مامای خود نشان دهید و فشارِ خونتان را اندازه بگیرید.",
  routine: "در مراقبتِ بعدیِ بارداری این نتیجه را به پزشکِ زنان یا مامای خود نشان دهید.",
};
// کبد: «فشارِ خون» در دستورِ عادی نمی‌آید؛ داروها و مکمل‌ها می‌آیند.
const LIVER_ACTION = { ...PREG_ACTION, this_week: "این هفته این نتیجه را به پزشکِ زنان یا مامای خود نشان دهید و فهرستِ داروها و مکمل‌هایتان را همراه ببرید." };
/** دستورِ مالک برای فوریتِ نهایی (applyPregnancyOwners پس از بالا بردنِ کف صدا می‌زند، N20). */
export const pregActionFor = (ruleId, urgency) => (ruleId === "pregnancy_liver" ? LIVER_ACTION : PREG_ACTION)[urgency];
const faDigits = (n) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
const andJoin = (xs) => (xs.length < 2 ? xs.join("") : xs.slice(0, -1).join("، ") + " و " + xs[xs.length - 1]);
const LIVER_WARNING_EARLY = "اگر تب و لرز همراهِ زردی یا دردِ شکم دارید، همان لحظه به اورژانس بروید. اگر خارشِ شدید، زردیِ چشم یا پوست، دردِ شکم یا استفراغِ مکرر دارید و نمی‌توانید چیزی بخورید یا بنوشید، همان روز به پزشکِ زنان یا اورژانس مراجعه کنید.";
const PE_WARNING ="اگر سردردِ شدید، تاری یا تغییرِ دید، دردِ بالای شکم یا زیرِ دنده‌های راست، تنگیِ نفس یا تورمِ ناگهانیِ صورت و دست‌ها دارید، منتظر نمانید و همان لحظه به اورژانس بروید.";
const LIVER_WARNING = "اگر سردردِ شدید، تغییرِ دید، دردِ بالای شکم، تب و لرز، گیجی یا کم‌شدنِ حرکتِ جنین دارید، منتظر نمانید و همان لحظه به اورژانسِ زنان بروید. اگر خارشِ شدید (به‌ویژه کفِ دست و پا)، زردیِ چشم یا پوست یا استفراغِ مکرر دارید، همان روز به پزشکِ زنان یا اورژانسِ زنان مراجعه کنید.";
const liverWarn = (e) => (fromWeek(e, PE_WEEK) ? LIVER_WARNING : LIVER_WARNING_EARLY);
const WEEK_UNKNOWN_FA = " سنِ بارداری را نمی‌دانیم؛ این نشانه‌ها از هفتهٔ ۲۰ به بعد این معنا را دارند، ولی در هر هفته‌ای باید زود دیده شوند.";

const q = (x) => `${faName(x.test)} ${x.value}${x.range ? ` (حد طبیعی ${x.range})` : ""}`;
// ALPِ پایین: این قاعده‌ها ALP را می‌خوانند، پس باید بگویندش (N18/N52).
const alpLowFa = (e) => { const a = g(e, K.ALP); return lo(a) ? ` ${q(a)} هم پایین‌تر از بازه است.` : ""; };
const notOnSheet = (rows) => rows.filter(([r]) => !r).map(([, fa]) => fa);

// ══ مالکِ ۳: نشانه‌های آزمایشگاهیِ پره‌اکلامپسی ══
const PE_PLT_REPLACES = ["isolated_thrombocytopenia", "thrombocytopenia"];
const PE_REPLACES = ["kidney", "proteinuria_pattern", "liver_pattern", "bilirubin_total_alone", "hyperuricemia", "alp_isolated"];

function peState(e) {
  // P183: پیش‌تر کنارِ HELLP کنار می‌رفت و کراتینین، پروتئینِ ادرار و بیلی‌روبین «موارد دیگر (جدا از …)» می‌شدند؛ حالا ساخته و در HELLP ادغام می‌شود (patterns.js).
  if (!pregnant(e)) return null;
  const f = peFeatures(e);
  if (fromWeek(e, PE_WEEK)) {
    if (!f.plt && !f.cr && !f.prot) return null;
    const urgency = f.count >= 2 || (f.count >= 1 && f.prot) ? "emergency" : f.count === 1 ? "soon" : "this_week";
    return { kind: "pe", f, urgency };
  }
  // پیش از هفتهٔ ۲۰: فقط کراتینینِ بالا (Story 1.7)، بی‌نامِ پره‌اکلامپسی.
  if (f.cr) return { kind: "early_cr", f, urgency: "this_week" };
  return null;
}

const pregnancyPreeclampsiaLabs = {
  id: "pregnancy_preeclampsia_labs",
  match: (e) => peState(e) != null,
  build: (e) => {
    const { kind, f, urgency } = peState(e);
    if (kind === "early_cr") {
      return {
        pattern: "pregnancy_creatinine_early", urgency,
        headline: "کراتینینِ شما برای بارداری بالاتر از انتظار است",
        must_say:
          `${q(f.cr)} است. در بارداری کلیه‌ها خون را بیشتر صاف می‌کنند و کراتینین معمولاً از حدِ غیربارداری هم پایین‌تر می‌رود؛ ` +
          "پس عددِ بالاتر از ۱٫۱ در بارداری بیشتر از انتظار است و باید پزشکِ زنان آن را کنارِ آزمایشِ ادرار و فشارِ خون ببیند." + alpLowFa(e),
        action: PREG_ACTION[urgency],
        suggest: ["آزمایش کامل ادرار"],
        warnings: [],
        replaces: ["kidney"],
      };
    }
    const nums = [f.plt, f.cr, ...f.liver].filter(Boolean).map(q);
    const extra = [K.AST, K.ALT, K.ALP, K.GGT, K.BILI_T, K.BILI_D, K.UREA, K.UREA_N, K.BILE, K.URIC].map((k) => g(e, k))
      .filter((x) => hi(x) && !f.liver.includes(x)).map(q);
    const protFa = f.prot ? `پروتئینِ ادرار +${faDigits(Math.round(f.prot))}` : null;
    const shown = [...nums, ...(protFa ? [protFa] : []), ...extra];
    const what = [f.plt && "پلاکتِ زیرِ ۱۰۰ هزار", f.cr && "کراتینینِ بالاتر از ۱٫۱", f.liver.length && "آنزیم‌های کبدِ دست‌کم دو برابرِ حدِ بالا",
      f.prot && "پروتئین در ادرار"].filter(Boolean);
    const missing = notOnSheet([[f.rows.plt, "پلاکت"], [f.rows.cr, "کراتینین"], [f.rows.ast || f.rows.alt, "آنزیم‌های کبد"]]);
    return {
      pattern: "pregnancy_preeclampsia_labs",
      urgency,
      headline: urgency === "emergency" ? "در بارداری، چند نشانهٔ آزمایشگاهی با هم بررسیِ فوری می‌خواهند"
        : urgency === "soon" ? "در بارداری، این نتیجه باید همین امروز با پزشکِ زنان بررسی شود"
        : "در بارداری، پروتئینِ ادرار باید همراهِ اندازه‌گیریِ فشارِ خون بررسی شود",
      must_say:
        `روی برگهٔ شما ${shown.join("، ")} است. در نیمهٔ دومِ بارداری، ${andJoin(what)} از نشانه‌های آزمایشگاهیِ پره‌اکلامپسی (مسمومیتِ بارداری) است. ` +
        "این تشخیص نیست: پره‌اکلامپسی با فشارِ خون تشخیص داده می‌شود و این برگه فشارِ خونِ شما را نمی‌بیند؛ پزشکِ زنان یا ماما باید فشارِ خون، ادرار و حالِ شما و جنین را بسنجد." +
        (missing.length ? ` برای ${missing.join(" و ")} عددی از این برگه خوانده نشد.` : "") +
        (weekUnknown(e) ? WEEK_UNKNOWN_FA : "") + alpLowFa(e),
      action: PREG_ACTION[urgency],
      suggest: missing.length ? ["CBC", "کراتینین"].filter((s) => (s === "CBC" ? !f.rows.plt : !f.rows.cr)) : [],
      warnings: [PE_WARNING],
      always_show: true,
      rows_fa: [...[f.plt, f.cr, ...f.liver, ...[K.AST, K.ALT, K.ALP, K.GGT, K.BILI_T, K.BILI_D, K.UREA, K.UREA_N, K.BILE, K.URIC].map((k) => g(e, k)).filter((x) => hi(x) && !f.liver.includes(x))]
        .filter(Boolean).map((x) => ({ head: `${faName(x.test)} ${x.value}`, fa: q(x) })), ...(protFa ? [{ head: protFa, fa: protFa }] : [])],
      pe_items: [f.cr && "کراتینینِ بالاتر از ۱٫۱", f.prot && "پروتئین در ادرار"].filter(Boolean),   // P183: آنچه HELLP خودش نمی‌گوید
      brief: `در بارداری ${shown.join("، ")} از نشانه‌های پره‌اکلامپسی است؛ این را به پزشکِ زنان یا ماما هم بگویید.` + alpLowFa(e),
      brief_warnings: [PE_WARNING],
      replaces: [...PE_REPLACES, ...(f.plt ? PE_PLT_REPLACES : [])],
    };
  },
};

// بیرون از build تا RULE_READS کلیدِ عضله را «پوشش‌داده» نشمارد (N56).
const MUSCLE_FA = "CKِ همین برگه هم بالاست، پس AST می‌تواند از عضله باشد و نه از کبد؛ پزشک این دو را از هم جدا می‌کند.";
const MUSCLE_BRIEF = " CK هم بالاست و AST می‌تواند از عضله باشد.";
// فقط بیلی‌روبین بالا: جهتِ مستقیم/غیرمستقیم از خودِ قاعدهٔ بزرگسال خوانده می‌شود، نه کپیِ آستانه‌اش (N20).
const biliKind = (e) => { const r = ruleById(RULES_BIOCHEM, "bilirubin_pattern"); try { return r?.match(e) ? r.build(e)?.pattern : null; } catch { return null; } };
const biliKindFa = (half2) => ({   // HELLP و کلستازِ بارداری فقط از هفتهٔ ۲۰ (Story 2.4)
  bilirubin_indirect_dominant: "بیشترِ آن از نوعِ «غیرمستقیم» است؛ یکی از علت‌هایش تجزیهٔ بیش از حدِ گلبول‌های قرمز (همولیز) است" + (half2 ? " که در بارداری با سندرمِ HELLP هم دیده می‌شود" : "") + "، و علت‌های ارثیِ کبدی هم ممکن‌اند. پزشک این‌ها را با شمارشِ خون، رتیکولوسیت، هاپتوگلوبین و LDH از هم جدا می‌کند.",
  bilirubin_direct_dominant: "بیشترِ آن از نوعِ «مستقیم» است، که بیشتر به کندی یا گیرِ خروجِ صفرا می‌خورد؛ " + (half2 ? "کلستازِ بارداری، " : "") + "بیماریِ مجاریِ صفراوی و هپاتیت از علت‌های آن‌اند.",
  unknown: "علت می‌تواند از تجزیهٔ گلبول‌های قرمز (همولیز)، کبد یا مسیرِ صفرا باشد.",
});

// ══ مالکِ ۴: کبد در بارداری ══
const LIVER_REPLACES = ["liver_pattern", "bilirubin_total_alone", "bilirubin_pattern", "ggt_isolated", "alcoholic_liver_pattern", "alp_isolated", "hyperuricemia"];
const LIVER_SAFETY = "تا وقتی پزشک نگفته، داروی خودسرانه (از جمله دوزِ بالای استامینوفن) و مکملِ گیاهی مصرف نکنید.";

function liverState(e) {
  if (!pregnant(e)) return null;   // P183: کنارِ HELLP هم ساخته و در آن ادغام می‌شود؛ کنارِ مالکِ پره‌اکلامپسی ساخته می‌شود و applyPregnancyOwners ادغامش می‌کند تا فوریتِ D2 گم نشود
  const ast = g(e, K.AST), alt = g(e, K.ALT), bili = g(e, K.BILI_T), bile = g(e, K.BILE);
  const at = [ast, alt].filter(hi);   // CK بالا فوریت را پایین نمی‌آورد (FR-005a)؛ فقط متن می‌گوید AST می‌تواند از عضله باشد
  if (!at.length && !hi(bile) && !hi(bili)) return null;
  const lateBili = fromWeek(e, LATE_WEEK) && hi(bili) && at.length > 0;
  const gluLow = GLU_KEYS.some((k) => lo(g(e, k)));
  const cr = g(e, K.CREAT);
  const aflpSevere = lateBili && ((bili.value > BILI_AFLP) || gluLow || (cr?.value > CR_FEAT));
  const urgency = aflpSevere ? "emergency"
    : lateBili || (fromWeek(e, PE_WEEK) && at.some(twice)) || hi(bile) ? "soon"
    : "this_week";
  // بازبینیِ بالینیِ P183: افتِ قند با آنزیمِ بالا در اواخرِ بارداری هم کبدِ چربِ حاد را نام می‌برد، بی‌بیلی‌روبین (متن فقط؛ فوریت دست‌نخورده).
  const aflpHint = lateBili || (fromWeek(e, LATE_WEEK) && at.length > 0 && gluLow);
  const gluRow = GLU_KEYS.map((k) => g(e, k)).find(lo) ?? null;   // بازبینیِ کدِ P183-R: کبدِ چربِ حاد «افتِ قند» را بی‌عددِ قند می‌گفت
  return { ast, alt, bili, bile, at, lateBili, aflpHint, gluRow, urgency, muscle: liverFromMuscle(e) };
}

const pregnancyLiver = {
  id: "pregnancy_liver",
  match: (e) => liverState(e) != null,
  build: (e) => {
    const s = liverState(e);
    const alp = g(e, K.ALP), uric = g(e, K.URIC);
    const shown = [...s.at, alp, g(e, K.GGT), s.bili, g(e, K.BILI_D), g(e, "BILI_I"), s.bile, uric].filter(hi).map(q);
    const half2 = fromWeek(e, PE_WEEK);
    const bileOnly = !s.at.length && !hi(s.bili);
    const biliOnly = !s.at.length && !hi(s.bile);
    const kind = biliOnly ? biliKind(e) : null;
    const noEnz = biliOnly && !g(e, K.AST) && !g(e, K.ALT) ? " عددی برای آنزیم‌های کبد (ALT و AST) از این برگه خوانده نشد." : "";
    const causes = biliOnly
      ? `بالا بودنِ بیلی‌روبین در بارداری باید بررسی شود. ${biliKindFa(half2)[kind] ?? biliKindFa(half2).unknown}${g(e, K.BILI_D) || g(e, "BILI_I") ? "" : " قدمِ اول سنجشِ بیلی‌روبینِ مستقیم و غیرمستقیم است."}${noEnz}`
      : bileOnly
      ? "اسیدهای صفراوی در بارداری مهم‌ترین آزمایش برای کلستازِ بارداری است: حالتی که در آن صفرا کندتر از کبد خارج می‌شود و معمولاً با خارش، به‌ویژه کفِ دست و پا، همراه است. " +
        "عددِ شما از بازهٔ چاپ‌شدهٔ برگه بالاتر است" + (upper(s.bile) && s.bile.value < 2 * upper(s.bile) ? "؛ نمونهٔ غیرناشتا هم آن را کمی بالا می‌برد" : "") + "؛ تشخیص با پزشکِ زنان است."
      : half2
      ? "در نیمهٔ دومِ بارداری، بالا رفتنِ این عددها چند علتِ مخصوصِ بارداری دارد: پره‌اکلامپسی و سندرمِ HELLP (که با فشارِ خون و پلاکت سنجیده می‌شوند) و " +
        "کلستازِ بارداری (که معمولاً با خارش، به‌ویژه کفِ دست و پا، و بالا رفتنِ اسیدهای صفراوی همراه است)" +
        (s.aflpHint ? "؛ و کبدِ چربِ حادِ بارداری، که نادر ولی جدی است و با زردی، تهوع و استفراغ و افتِ قند همراه می‌شود" +
          (s.gluRow ? ` (قندِ همین برگه ${s.gluRow.value}${s.gluRow.range ? `، حد طبیعی ${s.gluRow.range}` : ""} است)` : "") : "") +
        ". علت‌های غیربارداری مثلِ هپاتیتِ ویروسی و داروها هم ممکن‌اند و این برگه به‌تنهایی یکی را تشخیص نمی‌دهد."
      : s.at.some((x) => upper(x) && x.value >= VOMIT_X * upper(x))
      ? "این اندازه از بالا رفتنِ آنزیم‌های کبد را نمی‌شود فقط به ویارِ بارداری نسبت داد؛ علت‌هایی مثلِ هپاتیتِ ویروسی، داروها و مکمل‌ها باید زود بررسی شوند."
      : "در ماه‌های اولِ بارداری، استفراغِ شدید و مداوم (ویارِ شدید) می‌تواند آنزیم‌های کبد را کمی بالا ببرد؛ " +
        "اگر چنین استفراغی ندارید، علت‌های دیگر مثلِ هپاتیتِ ویروسی و داروها باید بررسی شوند.";
    const bileFa = hi(s.bile) && !bileOnly ?" اسیدهای صفراوی در بارداری مهم‌ترین آزمایش برای کلستازِ بارداری است و عددِ شما از بازهٔ چاپ‌شدهٔ برگه بالاتر است." : "";
    const alpFa = hi(alp) && fromWeek(e, MID_WEEK)
      ? " ALP از نیمهٔ دومِ بارداری از جفت هم ساخته می‌شود و بالا بودنش به‌تنهایی نشانهٔ کبد نیست." : "";
    const bileRow = s.bile || e.ungraded?.[K.BILE];
    const missing = half2 && !bileOnly ? notOnSheet([[g(e, K.PLT), "پلاکت"], [bileRow, "اسیدهای صفراوی"]]) : [];
    const warn = liverWarn(e);
    return {
      pattern: "pregnancy_liver",
      urgency: s.urgency,
      headline: s.urgency === "emergency" ? "در اواخرِ بارداری، زردی همراه با آنزیم‌های کبدیِ بالا بررسیِ فوری می‌خواهد"
        : "در بارداری، عددهای کبدِ شما باید با پزشکِ زنان بررسی شود",
      must_say: `روی برگهٔ شما ${shown.join("، ")} است. ${s.muscle ? MUSCLE_FA + (half2 || biliOnly ? " " + causes : "") : causes}${bileFa}${alpFa}` +
        (missing.length ? ` برای ${missing.join(" و ")} عددی از این برگه خوانده نشد.` : "") +
        (weekUnknown(e) ? " سنِ بارداری را نمی‌دانیم و معنای این عددها به آن بستگی دارد." : "") + alpLowFa(e),
      action: LIVER_ACTION[s.urgency],
      pregnancy_note: (s.muscle ? MUSCLE_FA + " " : "") + causes + bileFa + alpFa,
      rows_fa: [...s.at, alp, g(e, K.GGT), s.bili, g(e, K.BILI_D), g(e, "BILI_I"), s.bile, uric].filter(hi).map((x) => ({ head: `${faName(x.test)} ${x.value}`, fa: q(x) })),
      safety_warnings: [LIVER_SAFETY],
      suggest: [...(s.at.some(twice) ? ["هپاتیت B و C"] : []), ...(half2 && !bileOnly && !g(e, K.PLT) ? ["CBC"] : []), ...(half2 && !s.bile && !e.ungraded?.[K.BILE] ? ["اسیدهای صفراوی"] : []), ...(hi(s.bili) && !g(e, K.BILI_D) ? ["بیلی‌روبین مستقیم و غیرمستقیم"] : []), ...(kind === "bilirubin_indirect_dominant" ? ["CBC", "رتیکولوسیت", "هاپتوگلوبین", "LDH"] : [])],
      warnings: [warn, LIVER_SAFETY],
      always_show: true,
      brief: `در بارداری ${shown.join("، ")} روی برگهٔ شما بالاست؛ این را به پزشکِ زنان یا ماما هم بگویید.` + (s.muscle ? MUSCLE_BRIEF : "") + alpLowFa(e),
      brief_warnings: [warn],
      replaces: LIVER_REPLACES,
    };
  },
};

// ══ اسیدهای صفراوی (M1): فقط بازهٔ چاپ‌شده (D3) ══
const bileAcidsResult = {
  id: "bile_acids_result",
  match: (e) => pregnant(e) ? !!e.ungraded?.[K.BILE] || (hi(g(e, K.BILE)) && hellpFires(e)) : hi(g(e, K.BILE)),
  build: (e) => {
    if (pregnant(e) && hi(g(e, K.BILE))) {
      const b = g(e, K.BILE);
      const line = `${q(b)} است و از بازهٔ چاپ‌شدهٔ برگه بالاتر است؛ در بارداری این می‌تواند نشانهٔ کلستازِ بارداری باشد و پزشکِ زنان باید آن را ببیند.` + alpLowFa(e);
      return { pattern: "bile_acids_result", urgency: "soon", headline: "اسیدهای صفراوی در بارداری بالاست", must_say: line,
        action: PREG_ACTION.soon, suggest: [], warnings: [liverWarn(e)], always_show: true, brief: line, brief_warnings: [liverWarn(e)] };
    }
    if (pregnant(e)) {
      const u = e.ungraded[K.BILE];
      return {
        pattern: "bile_acids_result", urgency: "this_week",
        headline: "اسیدهای صفراوی روی برگه بازهٔ مرجع ندارد",
        must_say: `اسیدهای صفراویِ شما ${u.value}${u.unit ? " " + u.unit : ""} است و برنامه بازهٔ مرجعِ قابلِ‌خواندنی برای آن روی برگه پیدا نکرد، پس دربارهٔ آن حکمی نمی‌دهیم. ` +
          "در بارداری این آزمایش برای کلستازِ بارداری خواسته می‌شود؛ آن را به پزشکِ زنان نشان دهید." + alpLowFa(e),
        action: PREG_ACTION.this_week.replace(" و فشارِ خونتان را اندازه بگیرید", ""),
        suggest: [], warnings: [liverWarn(e)],
      };
    }
    const b = g(e, K.BILE);
    const comp = [K.ALT, K.ALP, K.BILI_T].map((k) => g(e, k)).filter(Boolean)
      .map((x) => `${q(x)}${x.abnormal ? (x.dir === "high" ? " بالاست" : " پایین است") : " طبیعی است"}`);
    return {
      pattern: "bile_acids_result", urgency: "this_week",
      headline: "اسیدهای صفراوی خونِ شما بالاتر از بازهٔ برگه است",
      must_say: `اسیدهای صفراوی خونِ شما ${b.value} است و از بازهٔ چاپ‌شدهٔ برگه (${b.range}) بالاتر است. ` +
        "اسیدهای صفراوی در کبد ساخته می‌شوند و با صفرا به روده می‌روند؛ بالا رفتنشان در خون معمولاً یعنی کبد یا مسیرِ خروجِ صفرا به‌خوبی کار نمی‌کند. " +
        "نمونهٔ غیرناشتا هم آن را کمی بالا می‌برد." + (comp.length ? ` ${comp.join("؛ ")}.` : ""),
      action: "این هفته با پزشک مطرح کنید.",
      suggest: ["ALP", "GGT"], warnings: [],
    };
  },
};

// ══ CKِ پایین در بارداری (Story 4.1): پیش‌تر در «توضیحِ آماده نداریم» ══
const ckLowPregnancy = {
  id: "ck_low_pregnancy",
  match: (e) => pregnant(e) && fromWeek(e, MID_WEEK) && lo(g(e, "CK")),
  build: (e) => {
    const ck = g(e, "CK");
    return {
      pattern: "ck_low_pregnancy", urgency: "routine",
      headline: "CKِ شما کمی پایین‌تر از بازه است",
      must_say: `${q(ck)} است و کمی پایین‌تر از بازه قرار دارد. در بارداری CK به‌طورِ طبیعی کمی پایین‌تر می‌آید و CKِ پایین نشانهٔ بیماری نیست.`,
      action: "برای این عدد اقدامِ جداگانه‌ای لازم نیست.",
      suggest: [], warnings: [],
    };
  },
};

export const RULES_PREGNANCY = [pregnancyPreeclampsiaLabs, pregnancyLiver, bileAcidsResult, ckLowPregnancy];

// ══ Story 4: تغییرهایی که خودِ بارداری می‌سازد — فقط متن؛ فوریت هرگز پایین نمی‌آید، درجه و نمره دست نمی‌خورند ══
// هر جمله روی جهتِ graded (N12) و نبودِ شاهدِ مخالف روی همان برگه (FR-007) شرط شده است.
const ALB_REASSURE_MIN = 3.0;   // g/dL — P176: زیرِ این عدد رقیق‌شدنِ بارداری توضیحِ کافی شمرده نمی‌شود (پیشنهادِ ما، نه منبع)
const TP_REASSURE_MIN = 5.5;    // g/dL — همان
const HCO3_PREG_MIN = 20;       // mmol/L — D6
const PCO2_PREG_MAX = 40;       // mmHg — در بارداری تنفس تندتر و PCO2 پایین‌تر است؛ بالای ۴۰ جملهٔ اطمینان نمی‌آید (P177)
const MILD_LOW_SHARE = 0.85;    // «کمی پایین‌تر» فقط تا ۱۵٪ زیرِ کفِ بازه — پیشنهادِ ما (P177)
const FAR_HIGH_X = 1.5;         // از ۱٫۵ برابرِ سقف، تغییرِ طبیعیِ بارداری توضیح شمرده نمی‌شود — پیشنهادِ ما (P177)
const farHigh = (x) => !!(upper(x) && x.value >= FAR_HIGH_X * upper(x));
const MID_FA = "در بارداری، به‌ویژه از ماهِ چهارم به بعد،";
const append = (f, s) => { f.must_say = `${String(f.must_say ?? "").trim()} ${s}`; if (f.brief) f.brief = `${String(f.brief).trim()} ${s}`; };
const byId = (findings, id) => findings.find((f) => f.rule_id === id);
// پروتئینِ ادرار (نوار یا ۲۴ساعته، از یافته‌هایشان) یا یک نشانهٔ شدید ⇒ آلبومینِ پایین «رقیق‌شدن» خوانده نمی‌شود (Story 4.3).
const PROTEIN_FINDINGS = ["pregnancy_proteinuria_24h", "albuminuria_pattern", "pregnancy_liver", "liver_pattern", "proteinuria_pattern", "nephrotic_pattern", "pregnancy_preeclampsia_labs", "pregnancy_hellp_severe_features"];
const proteinOrFeature = (e, findings) => {
  const f = peFeatures(e);
  // ردیفِ پروتئینِ ادراری که خوانده نشد (مثلاً «300 mg/dL») هم شاهدِ مخالف است (N4).
  const unread = Object.keys(e.qual ?? {}).some((k) => PROT_RE.test(k) && !CRP_RE.test(k) && urineGrade({ qual: { [k]: e.qual[k] } }, PROT_RE) == null);
  const ratio = ["UPCR", "ACR"].some((k) => e.ungraded?.[k] || g(e, k)?.abnormal);
  return !!(ratio || unread || f.prot || f.count || findings.some((x) => PROTEIN_FINDINGS.includes(x.rule_id) && x.pattern !== "proteinuria_trace"));
};
const gluHigh = (e) => GLU_KEYS.concat(["GLU_2H", "HBA1C"]).some((k) => hi(g(e, k)));

export function applyPregnancyPhysiology(findings, e, { ketonePresent = false, highAg = false } = {}) {
  if (!pregnant(e)) return;
  const mid = fromWeek(e, MID_WEEK);

  const crl = byId(findings, "creatinine_low"), cr = g(e, K.CREAT);
  if (crl && lo(cr)) {
    crl.must_say = `${q(cr)} است و پایین‌تر از بازه قرار دارد. در بارداری کلیه‌ها خون را بیشتر صاف می‌کنند و کراتینین به‌طورِ طبیعی ` +
      "پایین‌تر از حدِ غیربارداری می‌آید؛ این شایع‌ترین توضیحِ این عدد در بارداری است و نشانهٔ بیماریِ کلیه نیست.";
    crl.action = PREG_ACTION.routine;
    crl.warnings = [];
  }

  const mg = byId(findings, "magnesium_abnormal");
  const mgRow = g(e, "MG");
  if (mg && mid && lo(mgRow) && mg.urgency === "routine" && mgRow.value >= MILD_LOW_SHARE * parseFloat(mgRow.range))
    append(mg, `${MID_FA} منیزیمِ خون به‌طورِ طبیعی کمی پایین‌تر می‌آید؛ با این حال عدد را به پزشکِ زنان یا ماما نشان دهید.`);

  if (mid && !proteinOrFeature(e, findings)) {
    const alb = g(e, "ALB"), tp = g(e, "TP");
    const dil = `${MID_FA} حجمِ آبِ خون بیشتر می‌شود و آلبومین و پروتئینِ تام به‌طورِ طبیعی رقیق‌تر و پایین‌تر از حدِ غیربارداری می‌شوند؛ این شایع‌ترین توضیحِ این عدد در بارداری است.`;
    const okAlb = !alb || !lo(alb) || alb.value >= ALB_REASSURE_MIN, okTp = !tp || !lo(tp) || tp.value >= TP_REASSURE_MIN;
    const anyLow = lo(alb) || lo(tp);
    if (anyLow && okAlb && okTp) {
      const owner = byId(findings, "total_protein_abnormal") ?? byId(findings, "albumin_low_alone");
      if (owner && owner.urgency === "routine") append(owner, dil);
    }
  }

  const thy = byId(findings, "thyroid"), t3 = g(e, "T3");
  if (thy && mid && hi(t3) && !farHigh(t3) && !lo(g(e, "TSH")) && !hi(g(e, "TSH")) && !hi(g(e, "FT4")) && !hi(g(e, "FT3")))
    append(thy, `${MID_FA} پروتئینِ حاملِ هورمونِ تیروئید بیشتر می‌شود و T3ِ «تام» به‌طورِ طبیعی بالاتر از بازهٔ غیربارداری می‌رود؛ برای همین در بارداری TSH و FT4 مهم‌ترند.`);

  const ald = byId(findings, "aldosterone_renin_result");
  if (ald && mid && hi(g(e, "ALDO")) && !lo(g(e, "K")) && !["RENIN_PRA", "RENIN_DRC"].some((k) => g(e, k) || e.ungraded?.[k]))
    append(ald, `${MID_FA} آلدوسترون به‌طورِ طبیعی چند برابر بالا می‌رود و با بازهٔ غیربارداری سنجیده نمی‌شود.`);

  const gly = byId(findings, "glycosuria_pattern");
  const ogtt = ["GLU_1H", "GLU_3H", "GLU_GCT"].some((k) => e.ungraded?.[k]) || !!g(e, "GLU_2H");
  const gdm = byId(findings, "gestational_diabetes_range");
  const gluMeasured = lo(g(e, "GLU_F")) || g(e, "GLU_F")?.abnormal === false;
  const dip = urineGrade(e, /glucose|گلوکز|قند/i);
  if (gly && gluMeasured && !(dip > 2) && !ketonePresent && !gluHigh(e) && !ogtt && !(gdm && gdm.urgency !== "routine"))
    append(gly, "در بارداری کلیه قند را راحت‌تر به ادرار می‌گذارد و کمی قند در ادرار گاهی دیده می‌شود؛ با این حال دیابتِ بارداری فقط با آزمایشِ قندِ خون (آزمونِ تحملِ گلوکز) رد می‌شود.");

  const uric = byId(findings, "hyperuricemia"), u = g(e, K.URIC);
  if (uric && hi(u) && !/سقف/.test(uric.headline ?? "")) {   // «روی سقفِ بازهٔ برگه» حکمِ «بالا» نمی‌گیرد
    const late = fromWeek(e, PE_WEEK);
    uric.must_say = `${q(u)} است و بالاتر از بازه قرار دارد. ` +
      (farHigh(u) ? "" : "در بارداری اسید اوریک در ماه‌های اول پایین‌تر و در ماه‌های آخر کمی بالاتر می‌رود؛ با این حال ") +
      "عددِ بالا را باید پزشکِ زنان کنارِ فشارِ خون و آزمایشِ ادرار ببیند. در بارداری بدونِ نظرِ پزشک هیچ دارویی برای اسید اوریک مصرف نکنید.";
    uric.warnings = late ? [PE_WARNING] : [];
    uric.urgency = urgMax(uric.urgency, late ? "this_week" : "routine");
    uric.action = late ? PREG_ACTION.this_week : PREG_ACTION.routine;
  }

  // D4/D6: بی‌کربناتِ بی‌pH در بارداری — هرگز «خون اسیدی شده»
  if (!g(e, "PH")) {
    const hco3 = g(e, "HCO3");
    const pco2High = hi(g(e, "PCO2")) || (pco2Row(e)?.value > PCO2_PREG_MAX);
    const quiet = lo(hco3) && hco3.value >= HCO3_PREG_MIN && !gluHigh(e) && !ketonePresent && !highAg && !pco2High && !hi(g(e, K.CREAT)) && !lo(g(e, "K"));
    const physio = " بی‌کربنات در بارداری به‌طورِ طبیعی کمی پایین‌تر از حدِ غیربارداری است، چون تنفس در بارداری کمی تندتر می‌شود.";
    const nag = byId(findings, "normal_ag_acidosis");
    if (nag && lo(hco3)) {
      nag.headline = "بی‌کربناتِ خونِ شما پایین‌تر از حد طبیعی است";
      nag.must_say = `بی‌کربنات خون شما ${hco3.value} (حد طبیعی ${hco3.range}) است و پایین‌تر از حد طبیعی، و شکافِ آنیونی — محاسبه‌ای از روی املاحِ همین برگه — طبیعی است. ` +
        "pHِ خون روی این برگه نیست، پس از این عدد به‌تنهایی نمی‌شود گفت خون اسیدی شده است. اگر کاهش واقعی باشد، شایع‌ترین علت‌ها اسهالِ طولانی و اختلال در دفعِ اسید توسط کلیه است." +
        (quiet ? physio : "") + (pco2Row(e) ? ` ${pco2QuoteFa(pco2Row(e)).trim()}` : "");
    }
    const bl = byId(findings, "bicarbonate_low_moderate");
    if (bl && quiet) append(bl, physio.trim());
  }

  const pr = byId(findings, "proteinuria_pattern");
  if (pr?.warnings?.length)
    pr.warnings = pr.warnings.map((w) => /^اگر باردار هستید، وجود پروتئین/.test(w)
      ? "چون باردار هستید، اگر پروتئین در آزمایشِ بعدی تکرار شد یا فشارِ خونتان بالا بود، بدون تأخیر با پزشکِ زنان مطرح کنید." : w);
}
export { PE_WARNING, alpLowFa };
export const PREGNANCY_OWNER_IDS = new Set(["pregnancy_preeclampsia_labs", "pregnancy_liver"]);
