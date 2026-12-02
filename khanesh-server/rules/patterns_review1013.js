// بازبینیِ چندعاملیِ ۲۰۲۶-۱۰-۱۳ — قاعده‌هایی که با تصمیمِ کاربر (همان روز) اضافه شدند. ثبت: MEDICAL_RULES.md، P104.
//   ۱) neonatal_bilirubin_hour_chart (یافتهٔ ۶، P63): بیلی‌روبینِ تامِ نوزادِ < ۱۴ روز «طبیعی» گفته نمی‌شود.
//   ۲) pregnancy_hellp_severe_features (یافتهٔ ۲۰): پلاکتِ پایین + آنزیمِ کبدیِ بالا در بارداری.
// هیچ‌کدام عددِ تازه‌ای به بیمار نمی‌دهند جز آستانه‌های منبع‌دار که در P104 نوشته شده‌اند.
import { faName } from "./names.js";
import { qualNegative, CRP_RE } from "./patterns_utils.js";
import { isNeonate } from "./refs.js";

const g = (e, k) => e.graded?.find((x) => x.test === k);
const upper = (x) => {
  const m = String(x?.range ?? "").match(/[–-]\s*([\d.]+)\s*$/);
  return m ? parseFloat(m[1]) : null;
};

// ── ۱) نوزاد: بیلی‌روبین با نمودارِ ساعتی، نه بازهٔ ثابت ──
// adapter.js عددِ داخلِ بازهٔ ثابتِ CALIPER را برای سنِ < ۱۴ روز در ungraded.BILI_T (reason: neonatal_hour_chart) می‌گذارد.
// عددِ بالای بازه graded می‌ماند و مالکِ خودش را دارد (bilirubin_total_alone / bilirubin_emergency)؛ این قاعده فقط حکمِ
// «طبیعی» را برمی‌دارد. فوریت soon = «همین امروز نزدِ پزشک» (همان کفِ نوزادیِ N26).
//
// P198 (تصمیمِ کاربر ۲۰۲۶-۱۲-۰۲): نمودارِ ساعتیِ AAP 2022 (Kemper و همکاران، Pediatrics 2022;150(3):e2022058859).
//   موتور نه هفتهٔ تولد را دارد، نه عاملِ خطرِ نوروتوکسیسیته را؛ پس فقط حکمی داده می‌شود که برای *همهٔ* نوزادانِ ≥ ۳۵ هفته درست است:
//   پایین‌ترین آستانه = ۳۵ هفته + عاملِ خطر، بالاترین = ≥ ۴۰ هفته بی عاملِ خطر. سنِ «۴ روز» ساعتِ دقیق ندارد ⇒ پنجرهٔ [۲۴(d−۱)، ۲۴(d+۱)]
//   (هم «روزِ چهارمِ زندگی» و هم «چهار روزِ کامل» را می‌پوشاند)؛ برای کف از اولِ پنجره و برای سقف از آخرِ آن خوانده می‌شود.
//   فوریت فقط بالا می‌رود (تشدید ⇒ اورژانس)، هرگز زیرِ soon نمی‌آید. اعداد: API ِ PediTools (peditools.org/bilirubin، پیاده‌سازیِ AAP 2022)،
//   خوانده‌شده ۲۰۲۶-۱۲-۰۲؛ با بازنشرِ شکل‌های مقاله در راهنمای NCCC (پیوستِ A و B) تطبیق داده شد (P198-R3).
//   ⚠️ شکل‌های تعویضِ خون ۲۴ ساعتِ اول را نقطه‌چین («نامطمئن») کشیده‌اند — همان بازه‌ای که آستانهٔ تشدیدِ زیرِ ۲۴ ساعت از آن می‌آید.
const AAP_H = [12, 24, 36, 48, 60, 72, 84, 96, 108, 120, 144, 168, 192, 216, 240, 264, 288, 312, 336];
const AAP_PHOTO_35_ANY = [6.9, 8.9, 10.6, 12.2, 13.5, 14.6, 15.5, 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.8, 16.9, 17.0, 17.1, 17.3, 17.4];
const AAP_ESC_35_ANY = [12.6, 14.1, 15.4, 16.5, 17.4, 18.1, 18.7, 19.1, 19.2, 19.3, 19.5, 19.7, 19.9, 20.1, 20.3, 20.5, 20.6, 20.8, 20.9];
// P198-R: ۳۷ هفته بی عاملِ خطر = پایین‌ترین آستانهٔ نوزادِ «رسیده»؛ فقط برای جملهٔ «برای نوزادِ رسیده و بی عاملِ خطر زیرِ آن».
const AAP_PHOTO_37_NONE = [9.6, 11.7, 13.6, 15.4, 16.9, 18.1, 19.2, 20.0, 20.1, 20.2, 20.3, 20.4, 20.5, 20.6, 20.7, 20.8, 20.9, 21.0, 21.1];
// P199: هفتهٔ تولدِ اعلام‌شده (دسته) — ≥ ۳۸ هفته با عاملِ خطر (همان منحنیِ ۴۰ هفته؛ ga=38 و ga=40 در API یکی‌اند) و ۳۸ هفته بی عاملِ خطر.
const AAP_PHOTO_38_ANY = [8.5, 10.5, 12.4, 14.0, 15.4, 16.6, 17.5, 18.2, 18.2, 18.2, 18.2, 18.2, 18.2, 18.2, 18.2, 18.2, 18.2, 18.2, 18.2];
const AAP_ESC_38_ANY = [14.3, 15.7, 17.0, 18.1, 19.2, 20.1, 20.9, 21.5, 21.5, 21.5, 21.5, 21.5, 21.5, 21.5, 21.5, 21.5, 21.5, 21.5, 21.5];
const AAP_PHOTO_38_NONE = [10.1, 12.3, 14.2, 16.0, 17.5, 18.8, 19.9, 20.7, 20.8, 20.9, 21.0, 21.1, 21.2, 21.3, 21.4, 21.5, 21.6, 21.7, 21.8];
const AAP_PHOTO_40_NONE = [11.1, 13.3, 15.3, 17.0, 18.5, 19.8, 20.9, 21.8, 21.8, 21.8, 21.8, 21.8, 21.8, 21.8, 21.8, 21.8, 21.8, 21.8, 21.8];
// زیرِ ۱۲ ساعت مقدارِ ۱۲ ساعت برگردانده می‌شود؛ فقط برای آزمونِ «تشدید» به کار می‌رود (آستانه تا ۱۲ ساعت پایین‌تر است، پس عبور از مقدارِ
//   ۱۲ ساعت یعنی عبور در هر ساعتِ زودتر). حکمِ «زیرِ آستانه» با کفِ پنجرهٔ زیرِ ۱۲ ساعت هرگز داده نمی‌شود.
const interp = (ys) => (h) => {
  if (h <= AAP_H[0]) return ys[0];
  for (let i = 1; i < AAP_H.length; i++) if (h <= AAP_H[i]) {
    const t = (h - AAP_H[i - 1]) / (AAP_H[i] - AAP_H[i - 1]);
    return Math.round((ys[i - 1] + t * (ys[i] - ys[i - 1])) * 10) / 10;
  }
  return ys[ys.length - 1];
};
export const AAP2022 = { photo35any: interp(AAP_PHOTO_35_ANY), esc35any: interp(AAP_ESC_35_ANY), photo40none: interp(AAP_PHOTO_40_NONE), photo37none: interp(AAP_PHOTO_37_NONE),
  photo38any: interp(AAP_PHOTO_38_ANY), esc38any: interp(AAP_ESC_38_ANY), photo38none: interp(AAP_PHOTO_38_NONE) };
