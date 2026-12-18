import { Link } from "react-router-dom";
import { bidi } from "./bidi.jsx";
import {
  deptById,
  formatFaDate,
  toFaCount,
  parseArticleBlocks,
} from "./articleDepartments.js";

/** آیکون‌های خطی علمی و مینیمال برای ۹ دستهٔ تخصصی آزمایشگاه */
export function DeptIcon({ id, size = 20 }) {
  const props = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: "1.75",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
  };

  switch (id) {
    case "technology":
      return (
        <svg {...props}>
          <rect x="4" y="4" width="16" height="12" rx="2" />
          <path d="M8 20h8M12 16v4M8 10h2l1.5-2.5L13 12l1.5-2H16" />
        </svg>
      );
    case "hematology":
      return (
        <svg {...props}>
          <path d="M12 3c-3.5 4.8-6 8-6 11a6 6 0 1 0 12 0c0-3-2.5-6.2-6-11z" />
          <path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5" />
        </svg>
      );
    case "biochemistry":
      return (
        <svg {...props}>
          <path d="M9 3h6M10 3v6l-5 8.5A2 2 0 0 0 6.7 20.5h10.6a2 2 0 0 0 1.7-3L14 9V3" />
          <path d="M7.5 15h9" />
        </svg>
      );
    case "endocrinology":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="3" />
          <path d="M12 3v3M12 18v3M4.9 6.5l2.6 1.5M16.5 16l2.6 1.5M4.9 17.5l2.6-1.5M16.5 8l2.6-1.5" />
        </svg>
      );
    case "immunology":
      return (
        <svg {...props}>
          <path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6l7-3z" />
          <path d="M9 12l2 2 4-4" />
        </svg>
      );
    case "microbiology":
      return (
        <svg {...props}>
          <circle cx="12" cy="12" r="5" />
          <path d="M12 3v4M12 17v4M3 12h4M17 12h4M5.6 5.6l2.8 2.8M15.6 15.6l2.8 2.8M18.4 5.6l-2.8 2.8M8.4 15.6l-2.8 2.8" />
        </svg>
      );
    case "urinalysis":
      return (
        <svg {...props}>
          <path d="M8 3h8M9 3v14a3 3 0 0 0 6 0V3" />
          <path d="M9 11h6" />
        </svg>
      );
    case "molecular":
      return (
        <svg {...props}>
          <path d="M7 3c0 5 10 5 10 10s-10 5-10 8" />
          <path d="M17 3c0 5-10 5-10 10s10 5 10 8" />
          <path d="M8.5 7h7M8.5 17h7" />
        </svg>
      );
    case "quality":
    default:
      return (
        <svg {...props}>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <path d="M8 12l2.5 2.5L16 9" />
        </svg>
      );
  }
}

/** رندر ایمنِ متنِ داخل خط: **پررنگ**، `فرمول`، ارجاع شماره‌دار [1] و bidi */
function InlineFormatted({ text }) {
  const parts = String(text || "").split(/(\*\*[^*]+\*\*|`[^`]+`|\[\d{1,2}\])/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={idx}>{bidi(part.slice(2, -2))}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return <code key={idx}>{part.slice(1, -1)}</code>;
    }
    if (/^\[\d{1,2}\]$/.test(part)) {
      const n = part.slice(1, -1);
      return (
        <sup key={idx} className="art-ref-sup">
          <a href="#article-sources" aria-label={`منبع ${toFaCount(n)}`}>
            [{toFaCount(n)}]
          </a>
        </sup>
      );
    }
    return <span key={idx}>{bidi(part)}</span>;
  });
}

/** رندر واحد و ساختارمند متن مقاله (تیتر، پاراگراف، فهرست، تصویر علمی داخلی با زیرنویس، جدول و جعبهٔ نکته) */
export function ArticleProse({ text }) {
  const blocks = parseArticleBlocks(text);
  return (
    <div className="art-prose">
      {blocks.map((b, i) => {
        if (b.type === "h2") return <h2 key={i} id={b.id}>{bidi(b.text)}</h2>;
        if (b.type === "h3") return <h3 key={i} id={b.id}>{bidi(b.text)}</h3>;
        if (b.type === "image") {
          return (
            <figure key={i} className="art-inline-fig">
              <img src={b.src} alt={b.alt || "تصویر علمی مقاله"} loading="lazy" decoding="async" />
              {b.alt && <figcaption>{bidi(b.alt)}</figcaption>}
            </figure>
          );
        }
        if (b.type === "ul") {
          return (
            <ul key={i}>
              {b.items.map((it, j) => (
                <li key={j}><InlineFormatted text={it} /></li>
              ))}
            </ul>
          );
        }
        if (b.type === "ol") {
          return (
            <ol key={i}>
              {b.items.map((it, j) => (
                <li key={j}><InlineFormatted text={it} /></li>
              ))}
            </ol>
          );
        }
        if (b.type === "table") {
          return (
            <div key={i} className="art-table-wrap">
              <table className="art-table">
                <thead>
                  <tr>
                    {b.head.map((h, j) => <th key={j} scope="col">{bidi(h)}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {b.rows.map((r, ri) => (
                    <tr key={ri}>
                      {r.map((cell, ci) => <td key={ci}><InlineFormatted text={cell} /></td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (b.type === "note" || b.type === "warning") {
          return (
            <aside
              key={i}
              className={`art-callout ${b.type === "warning" ? "art-callout--warn" : "art-callout--note"}`}
            >
              <strong>{b.type === "warning" ? "هشدار تفسیری: " : "نکتهٔ علمی: "}</strong>
              <InlineFormatted text={b.text} />
            </aside>
          );
        }
        return (
          <p key={i}>
            <InlineFormatted text={b.text} />
          </p>
        );
      })}
    </div>
  );
}

/**
 * کارت استاندارد و مینیمال مقاله (بخش ۵):
 * فقط تصویر با نسبت ثابت (بندانگشتی سبک)، دستهٔ تخصصی، عنوان، خلاصهٔ بسیار کوتاه (اختیاری)
 * و تاریخ انتشار یا زمان مطالعه. تمام سطح کارت قابل کلیک است.
 */
export function ArticleCard({ article, showSummary = true }) {
  const dept = deptById(article.department);
  const href = `/articles/${encodeURIComponent(article.slug)}`;
  const img = article.cover_thumb || article.cover_image;
  const metaLine = formatFaDate(article.published_at) || `${toFaCount(article.read_minutes)} دقیقه مطالعه`;

  return (
    <Link to={href} className="art-card">
      {img && (
        <div className="art-card-cover">
          <img
            src={img}
            alt={article.cover_alt || article.title}
            width="480"
            height="270"
            loading="lazy"
            decoding="async"
          />
        </div>
      )}
      <div className="art-card-body">
        <span className="art-card-dept">{dept?.shortTitle || article.department}</span>
        <h3>{bidi(article.title)}</h3>
        {showSummary && article.summary && (
          <p className="art-card-summary">{bidi(article.summary)}</p>
        )}
        <span className="art-card-meta">
          {metaLine} · {toFaCount(article.read_minutes)} دقیقه مطالعه
        </span>
      </div>
    </Link>
  );
}
