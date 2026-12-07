// ============================================================
// کلاینت AvalAI — مرزِ HTTP، جدا از منطقِ درخواست
//
// چرا بیرون کشیده شد: این کد (به‌همراه ترمیمِ JSON) هیچ تستی نداشت، چون
// server.js با import کردنش سرور را بالا می‌آورد. با factory و fetchِ
// تزریق‌شدنی، می‌شود ۴۲۹، تایم‌اوت، پاسخِ بریده و JSONِ خراب را بدون شبکه
// و بدون خرجِ واقعی تست کرد.
//
// رفتار عیناً همان چیزی است که در server.js بود — این جابه‌جایی است، نه
// بازنویسی. هر تغییرِ رفتاری اینجا یعنی باگ.
// ============================================================

/**
 * @param {object} cfg
 * @param {string} cfg.apiKey
 * @param {string} cfg.baseUrl
 * @param {number} cfg.timeoutMs
 * @param {Function} [cfg.fetchImpl]  برای تست تزریق می‌شود
 */
export function createAvalAIClient({ apiKey, baseUrl, timeoutMs, fetchImpl, name = "AvalAI", extraBody = {} }) {
  // شمارشِ قطع‌شدن پاسخ به‌خاطر سقف توکن. در /health دیده می‌شود —
  // قبل از بالا بردن maxTokens اول این را ببین. اگر صفر است، سقف مشکلی
  // ندارد و بالا بردنش فقط هزینه اضافه می‌کند.
  const truncations = {};

  // آخرین شکستِ ارتباط — فقط کدِ خطا، هرگز بدنه یا URL با دادهٔ بیمار.
  // در /health دیده می‌شود تا «خطا داد» بدونِ حدس ریشه‌یابی شود.
  let lastFailure = null;
  // P156: فرادادهٔ آخرین پاسخ (بی‌متن) — برای ریشه‌یابیِ ocr_parse_failed بی‌آنکه محتوای بالینی لاگ شود.
  let lastReply = null;

  async function call({ model, messages, maxTokens = 2000, temperature = 0 }) {
    const doFetch = fetchImpl ?? fetch;
    let upstream;
    try {
      upstream = await doFetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          ...extraBody,
          model,
          messages,
          temperature,
          response_format: { type: "json_object" },
          max_tokens: maxTokens,
        }),
      });
    } catch (err) {
      // ⚠️ هر شکستِ fetch یک «تایم‌اوت» نیست. تا امروز همه — حتی ردشدنِ
      //    فوریِ اتصال (ECONNREFUSED) یا شکستِ DNS (ENOTFOUND) — به
      //    upstream_timeout ترجمه می‌شد و کاربر پیامِ «سرویس خیلی طول کشید»
      //    می‌گرفت؛ یعنی پیام دربارهٔ علت دروغ می‌گفت و ریشه‌یابی (فیلترشکن؟
      //    DNS؟ سرور؟) غیرممکن می‌شد. تنها زمانی که واقعاً تایم‌اوت است،
      //    خودِ AbortSignal.timeout() با name=TimeoutError رد می‌کند.
      const causeCode = err?.cause?.code || err?.code || null;
      const isAbort = err?.name === "AbortError" || err?.name === "TimeoutError";
      console.error(`${name} fetch failed:`, model, err.name, err.message, "Cause:", causeCode || err.cause);
      const e = new Error(isAbort ? "upstream_timeout" : "upstream_unreachable");
      e.model = model;
      // فقط کدِ خطا (مثل ECONNREFUSED) — هرگز بدنه/آدرسِ درخواست.
      e.causeCode = causeCode;
      lastFailure = { code: e.message, causeCode, model, at: new Date().toISOString() };
      throw e;
    }

    if (!upstream.ok) {
      // ⚠️ حریم خصوصی: پاسخ خطای AvalAI ممکن است بخشی از درخواست
      //    (یعنی دادهٔ بالینی بیمار) را echo کند. فقط طول و وضعیت را لاگ کن.
      const errText = await upstream.text().catch(() => "");
      console.error(`${name} error: model=${model} status=${upstream.status} bodyLen=${errText.length}`);

      // ۴۲۹ = محدودیت نرخ. کاربر باید بفهمد «شلوغ است» نه «خراب است».
      if (upstream.status === 429) {
        const e = new Error("upstream_rate_limit");
        e.status = 429;
        // Retry-After اگر داد، به کاربر بگو چقدر صبر کند
        const ra = upstream.headers.get("retry-after");
        e.retryAfter = ra ? Number(ra) : null;
        throw e;
      }

      const e = new Error("upstream_error");
      e.status = upstream.status;
      throw e;
    }

    let data;
    try {
      data = await upstream.json();
    } catch (parseErr) {
      console.error(`${name} invalid JSON on HTTP ${upstream.status}: model=${model}`, parseErr.message);
      const e = new Error("upstream_error");
      e.status = 502;
      lastFailure = { code: e.message, causeCode: "INVALID_JSON", model, at: new Date().toISOString() };
      throw e;
    }

    const finishReason = data?.choices?.[0]?.finish_reason;
    if (finishReason === "length") {
      truncations[model] = (truncations[model] || 0) + 1;
      console.warn(
        `⚠️ ${name} TRUNCATED: model=${model} maxTokens=${maxTokens} ` +
        `usage=${JSON.stringify(data?.usage || {})} — تا حالا ${truncations[model]} بار`
      );
    }

    const content = data?.choices?.[0]?.message?.content || "";
    lastReply = { model, finish: finishReason ?? null, len: content.length, tokens: data?.usage?.completion_tokens ?? null };
    return content || "{}";
  }

  return { call, truncations, get lastFailure() { return lastFailure; }, get lastReply() { return lastReply; } };
}