// P199: کف (با عاملِ خطر، کم‌سن‌ترین هفتهٔ دسته) و سقف (بی عاملِ خطر، بیشترین هفته) برای هر دسته. بی دسته = همهٔ نوزادانِ ≥ ۳۵ هفته (رفتارِ P198).
//   lt35: AAP 2022 شاملش نیست؛ فقط آزمونِ تشدید با منحنیِ ۳۵ هفته (آستانهٔ زودرس پایین‌تر است، پس عبور از آن قطعاً نگران‌کننده است).
//   noRiskBelow: منحنیِ بی‌خطرِ کم‌سن‌ترین هفتهٔ «رسیده»ِ دسته — مجوزِ جملهٔ «برای نوزادِ … بی عاملِ خطر زیرِ آن».
const BUCKET = {
  any: { escLo: AAP2022.esc35any, photoLo: AAP2022.photo35any, photoHi: AAP2022.photo40none, noRiskBelow: AAP2022.photo37none },
  "35_37": { escLo: AAP2022.esc35any, photoLo: AAP2022.photo35any, photoHi: AAP2022.photo37none, noRiskBelow: null },
  "38plus": { escLo: AAP2022.esc38any, photoLo: AAP2022.photo38any, photoHi: AAP2022.photo40none, noRiskBelow: AAP2022.photo38none },
  lt35: { escLo: AAP2022.esc35any, photoLo: null, photoHi: null, noRiskBelow: null },
};

