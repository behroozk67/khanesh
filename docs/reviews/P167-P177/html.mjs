// Renders the review markdown (only the constructs build.mjs emits) as an RTL page.
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const inline = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`([^`]+)`/g, '<code dir="ltr">$1</code>');

const CSS = `
/* layout: one reading column; the questions are the marked objects */
:root{--bg:#f6f8f8;--fg:#17232a;--soft:#52646d;--card:#ffffff;--line:#d3dde0;--accent:#0b6e75;--warn:#8a4b00}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#11181b;--fg:#e3ecee;--soft:#9db0b7;--card:#172125;--line:#2c3d43;--accent:#58c4cb;--warn:#e5a45a;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#11181b;--fg:#e3ecee;--soft:#9db0b7;--card:#172125;--line:#2c3d43;--accent:#58c4cb;--warn:#e5a45a;color-scheme:dark}
body{background:var(--bg);color:var(--fg);font-family:"Vazirmatn",Tahoma,sans-serif;font-size:15px;line-height:1.9}
main{max-width:52rem;margin:0 auto;padding-block:24px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
h1{font-size:1.6rem;line-height:1.5;margin:0 0 12px;text-wrap:balance}
h2{font-size:1.2rem;border-bottom:2px solid var(--accent);padding-bottom:4px;margin:40px 0 12px}
h3{font-size:1rem}
.scroll{overflow-x:auto}
table{border-collapse:collapse;width:100%;font-size:.9rem}
th,td{border:1px solid var(--line);padding:6px 10px;text-align:start;vertical-align:top}
th{color:var(--soft)}
details{border:1px solid var(--line);border-radius:6px;background:var(--card);margin:12px 0;padding:8px 12px}
summary{cursor:pointer;color:var(--soft)}
summary:focus-visible{outline:2px solid var(--accent)}
blockquote{margin:8px 0;padding:0;overflow-wrap:anywhere}
blockquote ul{margin:4px 0;padding-inline-start:20px}
.q{border:2px solid var(--accent);border-radius:6px;padding:10px 14px;margin:14px 0;background:var(--card)}
.q p{margin:0}
.ans{color:var(--warn)}
code{font-size:.85em}`;

export function toHtml(md) {
  const L = md.split("\n"), out = [];
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    if (!l.trim()) continue;
    let m;
    if ((m = l.match(/^(#{1,3}) (.*)/))) { out.push(`<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`); continue; }
    if (l.startsWith("<details") || l === "</details>") { out.push(l); continue; }
    if (l.startsWith("|")) {
      const rows = [];
      for (; i < L.length && L[i].startsWith("|"); i++) if (!/^\|[-|]+\|$/.test(L[i])) rows.push(L[i].slice(1, -1).split("|").map((c) => inline(c.trim())));
      i--;
      out.push(`<div class="scroll"><table><tr>${rows[0].map((c) => `<th>${c}</th>`).join("")}</tr>${rows.slice(1).map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</table></div>`);
      continue;
    }
    if (l.startsWith(">")) {
      const b = [];
      let ul = false;
      for (; i < L.length && L[i].startsWith(">"); i++) {
        const t = L[i].replace(/^> ?/, "");
        const li = t.startsWith("- ");
        if (li && !ul) b.push("<ul>");
        if (!li && ul) b.push("</ul>");
        ul = li;
        if (li) b.push(`<li>${inline(t.slice(2))}</li>`);
        else if (t.trim()) b.push(`<div>${inline(t.trim())}</div>`);
        else b.push("<br>");
      }
      i--;
      if (ul) b.push("</ul>");
      out.push(`<blockquote>${b.join("")}</blockquote>`);
      continue;
    }
    if (l.startsWith("- ")) {
      const b = [];
      for (; i < L.length && L[i].startsWith("- "); i++) b.push(`<li>${inline(L[i].slice(2))}</li>`);
      i--;
      out.push(`<ul>${b.join("")}</ul>`);
      continue;
    }
    if (/^\*\*Q/.test(l)) {
      let j = i + 1;
      while (j < L.length && !L[j].startsWith("☐")) j++;
      out.push(`<div class="q"><p>${inline(l)}</p><p class="ans">${inline(L[j])}</p></div>`);
      i = j;
      continue;
    }
    out.push(`<p>${inline(l.trim())}</p>`);
  }
  return `<title>بازبینی P167 تا P177</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;700&display=swap">
<style>${CSS}</style>
<main dir="rtl" lang="fa">
${out.join("\n")}
</main>
`;
}
