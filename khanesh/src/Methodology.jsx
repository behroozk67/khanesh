import { Nav, Footer } from "./Landing";
import { useSeoHead } from "./useSeoHead.js";
import { Link } from "react-router-dom";
// متنِ بازبینی عمداً لفظی است: mobile/scripts/sync-content.mjs عبارتِ JSX را در متن نمی‌پذیرد. منبع: reviewer.js.
import { REVIEWER, REVIEWER_JSONLD } from "./reviewer.js";
import "./site.css";

/**
 * صفحهٔ روش‌شناسی: توضیح می‌دهد عددِ خروجی از کجا می‌آید و چه چیزی عمداً گفته نمی‌شود.
 * ⚠️ محتوای این صفحه باید فقط چیزی را بگوید که در کد و سند قواعد بالینی واقعاً هست
 *    (MEDICAL_RULES.md منبع واحد). عددِ تست‌ها از آخرین اجرای واقعی `npm test` گرفته شده.
 */
export default function Methodology() {
  useSeoHead({
    title: "روش‌شناسی تفسیر آزمایش: از قاعده تا جملهٔ ساده",
    description:
      "آزمایار اپ چطور تفسیر می‌کند: هر قاعده پیش از کد در سند قواعد بالینی ثبت می‌شود، منبعش کنار هر یافته می‌آید، واحد ناشناخته تفسیر نمی‌شود و هیچ تشخیصی داده نمی‌شود.",
    canonical: "/methodology",
    ogType: "article",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "MedicalWebPage",
      name: "روش‌شناسی تفسیر آزمایش — آزمایار اپ",
      url: "https://azmayarapp.ir/methodology",
      inLanguage: "fa-IR",
      reviewedBy: REVIEWER_JSONLD,
      lastReviewed: REVIEWER.reviewedIso,
    },
  });

  return (
    <div className="site" dir="rtl">
      <Nav />
      <div className="site-wrap site-sec" style={{ maxWidth: "800px", margin: "0 auto", padding: "2rem 1rem" }}>
        <h1 className="site-h2" style={{ marginBottom: "2rem" }}>روش‌شناسی تفسیر آزمایش در آزمایار اپ</h1>

        <p className="site-lede" style={{ marginBottom: "2rem" }}>
          این صفحه توضیح می‌دهد یک عدد از برگهٔ آزمایش شما چه مسیری را طی می‌کند تا به یک جملهٔ
          فارسی برسد — و چه جاهایی آزمایار اپ عمداً <b>ساکت می‌ماند</b>.
        </p>

        <h2 className="site-h3" style={{ marginTop: "2rem", marginBottom: "1rem" }}>۱. هر قاعده پیش از کد ثبت می‌شود</h2>
        <p style={{ marginBottom: "1rem" }}>
          در آزمایار اپ هیچ آستانه یا الگویی «حین کدنویسی» اختراع نمی‌شود. هر قاعدهٔ تفسیری ابتدا در یک
          سند بالینیِ نسخه‌بندی‌شده با بازهٔ مرجع، آستانهٔ بحرانی، توصیهٔ پیگیری، سطح اطمینان،
          <b> منبع </b>و تاریخ بازبینی ثبت می‌شود و تنها پس از آن به موتور راه می‌یابد. منبع‌های مجاز
          محدودند: راهنماهای تخصصی منتشرشده و مراجع آزمایشگاهیِ شناخته‌شده.
        </p>
        <ul style={{ paddingRight: "1.5rem", marginBottom: "1.5rem" }}>
          <li style={{ marginBottom: "0.5rem" }}>محدوده‌های مرجع بزرگسالان و اطفال، آستانه‌های کلیه، کبد، قند و چربی خون.</li>
          <li style={{ marginBottom: "0.5rem" }}>درجه‌بندی شدت یافته‌ها، کیفیت نمونه و نکته‌های پیش از آزمایش.</li>
          <li style={{ marginBottom: "0.5rem" }}>واحدهای SI و «کمترین تغییر معنادار» نتیجه.</li>
        </ul>
        <p style={{ marginBottom: "1rem" }}>
          قواعدِ تفسیرِ موتور را دکتر نرمین کریمیان، دارای شمارهٔ نظام پزشکی ۱۹۱۹۲۶، بازبینی کرده است
          (آخرین بازبینی: ۱۴ آذر ۱۴۰۵). این بازبینی محدوده‌های مرجع، آستانه‌ها، الگوهای چندآزمایشی و سطحِ
          فوریتِ هر یافته را در بر می‌گیرد؛ متن‌های آموزشیِ راهنمای آزمایش‌ها جزوِ آن نیستند و هر کدام منبعِ
          خود را دارند. <b>منبع هر یافته کنار همان یافته</b> در خروجی نمایش داده می‌شود تا خودتان ببینید جمله
          از کجا آمده است. معرفیِ بیشتر در صفحهٔ <Link to="/about">درباره ما</Link> آمده است.
        </p>

        <h2 className="site-h3" style={{ marginTop: "2rem", marginBottom: "1rem" }}>۲. عدد تا وقتی واحدش معلوم نباشد تفسیر نمی‌شود</h2>
        <p style={{ marginBottom: "1rem" }}>
          «گلوکز: ۱۰۵» بدون واحد، بین میلی‌گرم و میلی‌مول دو‌پهلوست. قاعدهٔ آزمایار اپ این است که
          واحدِ ناشناخته یا مقدارِ ناخوانا <b>حدس زده نمی‌شود</b>؛ آن ردیف به فهرستِ
          «تفسیر نشدند» می‌رود و صریح گفته می‌شود که تفسیر نشد. تبدیل واحد هم فقط وقتی انجام
          می‌شود که واحد روی برگه نوشته شده باشد.
        </p>
        <p style={{ marginBottom: "1rem" }}>
          جزئیات این قاعده در <Link to="/units-guide">راهنمای واحدها</Link> آمده و
          معنای «محدودهٔ مرجع» در <Link to="/reference-ranges">صفحهٔ مقادیر مرجع</Link> توضیح داده شده است.
        </p>

        <h2 className="site-h3" style={{ marginTop: "2rem", marginBottom: "1rem" }}>۳. خروجی: یافته + سطح فوریت، نه تشخیص</h2>
        <p style={{ marginBottom: "1rem" }}>
          هر یافتهٔ خارج از محدوده با یک سطح فوریت ثابت همراه می‌شود؛ سطح‌ها را موتور تعیین می‌کند، نه
          مدل زبانی:
        </p>
        <ul style={{ paddingRight: "1.5rem", marginBottom: "1.5rem" }}>
          <li style={{ marginBottom: "0.5rem" }}><b>فوری — همین امروز</b>: یافته‌ای که نیاز به اقدام درمانی همان روز دارد.</li>
          <li style={{ marginBottom: "0.5rem" }}><b>ظرفِ ۲۴ تا ۴۸ ساعت</b>: بررسی نزدیک، بدون اورژانس.</li>
          <li style={{ marginBottom: "0.5rem" }}><b>این هفته</b>: پیگیری برنامه‌ریزی‌شده با پزشک.</li>
          <li style={{ marginBottom: "0.5rem" }}><b>نوبت عادی</b>: کنترل در ویزیت روتین.</li>
        </ul>
        <p style={{ marginBottom: "1rem" }}>
          جملهٔ خروجی هیچ‌وقت تشخیص قطعی نمی‌دهد. آزمایار اپ نمی‌نویسد «شما فلان بیماری را دارید»؛
          در نهایت می‌گوید «بررسی با پزشک» و «این هفته» یا «فوری». تفسیر آزمایش، تصمیم بالینی است و
          تصمیم بالینی با معاینه و شرح‌حال گرفته می‌شود، نه با یک برگه.
        </p>

        <h2 className="site-h3" style={{ marginTop: "2rem", marginBottom: "1rem" }}>۴. هر تغییر در موتور از یک دروازهٔ تست رد می‌شود</h2>
        <p style={{ marginBottom: "1rem" }}>
          تغییر در قواعد تفسیری جای آزمون‌وخطا نیست. موتور با بیش از هزار تست خودکار سنجیده می‌شود
          (نمونه‌های بالینی، تبدیل‌ها، برخوردِ یافته‌های متناقض و متون کاربر‌محور). هدف این است که
          اصلاحِ یک قاعده، خروجی موردهای دیگر را بی‌صدا خراب نکند.
        </p>
        <p style={{ marginBottom: "1rem" }}>
          اگر جایی قاعده‌ای وجود نداشت، آزمایار اپ آن را از خودش نمی‌سازد؛ آن ردیف تفسیرنشده می‌ماند.
        </p>

        <h2 className="site-h3" style={{ marginTop: "2rem", marginBottom: "1rem" }}>این سامانه چه کاری نمی‌کند</h2>
        <ul style={{ paddingRight: "1.5rem", marginBottom: "1.5rem" }}>
          <li style={{ marginBottom: "0.5rem" }}>معاینه و شرح‌حال نمی‌گیرد؛ بنابراین تشخیص نمی‌دهد.</li>
          <li style={{ marginBottom: "0.5rem" }}>جای پزشک معالج را نمی‌گیرد و توصیهٔ دارویی نمی‌دهد.</li>
          <li style={{ marginBottom: "0.5rem" }}>محدودهٔ چاپیِ آزمایشگاه شما ممکن است با بازهٔ استاندارد تفاوت داشته باشد؛ هر دو کنار هم نشان داده می‌شوند.</li>
        </ul>

        <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", marginTop: "2.5rem" }}>
          <Link className="btn btn--primary btn--pill" to="/app">تفسیر برگهٔ آزمایش من</Link>
          <Link className="btn btn--secondary btn--pill" to="/tests">راهنمای آزمایش‌ها</Link>
        </div>
      </div>
      <Footer />
    </div>
  );
}
