// ============================================================
// patterns_flow_cytometry.js — P253: الگوی بالینیِ فلوسیتومتری (ایمونوفنوتایپینگ / CD Markers)
//
// منابعِ راهنما (guidelines.js):
//   • WHO_HAEM5_2022   — WHO 5th ed. Haematolymphoid Tumours (تعریف رده‌های B/T/میلوئید و آستانه‌های بلاست ≥20% / 5–19%)
//   • ELN_AML_2022     — ELN 2022 AML recommendations (تلفیق ایمونوفنوتایپینگ با لام، CBC و ژنتیک)
//   • EUROFLOW_2012    — EuroFlow antibody panels (دسته‌بندی استاندارد CD مارکرها)
//   • BETHESDA_FLOW_2006 — 2006 Bethesda International Consensus (نیاز به گیت/نمونه، کلونالیتی کاپا/لامبدا، نسبت CD4/CD8)
//
// ⚠️ قاعدهٔ واحد (یک طبقه‌بند، بدون تعارض درونی):
//    - فوریت یکنواخت (monotonic): routine < this_week < soon
//    - هرگز از روی جدول درصدهای خام تشخیص قطعی بدخیمی یا «سالم بودن» صادر نمی‌شود.
//    - هرگز blocks_others نمی‌شود تا فوریتِ آزمایش‌های هم‌زمان (مثلاً CBC بحرانی) سرکوب نشود.
// ============================================================

import { analyzeFlowPanel } from "./flow_cytometry.js";

const FLOW_SOURCES = ["WHO_HAEM5_2022", "ELN_AML_2022", "EUROFLOW_2012", "BETHESDA_FLOW_2006"];

const fmtVal = (m) => {
  const p = m.parsed;
  if (!p || p.state === "unreadable") return "ناخوانا";
  if (p.state === "num") return p.raw;
  if (p.state === "neg") return "منفی";
  if (p.state === "pos") return "مثبت";
  if (p.state === "bright") return "مثبتِ پررنگ (Bright)";
  if (p.state === "dim") return "مثبتِ کم‌رنگ (Dim)";
  if (p.state === "partial") return "مثبتِ جزئی (Partial)";
  if (p.state === "equiv") return "مرزی";
  return p.raw || "ثبت‌شده";
};

const listMarkers = (arr) => arr
  .filter((m) => m.parsed?.state !== "unreadable")
  .map((m) => `${m.label} (${fmtVal(m)})`)
  .join("، ");

