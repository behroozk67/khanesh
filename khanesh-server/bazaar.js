// پرداختِ درون‌برنامه‌ایِ کافه‌بازار — فقط نسخهٔ اپِ بازار. سایت و اپ‌های دیگر همان زرین‌پال‌اند.
// مستند: developers.cafebazaar.ir/fa/guidelines/in-app-billing/api (روش جدید: هدرِ CAFEBAZAAR-PISHKHAN-API-SECRET).

/** شناسهٔ محصولِ تعریف‌شده در پیشخان ⇐ پلن. تعدادِ نوبت را فقط سرور از این نقشه می‌گیرد، نه از کلاینت. */
export const BAZAAR_PRODUCTS = { plan_starter: "starter", plan_empire: "empire", plan_unicorn: "unicorn" };

/** اپِ بازار این هدر را می‌فرستد؛ بی‌آن رفتار دقیقاً همان قبلی است (سایت، وب، نسخه‌های قدیمیِ اپ). */
export const isBazaarClient = (req) => req.headers["x-store"] === "bazaar";

/** کلیدِ یکتای ردیفِ payments: یک خریدِ بازار فقط یک بار اعتبار می‌دهد. */
export const bazaarAuthority = (token) => `bazaar:${token}`;
export const isBazaarAuthority = (a) => typeof a === "string" && a.startsWith("bazaar:");

const base = () => (process.env.BAZAAR_API_BASE || "https://pardakht.cafebazaar.ir/devapi/v2/api").replace(/\/+$/, "");
const pkg = () => process.env.BAZAAR_PACKAGE || "ir.azmayarapp.app";
export const bazaarConfigured = () => !!process.env.BAZAAR_API_SECRET;

async function bazaarFetch(path, init = {}) {
  return fetch(`${base()}${path}`, {
    ...init,
    headers: { "CAFEBAZAAR-PISHKHAN-API-SECRET": process.env.BAZAAR_API_SECRET, "content-type": "application/json", ...init.headers },
    signal: AbortSignal.timeout(15000),
  });
}

/**
 * وضعیتِ یک خرید از سرورِ بازار.
 * ok فقط برای purchaseState=0 (پرداخت‌شده و ریفاندنشده). transient یعنی خطای شبکه/سرور، نه ردِ خرید.
 */
export async function validatePurchase(productId, token) {
  let res;
  try {
    res = await bazaarFetch(`/validate/${encodeURIComponent(pkg())}/inapp/${encodeURIComponent(productId)}/purchases/${encodeURIComponent(token)}/`);
  } catch (e) {
    return { ok: false, transient: true, error: e.message };
  }
  const data = await res.json().catch(() => null);
  if (res.status >= 500 || res.status === 401 || res.status === 403 || !data) return { ok: false, transient: true, error: `http ${res.status}` };
  if (!res.ok) return { ok: false, error: data.error || `http ${res.status}` };
  if (data.purchaseState !== 0) return { ok: false, error: "refunded" };
  return { ok: true, consumed: data.consumptionState === 0, payload: data.developerPayload ?? null };
}

/** مصرفِ خرید تا کاربر دوباره بتواند همان پلن را بخرد. «قبلاً مصرف شده» موفقیت است. */
export async function consumePurchase(token) {
  try {
    const res = await bazaarFetch(`/consume/${encodeURIComponent(pkg())}/purchases/`, { method: "POST", body: JSON.stringify({ token }) });
    if (res.ok) return true;
    const data = await res.json().catch(() => null);
    return data?.error === "already_consumed";
  } catch {
    return false;
  }
}
