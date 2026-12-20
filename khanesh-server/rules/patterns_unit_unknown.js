// ============================================================
// LabMate — عددی که واحدش معلوم نیست (specs/003-unitless-lab-values، P48)
// ============================================================
// 🔴 باگِ واقعی، کلاسِ N3: موتور هر عددِ بی‌واحد را بی‌صدا «متعارف» فرض می‌کرد. روی برگهٔ SI این
//    چهار اورژانسِ کاذب (کراتینینِ ۸۰، کلسیمِ ۲.۴، بیلی‌روبینِ ۱۷، تروپونینِ ۸)، یک جهتِ وارونه (قندِ
//    ۱۵ mmol/L → «قند پایین») و یک سکوت (کلسترولِ ۸ mmol/L) می‌ساخت. حالا adapter واحد را از
//    شواهدِ خودِ ردیف تعیین می‌کند (units.js → decideUnit)، و آنچه تعیین نشد اینجا می‌آید.
//
// این قاعده *تنها* مالکِ ungraded با دلیلِ `unit_unknown` است — برای همهٔ کلیدها (N20).
// (تا P47 دلیلِ تستوسترون را reproductive_hormone_context می‌خواند؛ منتقل شد.)
//
// اصل‌ها:
//  • هرگز «بالا» یا «پایین»: در ناحیهٔ مبهم دو تفسیر جهتِ مخالف می‌دهند (قندِ ۱۵).
//  • فوریت را این فایل حساب نمی‌کند — adapter برای هر ردیف `urgency` را از خودِ موتور گرفته است
//    (کمینه روی خوانش‌های ممکن، یا عدد نسبت به محدودهٔ چاپ‌شده). اینجا فقط بیشینهٔ ردیف‌ها، و همان
//    یک مقدار هم فیلدِ urgency را می‌سازد هم جملهٔ action را (N20).
//  • اورژانس فقط وقتی هر خوانشِ ممکن اورژانس است، یا عدد بیرون از محدودهٔ خودِ آزمایشگاه به حدِ
//    اورژانس است (بازبینیِ پزشکی B3، B5) — باز هم بی‌جهت.
//  • فقط عددِ برگه نقل می‌شود، نه عددِ تبدیل‌شده (N5).
//  • `always_show`: زیرِ یک اورژانسِ دیگر پنهان نمی‌شود (B4؛ همان کلاسِ N18).
// ============================================================

import { faName } from "./names.js";

const fmt = (n) => String(+Number(n).toFixed(2));
const UNITS_FA = { 2: "دو", 3: "سه" };