/** نوارِ AAP 2022 برای بیلی‌روبینِ تامِ v (mg/dL) در سنِ age (سال). سنِ ۰ = «زیرِ یک سال» بی جزئیات ⇒ unknown_hour. */
export function bilirubinHourBand(v, age, birthGA = null) {
  const ga = BUCKET[birthGA] && birthGA !== "any" ? birthGA : "any";
  const cv = BUCKET[ga];
  if (!(age > 0) || v == null) return { band: "unknown_hour", ga };
  const days = age * 365, hours = age * 8760;
  // ساعتِ دقیق فقط وقتی سن به ساعتِ صحیح آمده («30 ساعت»، «3 روز و 5 ساعت») و روزِ کامل نیست؛ سنِ اعشاریِ سال (0.01) ساعت نیست ⇒ پنجرهٔ روز.
  const exact = Math.abs(hours - Math.round(hours)) < 1e-6 && Math.abs(days - Math.round(days)) >= 1e-6;
  const d0 = Math.floor(days + 1e-6), d1 = Math.ceil(days - 1e-6);
  const hl = exact ? Math.round(hours) : Math.max(0, 24 * (d0 - 1));
  const hh = exact ? Math.round(hours) : Math.min(336, 24 * (d1 + 1));
  const w = { hl, hh, exact, ga };
  const escMin = cv.escLo(Math.max(hl, 12));
  if (v >= escMin) return { band: "escalation", escMin, ...w };
  if (ga === "lt35") return { band: "preterm", ...w };
  if (hl < 12) return { band: "unknown_hour", ...w };
  const photoMin = cv.photoLo(hl), photoMax = cv.photoHi(hh);
  if (v >= photoMax) return { band: "photo_all", photoMin, photoMax, ...w };
  // termBelow: زیرِ منحنیِ بی‌خطرِ دسته حتی در *اولِ* پنجره (P198-R؛ بی دسته = ۳۷ هفته، «رسیده»).
  if (v >= photoMin) return { band: "photo_some", photoMin, photoMax, termBelow: cv.noRiskBelow ? v < cv.noRiskBelow(hl) : false, ...w };
  return { band: v >= photoMin - 2 ? "below_near" : "below", photoMin, photoMax, ...w };
}

// ⚠️ نه «شما» و نه «باردار»: neonatalVoice «شما» را «نوزاد» می‌کند («نوزادِ نوزاد») و بندِ دارای «باردار» را حذف می‌کند.
const BILI_GENERIC = "در دو هفتهٔ اولِ زندگی، اینکه این عدد زیاد است یا نه به سنِ نوزاد به ساعت، " +
  "زودرس یا رسیده به دنیا آمدنش و چند عاملِ خطر بستگی دارد و با یک محدودهٔ ثابت سنجیده نمی‌شود؛ " +
  "برای همین این برنامه دربارهٔ این عدد حکمِ «طبیعی» یا «بالا» نمی‌دهد.";
