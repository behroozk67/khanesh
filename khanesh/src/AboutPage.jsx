import { Nav, Footer } from "./Landing";
import { useSeoHead } from "./useSeoHead.js";
import { Link } from "react-router-dom";
import { REVIEWER, REVIEW_SCOPE_FA } from "./reviewer.js";
import "./site.css";

/**
 * صفحهٔ «درباره ما» (P230).
 * ⚠️ بازبینیِ پزشک فقط قواعدِ تفسیرِ موتور را در بر می‌گیرد، نه متن‌های راهنمای آزمایش‌ها
 *    (تصمیمِ صاحبِ پروژه، ۲۰۲۶-۱۲-۰۵). هر جمله‌ای که دامنهٔ بازبینی را بزرگ‌تر نشان دهد، نادرست است.
 */
export default function AboutPage() {
  useSeoHead({
    title: "درباره آزمایار اپ: تیم، بازبینی پزشکی و روش کار",
    description:
      "آزمایار اپ برگهٔ آزمایش را با قواعدِ بالینیِ ثبت‌شده و منبع‌دار به زبانِ ساده توضیح می‌دهد. قواعدِ تفسیرِ آن را پزشکِ دارای پروانهٔ نظام پزشکی بازبینی کرده است.",
    canonical: "/about",
    ogType: "website",
    jsonLd: ABOUT_JSONLD,
  });

  return (
    <div className="site" dir="rtl">
      <Nav />
      <div className="site-wrap site-sec" style={{ maxWidth: "800px", margin: "0 auto", padding: "2rem 1rem" }}>
        <h1 className="site-h2" style={{ marginBottom: "2rem" }}>درباره آزمایار اپ</h1>

        <p className="site-lede" style={{ marginBottom: "2rem" }}>
          آزمایار اپ برای کسی ساخته شده است که برگهٔ آزمایش در دست دارد و می‌خواهد پیش از دیدنِ پزشک بداند
          عددهای آن چه می‌گویند. سامانه برگه را می‌خواند، هر عدد را با محدودهٔ مرجعِ مناسبِ سن و جنس می‌سنجد
          و نتیجه را به زبانِ ساده و همراه با سطحِ فوریت توضیح می‌دهد.
        </p>

        <h2 className="site-h3" style={{ marginTop: "2rem", marginBottom: "1rem" }}>بازبینی پزشکی</h2>
        <div style={{ border: "1px solid var(--line-soft, #e2e8f0)", borderRadius: "0.75rem", padding: "1.25rem", marginBottom: "1.25rem" }}>
          <p style={{ margin: 0, fontWeight: 700 }}>{REVIEWER.name}</p>
          <p style={{ margin: "0.35rem 0 0" }}>شمارهٔ نظام پزشکی: {REVIEWER.councilNo}</p>
          <p style={{ margin: "0.35rem 0 0" }}>آخرین بازبینی: {REVIEWER.reviewedFa}</p>
        </div>
        <p style={{ marginBottom: "1rem" }}>{REVIEW_SCOPE_FA}</p>
        <p style={{ marginBottom: "1rem" }}>
          شمارهٔ نظام پزشکی را می‌توانید در سامانهٔ استعلامِ سازمانِ نظام پزشکیِ جمهوری اسلامی ایران بررسی کنید.
        </p>

        <h2 className="site-h3" style={{ marginTop: "2rem", marginBottom: "1rem" }}>تفسیر چگونه ساخته می‌شود</h2>
        <p style={{ marginBottom: "1rem" }}>
          تصمیمِ بالینی، یعنی اینکه کدام عدد غیرطبیعی است و چه اندازه فوریت دارد، با قواعدِ ثابت و ثبت‌شده گرفته
          می‌شود، نه با مدلِ زبانی. هر قاعده پیش از ورود به موتور همراه با منبعِ خود ثبت می‌شود و مدلِ زبانی تنها
          همان یافته‌ها را به فارسیِ روان بازنویسی می‌کند. جزئیاتِ این روش در صفحهٔ{" "}
          <Link to="/methodology">روش‌شناسی</Link> آمده است.
        </p>

        <h2 className="site-h3" style={{ marginTop: "2rem", marginBottom: "1rem" }}>منابع</h2>
        <p style={{ marginBottom: "1rem" }}>
          محدوده‌های مرجع و آستانه‌ها از مراجعِ آزمایشگاهیِ شناخته‌شده و راهنماهای بالینیِ منتشرشده گرفته
          می‌شوند. متن‌های آموزشیِ <Link to="/tests">راهنمای آزمایش‌ها</Link> بیشتر بر پایهٔ MedlinePlus،
          پایگاهِ اطلاعاتِ سلامتِ کتابخانهٔ ملیِ پزشکیِ آمریکا، نوشته شده‌اند و منبعِ هر صفحه در پایانِ همان صفحه
          آمده است.
        </p>

        <h2 className="site-h3" style={{ marginTop: "2rem", marginBottom: "1rem" }}>آنچه آزمایار اپ نیست</h2>
        <ul style={{ paddingRight: "1.5rem", marginBottom: "1.5rem" }}>
          <li style={{ marginBottom: "0.5rem" }}>جایگزینِ معاینه و نظرِ پزشکِ معالج نیست و تشخیصِ قطعی نمی‌دهد.</li>
          <li style={{ marginBottom: "0.5rem" }}>دارو تجویز نمی‌کند و دربارهٔ قطع یا تغییرِ دارو تصمیم نمی‌گیرد.</li>
          <li style={{ marginBottom: "0.5rem" }}>در وضعیتِ اورژانسی، مانندِ دردِ قفسهٔ سینه یا تنگیِ نفس، با ۱۱۵ تماس بگیرید.</li>
        </ul>

        <h2 className="site-h3" style={{ marginTop: "2rem", marginBottom: "1rem" }}>حریم خصوصی و تماس</h2>
        <p style={{ marginBottom: "1rem" }}>
          شیوهٔ نگهداری و حذفِ داده‌ها در صفحهٔ <Link to="/privacy">حریم خصوصی</Link> شرح داده شده است.
          برای پرسش، پیشنهاد یا گزارشِ اشکال از صفحهٔ <Link to="/contact">تماس با ما</Link> استفاده کنید.
        </p>

        <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", marginTop: "2.5rem" }}>
          <Link className="btn btn--primary btn--pill" to="/app">تفسیر برگهٔ آزمایش من</Link>
          <Link className="btn btn--secondary btn--pill" to="/methodology">روش‌شناسی</Link>
        </div>
      </div>
      <Footer />
    </div>
  );
}

const ABOUT_JSONLD = {
  "@context": "https://schema.org",
  "@type": "AboutPage",
  name: "درباره آزمایار اپ",
  url: "https://azmayarapp.ir/about",
  inLanguage: "fa-IR",
  mainEntity: {
    "@type": "Organization",
    name: "آزمایار اپ",
    alternateName: "AzmayarApp",
    url: "https://azmayarapp.ir/",
    email: "azmayarapp@gmail.com",
    sameAs: ["https://instagram.com/azmayarapp", "https://x.com/Azmayarapp"],
  },
};
