import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Nav, Footer } from "./Landing.jsx";
import { useSeoHead } from "./useSeoHead.js";
import { searchTests } from "./testSearch.js";
import { REF } from "./labRefs.js";
import { extraBySlug } from "./testCatalog.js";
import {
  ARTICLE_DEPARTMENTS,
  CONTENT_TYPES,
  deptById,
  formatFaDate,
  toFaCount,
} from "./articleDepartments.js";
import { ArticleProse } from "./articleUi.jsx";
import "./site.css";
import "./articles.css";

const EMPTY_SOURCE = {
  title: "",
  year: String(new Date().getFullYear()),
  url: "",
  doi: "",
  pmid: "",
};

const EMPTY_FORM = {
  id: null,
  title: "",
  summary: "",
  body: "",
  conclusion: "",
  department: "biochemistry",
  content_type: "general-education",
  cover_image: "",
  cover_thumb: "",
  cover_alt: "",
  sources: [{ ...EMPTY_SOURCE }],
  related_tests: [],
  published_at: "",
  seo_title: "",
  meta_description: "",
  slug: "",
  featured: false,
  status: "published",
};

const ADMIN_TOKEN_KEY = "article_admin_token";

function authHeaders() {
  try {
    const token = localStorage.getItem(ADMIN_TOKEN_KEY) || localStorage.getItem("auth_token");
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

function labelOfTest(key) {
  if (REF[key]?.label) return REF[key].label;
  const ex = extraBySlug(key);
  if (ex?.item?.n) return ex.item.n;
  return key;
}

/**
 * بهینه‌سازی تصویر سمت کلاینت با Canvas بومی مرورگر (بدون هیچ کتابخانهٔ اضافی):
 * تبدیل به WebP سبک (یا JPEG در مرورگرهای قدیمی) با سقف عرض مشخص.
 */
async function resizeImageToDataUrl(file, maxWidth, quality = 0.84) {
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("خواندن تصویر ناموفق بود."));
      el.src = bitmapUrl;
    });
    const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, w, h);
    const webp = canvas.toDataURL("image/webp", quality);
    if (webp.startsWith("data:image/webp")) return webp;
    return canvas.toDataURL("image/jpeg", quality);
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export default function AdminArticlesPage() {
  useSeoHead({
    title: "مدیریت مقالات — آزمایار اپ",
    robots: "noindex,nofollow",
    canonical: "/admin/articles",
  });

  const [authState, setAuthState] = useState("checking"); // checking | login | ready
  const [passwordInput, setPasswordInput] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [articles, setArticles] = useState([]);
  const [listFilter, setListFilter] = useState("all");
  const [mode, setMode] = useState("editor"); // editor | preview
  const [form, setForm] = useState(EMPTY_FORM);
  const [testSearchQ, setTestSearchQ] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingInline, setUploadingInline] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const bodyRef = useRef(null);

  const testMatches = useMemo(() => searchTests(testSearchQ, 8), [testSearchQ]);
  const deptObj = deptById(form.department);

  async function verifyAndLoad() {
    setAuthState("checking");
    try {
      const res = await fetch("/api/articles/admin/check", { headers: authHeaders() });
      const data = await res.json();
      if (!res.ok || !data.admin) {
        setAuthState("login");
        return;
      }
      setAuthState("ready");
      await loadList();
    } catch {
      setAuthState("login");
    }
  }

  async function handlePasswordLogin(e) {
    e.preventDefault();
    if (!passwordInput.trim()) return;
    setLoginBusy(true);
    setLoginError("");
    try {
      const res = await fetch("/api/articles/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: passwordInput }),
      });
      const d = await res.json();
      if (!res.ok || !d.token) {
        throw new Error(d.error || "رمز مدیریت نادرست است.");
      }
      try { localStorage.setItem(ADMIN_TOKEN_KEY, d.token); } catch {}
      setPasswordInput("");
      await verifyAndLoad();
    } catch (err) {
      setLoginError(err.message || "ورود ناموفق بود.");
    } finally {
      setLoginBusy(false);
    }
  }

  function handleLogout() {
    try { localStorage.removeItem(ADMIN_TOKEN_KEY); } catch {}
    setAuthState("login");
    setArticles([]);
    setForm(EMPTY_FORM);
  }

  async function loadList() {
    const res = await fetch("/api/articles/admin/list", { headers: authHeaders() });
    if (res.ok) {
      const data = await res.json();
      setArticles(Array.isArray(data.articles) ? data.articles : []);
    }
  }

  useEffect(() => {
    verifyAndLoad();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function updateField(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function updateSource(idx, key, value) {
    setForm((prev) => {
      const list = [...(prev.sources || [])];
      list[idx] = { ...(list[idx] || EMPTY_SOURCE), [key]: value };
      return { ...prev, sources: list };
    });
  }

  function addSourceRow() {
    setForm((prev) => ({ ...prev, sources: [...(prev.sources || []), { ...EMPTY_SOURCE }] }));
  }

  function removeSourceRow(idx) {
    setForm((prev) => {
      const next = (prev.sources || []).filter((_, i) => i !== idx);
      return { ...prev, sources: next.length ? next : [{ ...EMPTY_SOURCE }] };
    });
  }

  function addTestTag(key) {
    if (!key) return;
    setForm((prev) => ({
      ...prev,
      related_tests: prev.related_tests.includes(key)
        ? prev.related_tests
        : [...prev.related_tests, key],
    }));
    setTestSearchQ("");
  }

  function removeTestTag(key) {
    setForm((prev) => ({
      ...prev,
      related_tests: prev.related_tests.filter((x) => x !== key),
    }));
  }

  async function handleCoverUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      setFeedback({ type: "err", text: "لطفاً تصویر JPG، PNG یا WebP انتخاب کنید." });
      return;
    }
    setUploadingCover(true);
    setFeedback(null);
    try {
      // تولید همزمان تصویر اصلی بهینه (WebP max 1200px) و بندانگشتی سبک کارت‌ها (WebP max 480px)
      const [imageDataUrl, thumbDataUrl] = await Promise.all([
        resizeImageToDataUrl(file, 1200, 0.84),
        resizeImageToDataUrl(file, 480, 0.78),
      ]);
      const res = await fetch("/api/articles/admin/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ imageDataUrl, thumbDataUrl }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "آپلود تصویر ناموفق بود.");
      setForm((prev) => ({ ...prev, cover_image: d.url, cover_thumb: d.thumbUrl || d.url }));
      setFeedback({ type: "ok", text: "تصویر کاور و نسخهٔ بندانگشتی سبک WebP ذخیره شد." });
    } catch (err) {
      setFeedback({ type: "err", text: err.message || "خطا در آپلود تصویر کاور." });
    } finally {
      setUploadingCover(false);
    }
  }

  async function handleInlineImageUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      setFeedback({ type: "err", text: "لطفاً تصویر JPG، PNG یا WebP انتخاب کنید." });
      return;
    }
    setUploadingInline(true);
    setFeedback(null);
    try {
      const imageDataUrl = await resizeImageToDataUrl(file, 1200, 0.86);
      const res = await fetch("/api/articles/admin/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ imageDataUrl }),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "آپلود تصویر داخلی ناموفق بود.");
      const snippet = `\n\n![توضیح یا زیرنویس تصویر](${d.url})\n\n`;
      const el = bodyRef.current;
      if (el && typeof el.selectionStart === "number") {
        const start = el.selectionStart;
        const end = el.selectionEnd;
        const nextBody = form.body.slice(0, start) + snippet + form.body.slice(end);
        updateField("body", nextBody);
      } else {
        updateField("body", (form.body || "") + snippet);
      }
      setFeedback({ type: "ok", text: "تصویر داخلی آپلود و داخل متن درج شد (متن داخل کروشه به‌عنوان زیرنویس و Alt نمایش داده می‌شود)." });
    } catch (err) {
      setFeedback({ type: "err", text: err.message || "خطا در آپلود تصویر داخلی." });
    } finally {
      setUploadingInline(false);
    }
  }

  function hydrateForm(article) {
    setForm({
      ...EMPTY_FORM,
      id: article.id,
      title: article.title || "",
      summary: article.summary || "",
      body: article.body || "",
      conclusion: article.conclusion || "",
      department: article.department || "biochemistry",
      content_type: article.content_type || "general-education",
      cover_image: article.cover_image || "",
      cover_thumb: article.cover_thumb || article.cover_image || "",
      cover_alt: article.cover_alt || "",
      sources: article.sources?.length
        ? article.sources.map((s) => ({
            title: s.title || s.organization || "",
            year: s.year || "",
            url: s.url || "",
            doi: s.doi || "",
            pmid: s.pmid || "",
          }))
        : [{ ...EMPTY_SOURCE }],
      related_tests: Array.isArray(article.related_tests) ? article.related_tests : [],
      published_at: article.published_at ? String(article.published_at).slice(0, 10) : "",
      seo_title: article.seo_title || "",
      meta_description: article.meta_description || "",
      slug: article.slug || "",
      featured: Boolean(article.featured),
      status: article.status === "draft" ? "draft" : "published",
    });
  }

  async function saveArticle(targetStatus) {
    setSaving(true);
    setFeedback(null);
    try {
      const cleanSources = (form.sources || [])
        .filter((s) => s.title?.trim() || s.url?.trim() || s.doi?.trim() || s.pmid?.trim())
        .map((s) => ({
          title: s.title?.trim() || "",
          organization: "",
          year: s.year?.trim() || "",
          url: s.url?.trim() || "",
          doi: s.doi?.trim() || "",
          pmid: s.pmid?.trim() || "",
        }));

      const payload = {
        title: form.title,
        summary: form.summary,
        body: form.body,
        conclusion: form.conclusion,
        department: form.department,
        content_type: form.content_type,
        cover_image: form.cover_image,
        cover_thumb: form.cover_thumb || form.cover_image,
        cover_alt: form.cover_alt,
        sources: cleanSources,
        related_tests: form.related_tests,
        published_at: form.published_at ? `${form.published_at}T09:00:00.000Z` : undefined,
        seo_title: form.seo_title,
        meta_description: form.meta_description,
        slug: form.slug,
        featured: Boolean(form.featured),
        status: targetStatus || form.status,
      };

      const isEdit = Boolean(form.id);
      const url = isEdit ? `/api/articles/admin/${form.id}` : "/api/articles/admin";
      const res = await fetch(url, {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify(payload),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "ذخیرهٔ مقاله ناموفق بود.");
      await loadList();
      if (isEdit) {
        hydrateForm(d.article);
        setFeedback({ type: "ok", text: "تغییرات مقاله ذخیره شد." });
      } else {
        setForm(EMPTY_FORM);
        setFeedback({
          type: "ok",
          text:
            d.article?.status === "published"
              ? `مقاله منتشر شد (/articles/${d.article.slug}).`
              : "پیش‌نویس مقاله ذخیره شد.",
        });
      }
    } catch (err) {
      setFeedback({ type: "err", text: err.message || "خطا در ذخیرهٔ مقاله." });
    } finally {
      setSaving(false);
    }
  }

  async function startEdit(summaryItem) {
    setFeedback(null);
    const res = await fetch(`/api/articles/admin/item/${summaryItem.id}`, { headers: authHeaders() });
    if (!res.ok) {
      setFeedback({ type: "err", text: "بارگذاری متن مقاله ناموفق بود." });
      return;
    }
    const d = await res.json();
    if (d.article) {
      hydrateForm(d.article);
      setMode("editor");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function toggleStatus(article) {
    const nextStatus = article.status === "published" ? "draft" : "published";
    const res = await fetch(`/api/articles/admin/${article.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", ...authHeaders() },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      await loadList();
      setFeedback({
        type: "ok",
        text: nextStatus === "published" ? "مقاله منتشر شد." : "انتشار مقاله لغو شد (پیش‌نویس).",
      });
    }
  }

  async function handleDelete(article) {
    if (!window.confirm(`مقالهٔ «${article.title}» حذف شود؟`)) return;
    const res = await fetch(`/api/articles/admin/${article.id}`, {
      method: "DELETE",
      headers: authHeaders(),
    });
    if (res.ok) {
      if (form.id === article.id) setForm(EMPTY_FORM);
      await loadList();
      setFeedback({ type: "ok", text: "مقاله حذف شد." });
    }
  }

  if (authState === "checking") {
    return (
      <div className="site" dir="rtl">
        <Nav />
        <main className="adm-wrap">
          <div className="art-empty" role="status">در حال بررسی دسترسی…</div>
        </main>
        <Footer />
      </div>
    );
  }

  if (authState === "login") {
    return (
      <div className="site" dir="rtl">
        <Nav />
        <main className="adm-wrap" style={{ maxWidth: "460px" }}>
          <section className="adm-card">
            <h1 style={{ margin: "0 0 var(--s3)", fontSize: "var(--t-d3)", color: "var(--ink)" }}>
              ورود به مدیریت مقالات
            </h1>
            <p className="adm-hint" style={{ marginBottom: "var(--s6)", fontSize: "var(--t-sm)" }}>
              برای انتشار و ویرایش مطالب «تازه‌های دنیای آزمایشگاه»، رمز مدیریت را وارد کنید.
            </p>
            {loginError && (
              <div className="adm-msg adm-msg--err" role="alert" style={{ marginBottom: "var(--s5)" }}>
                {loginError}
              </div>
            )}
            <form className="adm-form" onSubmit={handlePasswordLogin}>
              <div className="adm-field">
                <label htmlFor="adm-pass">رمز مدیریت</label>
                <div style={{ display: "flex", gap: "var(--s3)" }}>
                  <input
                    id="adm-pass"
                    type={showPass ? "text" : "password"}
                    dir="ltr"
                    autoComplete="current-password"
                    className="adm-input"
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="••••••••••••"
                    required
                  />
                  <button
                    type="button"
                    className="adm-btn-sm"
                    onClick={() => setShowPass((v) => !v)}
                  >
                    {showPass ? "مخفی" : "نمایش"}
                  </button>
                </div>
              </div>
              <button type="submit" className="btn btn--primary btn--pill" disabled={loginBusy}>
                {loginBusy ? "در حال بررسی…" : "ورود به پنل مدیریت"}
              </button>
            </form>
          </section>
        </main>
        <Footer />
      </div>
    );
  }

  const visibleList = articles.filter((a) => (listFilter === "all" ? true : a.status === listFilter));

  return (
    <div className="site" dir="rtl">
      <Nav />

      <main className="adm-wrap">
        <header className="adm-head">
          <div>
            <h1>مدیریت مقالات آزمایشگاهی</h1>
          </div>
          <div style={{ display: "flex", gap: "var(--s3)", flexWrap: "wrap" }}>
            <Link to="/articles" className="btn btn--secondary btn--pill" target="_blank" rel="noopener noreferrer">
              مشاهدهٔ صفحهٔ مقالات ↗
            </Link>
            {form.id && (
              <button
                type="button"
                className="btn btn--primary btn--pill"
                onClick={() => { setForm(EMPTY_FORM); setMode("editor"); setFeedback(null); }}
              >
                + مقالهٔ جدید
              </button>
            )}
            <button type="button" className="adm-btn-sm" onClick={handleLogout}>
              خروج
            </button>
          </div>
        </header>

        <div className="adm-tabs" role="tablist">
          <button type="button" className={`art-chip${mode === "editor" ? " is-active" : ""}`} onClick={() => setMode("editor")}>
            {form.id ? "ویرایش مقاله" : "نوشتن مقاله"}
          </button>
          <button type="button" className={`art-chip${mode === "preview" ? " is-active" : ""}`} onClick={() => setMode("preview")}>
            پیش‌نمایش
          </button>
        </div>

        {feedback && (
          <div className={`adm-msg ${feedback.type === "ok" ? "adm-msg--ok" : "adm-msg--err"}`} role="status" style={{ marginBottom: "var(--s6)" }}>
            {feedback.text}
          </div>
        )}

        <div className="adm-grid">
          <section className="adm-card">
            {mode === "preview" ? (
              <div>
                <span className="art-detail-dept">{deptObj?.title || form.department}</span>
                <h2 style={{ fontSize: "var(--t-d2)", margin: "0 0 var(--s4)" }}>
                  {form.title || "عنوان مقاله"}
                </h2>
                {form.cover_image && (
                  <figure className="art-detail-cover">
                    <div className="art-detail-cover-media">
                      <img
                        src={form.cover_image}
                        alt={form.cover_alt || form.title}
                        width="800"
                        height="450"
                        decoding="async"
                      />
                    </div>
                    {form.cover_alt && <figcaption>{form.cover_alt}</figcaption>}
                  </figure>
                )}
                {form.summary && <p className="art-detail-lead">{form.summary}</p>}
                <ArticleProse text={form.body || "متن مقاله هنوز نوشته نشده است."} />
                {form.conclusion && (
                  <section className="art-conclusion">
                    <h2>جمع‌بندی</h2>
                    <p>{form.conclusion}</p>
                  </section>
                )}
                <button type="button" className="btn btn--secondary btn--pill" onClick={() => setMode("editor")} style={{ marginTop: "var(--s6)" }}>
                  بازگشت به ویرایشگر
                </button>
              </div>
            ) : (
              <form
                className="adm-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  saveArticle("published");
                }}
              >
                <div className="adm-row-2">
                  <div className="adm-field">
                    <label htmlFor="f-dept">دستهٔ تخصصی *</label>
                    <select id="f-dept" className="adm-select" value={form.department} onChange={(e) => updateField("department", e.target.value)}>
                      {ARTICLE_DEPARTMENTS.map((d) => (
                        <option key={d.id} value={d.id}>{d.title}</option>
                      ))}
                    </select>
                  </div>

                  <div className="adm-field">
                    <label htmlFor="f-ctype">نوع محتوا</label>
                    <select id="f-ctype" className="adm-select" value={form.content_type} onChange={(e) => updateField("content_type", e.target.value)}>
                      {CONTENT_TYPES.map((t) => (
                        <option key={t.id} value={t.id}>{t.title}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="adm-field">
                  <label htmlFor="f-title">عنوان مقاله *</label>
                  <input id="f-title" type="text" className="adm-input" value={form.title} onChange={(e) => updateField("title", e.target.value)} required />
                </div>

                <div className="adm-field">
                  <label htmlFor="f-summary">خلاصهٔ کوتاه *</label>
                  <textarea id="f-summary" className="adm-textarea" value={form.summary} onChange={(e) => updateField("summary", e.target.value)} required />
                </div>

                {/* تصویر کاور با تولید خودکار WebP و بندانگشتی */}
                <div className="adm-field">
                  <label>تصویر کاور (بهینه‌سازی خودکار WebP + بندانگشتی سبک)</label>
                  <div className="adm-cover-box">
                    {form.cover_image && (
                      <img src={form.cover_image} alt={form.cover_alt || "کاور"} className="adm-cover-preview" />
                    )}
                    <div style={{ display: "flex", gap: "var(--s3)", flexWrap: "wrap", alignItems: "center" }}>
                      <label className="btn btn--secondary btn--pill" style={{ cursor: "pointer" }}>
                        {uploadingCover ? "در حال بهینه‌سازی و آپلود…" : form.cover_image ? "تغییر تصویر کاور" : "آپلود تصویر کاور"}
                        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleCoverUpload} disabled={uploadingCover} style={{ display: "none" }} />
                      </label>
                      {form.cover_image && (
                        <button type="button" className="adm-btn-sm adm-btn-sm--danger" onClick={() => setForm((p) => ({ ...p, cover_image: "", cover_thumb: "" }))}>
                          حذف تصویر
                        </button>
                      )}
                    </div>
                    <input type="text" className="adm-input" value={form.cover_alt} onChange={(e) => updateField("cover_alt", e.target.value)} placeholder="متن جایگزین (Alt) و زیرنویس تصویر" />
                  </div>
                </div>

                {/* متن اصلی + درج تصویر داخلی */}
                <div className="adm-field">
                  <div className="adm-item-top">
                    <label htmlFor="f-body">متن مقاله *</label>
                    <label className="adm-btn-sm" style={{ cursor: "pointer" }}>
                      {uploadingInline ? "در حال آپلود…" : "+ افزودن تصویر داخلی به متن"}
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleInlineImageUpload} disabled={uploadingInline} style={{ display: "none" }} />
                    </label>
                  </div>
                  <textarea
                    ref={bodyRef}
                    id="f-body"
                    className="adm-textarea adm-textarea--lg"
                    value={form.body}
                    onChange={(e) => updateField("body", e.target.value)}
                    required
                  />
                  <span className="adm-hint">
                    تیتر با «## »، فهرست با «- »، ارجاع درون‌متنی با «[1]»، و تصویر داخلی با «![زیرنویس](آدرس)».
                  </span>
                </div>

                <div className="adm-field">
                  <label htmlFor="f-conc">جمع‌بندی (اختیاری)</label>
                  <textarea id="f-conc" className="adm-textarea" value={form.conclusion} onChange={(e) => updateField("conclusion", e.target.value)} />
                </div>

                {/* منابع علمی */}
                <div className="adm-section-box">
                  <div className="adm-item-top">
                    <h3>منابع علمی این مقاله</h3>
                    <button type="button" className="adm-btn-sm" onClick={addSourceRow}>+ منبع جدید</button>
                  </div>
                  {(form.sources || []).map((src, idx) => (
                    <div key={idx} style={{ borderTop: idx ? "1px solid var(--line)" : "none", paddingTop: idx ? "var(--s3)" : 0, display: "flex", flexDirection: "column", gap: "var(--s3)" }}>
                      <div className="adm-row-2">
                        <input className="adm-input" value={src.title} onChange={(e) => updateSource(idx, "title", e.target.value)} placeholder="نام یا عنوان منبع علمی" />
                        <input className="adm-input" dir="ltr" value={src.year} onChange={(e) => updateSource(idx, "year", e.target.value)} placeholder="سال (مثلاً 2024)" />
                      </div>
                      <input className="adm-input" dir="ltr" type="url" value={src.url} onChange={(e) => updateSource(idx, "url", e.target.value)} placeholder="لینک مستقیم منبع (https://...)" />
                      <div className="adm-row-2">
                        <input className="adm-input" dir="ltr" value={src.doi} onChange={(e) => updateSource(idx, "doi", e.target.value)} placeholder="DOI (اختیاری)" />
                        <input className="adm-input" dir="ltr" value={src.pmid} onChange={(e) => updateSource(idx, "pmid", e.target.value)} placeholder="PMID (اختیاری)" />
                      </div>
                      {(form.sources || []).length > 1 && (
                        <div>
                          <button type="button" className="adm-btn-sm adm-btn-sm--danger" onClick={() => removeSourceRow(idx)}>حذف منبع</button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* آزمایش‌های مرتبط */}
                <div className="adm-field">
                  <label htmlFor="f-tests">آزمایش‌های مرتبط در فرهنگنامه</label>
                  <input id="f-tests" className="adm-input" value={testSearchQ} onChange={(e) => setTestSearchQ(e.target.value)} placeholder="نام آزمایش را جست‌وجو کنید (مثلاً HbA1c، فریتین، TSH)…" />
                  {testMatches.length > 0 && (
                    <div className="adm-test-results">
                      {testMatches.map((it) => {
                        const key = it.k || it.slug;
                        return (
                          <button type="button" key={key} className="adm-test-opt" onClick={() => addTestTag(key)}>
                            + {it.n}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {form.related_tests.length > 0 && (
                    <div className="art-test-chips" style={{ marginTop: "var(--s2)" }}>
                      {form.related_tests.map((k) => (
                        <button type="button" key={k} className="art-test-chip" onClick={() => removeTestTag(k)}>
                          {labelOfTest(k)} ×
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* تاریخ انتشار، Slug و سئو */}
                <div className="adm-row-2">
                  <div className="adm-field">
                    <label htmlFor="f-slug">نشانی (Slug انگلیسی — اختیاری)</label>
                    <input id="f-slug" type="text" dir="ltr" className="adm-input" value={form.slug} onChange={(e) => updateField("slug", e.target.value)} placeholder="hba1c-anemia-guide" />
                  </div>
                  <div className="adm-field">
                    <label htmlFor="f-date">تاریخ انتشار (اختیاری)</label>
                    <input id="f-date" type="date" dir="ltr" className="adm-input" value={form.published_at} onChange={(e) => updateField("published_at", e.target.value)} />
                  </div>
                </div>

                <div className="adm-row-2">
                  <div className="adm-field">
                    <label htmlFor="f-seot">عنوان سئو (اختیاری)</label>
                    <input id="f-seot" className="adm-input" value={form.seo_title} onChange={(e) => updateField("seo_title", e.target.value)} />
                  </div>
                  <div className="adm-field">
                    <label htmlFor="f-seod">توضیحات سئو (اختیاری)</label>
                    <input id="f-seod" className="adm-input" value={form.meta_description} onChange={(e) => updateField("meta_description", e.target.value)} />
                  </div>
                </div>

                <label className="adm-check">
                  <input type="checkbox" checked={Boolean(form.featured)} onChange={(e) => updateField("featured", e.target.checked)} />
                  تعیین به‌عنوان مقالهٔ ویژه
                </label>

                <div style={{ display: "flex", gap: "var(--s3)", flexWrap: "wrap" }}>
                  <button type="submit" className="btn btn--primary btn--pill" disabled={saving}>
                    {saving ? "در حال ذخیره…" : form.id ? "ذخیره و انتشار" : "انتشار مقاله"}
                  </button>
                  <button
                    type="button"
                    className="btn btn--secondary btn--pill"
                    disabled={saving}
                    onClick={() => saveArticle("draft")}
                  >
                    ذخیرهٔ پیش‌نویس
                  </button>
                  <button type="button" className="btn btn--secondary btn--pill" onClick={() => setMode("preview")}>
                    پیش‌نمایش
                  </button>
                  {form.id && (
                    <button type="button" className="btn btn--secondary btn--pill" onClick={() => { setForm(EMPTY_FORM); setFeedback(null); }}>
                      انصراف
                    </button>
                  )}
                </div>
              </form>
            )}
          </section>

          <aside className="adm-card">
            <div className="adm-item-top" style={{ marginBottom: "var(--s5)" }}>
              <h2 style={{ margin: 0 }}>مقالات ({toFaCount(articles.length)})</h2>
              <div style={{ display: "flex", gap: "var(--s2)" }}>
                {[
                  { id: "all", label: "همه" },
                  { id: "published", label: "منتشرشده" },
                  { id: "draft", label: "پیش‌نویس" },
                ].map((tab) => (
                  <button type="button" key={tab.id} className={`art-chip${listFilter === tab.id ? " is-active" : ""}`} onClick={() => setListFilter(tab.id)}>
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {visibleList.length === 0 ? (
              <div className="art-empty" style={{ padding: "var(--s7)" }}>
                <p style={{ margin: 0 }}>هنوز مقاله‌ای ثبت نشده است.</p>
              </div>
            ) : (
              <div className="adm-list">
                {visibleList.map((a) => {
                  const d = deptById(a.department);
                  return (
                    <div key={a.id} className="adm-item">
                      <div className="adm-item-top">
                        <span className="art-card-dept">{d?.shortTitle || a.department}</span>
                        <span className={`adm-status ${a.status === "published" ? "adm-status--pub" : "adm-status--draft"}`}>
                          {a.status === "published" ? "منتشرشده" : "پیش‌نویس"}
                        </span>
                      </div>
                      <h3>{a.title}</h3>
                      <span className="art-card-meta">
                        {formatFaDate(a.published_at)}
                        {a.featured ? " · ویژه" : ""}
                      </span>
                      <div className="adm-item-actions">
                        <button type="button" className="adm-btn-sm" onClick={() => startEdit(a)}>ویرایش</button>
                        <button type="button" className="adm-btn-sm" onClick={() => toggleStatus(a)}>
                          {a.status === "published" ? "لغو انتشار" : "انتشار"}
                        </button>
                        {a.status === "published" && (
                          <Link to={`/articles/${encodeURIComponent(a.slug)}`} target="_blank" rel="noopener noreferrer" className="adm-btn-sm">
                            مشاهده ↗
                          </Link>
                        )}
                        <button type="button" className="adm-btn-sm adm-btn-sm--danger" onClick={() => handleDelete(a)}>حذف</button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
}