const BILI_ONLY_35 = "این مقایسه فقط برای نوزادی است که در 35 هفتگی یا دیرتر به دنیا آمده؛ نوزادِ زودرس‌تر آستانهٔ پایین‌تری دارد.";
const BILI_RISK = "عاملِ خطر یعنی مثلاً همولیز (ناسازگاریِ گروهِ خون یا کمبودِ G6PD)، عفونت، آلبومینِ پایین یا بدحالیِ نوزاد در ۲۴ ساعتِ گذشته، و آن را پزشک تعیین می‌کند.";
const BILI_ACTION = "همین امروز این برگه را به پزشکِ نوزاد نشان دهید تا سنِ دقیق به ساعت، هفتهٔ تولد و عواملِ خطر را کنارِ این عدد بسنجد.";
// P199: هر نوار فقط آنچه دستهٔ هفتهٔ تولد تضمین می‌کند. «هفتهٔ تولد»، هرگز «باردار» (neonatalVoice بندش را حذف می‌کند).
const GA_FA = { "35_37": "35 تا 37 هفتگی", "38plus": "38 هفتگی یا دیرتر" };
function biliText(v, b) {
  const pre = `بیلی‌روبینِ تامِ نوزاد ${v} است.`;
  const known = GA_FA[b.ga];
  const bornAt = known ? `نوزاد در ${known} به دنیا آمده (طبقِ پروفایل). ` : "";
  const at = b.exact ? `در سنِ حدود ${b.hl} ساعت` : `در این سن (ساعتِ تولد روی برگه نیست؛ حدود ${b.hl} تا ${b.hh} ساعتِ زندگی در نظر گرفته شد)`;
  switch (b.band) {
    case "escalation": return {
      urgency: "emergency",
      headline: "بیلی‌روبینِ نوزاد ممکن است به حدِ خطرناک رسیده باشد",
      // P198-R: «ممکن است» و «هم … و هم»: فقط ۳۵ هفته *و* عاملِ خطر، و فقط در اولِ پنجرهٔ سنی، به این آستانه می‌رسد.
      must_say: b.ga === "lt35"
        ? `${pre} نوزاد زودتر از 35 هفتگی به دنیا آمده (طبقِ پروفایل)؛ نمودارِ AAP 2022 برای او نیست و آستانه‌هایش پایین‌تر است، و این عدد حتی از آستانهٔ «تشدیدِ درمان»ِ نوزادِ 35 هفته با عاملِ خطر (حدود ${b.escMin}) بالاتر است. نوزاد باید بی‌درنگ در بیمارستان بررسی شود.`
        : known
        ? `${pre} ${bornAt}${at}، این عدد ممکن است برای نوزادی از همین گروه که عاملِ خطر دارد به آستانهٔ «تشدیدِ درمان» در نمودارِ ساعتیِ AAP 2022 (حدود ${b.escMin}) رسیده باشد؛ تا روشن شدنِ سنِ دقیق به ساعت و عواملِ خطر، نوزاد باید بی‌درنگ در بیمارستان بررسی شود. ${BILI_RISK}`
        : `${pre} ${at}، این عدد ممکن است برای نوزادی که هم حدودِ 35 هفتگی به دنیا آمده و هم عاملِ خطر دارد به آستانهٔ «تشدیدِ درمان» در نمودارِ ساعتیِ AAP 2022 (حدود ${b.escMin}) رسیده باشد؛ تا روشن شدنِ سنِ دقیق به ساعت، هفتهٔ تولد و عواملِ خطر، نوزاد باید بی‌درنگ در بیمارستان بررسی شود. ${BILI_RISK}`,
      action: "همین حالا نوزاد را به اورژانسِ کودکان یا نزدیک‌ترین بیمارستان ببرید و این برگه را همراه ببرید.",
    };
    case "photo_all": return {
      urgency: "soon",
      headline: "بیلی‌روبینِ نوزاد در حدِ نوردرمانی است",
      must_say: `${pre} ${bornAt}${at}، طبقِ نمودارِ ساعتیِ AAP 2022 این عدد برای ${known ? "نوزادی از همین گروه، چه عاملِ خطر داشته باشد چه نه،" : "هر نوزادی که در 35 هفتگی یا دیرتر به دنیا آمده"} در حدِ نوردرمانی یا بالاتر است (بالاترین آستانهٔ نوردرمانی در این سن حدود ${b.photoMax}). پزشک باید همین امروز نوزاد را ببیند و دربارهٔ نوردرمانی تصمیم بگیرد.`,
      action: "همین امروز نوزاد را به پزشکِ نوزاد یا بیمارستان ببرید تا دربارهٔ نوردرمانی تصمیم بگیرد.",
    };
    case "photo_some": return {
      urgency: "soon",
      headline: "بیلی‌روبینِ نوزاد برای بعضی نوزادها در حدِ نوردرمانی است",
      must_say: known
        ? `${pre} ${bornAt}${at}، آستانهٔ نوردرمانی در نمودارِ ساعتیِ AAP 2022 برای این گروه بسته به ${b.ga === "35_37" ? "هفتهٔ دقیقِ تولد و " : ""}عواملِ خطر بینِ حدود ${b.photoMin} و ${b.photoMax} است. این عدد برای نوزادی از این گروه که عاملِ خطر دارد${b.ga === "35_37" ? " یا نزدیکِ 35 هفتگی به دنیا آمده" : ""} به آستانه رسیده یا نزدیکِ آن است${b.termBelow ? "، و برای نوزادِ بی عاملِ خطر زیرِ آن" : ""}. ${BILI_RISK}`
        : `${pre} ${at}، آستانهٔ نوردرمانی در نمودارِ ساعتیِ AAP 2022 بسته به هفتهٔ تولد و عواملِ خطر بینِ حدود ${b.photoMin} و ${b.photoMax} است. این عدد برای بعضی نوزادها (زودرس‌تر، یعنی 35 تا 37 هفته، یا دارای عاملِ خطر) به آستانه رسیده یا نزدیکِ آن است${b.termBelow ? "، و برای نوزادِ رسیده و بی عاملِ خطر زیرِ آن" : ""}. ${BILI_RISK}`,
      action: BILI_ACTION,
    };
    case "below_near": return {
      urgency: "soon",
      headline: "بیلی‌روبینِ نوزاد نزدیکِ آستانهٔ نوردرمانی است",
      must_say: `${pre} ${bornAt}${at}، این عدد زیرِ پایین‌ترین آستانهٔ نوردرمانیِ نمودارِ ساعتیِ AAP 2022${known ? " برای این گروه" : ""} (حدود ${b.photoMin}) است، ولی کمتر از 2 واحد با آن فاصله دارد؛ در این فاصله پزشک معمولاً اندازه‌گیری را زود تکرار می‌کند.${known ? "" : " " + BILI_ONLY_35}`,
      action: BILI_ACTION,
    };
    case "below": return {
      urgency: "soon",
      headline: "بیلی‌روبینِ نوزاد زیرِ آستانهٔ نوردرمانی است",
      must_say: known
        ? `${pre} ${bornAt}${at}، این عدد زیرِ آستانهٔ نوردرمانیِ نمودارِ ساعتیِ AAP 2022 است، حتی اگر نوزاد عاملِ خطر داشته باشد (پایین‌ترین آستانهٔ این گروه در این سن حدود ${b.photoMin}).`
        : `${pre} ${at}، این عدد زیرِ آستانهٔ نوردرمانیِ نمودارِ ساعتیِ AAP 2022 است، حتی برای نوزادی که زودرس‌تر به دنیا آمده یا عاملِ خطر دارد (پایین‌ترین آستانه در این سن حدود ${b.photoMin}). ${BILI_ONLY_35}`,
      action: BILI_ACTION,
    };
    case "preterm": return {
      urgency: "soon",
      headline: "بیلی‌روبینِ نوزادِ زودرس با نمودارِ جداگانه سنجیده می‌شود",
      must_say: `${pre} نوزاد زودتر از 35 هفتگی به دنیا آمده (طبقِ پروفایل)؛ نمودارِ AAP 2022 برای او نیست و آستانه‌های نوزادِ زودرس پایین‌تر است، برای همین این برنامه دربارهٔ این عدد حکمِ «طبیعی» یا «بالا» نمی‌دهد.`,
      action: "همین امروز این برگه را به پزشکِ نوزاد نشان دهید تا عدد را با نمودارِ نوزادِ زودرس بسنجد.",
    };
    default: return {
      urgency: "soon",
      headline: "بیلی‌روبینِ نوزاد باید با نمودارِ ساعتی سنجیده شود",
      must_say: `${pre} ${BILI_GENERIC}`,
      action: "همین امروز این عدد را به پزشکِ نوزاد نشان دهید تا آن را روی نمودارِ ساعتیِ بیلی‌روبین بسنجد.",
    };
  }
}