const CLAUSE = {
  base: (n) => `واحد روی برگه خوانده نشد و این آزمایش با ${UNITS_FA[n] ?? "چند"} واحدِ رایج گزارش می‌شود که عددشان خیلی فرق دارد؛ برای همین دربارهٔ آن قضاوت نمی‌کنیم.`,
  all: (n) => `با هر کدام از ${UNITS_FA[n] ?? "چند"} واحد که خوانده شود، خارج از محدودهٔ طبیعی است.`,
  danger: "واحد روی برگه خوانده نشد، ولی با هر واحدی که خوانده شود، این عدد در محدودهٔ خطرناک است.",
  impossible: "واحد روی برگه خوانده نشد و این عدد با هیچ واحدِ رایجی جور درنمی‌آید؛ ممکن است عدد درست خوانده نشده باشد.",
  outside: (r) => `واحد روی برگه خوانده نشد، ولی این عدد بیرون از محدودهٔ مرجعی است که خودِ آزمایشگاه کنارش چاپ کرده (${r}).`,
  within: (r) => `واحد روی برگه خوانده نشد، ولی این عدد در محدودهٔ مرجعی است که خودِ آزمایشگاه کنارش چاپ کرده (${r}).`,
  onlyOne: "واحد روی برگه خوانده نشد، ولی این عدد فقط با یکی از واحدهای رایج ممکن است، و با همان واحد خارج از محدودهٔ طبیعی است.",
  onlyOneDanger: "واحد روی برگه خوانده نشد، ولی این عدد فقط با یکی از واحدهای رایج ممکن است، و با همان واحد در محدودهٔ خطرناک است.",
  worstNeonatal: "واحد روی برگه خوانده نشد؛ با یکی از دو واحدِ رایج این عدد برای نوزاد در محدودهٔ خطرناک است، و تا واحد روشن نشده باید همین را فرض کرد.",
  // ─── نوزاد: یک جمله، بدونِ زمان‌بندی (P48، N20) ───────────────────────────
  // پیش‌تر دو نسخه داشت و نسخهٔ اورژانسی‌اش می‌گفت «همین امروز به پزشکِ نوزاد نشان
  // دهید» — درست کنارِ action که می‌گفت «همین حالا به اورژانس مراجعه کنید». دو
  // زمان‌بندی برای یک عدد، و جمله‌ای که بیمار می‌خواند همان action است. تصمیمِ
  // کاربر: اورژانس می‌ماند و «همین امروز» می‌رود. آنچه ماند توضیح است نه دستور،
  // پس دیگر به فوریت شاخه نمی‌خورد و نمی‌تواند با آن اختلاف پیدا کند.
  neonatal: "بیلی‌روبینِ نوزاد به سنِ او به ساعت بستگی دارد و پزشکِ نوزاد باید آن را با نمودارِ مخصوصِ نوزاد بسنجد.",
};
const CLOSING = "این اعداد را با برگهٔ اصلی به پزشک نشان دهید؛ واحد معمولاً کنارِ عدد یا در ستونِ واحد چاپ می‌شود.";
const TROPONIN_WARNING = "اگر دردِ قفسهٔ سینه، تنگیِ نفس یا تعریقِ ناگهانی دارید، منتظر نمانید و همین حالا به اورژانس بروید.";
const ACTION = {
  emergency: "همین حالا به اورژانس مراجعه کنید.",
  soon: "در اسرع وقت، حداکثر ظرفِ ۲۴ تا ۴۸ ساعتِ آینده، با پزشک مطرح کنید.",
  this_week: "این هفته با پزشک مطرح کنید.",
  routine: "در نوبتِ عادی با پزشک مطرح کنید.",
};
const RANK = { none: 0, routine: 1, this_week: 2, soon: 3, emergency: 4 };

/** محدودهٔ چاپ‌شده از *عددهای تجزیه‌شده* — نه متنِ خامِ OCR، که به پرامپت می‌رود. */
function rangeText(p) {
  if (!p) return "";
  if (p.lo != null && p.hi != null) return `${fmt(p.lo)} تا ${fmt(p.hi)}`;
  return p.hi != null ? `کمتر از ${fmt(p.hi)}` : `بیشتر از ${fmt(p.lo)}`;
}

// P110-ج (برگهٔ واقعی ۲۰۲۶-۱۰-۱۶): واحدی که *چاپ شده* ولی برای این آزمایش شناخته نیست («CRP 5 IU/ml»، «T3 1.2 mmol/L») «خوانده نشد»
//   نیست — همان املا نقل می‌شود (adapter فقط شکلِ واحد را می‌پذیرد).
const UNREAD = "واحد روی برگه خوانده نشد";
function clauseFor(u, urgency) {
  const text = clauseCore(u, urgency);
  return u.printedUnit ? text.replace(UNREAD, `واحدِ چاپ‌شده («${u.printedUnit}») برای این آزمایش شناخته‌شده نیست`) : text;
}
function clauseCore(u, urgency) {
  // `urgency` = فوریتِ نهاییِ یافته (همان که action را می‌سازد)، نه فوریتِ این ردیف.
  const neo = u.neonatal ? ` ${CLAUSE.neonatal}` : "";
  if (u.basis === "printed_range") {
    return (u.position === "within" ? CLAUSE.within(rangeText(u.printed)) : CLAUSE.outside(rangeText(u.printed))) + neo;
  }
  if (u.level === "impossible") return CLAUSE.impossible + neo;
  // «با هر واحدی … خطرناک» فقط وقتی هر خوانشِ ممکن خطرناک است — نه وقتی اورژانس از جای دیگری آمده (B6).
  // نوزاد، اورژانس از بدترین خوانش (B9): «با هر واحدی خطرناک» غلط است — فقط یکی از خوانش‌ها خطرناک است.
  if (u.worstReading && urgency === "emergency") return CLAUSE.worstNeonatal + neo;
  if (u.possible === 1 && u.level === "all") return (u.urgency === "emergency" ? CLAUSE.onlyOneDanger : CLAUSE.onlyOne) + neo;
  if (u.urgency === "emergency") return CLAUSE.danger + neo;
  // P110-ج (تصمیمِ کاربر): «بسته به واحد، ممکن است خارج از محدوده باشد» دیگر نوشته نمی‌شود — جمله‌ای که نه حکم است نه اقدام.
  //   فوریت دست نمی‌خورد (کمینهٔ خوانش‌ها، همان که بود).
  const tail = u.level === "all" ? ` ${CLAUSE.all(u.possible ?? u.units)}` : "";
  return CLAUSE.base(u.units) + tail + neo;
}

