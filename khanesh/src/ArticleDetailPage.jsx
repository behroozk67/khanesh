import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Nav, Footer } from "./Landing.jsx";
import NotFoundPage from "./NotFoundPage.jsx";
import { useSeoHead } from "./useSeoHead.js";
import { SEO_BRAND_FA, SEO_ORIGIN, SEO_OG_IMAGE, cleanSeoDesc } from "./seoMeta.js";
import { bidi } from "./bidi.jsx";
import { REF } from "./labRefs.js";
import { extraBySlug, testPath } from "./testCatalog.js";
import {
  deptById,
  formatFaDate,
  toFaCount,
  parseArticleBlocks,
} from "./articleDepartments.js";
import { ArticleProse, ArticleCard } from "./articleUi.jsx";
import "./site.css";
import "./articles.css";

function resolveTestLabel(key) {
  if (REF[key]?.label) return REF[key].label;
  const ex = extraBySlug(key);
  if (ex?.item?.n) return ex.item.n;
  return key.toUpperCase();
}

function publishedArticle(slug) {
  if (typeof document === "undefined") return null;
  const node = document.getElementById("published-article");
  if (!node) return null;
  try {
    const data = JSON.parse(node.textContent);
    return data?.slug === slug ? data : null;
  } catch {
    return null;
  }
}

export default function ArticleDetailPage() {
  const { slug } = useParams();
  return <ArticleView key={slug} />;
}