const neonatalBilirubinHourChart = {
  id: "neonatal_bilirubin_hour_chart",
  match: (e) => e.ungraded?.BILI_T?.reason === "neonatal_hour_chart",
  build: (e) => {
    const v = e.ungraded.BILI_T.value;
    const b = bilirubinHourBand(v, e.age, e.birthGA ?? null);
    return {
      pattern: "neonatal_bilirubin_hour_chart",
      // P183: زیرِ اورژانسِ دیگر این کارت پنهان می‌شد و بیلی‌روبینِ ۱۴٫۸ فقط عدد می‌ماند (N59).
      keep_under_blocker: true,
      ...biliText(v, b),
      warnings: ["اگر نوزاد خیلی زرد شده، بی‌حال است یا خوب شیر نمی‌خورد، منتظر نمانید و همین حالا به اورژانس بروید."],
      suggest: [],
      explains: ["BILI_T"],
      ...(b.band === "unknown_hour" ? {} : { sources: ["AAP_HYPERBILI_2022"] }),
      // P199: دستهٔ هفتهٔ تولد فقط وقتی در _engine.context می‌آید که همین کارت آن را به کار برده.
      ...(b.ga !== "any" && b.band !== "unknown_hour" ? { applied_birth_ga: b.ga } : {}),
    };
  },
};

