// تاریخِ شمسیِ نوشتاری («۱۴ آذر ۱۴۰۵») ⇒ ISO میلادی («2026-12-05») برای lastReviewed در دادهٔ ساختاریافته.
// الگوریتمِ تبدیلِ رایجِ jalaali (Borkowski). ورودیِ ناخوانا ⇒ null؛ تاریخِ حدسی در schema بدتر از نبودنش است.
const MONTHS = ["فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور", "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند"];
const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const toLatin = (s) => String(s).replace(/[۰-۹]/g, (d) => FA_DIGITS.indexOf(d));

function jalCal(jy) {
  const breaks = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
  const gy = jy + 621;
  let leapJ = -14, jp = breaks[0], jump = 0;
  for (let i = 1; i < breaks.length; i++) {
    const jm = breaks[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ += Math.floor(jump / 33) * 8 + Math.floor((jump % 33) / 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ += Math.floor(n / 33) * 8 + Math.floor(((n % 33) + 3) / 4);
  if (jump % 33 === 4 && jump - n === 4) leapJ += 1;
  const leapG = Math.floor(gy / 4) - Math.floor(((Math.floor(gy / 100) + 1) * 3) / 4) - 150;
  return { gy, march: 20 + leapJ - leapG };
}

export function jalaliToIso(text) {
  const m = toLatin(text || "").match(/(\d{1,2})\s+(\S+)\s+(\d{4})/);
  if (!m) return null;
  const jd = +m[1], jm = MONTHS.indexOf(m[2]) + 1, jy = +m[3];
  if (!jm || jd < 1 || jd > 31) return null;
  const { gy, march } = jalCal(jy);   // نوروز = march امین روزِ مارسِ gy
  const dayOfYear = (jm <= 6 ? (jm - 1) * 31 : 186 + (jm - 7) * 30) + jd - 1;
  const dt = new Date(Date.UTC(gy, 2, march) + dayOfYear * 86400000);
  const [y, mo, d] = [dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate()];
  return `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