function ArticleView() {
  const { slug } = useParams();
  const [initial] = useState(() => publishedArticle(slug));
  const [article, setArticle] = useState(initial);
  const [unavailable, setUnavailable] = useState(false);
  const [relatedArticles, setRelatedArticles] = useState([]);
  const [loading, setLoading] = useState(!initial);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(!initial);
    setNotFound(false);
    fetch(`/api/articles/by-slug/${encodeURIComponent(slug || "")}`)
      .then(async (r) => {
        if (r.status === 404) {
          // A proxy/static HTML 404 is not the API’s confirmed missing article.
          const result = await r.json().catch(() => null);
          if (result?.error !== "مقالهٔ موردنظر یافت نشد.") throw new Error("Unexpected 404 response");
          if (alive) setNotFound(true);
          return null;
        }
        if (!r.ok) throw new Error("خطا");
        return r.json();
      })
      .then((d) => {
        if (!alive || !d) return;
        if (d.article?.slug !== slug) throw new Error("Unexpected article response");
        setArticle(d.article);
        setRelatedArticles(Array.isArray(d.relatedArticles) ? d.relatedArticles.slice(0, 3) : []);
      })
      .catch(() => {
        if (alive && !initial) setUnavailable(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => { alive = false; };
  }, [slug, initial]);

  const dept = article ? deptById(article.department) : null;
  const canonical = `/articles/${encodeURIComponent(slug)}`;

  // فهرست مطالب صرفاً برای مقالات بلند (حداقل ۳ تیتر H2/H3 — بخش ۶)
  const tocItems = useMemo(() => {
    if (!article) return [];
    const headings = parseArticleBlocks(article.body)
      .filter((b) => b.type === "h2" || b.type === "h3")
      .map((b) => ({ id: b.id, label: b.text, sub: b.type === "h3" }));
    if (headings.length < 3) return [];
    if (article.conclusion) headings.push({ id: "conclusion", label: "جمع‌بندی", sub: false });
    return headings;
  }, [article]);

  useSeoHead({
    title: article
      ? `${article.seo_title || article.title} — ${SEO_BRAND_FA}`
      : `تازه‌های دنیای آزمایشگاه — ${SEO_BRAND_FA}`,
    description: article ? cleanSeoDesc(article.meta_description || article.summary) : undefined,
    canonical,
    robots: notFound || unavailable ? "noindex,follow" : "index,follow",
    ogType: article ? "article" : "website",
    ogImage: article?.cover_image
      ? (article.cover_image.startsWith("http") ? article.cover_image : `${SEO_ORIGIN}${article.cover_image}`)
      : SEO_OG_IMAGE,
    jsonLd: article
      ? {
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Article",
              headline: article.title,
              description: cleanSeoDesc(article.meta_description || article.summary),
              inLanguage: "fa-IR",
              articleSection: dept?.title || article.department,
              datePublished: article.published_at,
              dateModified: article.updated_at || article.published_at,
              mainEntityOfPage: `${SEO_ORIGIN}${canonical}`,
              image: article.cover_image
                ? (article.cover_image.startsWith("http") ? article.cover_image : `${SEO_ORIGIN}${article.cover_image}`)
                : SEO_OG_IMAGE,
              publisher: { "@type": "Organization", name: SEO_BRAND_FA, url: SEO_ORIGIN },
              ...(article.author_name ? { author: { "@type": "Person", name: article.author_name } } : {}),
              ...(article.reviewer_name ? { reviewedBy: { "@type": "Person", name: article.reviewer_name } } : {}),
            },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: SEO_BRAND_FA, item: `${SEO_ORIGIN}/` },
                { "@type": "ListItem", position: 2, name: "تازه‌های آزمایشگاه", item: `${SEO_ORIGIN}/articles` },
                ...(dept
                  ? [{ "@type": "ListItem", position: 3, name: dept.title, item: `${SEO_ORIGIN}/articles/category/${dept.id}` }]
                  : []),
                { "@type": "ListItem", position: dept ? 4 : 3, name: article.title, item: `${SEO_ORIGIN}${canonical}` },
              ],
            },
          ],
        }
      : undefined,
  });

  if (notFound) return <NotFoundPage />;

  const hasToc = tocItems.length > 0;
  const showUpdated =
    article &&
    article.updated_at &&
    formatFaDate(article.updated_at) !== formatFaDate(article.published_at);

  return (
    <div className="site" dir="rtl">
      <Nav />

      {unavailable && (
        <main className="art-empty" role="alert">
          دریافت مقاله موقتاً امکان‌پذیر نیست. <a href={canonical}>تلاش دوباره</a>
        </main>
      )}

      {loading && (
        <main className="art-detail-layout art-detail-layout--single">
          <div className="art-empty" role="status">در حال بارگذاری مقاله…</div>
        </main>
      )}

      {!loading && article && (
        <main className={`art-detail-layout${hasToc ? "" : " art-detail-layout--single"}`}>
          <article className="art-detail-main">
            {/* مسیر ناوبری مختصر */}
            <nav className="art-crumb" aria-label="مسیر صفحه">
              <Link to="/">{SEO_BRAND_FA}</Link>
              <span>/</span>
              <Link to="/articles">تازه‌های آزمایشگاه</Link>
              {dept && (
                <>
                  <span>/</span>
                  <Link to={`/articles/category/${dept.id}`}>{dept.shortTitle}</Link>
                </>
              )}
            </nav>

            {/* دسته تخصصی، عنوان، تاریخ انتشار و زمان مطالعه */}
            <header className="art-detail-head">
              {dept && (
                <Link to={`/articles/category/${dept.id}`} className="art-detail-dept">
                  {dept.title}
                </Link>
              )}
              <h1>{bidi(article.title)}</h1>
              <div className="art-detail-meta">
                <span>{formatFaDate(article.published_at)}</span>
                {showUpdated && (
                  <>
                    <span>·</span>
                    <span>به‌روزرسانی: {formatFaDate(article.updated_at)}</span>
                  </>
                )}
                <span>·</span>
                <span>{toFaCount(article.read_minutes)} دقیقه مطالعه</span>
                {article.author_name && (
                  <>
                    <span>·</span>
                    <span>{article.author_name}</span>
                  </>
                )}
              </div>
            </header>

            {/* تصویر کاور با نسبت استاندارد ۱۶:۹ و بدون برش */}
            {article.cover_image && (
              <figure className="art-detail-cover">
                <div className="art-detail-cover-media">
                  <img
                    src={article.cover_image}
                    alt={article.cover_alt || article.title}
                    width="800"
                    height="450"
                    decoding="async"
                  />
                </div>
                {article.cover_alt && <figcaption>{bidi(article.cover_alt)}</figcaption>}
              </figure>
            )}

            {/* خلاصه کوتاه */}
            <p className="art-detail-lead">{bidi(article.summary)}</p>

            {/* فهرست مطالب جمع‌شونده در موبایل (فقط برای مقالات بلند) */}
            {hasToc && (
              <details className="art-toc-mobile">
                <summary>فهرست مطالب</summary>
                <ul className="art-toc-list">
                  {tocItems.map((it) => (
                    <li key={it.id} className={it.sub ? "is-sub" : ""}>
                      <a href={`#${it.id}`}>{bidi(it.label)}</a>
                    </li>
                  ))}
                </ul>
              </details>
            )}

            {/* متن اصلی مقاله با تیترهای منظم و تصاویر داخلی علمی */}
            <ArticleProse text={article.body} />

            {/* جمع‌بندی */}
            {article.conclusion && (
              <section className="art-conclusion" id="conclusion">
                <h2>جمع‌بندی</h2>
                <p>{bidi(article.conclusion)}</p>
              </section>
            )}

            {/* منابع علمی این مقاله — Accordion جمع‌شده به‌صورت پیش‌فرض (بخش ۷) */}
            {article.sources?.length > 0 && (
              <details className="art-sources-acc" id="article-sources">
                <summary>
                  <span>منابع علمی این مقاله ({toFaCount(article.sources.length)})</span>
                </summary>
                <ol className="art-sources-list">
                  {article.sources.map((s, idx) => (
                    <li key={idx}>
                      <span>
                        {bidi(s.title || s.organization)}
                        {s.organization && s.title && s.organization !== s.title && (
                          <>{" — "}{bidi(s.organization)}</>
                        )}
                        {s.year && ` (${s.year})`}
                      </span>
                      {(s.doi || s.pmid) && (
                        <span className="art-source-ids" dir="ltr">
                          {s.doi ? `DOI: ${s.doi}` : ""}
                          {s.doi && s.pmid ? " · " : ""}
                          {s.pmid ? `PMID: ${s.pmid}` : ""}
                        </span>
                      )}
                      {s.url && (
                        <a href={s.url} target="_blank" rel="noopener noreferrer" dir="ltr">
                          {s.url}
                        </a>
                      )}
                    </li>
                  ))}
                </ol>
              </details>
            )}

            {/* آزمایش‌های مرتبط در فرهنگنامه (بخش ۸ — مینیمال، بدون بنر تبلیغاتی) */}
            {article.related_tests?.length > 0 && (
              <section className="art-related-tests" aria-label="آزمایش‌های مرتبط">
                <h2>آزمایش‌های مرتبط</h2>
                <div className="art-test-chips">
                  {article.related_tests.map((k) => (
                    <Link key={k} to={testPath(k)} className="art-test-chip">
                      {bidi(resolveTestLabel(k))}
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <p className="art-disclaimer">
              این مطلب صرفاً جنبهٔ آموزشی دارد و جایگزین معاینه یا تصمیم پزشک نیست.{" "}
              <Link to="/articles/editorial-policy">سیاست تحریریه</Link>
            </p>

            {/* حداکثر ۳ مقالهٔ مرتبط */}
            {relatedArticles.length > 0 && (
              <section className="art-related-sec" aria-label="مقالات مرتبط">
                <h2>مقالات مرتبط</h2>
                <div className="art-related-grid">
                  {relatedArticles.map((r) => (
                    <ArticleCard key={r.id} article={r} showSummary={false} />
                  ))}
                </div>
              </section>
            )}
          </article>

          {/* فهرست مطالب کناری در دسکتاپ (فقط برای مقالات بلند) */}
          {hasToc && (
            <aside className="art-toc-aside" aria-label="فهرست مطالب">
              <h2>فهرست مطالب</h2>
              <ul className="art-toc-list">
                {tocItems.map((it) => (
                  <li key={it.id} className={it.sub ? "is-sub" : ""}>
                    <a href={`#${it.id}`}>{bidi(it.label)}</a>
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </main>
      )}

      <Footer />
    </div>
  );
}