// ── P198-۴) نوزاد: قندِ < ۴۰ همراهِ بی‌کربناتِ پایین ──
// هر کدام مالکِ خودش را دارد (neonatal_hypoglycemia اورژانس؛ severe_acidosis / neonate_bicarb_below_printed)؛ این یافته فقط *کنارِ هم*
//   بودنشان را می‌گوید: در نوزاد این ترکیب نشانهٔ کلاسیکِ سپسیس یا بیماریِ متابولیکِ مادرزادی است. اورژانس از قندِ < ۴۰ می‌آید
//   (تصمیمِ P63)، نه از اسیدوز. CRPِ منفی سپسیسِ نوزاد را رد نمی‌کند (حساسیتِ پایینِ یک نوبت CRP در ساعت‌های اول).
const NEO_GLU_EMERGENCY = 40;   // mg/dL — همان مرزِ neonatal_hypoglycemia (P63)
const neonatalHypoglycemiaAcidosis = {
  id: "neonatal_hypoglycemia_acidosis",
  match: (e) => {
    if (!isNeonate(e.age)) return false;   // همان گیتِ neonatal_hypoglycemia
    const glu = (e.graded ?? []).filter((x) => ["GLU_F", "GLU_2H", "GLU_RANDOM"].includes(x.test) && x.value != null).map((x) => x.value);
    if (!glu.length || Math.min(...glu) >= NEO_GLU_EMERGENCY) return false;
    const h = g(e, "HCO3");
    if (h?.value == null) return false;
    const lo = parseFloat(String(e.printedRanges?.HCO3 ?? "").match(/([\d.]+)\s*[–-]/)?.[1]);
    return (h.abnormal && h.dir === "low") || (Number.isFinite(lo) && h.value < lo);
  },
  build: (e) => {
    const crpNeg = qualNegative(e, CRP_RE);
    const bicarb = g(e, "HCO3").value;
    const glu = Math.min(...(e.graded ?? []).filter((x) => ["GLU_F", "GLU_2H", "GLU_RANDOM"].includes(x.test) && x.value != null).map((x) => x.value));
    return {
      pattern: "neonatal_hypoglycemia_acidosis",
      urgency: "emergency",
      headline: "قندِ پایین همراه با اسیدی‌شدنِ خون در نوزاد",
      // جملهٔ اول خودش هر دو عدد و واژهٔ «اسید» را دارد: این بند ممکن است پیش از کارتِ بی‌کربنات بیاید، و نشانهٔ گروه («اسید») برچسبِ «الکترولیت‌ها و اسید-باز:» را برمی‌دارد.
      must_say: `در نوزاد، قندِ خونِ پایین (${glu}) همراه با بی‌کربناتِ پایین (${bicarb}، نشانهٔ احتمالیِ اسیدی‌شدنِ خون) می‌تواند نشانهٔ عفونتِ خون (سپسیس) یا یک بیماریِ متابولیکِ مادرزادی باشد. ` +
        (crpNeg ? "منفی‌بودنِ CRP این احتمال را رد نمی‌کند. " : "") +
        "در بیمارستان معمولاً گازِ خون، لاکتات، آمونیاک و کتون را همان‌جا اندازه می‌گیرند.",
      action: "همین حالا نوزاد را به اورژانسِ کودکان یا نزدیک‌ترین بیمارستان ببرید؛ منتظرِ نوبتِ مطب نمانید.",
      warnings: [],
      suggest: [],
      explains: ["HCO3"],
    };
  },
};

