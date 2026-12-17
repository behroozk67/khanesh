import { Link } from "react-router-dom";
import { Nav, Footer } from "./Landing.jsx";
import { useSeoHead } from "./useSeoHead.js";
import "./site.css";

export default function NotFoundPage() {
  useSeoHead({
    title: "صفحه پیدا نشد (۴۰۴)",
    description: "نشانی درخواستی در آزمایار اپ یافت نشد. می‌توانید از فهرست کامل آزمایش‌ها یا صفحهٔ اصلی مسیر درست را انتخاب کنید.",
    canonical: "/",
    robots: "noindex,nofollow",
  });

  return (
    <div className="site" dir="rtl">
      <Nav />
      <main className="site-wrap site-sec" style={{ maxWidth: "680px", margin: "0 auto", padding: "4rem 1.25rem", textAlign: "center" }}>
        <p style={{ fontSize: "3rem", fontWeight: 800, color: "#0284c7", margin: "0 0 0.5rem" }}>۴۰۴</p>
        <h1 className="site-h2" style={{ marginBottom: "1rem" }}>صفحهٔ مورد نظر پیدا نشد</h1>
        <p className="site-lede" style={{ marginBottom: "2rem" }}>
          ممکن است نشانی این صفحه تغییر کرده باشد یا آزمایش مورد نظر با نام دیگری در فهرست ثبت شده باشد.
        </p>
        <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", flexWrap: "wrap" }}>
          <Link to="/tests" className="btn btn--primary btn--pill">فهرست کامل آزمایش‌ها</Link>
          <Link to="/" className="btn btn--secondary btn--pill">بازگشت به صفحهٔ اصلی</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
