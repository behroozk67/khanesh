const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const toFa = (s) => String(s).replace(/\d/g, (d) => FA_DIGITS[d]);

// عدد/بازه + واحدِ لاتین (با یا بدون پرانتز و با یا بدون فاصله پس از < > ≤ ≥)
const NUM = "(?:[<>≥≤]\\s*)?[\\d۰-۹]+(?:[٫.,][\\d۰-۹]+)*(?:\\s?[–-]\\s?[\\d۰-۹]+(?:[٫.,][\\d۰-۹]+)*)?";
const UNIT = "(?:[×x]?10[\\^³⁶]?[0-9³⁶]*/[A-Za-zµμ]+|[A-Za-zµμ%٪][A-Za-z0-9µμ%٪·²³^]*(?:/(?:1\\.73\\s*m²|[A-Za-zµμ0-9]+))*)";
const QTY = `\\(${NUM}\\s*${UNIT}\\)|${NUM}\\s*${UNIT}`;

// عبارت‌ها یا شناسه‌های لاتینِ دارای خط تیره، اسلش، عدد یا چند واژه (مثل 25-OH Vitamin D، CA 19-9، Free T4، HLA-B27، ×10³/µL)
const LATIN_TOKEN = "(?:\\d+[A-Za-z-]*-[A-Za-z0-9-]+|[A-Za-zµμ][A-Za-z0-9µμ.*:/+-]*|[×x]10[\\^³⁶]?/[A-Za-zµμ]+)";
const LATIN_PHRASE = `${LATIN_TOKEN}(?:\\s+${LATIN_TOKEN})*`;

const TOKEN_RE = new RegExp(`(${QTY}|${LATIN_PHRASE})`, "g");
const IS_QTY_RE = new RegExp(`^(?:${QTY})$`);

/**
 * جداسازی ایزولهٔ LTR برای مقدار+واحد و عبارت‌های لاتین در متن فارسی،
 * و فارسی‌سازی ارقامِ عددیِ فارسی (بدون دست‌زدن به نام‌های علمیِ لاتین مثل HbA1c، B12 یا CA 19-9).
 */
export function bidi(t) {
  if (typeof t !== "string" || !t) return t;
  const parts = t.split(TOKEN_RE);
  if (parts.length === 1) return toFa(t);
  return parts.map((s, i) => {
    if (!s) return null;
    if (i % 2 === 0) return toFa(s);
    if (IS_QTY_RE.test(s)) {
      // در مقدار+واحد، عدد به فارسی تبدیل می‌شود ولی خودِ واحدِ علمی دست‌نخورده می‌ماند:
      // مثلاً "≥ 10 mIU/mL" ← "≥ ۱۰ mIU/mL" داخل <bdi dir="ltr">
      const formatted = s.replace(/^(\(?[<>≥≤]?\s*)([\d۰-۹.,٫\s–-]+)(\s*)/, (_, p1, num, sp) => `${p1}${toFa(num)}${sp}`);
      return <bdi dir="ltr" key={i}>{formatted}</bdi>;
    }
    // عبارتِ لاتینِ تنها (تک‌واژهٔ بی‌عدد و بی‌خط‌تیره مثل "TSH" هم در RTL سالم است، ولی
    // عبارت‌های چندواژه‌ای یا دارای عدد/خط‌تیره/اسلش حتماً با <bdi dir="ltr"> ایزوله می‌شوند).
    if (/[\s\d\-/:*]/.test(s)) {
      return <bdi dir="ltr" key={i}>{s}</bdi>;
    }
    return s;
  });
}