export const RULES_UNIT_UNKNOWN = [
  {
    id: "unit_unknown_values",
    match: (e) => Object.values(e.ungraded ?? {}).some((u) => u.reason === "unit_unknown"),
    build: (e) => {
      const rows = Object.entries(e.ungraded ?? {}).filter(([, u]) => u.reason === "unit_unknown");
      // یک تصمیم → هم فیلدِ urgency هم جملهٔ action (N20)
      const top = rows.map(([, u]) => u.urgency ?? "routine").reduce((a, b) => (RANK[a] >= RANK[b] ? a : b), "routine");
      const urgency = top === "none" ? "routine" : top;
      // P110-ج (برگهٔ واقعی ۲۰۲۶-۱۰-۱۶، تصمیمِ کاربر): واحدی که نگاشت نشد ولی بازهٔ چاپ‌شدهٔ همان ردیف هم‌واحدِ عدد است و عدد داخلِ آن
      //   است («T3 1.2 mmol/L» کنارِ «0.52 - 2.1») ⇒ با همان بازه «طبیعی» قضاوت می‌شود، یک خطِ بی‌اقدام؛ نه یافتهٔ «واحد خوانده نشد».
      if (rows.length === 1 && rows[0][0] === "T4" && rows[0][1].printedUnit && rows[0][1].position === "within" && rows[0][1].basis === "printed_range" && !rows[0][1].neonatal) {
        const u = rows[0][1];
        return { pattern: "unit_unknown_values", urgency, headline: "واحد T4 تام نیاز به بررسی دارد",
          must_say: `T4 تام ${fmt(u.value)} با واحد چاپ‌شدهٔ «${u.printedUnit}» و بازهٔ ${rangeText(u.printed)} گزارش شده است. تا تأیید واحد و بازه با آزمایشگاه نمی‌توان دربارهٔ طبیعی بودن آن قضاوت کرد.`,
          always_show: true, action: ACTION.routine, suggest: [], warnings: [] };
      }
      if (rows.every(([, u]) => u.basis === "printed_range" && u.position === "within" && !u.neonatal)) {
        const line = rows.map(([k, u]) => `${faName(k)} ${fmt(u.value)}: داخلِ بازهٔ مرجعِ چاپ‌شدهٔ آزمایشگاه (${rangeText(u.printed)}) است` +
          (u.printedUnit ? `؛ واحدِ چاپ‌شده («${u.printedUnit}») برای این آزمایش شناخته‌شده نیست` : "؛ واحدش روی برگه چاپ نشده")).join("؛ ");
        return {
          pattern: "unit_unknown_values",
          urgency: "routine",
          info: true,
          minor_line: line,
          headline: "واحدِ بعضی از آزمایش‌های برگهٔ شما مشخص نبود",
          must_say: line + ".",
          action: ACTION.routine,
          warnings: [],
          suggest: [],
          always_show: true,
          sources: ["AMA_SI_UNITS", "LOINC"],
        };
      }
      const clauses = rows.map(([k, u]) => `${faName(k)} (${fmt(u.value)}): ${clauseFor(u, urgency)}`);
      const warnings = rows.some(([k]) => k === "TROPONIN_I") ? [TROPONIN_WARNING] : [];
      // 🔴 بازبینیِ LIS ۲۰۲۶-۱۰-۰۵ (باگِ ۴، N18/N5): نسخهٔ کوتاه فقط نام‌ها را داشت — زیرِ اورژانسِ پتاسیم «اوره ۱۴۹، کراتینین ۲٫۸»
      //    هیچ‌جای گزارش نبود ([64]). عددِ برگه همراهِ نام می‌آید؛ ردیفی که با هر خوانشِ باورپذیر خارج از محدوده است (یا بیرون از
      //    محدودهٔ چاپ‌شده، یا ناممکن، یا خودش فوریت دارد) جملهٔ خودش را هم نگه می‌دارد — بی‌جهت، مثلِ متنِ کامل.
      const names = rows.map(([k, u]) => `${faName(k)} (${fmt(u.value)})`).join("، ");
      //    ملاک «خارج از محدوده بودن» است، نه فوریت: اورهٔ ۱۴۹ با تنها واحدِ ممکن خارج است ولی فوریتش routine است.
      const outside = (u) => RANK[u.urgency] >= RANK.this_week || u.level === "all" || u.level === "impossible" ||
        (u.basis === "printed_range" && u.position !== "within");
      const severe = rows.filter(([, u]) => outside(u)).map(([k, u]) => `${faName(k)} (${fmt(u.value)}): ${clauseFor(u, urgency)}`);
      return {
        pattern: "unit_unknown_values",
        urgency,
        headline: "واحدِ بعضی از آزمایش‌های برگهٔ شما مشخص نبود",
        must_say: [...clauses, CLOSING].join(" "),
        action: ACTION[urgency],
        warnings,
        suggest: [],
        // زیرِ اورژانسِ دیگری هم دیده شود (B4) — نسخهٔ کوتاه تا پیامِ اورژانس شلوغ نشود.
        always_show: true,
        brief: [`واحدِ ${names} روی برگه خوانده نشد؛ این اعداد را با برگهٔ اصلی به پزشک نشان دهید.`, ...severe].join(" "),
        brief_warnings: warnings,
        sources: ["AMA_SI_UNITS", "LOINC"],
      };
    },
  },
];

