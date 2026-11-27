// پرداختِ درون‌برنامه‌ایِ فروشگاه‌های اندروید — فقط نسخهٔ اپِ همان فروشگاه. سایت و اپ‌های دیگر همان زرین‌پال‌اند.
// بازار: developers.cafebazaar.ir/fa/guidelines/in-app-billing/api (هدرِ CAFEBAZAAR-PISHKHAN-API-SECRET).
// مایکت: myket.ir/kb/en/pages/verification-of-in-app-purchases-on-the-server (هدرِ X-Access-Token؛ مصرف فقط در کلاینت).

/** شناسهٔ محصول در پیشخانِ هر دو فروشگاه ⇐ پلن. تعدادِ نوبت را فقط سرور از این نقشه می‌گیرد، نه از کلاینت. */
export const STORE_PRODUCTS = { plan_starter: "starter", plan_empire: "empire", plan_unicorn: "unicorn" };

const pkg = () => process.env.APP_PACKAGE || process.env.BAZAAR_PACKAGE || "ir.azmayarapp.app";
const enc = encodeURIComponent;
const bazaarBase = () => (process.env.BAZAAR_API_BASE || "https://pardakht.cafebazaar.ir/devapi/v2/api").replace(/\/+$/, "");
const myketBase = () => (process.env.MYKET_API_BASE || "https://developer.myket.ir/api").replace(/\/+$/, "");

const call = (url, headers, init = {}) =>
  fetch(url, { ...init, headers: { "content-type": "application/json", ...headers }, signal: AbortSignal.timeout(15000) });

/** پاسخِ API ِ فروشگاه ⇐ { ok } یا { transient } (شبکه/سرور/کلید، نه ردِ خرید) یا { error } */
async function judge(request) {
  let res;
  try {
    res = await request();
  } catch (e) {
    return { ok: false, transient: true, error: e.message };
  }
  const data = await res.json().catch(() => null);
  if (res.status >= 500 || res.status === 401 || res.status === 403 || !data) return { ok: false, transient: true, error: `http ${res.status}` };
  if (!res.ok) return { ok: false, error: data.error || `http ${res.status}` };
  if (data.purchaseState !== 0) return { ok: false, error: "refunded" };
  return { ok: true };
}

export const STORES = {
  bazaar: {
    label: "بازار",
    configured: () => !!process.env.BAZAAR_API_SECRET,
    validate: (productId, token) =>
      judge(() => call(`${bazaarBase()}/validate/${enc(pkg())}/inapp/${enc(productId)}/purchases/${enc(token)}/`, { "CAFEBAZAAR-PISHKHAN-API-SECRET": process.env.BAZAAR_API_SECRET })),
    /** مصرف تا کاربر دوباره بتواند همان پلن را بخرد. «قبلاً مصرف شده» موفقیت است. */
    async consume(token) {
      try {
        const res = await call(`${bazaarBase()}/consume/${enc(pkg())}/purchases/`, { "CAFEBAZAAR-PISHKHAN-API-SECRET": process.env.BAZAAR_API_SECRET }, { method: "POST", body: JSON.stringify({ token }) });
        return res.ok || (await res.json().catch(() => null))?.error === "already_consumed";
      } catch {
        return false;
      }
    },
  },
  myket: {
    label: "مایکت",
    configured: () => !!process.env.MYKET_ACCESS_TOKEN,
    validate: (productId, token) =>
      judge(() => call(`${myketBase()}/applications/${enc(pkg())}/purchases/products/${enc(productId)}/tokens/${enc(token)}`, { "X-Access-Token": process.env.MYKET_ACCESS_TOKEN })),
    // مایکت API ِ مصرف ندارد؛ اپ بعد از پاسخِ موفقِ سرور خودش مصرف می‌کند.
    consume: async () => true,
  },
};

/** اپِ فروشگاه این هدر را می‌فرستد؛ بی‌آن رفتار دقیقاً همان قبلی است (سایت، وب، نسخه‌های قدیمیِ اپ). */
export const storeOf = (req) => (Object.hasOwn(STORES, req.headers["x-store"] ?? "") ? req.headers["x-store"] : null);

/** کلیدِ یکتای ردیفِ payments: یک خرید فقط یک بار اعتبار می‌دهد. */
export const storeAuthority = (store, token) => `${store}:${token}`;
export const isStoreAuthority = (a) => typeof a === "string" && Object.keys(STORES).some((s) => a.startsWith(`${s}:`));
