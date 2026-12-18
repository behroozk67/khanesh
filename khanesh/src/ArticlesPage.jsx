import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Nav, Footer } from "./Landing.jsx";
import { useSeoHead } from "./useSeoHead.js";
import { SEO_BRAND_FA, SEO_ORIGIN } from "./seoMeta.js";
import { bidi } from "./bidi.jsx";
import {
  ARTICLE_DEPARTMENTS,
  CONTENT_TYPES,
  deptById,
  formatFaDate,
  toFaCount,
} from "./articleDepartments.js";
import { DeptIcon, ArticleCard } from "./articleUi.jsx";
import "./site.css";
import "./articles.css";

const LATEST_LIMIT = 6;
const PAGE_SIZE = 9;

export default function ArticlesPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const deptFilter = searchParams.get("dept") || "all";
  const typeFilter = searchParams.get("type") || "all";
  const sortOrder = searchParams.get("sort") === "oldest" ? "oldest" : "newest";
  const qParam = searchParams.get("q") || "";
  const showAll = searchParams.get("all") === "1";

  const [queryInput, setQueryInput] = useState(qParam);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const [allArticles, setAllArticles] = useState([]);
  const [departments, setDepartments] = useState(
    ARTICLE_DEPARTMENTS.map((d) => ({ ...d, count: 0 }))
  );
  const [filteredArticles, setFilteredArticles] = useState([]);
  const [filteredTotal, setFilteredTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const hasActiveFilter = Boolean(
    qParam.trim() ||
    deptFilter !== "all" ||
    typeFilter !== "all" ||
    sortOrder !== "newest" ||
    showAll
  );

  useSeoHead({
    title: `تازه‌های دنیای آزمایشگاه — ${SEO_BRAND_FA}`,
    description:
      "تازه‌های تشخیص، پژوهش‌های علمی، تغییرات گایدلاین‌های بالینی و فناوری‌های آزمایشگاهی در آزمایار اپ.",
    canonical: "/articles",
    robots: hasActiveFilter ? "noindex,follow" : "index,follow",
    ogType: "website",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "تازه‌های دنیای آزمایشگاه",
      url: `${SEO_ORIGIN}/articles`,
      inLanguage: "fa-IR",
      isPartOf: { "@type": "WebSite", name: SEO_BRAND_FA, url: SEO_ORIGIN },
    },
  });

  useEffect(() => {
    setQueryInput(qParam);
  }, [qParam]);

  useEffect(() => {
    let alive = true;
    fetch("/api/articles?limit=60")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("خطا"))))
      .then((d) => {
        if (!alive) return;
        setAllArticles(Array.isArray(d.articles) ? d.articles : []);
        if (Array.isArray(d.departments) && d.departments.length) {
          setDepartments(d.departments);
        }
      })
      .catch(() => {
        if (alive) setError("دریافت مطالب با خطا روبه‌رو شد. لطفاً لحظاتی بعد دوباره تلاش کنید.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!hasActiveFilter) {
      setFilteredArticles([]);
      setFilteredTotal(0);
      return undefined;
    }
    let alive = true;
    setLoading(true);
    setError("");
    const qs = new URLSearchParams();
    qs.set("limit", "100");
    if (deptFilter !== "all") qs.set("department", deptFilter);
    if (typeFilter !== "all") qs.set("contentType", typeFilter);
    if (sortOrder !== "newest") qs.set("sort", sortOrder);
    if (qParam.trim()) qs.set("q", qParam.trim());

    fetch(`/api/articles?${qs.toString()}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("خطا"))))
      .then((d) => {
        if (!alive) return;
        setFilteredArticles(Array.isArray(d.articles) ? d.articles : []);
        setFilteredTotal(Number(d.total || 0));
      })
      .catch(() => {
        if (alive) setError("دریافت نتایج جست‌وجو با خطا روبه‌رو شد.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => { alive = false; };
  }, [hasActiveFilter, deptFilter, typeFilter, sortOrder, qParam]);

  function updateParam(key, val) {
    const next = new URLSearchParams(searchParams);
    if (!val || val === "all" || (key === "sort" && val === "newest")) next.delete(key);
    else next.set(key, val);
    setVisibleCount(PAGE_SIZE);
    setSearchParams(next, { replace: true });
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    updateParam("q", queryInput.trim());
  }

  function clearAllFilters() {
    setQueryInput("");
    setVisibleCount(PAGE_SIZE);
    setSearchParams(new URLSearchParams(), { replace: true });
  }

  // تفکیک بدون تکرار غیرضروری بین بخش‌های صفحه (بخش ۳)
  const { featuredArticle, latestArticles, guidelineArticles, techArticles } = useMemo(() => {
    if (!allArticles.length) {
      return { featuredArticle: null, latestArticles: [], guidelineArticles: [], techArticles: [] };
    }
    const lead = allArticles.find((a) => a.featured) || allArticles[0];
    const shownIds = new Set([lead.id]);

    const latest = allArticles.filter((a) => !shownIds.has(a.id)).slice(0, LATEST_LIMIT);
    latest.forEach((a) => shownIds.add(a.id));

    // دستورالعمل‌ها: اولویت با مواردی که بالا تکرار نشده‌اند
    const allGuidelines = allArticles.filter((a) => a.content_type === "guideline-update");
    const freshGuidelines = allGuidelines.filter((a) => !shownIds.has(a.id));
    const guidelines = (freshGuidelines.length ? freshGuidelines : allGuidelines).slice(0, 3);
    guidelines.forEach((a) => shownIds.add(a.id));

    // فناوری و تجهیزات: اولویت با مواردی که بالا تکرار نشده‌اند
    const allTech = allArticles.filter(
      (a) => a.department === "technology" || a.content_type === "equipment-review"
    );
    const freshTech = allTech.filter((a) => !shownIds.has(a.id));
    const tech = (freshTech.length ? freshTech : allTech).slice(0, 3);

    return {
      featuredArticle: lead,
      latestArticles: latest,
      guidelineArticles: guidelines,
      techArticles: tech,
    };
  }, [allArticles]);

  return (
    <div className="site art-hub" dir="rtl">
      <Nav />

      {/* ── ۱. عنوان صفحه و معرفی بسیار کوتاه ─────────────────── */}
      <header className="art-hero">
        <div className="art-hero-in">
          <h1>تازه‌های دنیای آزمایشگاه</h1>
          <p className="art-hero-lead">
            تازه‌های تشخیص، پژوهش‌های علمی، تغییرات گایدلاین‌های بالینی و فناوری‌های آزمایشگاهی.
          </p>
        </div>
      </header>

      {/* ── ۲. جست‌وجوی مقالات و فیلتر مختصر ──────────────────── */}
      <section className="art-search-bar" aria-label="جست‌وجو در مقالات">
        <form className="art-search-panel" onSubmit={handleSearchSubmit}>
          <div className="art-search-row">
            <div className="art-search-input-wrap">
              <input
                type="search"
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="جست‌وجو در عنوان، نام آزمایش یا موضوع (مثلاً HbA1c، فریتین، تیروئید)…"
                aria-label="جست‌وجوی مقالات"
              />
            </div>
            <button type="submit" className="btn btn--primary btn--pill">
              جست‌وجو
            </button>
          </div>

          <div className="art-filters-row art-filters-row--compact">
            <select
              className="art-filter-select"
              aria-label="دسته تخصصی"
              value={deptFilter}
              onChange={(e) => updateParam("dept", e.target.value)}
            >
              <option value="all">همهٔ دسته‌های آزمایشگاه</option>
              {ARTICLE_DEPARTMENTS.map((d) => (
                <option key={d.id} value={d.id}>{d.shortTitle}</option>
              ))}
            </select>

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

          {hasActiveFilter && (
            <div className="art-active-filters">
              <span>{toFaCount(filteredTotal)} مقاله یافت شد</span>
              <button type="button" className="art-clear-btn" onClick={clearAllFilters}>
                پاک کردن فیلترها
              </button>
            </div>
          )}
        </form>
      </section>

      {hasActiveFilter ? (
        <section className="art-sec" aria-labelledby="filtered-heading">
          <div className="art-sec-head">
            <h2 id="filtered-heading">{showAll ? "همهٔ مقالات" : "نتایج جست‌وجو"}</h2>
          </div>

          {loading && <div className="art-empty" role="status">در حال جست‌وجو…</div>}
          {!loading && error && <div className="art-empty" role="alert"><p>{error}</p></div>}
          {!loading && !error && filteredArticles.length === 0 && (
            <div className="art-empty">
              <h3>مقاله‌ای پیدا نشد</h3>
              <p>عبارت جست‌وجو را تغییر دهید یا فیلترها را پاک کنید.</p>
              <button type="button" className="btn btn--secondary btn--pill" onClick={clearAllFilters}>
                نمایش همهٔ مطالب
              </button>
            </div>
          )}
          {!loading && !error && filteredArticles.length > 0 && (
            <>
              <div className="art-grid">
                {filteredArticles.slice(0, visibleCount).map((a) => (
                  <ArticleCard key={a.id} article={a} />
                ))}
              </div>
              {filteredArticles.length > visibleCount && (
                <div className="art-pager">
                  <button
                    type="button"
                    className="btn btn--secondary btn--pill"
                    onClick={() => setVisibleCount((n) => n + PAGE_SIZE)}
                  >
                    مشاهدهٔ مقالات بیشتر
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      ) : (
        <>
          {loading && (
            <section className="art-sec">
              <div className="art-empty" role="status">در حال بارگذاری…</div>
            </section>
          )}

          {!loading && error && (
            <section className="art-sec">
              <div className="art-empty" role="alert"><p>{error}</p></div>
            </section>
          )}

          {/* ── ۳. مقالهٔ ویژه ──────────────────────────────────── */}
          {!loading && !error && featuredArticle && (
            <section className="art-sec" aria-labelledby="featured-heading">
              <div className="art-sec-head">
                <h2 id="featured-heading">مقالهٔ ویژه</h2>
              </div>

              <Link
                to={`/articles/${encodeURIComponent(featuredArticle.slug)}`}
                className="art-feature-card"
              >
                {(featuredArticle.cover_image || featuredArticle.cover_thumb) && (
                  <div className="art-feature-cover">
                    <img
                      src={featuredArticle.cover_image || featuredArticle.cover_thumb}
                      alt={featuredArticle.cover_alt || featuredArticle.title}
                      width="720"
                      height="405"
                      decoding="async"
                    />
                  </div>
                )}
                <div className="art-feature-body">
                  <span className="art-card-dept">
                    {deptById(featuredArticle.department)?.shortTitle || featuredArticle.department}
                  </span>
                  <h3>{bidi(featuredArticle.title)}</h3>
                  <p>{bidi(featuredArticle.summary)}</p>
                  <span className="art-card-meta">
                    {formatFaDate(featuredArticle.published_at)} · {toFaCount(featuredArticle.read_minutes)} دقیقه مطالعه
                  </span>
                </div>
              </Link>
            </section>
          )}

          {/* ── ۴. جدیدترین مقالات ──────────────────────────────── */}
          {!loading && !error && (allArticles.length === 0 || latestArticles.length > 0) && (
            <section className="art-sec" aria-labelledby="latest-heading">
              <div className="art-sec-head">
                <h2 id="latest-heading">جدیدترین مقالات</h2>
                {allArticles.length > LATEST_LIMIT + 1 && (
                  <button
                    type="button"
                    className="art-link-btn"
                    onClick={() => updateParam("all", "1")}
                  >
                    مشاهدهٔ همه ←
                  </button>
                )}
              </div>

              {allArticles.length === 0 ? (
                <div className="art-empty">
                  <h3>به‌زودی تازه‌ترین مقالات علمی منتشر می‌شوند</h3>
                  <p>مقالات جدید در ۹ دستهٔ تخصصی آزمایشگاه و حوزهٔ فناوری‌های تشخیصی در این صفحه قرار می‌گیرند.</p>
                </div>
              ) : (
                <div className="art-grid">
                  {latestArticles.map((a) => (
                    <ArticleCard key={a.id} article={a} />
                  ))}
                </div>
              )}
            </section>
          )}

          {/* ── ۵. ۹ دستهٔ تخصصی آزمایشگاه ─────────────────────── */}
          <section className="art-sec" aria-labelledby="depts-heading">
            <div className="art-sec-head">
              <h2 id="depts-heading">دسته‌های تخصصی آزمایشگاه</h2>
            </div>

            <div className="art-dept-grid">
              {departments.map((d) => (
                <Link
                  key={d.id}
                  to={`/articles/category/${d.id}`}
                  className="art-dept-card"
                >
                  <div className="art-dept-top">
                    <span className="art-dept-icon">
                      <DeptIcon id={d.id} size={18} />
                    </span>
                    {d.count > 0 && (
                      <span className="art-dept-count">{toFaCount(d.count)}</span>
                    )}
                  </div>
                  <h3>{d.title}</h3>
                  <p>{bidi(d.description)}</p>
                </Link>
              ))}
            </div>
          </section>

          {/* ── ۶. تازه‌های دستورالعمل‌های بالینی ────────────────── */}
          {guidelineArticles.length > 0 && (
            <section className="art-sec" aria-labelledby="guidelines-heading">
              <div className="art-sec-head">
                <h2 id="guidelines-heading">تازه‌های دستورالعمل‌های بالینی</h2>
                <button
                  type="button"
                  className="art-link-btn"
                  onClick={() => updateParam("type", "guideline-update")}
                >
                  مشاهدهٔ همه ←
                </button>
              </div>

              <div className="art-grid">
                {guidelineArticles.map((a) => (
                  <ArticleCard key={a.id} article={a} showSummary={false} />
                ))}
              </div>
            </section>
          )}

          {/* ── ۷. فناوری و تجهیزات آزمایشگاهی ──────────────────── */}
          {techArticles.length > 0 && (
            <section className="art-sec" aria-labelledby="tech-heading">
              <div className="art-sec-head">
                <h2 id="tech-heading">فناوری و تجهیزات آزمایشگاهی</h2>
                <Link to="/articles/category/technology" className="art-link-btn">
                  مشاهدهٔ همه ←
                </Link>
              </div>

              <div className="art-grid">
                {techArticles.map((a) => (
                  <ArticleCard key={a.id} article={a} showSummary={false} />
                ))}
              </div>
            </section>
          )}

          {/* لینک آرام سیاست تحریریه در انتهای صفحه */}
          <div className="art-sec art-policy-foot">
            <Link to="/articles/editorial-policy" className="art-policy-link">
              سیاست تحریریه و اصول اعتبار علمی در {SEO_BRAND_FA} ←
            </Link>
          </div>
        </>
      )}

      <Footer />
    </div>
  );
}