// ============================================================
// P174: پشتیبانِ خودکار. تا وقتی سرویسِ اصلی جواب می‌دهد رفتار همان قبلی است.
// با اولین شکست، «قطع» علامت می‌خورد و درخواست‌ها مستقیم به پشتیبان می‌روند؛
// سلامتِ اصلی با درخواستِ کوچکِ پس‌زمینه (بی‌دادهٔ بیمار) سنجیده می‌شود تا
// هیچ کاربری منتظرِ سرویسِ قطع نماند.
// ============================================================
// خطای خودِ درخواست؛ سرویسِ دوم هم همین بدنه را رد می‌کند.
const PAYLOAD_STATUS = new Set([400, 413, 415, 422]);

/**
 * @param {object} cfg
 * @param {object} cfg.primary   کلاینتِ اصلی (createAvalAIClient)
 * @param {object} cfg.backup    کلاینتِ پشتیبان
 * @param {object} cfg.probe     کلاینتِ جدای اصلی برای سنجشِ سلامت (شمارنده‌ها را آلوده نکند)
 * @param {object} cfg.modelMap  نامِ مدلِ اصلی → نامِ مدل (یا فهرستِ مدل‌ها، به ترتیب) در پشتیبان. مدلِ بی‌نگاشت پشتیبان ندارد.
 */
export function createFailoverClient({ primary, backup, probe, modelMap, cooldownMs = 30_000, now = Date.now }) {
  let down = false;
  let probing = false;
  let lastProbe = 0;
  let lastReply = null;

  async function run(client, provider, args) {
    const started = now();
    const out = await client.call(args);
    lastReply = client.lastReply;
    console.log(`AI provider=${provider} model=${args.model} ok ms=${now() - started}`);
    return out;
  }

  // سنجشِ سلامتِ اصلی: شکست ⇒ «قطع»، موفقیت ⇒ برگشت. بوتِ سرور هم همین را صدا می‌زند.
  function checkPrimary(model) {
    if (probing) return Promise.resolve();
    probing = true;
    return probe.call({ model, maxTokens: 50, messages: [{ role: "user", content: 'Reply with JSON: {"ok":true}' }] })
      .then(
        () => { if (down) console.log("AI failover: سرویسِ اصلی برگشت"); down = false; },
        () => { if (!down) console.warn("⚠️ AI failover: سرویسِ اصلی جواب نمی‌دهد — روی پشتیبان"); down = true; },
      )
      .finally(() => { probing = false; lastProbe = now(); });
  }

  async function call(args) {
    // P215: نگاشت می‌تواند فهرست باشد؛ مدل‌های پشتیبان به ترتیب امتحان می‌شوند (مدلِ برداشته‌شده یا قطع ⇒ بعدی).
    const alts = [].concat(modelMap[args.model] ?? []);
    if (!alts.length) return run(primary, "avalai", args);
    const viaBackup = async () => {
      let last;
      for (const model of alts) {
        try { return await run(backup, "backup", { ...args, model }); } catch (e) { last = e; }
      }
      throw last;
    };

    if (!down) {
      try {
        return await run(primary, "avalai", args);
      } catch (err) {
        if (PAYLOAD_STATUS.has(err.status)) throw err;
        if (!down) console.warn(`⚠️ AI failover: رفتن روی پشتیبان (${err.status || err.message})`);
        down = true;
        lastProbe = now();
        try { return await viaBackup(); } catch { throw err; }
      }
    }

    if (now() - lastProbe >= cooldownMs) checkPrimary(args.model);
    try {
      return await viaBackup();
    } catch (backupErr) {
      // آخرین شانس: پشتیبان هم نشد، اصلی را امتحان کن.
      try {
        const out = await run(primary, "avalai", args);
        down = false;
        return out;
      } catch { throw backupErr; }
    }
  }

  return {
    call,
    checkPrimary,
    get truncations() { return { ...primary.truncations, ...backup.truncations }; },
    get lastFailure() { return primary.lastFailure ?? backup.lastFailure; },
    get lastReply() { return lastReply; },
    get status() { return { using: down ? "backup" : "primary" }; },
  };
}

// ============================================================
// تلاش برای خواندن JSON، حتی اگر کمی ناقص باشد
// ============================================================
export function safeParseJson(raw) {
  if (!raw) return null;

  try {
    return JSON.parse(raw);
  } catch { /* ادامه */ }

  const cleaned = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch { /* ادامه */ }

  // کامای اضافه — شایع‌ترین خطای مدل‌ها
  // قبلاً به parseError می‌رفت و کاربر تفسیر نمی‌دید. حالا ترمیم می‌شود.
  try {
    return JSON.parse(cleaned.replace(/,(\s*[}\]])/g, "$1"));
  } catch { /* ادامه */ }

  // اگر خروجی نصفه مانده، تا آخرین شیء کامل را برداریم
  const lastComplete = cleaned.lastIndexOf("},");
  if (lastComplete > 0) {
    const candidate = cleaned.slice(0, lastComplete + 1) + "]}";
    try {
      return JSON.parse(candidate);
    } catch { /* ادامه */ }
  }

  return null;
}