export const RULES_FLOW = [
  {
    id: "flow_cytometry_panel",
    match: (e) => (e.flow?.markers?.length ?? 0) > 0,
    build: (e) => {
      const a = analyzeFlowPanel(e.flow);
      const sections = [];

      // ۱) نشانگرهای سلول‌های نابالغ / بلاست
      if (a.byGroup.immature.length) {
        const readable = a.byGroup.immature.filter((m) => m.parsed?.state !== "unreadable");
        if (readable.length) {
          let line = `نشانگرهای سلول‌های نابالغ و پیش‌ساز: ${listMarkers(readable)}.`;
          if (a.blastHigh.length) {
            line += " درصد بالای نشانگر سلول‌های نابالغ (بلاست، ۲۰٪ یا بیشتر طبق معیار WHO/ELN) در این پنل دیده می‌شود و نیاز به بررسی سریع توسط فوق‌تخصص خون و تطبیق با نوع گیت و لام خون/مغز استخوان دارد.";
          } else if (a.blastIncreased.length) {
            line += " بیانِ مثبت یا افزایشی در نشانگرهای سلول‌های نابالغ (محدودهٔ ۵ تا ۱۹٪ یا گزارش مثبت) دیده می‌شود که باید توسط فوق‌تخصص خون با توجه به نوع نمونه و گیت بررسی شود.";
          } else if (a.blastNeg.length) {
            line += " نشانگرهای اصلی سلول‌های نابالغ (بلاست) در این ردیف‌ها منفی یا زیر ۵٪ گزارش شده‌اند؛ البته قضاوت نهایی همچنان به نوع گیت و بررسی لام بستگی دارد.";
          }
          sections.push(line);
        }
      }

      // ۲) ردهٔ لنفوسیت‌های B و کلونالیتی زنجیرهٔ سبک
      if (a.byGroup.b_cell.length || a.byGroup.light_chain.length) {
        const bList = listMarkers(a.byGroup.b_cell);
        const lcList = listMarkers(a.byGroup.light_chain);
        const bits = [];
        if (bList) bits.push(`نشانگرهای ردهٔ لنفوسیت‌های B: ${bList}`);
        if (lcList) bits.push(`زنجیره‌های سبک (کلونالیتی): ${lcList}`);
        let line = `${bits.join("؛ ")}.`;
        if (a.klRestricted) {
          line += a.klRatio != null
            ? ` نسبت کاپا به لامبدا (${a.klRatio}) نامتعادل است (خارج از محدودهٔ معمول حدود ۰٫۳ تا ۳) که می‌تواند مطرح‌کنندهٔ یک جمعیت هم‌نژاد (تک‌کلونی) لنفوسیت B باشد و بررسی تخصصی خون‌شناسی لازم دارد.`
            : " یک‌طرفه بودنِ زنجیرهٔ سبک کاپا یا لامبدا می‌تواند مطرح‌کنندهٔ جمعیت تک‌کلونی لنفوسیت B باشد و بررسی فوق‌تخصص خون لازم دارد.";
        } else if (a.klRatio != null) {
          line += ` نسبت تقریبی کاپا به لامبدا حدود ${a.klRatio} است (بدون نشانهٔ یک‌طرفگیِ شدید در همین اعداد).`;
        }
        if (a.cllLikeCoexpr) {
          line += " هم‌زمانی بیان CD19 همراه با CD5 و CD23 در پنل ثبت شده که بررسی دقیق آن برای افتراق اختلالات لنفوپرولیفراتیو B با فوق‌تخصص خون است.";
        } else if (a.bExpanded) {
          line += " سهم لنفوسیت‌های B در این جدول بالاست و ارزیابی آن در کنار نوع گیت و کلونالیتی با فوق‌تخصص خون است.";
        }
        sections.push(line);
      }

      // ۳) ردهٔ لنفوسیت‌های T و سلول‌های NK
      if (a.byGroup.t_nk.length) {
        const tList = listMarkers(a.byGroup.t_nk);
        if (tList) {
          let line = `نشانگرهای ردهٔ لنفوسیت‌های T و NK: ${tList}.`;
          if (a.cd4cd8Ratio != null) {
            line += a.cd4cd8Severe
              ? ` نسبت تقریبی CD4 به CD8 حدود ${a.cd4cd8Ratio} است که انحراف قابل‌توجهی از نسبت معمول (حدود ۱ تا ۳) دارد و باید در کنار زمینهٔ بالینی و شمارش مطلق لنفوسیت‌ها بررسی شود.`
              : ` نسبت تقریبی CD4 به CD8 حدود ${a.cd4cd8Ratio} است.`;
          }
          sections.push(line);
        }
      }

      // ۴) ردهٔ میلوئیدی و مونوسیتی
      if (a.byGroup.myeloid.length) {
        const mList = listMarkers(a.byGroup.myeloid);
        if (mList) sections.push(`نشانگرهای ردهٔ میلوئیدی و مونوسیتی: ${mList}.`);
      }

      // ۵) ردهٔ پلاسماسل‌ها
      if (a.byGroup.plasma.length) {
        const pList = listMarkers(a.byGroup.plasma);
        if (pList) {
          let line = `نشانگرهای پلاسماسل: ${pList}.`;
          if (a.plasmaExpanded) {
            line += " افزایش نشانگر پلاسماسل (CD138) دیده می‌شود و نیاز به بررسی فوق‌تخصص خون همراه با الکتروفورز پروتئین و زنجیره‌های سبک آزاد دارد.";
          }
          sections.push(line);
        }
      }

      // ۶) سایر CD مارکرهای خوانده‌شده
      if (a.byGroup.other.length) {
        const oList = listMarkers(a.byGroup.other);
        if (oList) sections.push(`سایر نشانگرهای سطحی (CD): ${oList}.`);
      }

      // ۷) جمعیت‌های گیت‌گذاری‌شده در فلوسیتومتری (به‌جای اشتباه گرفتن با CBC)
      if (a.populations.length) {
        const popList = a.populations
          .filter((p) => p.parsed?.state !== "unreadable")
          .map((p) => `${p.label} ${fmtVal(p)}`)
          .join("، ");
        if (popList) {
          sections.push(
            `سهم جمعیت‌های سلولی در دستگاه فلوسیتومتری: ${popList} (این درصدها مربوط به جمعیتِ گیت‌گذاری‌شده در فلوسیتومتری هستند، نه شمارش افتراقی CBC معمولی).`,
          );
        }
      }

      // ۸) مارکرهای ناخوانا در همین پنل (مثلاً CD64 بدون مقدار)
      if (a.unreadable.length) {
        sections.push(`مقدار ${a.unreadable.map((m) => m.label).join("، ")} روی برگه خوانا نبود و باید روی نسخهٔ اصلی برگه دیده شود.`);
      }

      // ۹) قید ایمنی Bethesda 2006 / WHO 5th / ELN 2022
      sections.push(
        "تفسیر قطعی فلوسیتومتری فقط از روی جدول درصدها ممکن نیست؛ طبق راهنماهای بین‌المللی (WHO و Bethesda)، این اعداد باید همراه با نمودارهای دستگاه (dot-plot)، نوع نمونه (خون محیطی یا مغز استخوان)، نوع گیت‌گذاری، آزمایش CBC و لام خون یا مغز استخوان توسط فوق‌تخصص خون (هماتولوژیست) ارزیابی شوند.",
      );

      let headline;
      let action;
      if (a.urgency === "soon") {
        headline = "در فلوسیتومتری درصد بالای نشانگر سلول‌های نابالغ (بلاست) ثبت شده است";
        action = "ظرفِ ۲۴ تا ۴۸ ساعت آینده این گزارش فلوسیتومتری را همراه با CBC و لام خون/مغز استخوان به فوق‌تخصص خون (هماتولوژیست) نشان دهید.";
      } else if (a.urgency === "this_week") {
        headline = "در فلوسیتومتری یافته‌هایی دیده شده که نیاز به بررسی تخصصی خون‌شناسی دارد";
        action = "این هفته این گزارش فلوسیتومتری را همراه با CBC و لام خون/مغز استخوان به پزشکِ درخواست‌کننده یا فوق‌تخصص خون (هماتولوژیست) نشان دهید.";
      } else {
        headline = "گزارش فلوسیتومتری (ایمونوفنوتایپینگ) خوانده شد — تفسیر نهایی با فوق‌تخصص خون است";
        action = "این گزارش فلوسیتومتری را همراه با CBC و لام خون/مغز استخوان در نوبتِ مراجعه به پزشکِ درخواست‌کننده یا فوق‌تخصص خون نشان دهید.";
      }

      return {
        pattern: "flow_cytometry_panel",
        urgency: a.urgency,
        blocks_others: false,
        headline,
        must_say: sections.join(" "),
        action,
        suggest: ["CBC کامل همراه با لام خون محیطی (PBS)", "بررسی توسط فوق‌تخصص خون (هماتولوژیست)"],
        warnings: a.urgency === "soon"
          ? ["اگر تبِ پایدار، خونریزی یا کبودی غیرعادی، تنگی نفس یا ضعفِ شدید دارید، منتظر نوبت نمانید و همان روز به اورژانس مراجعه کنید."]
          : [],
        sources: FLOW_SOURCES,
      };
    },
  },
];