// ── ۲) بارداری: ویژگی‌های شدیدِ پره‌اکلامپسی / HELLP ──
// ACOG (ویژگی‌های شدید): پلاکت < ۱۰۰٬۰۰۰ و AST/ALT ≥ ۲ برابرِ حدِ بالا. معیارِ تنسی (HELLP): LDH ≥ ۶۰۰، AST ≥ ۷۰، پلاکت ≤ ۱۰۰٬۰۰۰.
// فقط بارداریِ اعلام‌شده (e.pregnant، هرگز حدس از برگه)؛ سنِ بارداریِ اعلام‌شدهٔ < ۲۰ هفته ⇒ این قاعده نه (پره‌اکلامپسی از هفتهٔ ۲۰ است).
// ⚠️ P91: آستانهٔ رهنمود پیشنهادی برای *جمعیتِ همان رهنمود* است. این دو معیار هر دو پلاکتِ زیرِ ۱۰۰ می‌خواهند (نه < ۱۵۰ که در P91
// رد شد) و هر دو آنزیمِ کبدیِ بالا؛ اندازه‌گیری روی برگه‌های واقعی در P104 ثبت است.
const PLT_SEVERE = 100;          // ×10³/µL — ACOG / تنسی
const LDH_TENNESSEE = 600;       // U/L — تنسی
const AST_TENNESSEE = 70;        // U/L — تنسی
function hellpCriteria(e) {
  if (e.pregnant !== true) return null;
  if (e.gestWeeks != null && e.gestWeeks < 20) return null;
  const plt = g(e, "PLT"), ast = g(e, "AST"), alt = g(e, "ALT"), ldh = g(e, "LDH");
  if (!plt || plt.value == null) return null;
  const twice = (x) => x && x.value != null && upper(x) != null && x.value >= 2 * upper(x);
  const acog = plt.value < PLT_SEVERE && (twice(ast) || twice(alt));
  const tenn = plt.value <= PLT_SEVERE && ldh?.value >= LDH_TENNESSEE && ast?.value >= AST_TENNESSEE;
  if (!acog && !tenn) return null;
  return { plt, ast, alt, ldh, acog, tenn };
}
const pregnancyHellp = {
  id: "pregnancy_hellp_severe_features",
  match: (e) => hellpCriteria(e) != null,
  build: (e) => {
    const c = hellpCriteria(e);
    const nums = [
      `${faName("PLT")} ${c.plt.value}`,
      ...[c.ast, c.alt, c.ldh].filter((x) => x?.value != null).map((x) => `${faName(x.test)} ${x.value}`),
    ].join("، ");
    const gaLine = e.gestWeeks != null
      ? ""
      : " سنِ بارداری را نمی‌دانیم؛ این ترکیب به‌ویژه از هفتهٔ ۲۰ بارداری به بعد اهمیت دارد، ولی در هر سنِ بارداری بررسیِ فوری لازم است.";
    return {
      pattern: "pregnancy_hellp_severe_features",
      urgency: "emergency",
      blocks_others: true,
      headline: "در بارداری، پلاکتِ پایین همراه با آنزیم‌های کبدیِ بالا بررسیِ فوری می‌خواهد",
      must_say:
        `روی برگهٔ شما ${nums} است. در بارداری، پایین بودنِ پلاکت (زیرِ ۱۰۰ هزار) همراه با بالا رفتنِ آنزیم‌های کبد ` +
        "می‌تواند نشانهٔ پره‌اکلامپسیِ شدید یا سندرمِ HELLP باشد؛ این یک تشخیص نیست، ولی پزشکِ زنان باید همین حالا " +
        "فشارِ خون، ادرار و حالِ شما و جنین را بررسی کند." + gaLine,
      action: "همین حالا به اورژانسِ زنان و زایمان مراجعه کنید و این برگه را همراه ببرید.",
      warnings: ["اگر سردردِ شدید، تاری دید، دردِ بالای شکم یا زیرِ دنده‌های راست، یا تورمِ ناگهانی دارید، یک لحظه هم صبر نکنید."],
      suggest: [],
      sources: ["ACOG_PREECLAMPSIA"],
    };
  },
};

