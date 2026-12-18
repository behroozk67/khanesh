import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { Nav, Footer } from "./Landing.jsx";
import NotFoundPage from "./NotFoundPage.jsx";
import { useSeoHead } from "./useSeoHead.js";
import { SEO_BRAND_FA, SEO_ORIGIN } from "./seoMeta.js";
import { bidi } from "./bidi.jsx";
import { deptById, CONTENT_TYPES, toFaCount } from "./articleDepartments.js";
import { DeptIcon, ArticleCard } from "./articleUi.jsx";
import "./site.css";
import "./articles.css";

export default function ArticleCategoryPage() {
  const { dept } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const deptObj = deptById(dept);

  const typeFilter = searchParams.get("type") || "all";
  const sortOrder = searchParams.get("sort") === "oldest" ? "oldest" : "newest";

  const [articles, setArticles] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const hasFilters = Boolean(typeFilter !== "all" || sortOrder !== "newest");
  const canonical = deptObj ? `/articles/category/${deptObj.id}` : "/articles";

  useSeoHead({
    title: deptObj
      ? `${deptObj.title} — تازه‌های دنیای آزمایشگاه ${SEO_BRAND_FA}`
      : `تازه‌های دنیای آزمایشگاه — ${SEO_BRAND_FA}`,
    description: deptObj
      ? `${deptObj.description}. مقالات تخصصی بخش ${deptObj.title} در ${SEO_BRAND_FA}.`
      : undefined,
    canonical,
    robots: hasFilters ? "noindex,follow" : "index,follow",
    ogType: "website",
    jsonLd: deptObj
      ? {
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "CollectionPage",
              name: deptObj.title,
              url: `${SEO_ORIGIN}${canonical}`,
              inLanguage: "fa-IR",
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: SEO_BRAND_FA, item: `${SEO_ORIGIN}/` },
                { "@type": "ListItem", position: 2, name: "تازه‌های آزمایشگاه", item: `${SEO_ORIGIN}/articles` },
                { "@type": "ListItem", position: 3, name: deptObj.title, item: `${SEO_ORIGIN}${canonical}` },
              ],
            },
          ],
        }
      : undefined,
  });

  useEffect(() => {
    if (!deptObj) return undefined;
    let alive = true;
    setLoading(true);
    setError("");
    const qs = new URLSearchParams();
    qs.set("department", deptObj.id);
    qs.set("limit", "60");
    if (typeFilter !== "all") qs.set("contentType", typeFilter);
    if (sortOrder !== "newest") qs.set("sort", sortOrder);

    fetch(`/api/articles?${qs.toString()}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("خطا"))))
      .then((d) => {
        if (!alive) return;
        setArticles(Array.isArray(d.articles) ? d.articles : []);
        setTotal(Number(d.total || 0));
      })
      .catch(() => {
        if (alive) setError("دریافت مطالب این دسته با خطا روبه‌رو شد.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => { alive = false; };
  }, [deptObj, typeFilter, sortOrder]);

  if (!deptObj) return <NotFoundPage />;

  function updateParam(key, val) {
    const next = new URLSearchParams(searchParams);
    if (!val || val === "all" || (key === "sort" && val === "newest")) next.delete(key);
    else next.set(key, val);
    setSearchParams(next, { replace: true });
  }

  return (
    <div className="site art-hub" dir="rtl">
      <Nav />

      <header className="art-hero">
        <div className="art-hero-in">
          <nav className="art-crumb" aria-label="مسیر صفحه">
            <Link to="/">{SEO_BRAND_FA}</Link>
            <span>/</span>
            <Link to="/articles">تازه‌های آزمایشگاه</Link>
            <span>/</span>
            <span>{deptObj.shortTitle}</span>
          </nav>

          <div className="art-cat-head">
            <span className="art-dept-icon">
              <DeptIcon id={deptObj.id} />
            </span>
            <div>
              <h1>{deptObj.title}</h1>
              <p className="art-hero-lead">{bidi(deptObj.description)}</p>
            </div>
          </div>
        </div>
      </header>

      <section className="art-sec">
        <div className="art-sec-head">
          <h2>مقالات این بخش{total > 0 ? ` (${toFaCount(total)})` : ""}</h2>
          <div className="art-cat-controls">
            <select
              className="art-filter-select"
              aria-label="نوع محتوا"
              value={typeFilter}
              onChange={(e) => updateParam("type", e.target.value)}
            >
              <option value="all">همهٔ انواع محتوا</option>
              {CONTENT_TYPES.map((t) => (
                <option key={t.id} value={t.id}>{t.title}</option>
              ))}
            </select>
            <select
              className="art-filter-select"
              aria-label="مرتب‌سازی"
              value={sortOrder}
              onChange={(e) => updateParam("sort", e.target.value)}
            >
              <option value="newest">جدیدترین</option>
              <option value="oldest">قدیمی‌ترین</option>
            </select>
          </div>
        </div>

        {loading && <div className="art-empty" role="status">در حال بارگذاری…</div>}
        {!loading && error && <div className="art-empty" role="alert"><p>{error}</p></div>}
        {!loading && !error && articles.length === 0 && (
          <div className="art-empty">
            <h3>
              {hasFilters
                ? "مقاله‌ای با این فیلتر یافت نشد"
                : `در بخش «${deptObj.shortTitle}» به‌زودی مطالب علمی منتشر می‌شود`}
            </h3>
            <p>می‌توانید به صفحهٔ اصلی تازه‌های آزمایشگاه بازگردید و سایر بخش‌ها را ببینید.</p>
            <Link to="/articles" className="btn btn--secondary btn--pill">
              بازگشت به تازه‌های آزمایشگاه
            </Link>
          </div>
        )}

        {!loading && !error && articles.length > 0 && (
          <div className="art-grid">
            {articles.map((a) => (
              <ArticleCard key={a.id} article={a} />
            ))}
          </div>
        )}
      </section>

      <Footer />
    </div>
  );
}
