import { Nav, Footer } from "./Landing";
import { useSeoHead } from "./useSeoHead.js";
import { Link } from "react-router-dom";
import { REF } from "./labRefs.js";
import { testPath } from "./testCatalog.js";
import { OI, OI_PATH } from "./onlineInterpretationContent.js";
import "./site.css";

const CHIP = { padding: "0.35rem 0.8rem", border: "1px solid var(--line-soft, #cbd5e1)", borderRadius: "0.4rem", fontSize: "0.9rem", textDecoration: "none" };

// P230 — صفحهٔ فرودِ «تفسیر آنلاین جواب آزمایش با عکس». متن در onlineInterpretationContent.js است.
export default function OnlineInterpretationPage() {
  useSeoHead({
    title: OI.seoTitle,
    description: OI.seoDesc,
    canonical: OI_PATH,
    ogType: "website",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: OI.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  });

  const h2 = { marginTop: "2rem", marginBottom: "1rem" };
  return (
    <div className="site" dir="rtl">
      <Nav />
      <div className="site-wrap site-sec" style={{ maxWidth: "800px", margin: "0 auto", padding: "2rem 1rem" }}>
        <h1 className="site-h2" style={{ marginBottom: "1.5rem" }}>{OI.title}</h1>
        {OI.lede.map((t, i) => <p className="site-lede" key={i} style={{ marginBottom: "1.5rem" }}>{t}</p>)}
        <Link className="btn btn--primary btn--pill" to="/app">بارگذاری عکس برگهٔ آزمایش</Link>

        {OI.sections.map((s) => (
          <section key={s.h}>
            <h2 className="site-h3" style={h2}>{s.h}</h2>
            {s.p?.map((t, i) => <p key={i} style={{ marginBottom: "1rem" }}>{t}</p>)}
            {s.ol && <ol style={{ paddingRight: "1.5rem", marginBottom: "1rem" }}>{s.ol.map((t) => <li key={t} style={{ marginBottom: "0.5rem" }}>{t}</li>)}</ol>}
            {s.ul && <ul style={{ paddingRight: "1.5rem", marginBottom: "1rem" }}>{s.ul.map((t) => <li key={t} style={{ marginBottom: "0.5rem" }}>{t}</li>)}</ul>}
            {s.links && (
              <p style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                {s.links.filter((k) => REF[k]).map((k) => <Link key={k} style={CHIP} to={testPath(k)}>{REF[k].label}</Link>)}
                <Link style={CHIP} to="/tests">همهٔ آزمایش‌ها</Link>
              </p>
            )}
            {s.linkTo && <p><Link to={s.linkTo.to}>{s.linkTo.label}</Link></p>}
          </section>
        ))}

        <h2 className="site-h3" style={h2}>پرسش‌های رایج</h2>
        {OI.faq.map((f) => (
          <div key={f.q} style={{ marginBottom: "1rem" }}>
            <h3 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "0.35rem" }}>{f.q}</h3>
            <p>{f.a}</p>
          </div>
        ))}

        <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", marginTop: "2.5rem" }}>
          <Link className="btn btn--primary btn--pill" to="/app">تفسیر برگهٔ آزمایش من</Link>
          <Link className="btn btn--secondary btn--pill" to="/methodology">روش‌شناسی</Link>
        </div>
      </div>
      <Footer />
    </div>
  );
}