// ── P107j: pH کنارِ فقط‌HCO3 — نوعش (خون یا ادرار) از برگه معلوم نیست ──
//   قاعدهٔ ۲۲/۲۸ هم اسیدوزِ تنفسیِ حاد (HCO3 نرمال) را ادرار می‌کرد و «طبیعی» می‌گفت، هم pHِ ادرارِ ۷٫۰ کنارِ HCO3ِ پایینِ CKD را اورژانس.
//   پس نه حکم می‌دهیم نه ساکت می‌مانیم: عدد نقل می‌شود (N5)، جهت و نامِ بیماری نیست (N12)، اورژانس فقط جملهٔ شرطی است (مثلِ TROPONIN_WARNING).
//   فوریتِ soon و action از یک ثابت می‌آیند (N20).
const PH_AMBIGUOUS_URGENCY = "soon";
const PH_AMBIGUOUS_WARNING = "اگر این pH مربوط به خون است و تنگیِ نفسِ شدید، گیجی یا کاهشِ هوشیاری دارید، منتظر نمانید و همین حالا به اورژانس بروید.";
RULES_UNIT_UNKNOWN.push({
  id: "ph_type_ambiguous",
  match: (e) => e.ambiguousPh != null,
  build: (e) => {
    const { value, hco3 } = e.ambiguousPh;
    const beside = hco3 != null && Number.isFinite(hco3) ? `بی‌کربنات (${fmt(hco3)})` : "بی‌کربنات";
    return {
      pattern: "ph_type_ambiguous",
      urgency: PH_AMBIGUOUS_URGENCY,
      headline: "نوعِ pHِ روی برگهٔ شما مشخص نیست",
      must_say: `روی برگهٔ شما یک pH به عددِ ${fmt(value)} چاپ شده، ولی روشن نیست که pHِ خون است یا pHِ ادرار: کنارش فقط ${beside} دیده می‌شود و نه ردیفِ دیگری از گازِ خون (مثل pCO2) و نه عنوانِ «خون» یا «ادرار». برای همین دربارهٔ این عدد قضاوت نمی‌کنیم. pHِ خون فقط در بازهٔ باریکِ ۷٫۳۵ تا ۷٫۴۵ طبیعی است و بیرون از آن مهم است؛ پس نوعِ این pH باید روشن شود. برگهٔ اصلی را به پزشک یا آزمایشگاه نشان دهید.`,
      action: ACTION[PH_AMBIGUOUS_URGENCY],
      warnings: [PH_AMBIGUOUS_WARNING],
      suggest: [],
      always_show: true,
      brief: `pHِ ${fmt(value)} روی برگه نوعش (خون یا ادرار) مشخص نیست؛ برگهٔ اصلی را به پزشک نشان دهید.`,
      brief_warnings: [PH_AMBIGUOUS_WARNING],
    };
  },
});