// ── ۳) M11 (P106): عددی که برای یک جنس طبیعی و برای دیگری غیرطبیعی است، وقتی جنسیت روی برگه نیست ──
//   همان شکلِ hgb_sex_unknown (patterns_hematology.js)، برای بقیهٔ آزمایش‌ها؛ یک یافته برای همه. routine — عدد زیرِ هیچ ردیفی بحرانی نیست
//   (عددِ بیرون از هر دو بازه همان‌طور سنجیده می‌شود و قاعدهٔ خودش را دارد).
const SEX_FA = { F: "زن", M: "مرد" };
const sexUnknownValue = {
  id: "sex_unknown_value",
  match: (e) => Object.values(e.ungraded ?? {}).some((u) => u?.reason === "sex_unknown_range"),
  build: (e) => {
    const rows = Object.entries(e.ungraded).filter(([, u]) => u?.reason === "sex_unknown_range");
    const lines = rows.map(([k, u]) => {
      const other = u.normalFor === "F" ? "M" : "F";
      return `${faName(k)} ${u.value} (زن ${u.female}، مرد ${u.male}): برای ${SEX_FA[u.normalFor]} طبیعی ولی برای ${SEX_FA[other]} ${u.side === "low" ? "پایین" : "بالا"} است`;
    });
    return {
      pattern: "sex_unknown_value",
      urgency: "routine",
      headline: "جنسیت روی برگه نیست و تفسیرِ چند آزمایش به آن بستگی دارد",
      must_say:
        "جنسیت روی این برگه مشخص نیست و حدِ طبیعیِ این آزمایش‌ها برای زن و مرد فرق دارد: " + lines.join("؛ ") + ". " +
        "پس از روی همین برگه نمی‌شود گفت طبیعی‌اند یا نه.",
      action: "در نوبت عادی با پزشک مطرح کنید؛ اگر جنسیت را در فرم وارد کنید، تفسیر دقیق‌تر می‌شود.",
      suggest: [],
      warnings: [],
      explains: rows.map(([k]) => k),
    };
  },
};

export const RULES_REVIEW1013 = [neonatalBilirubinHourChart, neonatalHypoglycemiaAcidosis, pregnancyHellp, sexUnknownValue];
