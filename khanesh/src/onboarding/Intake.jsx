import { useState, useEffect } from "react";
import { payHeaders } from "../userPlan.js";
import { apiHeaders } from "../deviceId.js";
import { useNavigate, useParams, Navigate, useSearchParams, Link } from "react-router-dom";
import OnbShell from "./OnbShell.jsx";
import Icon from "./icons.jsx";
import { normalizeDigits, toFaDigits } from "../digits.js";
import { CONDITIONS, NONE_ID } from "../conditions.js";
import {
  loadProfile, saveProfile, createMember, emptyProfile, AGE_RANGE, AGE_UNIT_FA, ageInYears, pregnancyEligible, ageIsStale, currentGestWeeks, GEST_RANGE,
  BIRTH_GA_OPTIONS, asksBirthGA,
} from "./profileStore.js";

// ============================================================
// پرسش‌های آغازین (specs/011، US2) — یک کارتِ واحد: نام، جنسیت، سن (با واحد)، بارداری، بیماری‌های زمینه‌ای.
// پیش‌تر چهار صفحهٔ پشت‌سرهم بود؛ حالا همه در یک نگاه پر می‌شود و با یک PATCH ذخیره می‌شود
// (سرور هر ترکیبی از فیلدها را می‌پذیرد). مسیرِ «/app/intake/:step» برای سازگاری مانده؛ گام نادیده گرفته می‌شود.
// «?edit=1» یعنی از پروفایل آمده و بعد از ذخیره به آن برمی‌گردد.
// ⚠️ سن واحد دارد (سال/ماه/روز): بازه‌های نوزاد و شیرخوار به آن بسته‌اند (research R5).
// ⚠️ بارداری فقط برای زنِ ۱۰ سال و بالاتر پرسیده می‌شود؛ موتور با آن کفِ هموگلوبین را تنظیم می‌کند.
// ⚠️ بیماری‌ها باید *جواب داده شوند* (حتی «هیچ‌کدام»)؛ «جواب نداده» با «ندارم» یکی نیست (conditionsAnswered).
// ============================================================

const STEPS = ["name", "sex", "age", "conditions"];

export default function Intake() {
  const { step } = useParams();
  const [search] = useSearchParams();
  const isNew = search.get("member") === "new";   // عضوِ تازهٔ خانواده: فرمِ خالی، ذخیره با POST
  const editing = search.get("edit") === "1" || isNew;
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [loadErr, setLoadErr] = useState("");

  useEffect(() => {
    let alive = true;
    if (isNew) { setProfile(emptyProfile()); return undefined; }
    loadProfile().then((p) => alive && setProfile(p)).catch((e) => alive && setLoadErr(e.message));
    return () => { alive = false; };
  }, [isNew]);

  if (!STEPS.includes(step)) return <Navigate to="/app" replace />;
  if (loadErr) return <OnbShell variant="intake" title="پروفایل باز نشد" lede={loadErr} />;
  if (!profile) return <div className="onb" dir="rtl" aria-busy="true" />;

  const onSave = async (patch, planId) => {
    if (isNew) { await createMember(patch); navigate("/profile"); return; }
    await saveProfile(patch);
    if (planId) {
      // پلن انتخاب‌شده ⇒ درگاه؛ بعد از پرداخت صفحهٔ تأیید به /app برمی‌گردد.
      const res = await fetch("/api/payment/request", { method: "POST", headers: payHeaders(), body: JSON.stringify({ planId }) });
      const d = await res.json().catch(() => null);
      if (res.status === 401) { window.location.assign("/app"); return; }
      if (!d?.paymentUrl) throw new Error(d?.error || "اتصال به درگاه پرداخت برقرار نشد. دوباره تلاش کنید.");
      window.location.href = d.paymentUrl;
      return;
    }
    navigate(editing ? "/profile" : "/app/start");
  };
  return <IntakeCard profile={profile} editing={editing} isNew={isNew} upgrade={search.get("upgrade") === "1"} initialPlan={search.get("plan") || ""} onSave={onSave} onBack={editing ? () => navigate("/profile") : null} />;
}

function IntakeCard({ profile, editing, isNew, upgrade, initialPlan, onSave, onBack }) {
  const [first, setFirst] = useState(profile.firstName || "");
  const [last, setLast] = useState(profile.lastName || "");
  const [sex, setSex] = useState(profile.sex || "");
  const [value, setValue] = useState(profile.ageValue != null ? String(profile.ageValue) : "");
  const [unit, setUnit] = useState(profile.ageUnit || "year");
  const [pregnant, setPregnant] = useState(!!profile.pregnant);
  const [gest, setGest] = useState(profile.gestWeeks != null ? String(currentGestWeeks(profile) ?? profile.gestWeeks) : "");
  const [birthGA, setBirthGA] = useState(profile.birthGA ?? null);   // P199
  const [sel, setSel] = useState(() => new Set(profile.conditionsAnswered && !profile.conditions?.length ? [NONE_ID] : profile.conditions ?? []));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [planInfo, setPlanInfo] = useState(null); // از سرور: { needsPlan, paymentApplies, plans[] }
  const [planId, setPlanId] = useState(upgrade ? initialPlan : "");
  // بی‌پلن: همهٔ پلن‌ها. ارتقا (?upgrade=1): فقط بالاتر از پلن فعال. در غیر این صورت فقط نام پلن فعال.
  const currentPrice = planInfo?.plans?.find((p) => p.id === planInfo.planId)?.price ?? 0;
  const pickable = !planInfo ? [] : planInfo.needsPlan ? planInfo.plans : upgrade ? planInfo.plans.filter((p) => p.price > currentPrice) : [];
  const pickedPlan = pickable.some((p) => p.id === planId) ? planId : "";
  useEffect(() => {
    let token = null;
    try { token = localStorage.getItem("auth_token"); } catch { /* حالت خصوصی */ }
    if (!token || editing) return;
    fetch("/api/plan", { headers: apiHeaders() })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d?.paymentApplies) setPlanInfo(d); })
      .catch(() => {});
  }, [editing]);

  const n = /^\d+$/.test(value) ? Number(value) : NaN;
  const [lo, hi] = AGE_RANGE[unit];
  const draft = { sex, ageValue: n, ageUnit: unit };
  const canPregnant = Number.isFinite(n) && pregnancyEligible(draft);
  const months = Number.isFinite(n) ? (ageInYears(draft) ?? 99) * 12 : null;
  const askGA = asksBirthGA(draft);

  const toggle = (id) => setSel((s) => {
    const next = new Set(s);
    if (id === NONE_ID) return next.has(NONE_ID) ? new Set() : new Set([NONE_ID]);
    next.delete(NONE_ID);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  async function submit(e) {
    e.preventDefault();
    if (!first.trim()) return setErr("نام را وارد کنید.");
    if (!last.trim()) return setErr("نام خانوادگی را وارد کنید.");
    if (!sex) return setErr("جنسیت را انتخاب کنید.");
    if (!Number.isInteger(n) || n < lo || n > hi) {
      return setErr(`سن را به‌صورتِ عددی بین ${toFaDigits(lo)} و ${toFaDigits(hi)} ${AGE_UNIT_FA[unit]} وارد کنید.`);
    }
    const g = gest.trim() === "" ? null : Number(normalizeDigits(gest.trim()));
    if (canPregnant && pregnant && g != null && !(Number.isInteger(g) && g >= GEST_RANGE[0] && g <= GEST_RANGE[1])) {
      return setErr(`هفتهٔ بارداری را عددی بین ${toFaDigits(GEST_RANGE[0])} و ${toFaDigits(GEST_RANGE[1])} وارد کنید، یا خالی بگذارید.`);
    }
    if (sel.size === 0) return setErr("بیماریِ زمینه‌ای را انتخاب کنید، یا «هیچ‌کدام».");
    if (planInfo?.needsPlan && !pickedPlan) return setErr("یکی از پلن‌ها را انتخاب کنید.");
    setBusy(true); setErr("");
    try {
      await onSave({
        firstName: first.trim().slice(0, 50), lastName: last.trim().slice(0, 50), sex,
        ageValue: n, ageUnit: unit, pregnant: canPregnant && pregnant, gestWeeks: canPregnant && pregnant ? g : null, gestRecordedAt: canPregnant && pregnant && g != null ? Date.now() : null, birthGA: askGA ? birthGA : null, conditions: [...sel],
      }, pickedPlan || null);
    } catch (e2) {
      setErr(e2.message || "ذخیره انجام نشد. دوباره تلاش کنید.");
      setBusy(false);
    }
  }

  return (
    <OnbShell
      variant="intake" onBack={onBack} title={isNew ? "عضوِ تازهٔ خانواده" : "چند نکته دربارهٔ شما"}
      lede={ageIsStale(profile)
        ? "سنی که قبلاً به روز یا ماه وارد کرده‌اید از یک هفته پیش است. سنِ امروز را وارد کنید؛ محدوده‌های نوزاد هفته‌به‌هفته عوض می‌شوند."
        : "برای تفسیرِ دقیق‌تر. نام فقط برای خطاب‌کردنِ شماست و هرگز همراهِ آزمایش برای تحلیل فرستاده نمی‌شود."}
    >
      <form className="onb-card ik" onSubmit={submit} noValidate>
        {profile.phone && (
          <div className="onb-phone-badge" style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "6px 12px", background: "var(--brand-soft, #f0fdfa)", borderRadius: "8px", fontSize: "0.85rem", color: "var(--brand, #0f766e)", marginBottom: "0.8rem", width: "fit-content", border: "1px solid var(--line, #e2e8f0)" }}>
            <Icon name="phone" size={16} />
            <span>شماره پرونده:</span>
            <bdi style={{ fontWeight: 600 }}>{toFaDigits(profile.phone)}</bdi>
          </div>
        )}
        <div className="ik-names">
          <div className="onb-field">
            <label className="onb-label" htmlFor="fn">نام</label>
            <input id="fn" className="onb-input" value={first} maxLength={50} autoComplete="given-name" autoFocus
              onChange={(e) => setFirst(e.target.value)} aria-invalid={(err && !first.trim()) || undefined} />
          </div>
          <div className="onb-field">
            <label className="onb-label" htmlFor="ln">نام خانوادگی</label>
            <input id="ln" className="onb-input" value={last} maxLength={50} autoComplete="family-name"
              onChange={(e) => setLast(e.target.value)} aria-invalid={(err && first.trim() && !last.trim()) || undefined} />
          </div>
        </div>

        <div className="onb-field">
          <span className="onb-label" id="sex-l">جنسیت</span>
          <div className="ik-caps" role="group" aria-labelledby="sex-l">
            <button type="button" className="ik-cap" aria-pressed={sex === "female"} onClick={() => setSex("female")}><Icon name="venus" size={18} /> زن</button>
            <button type="button" className="ik-cap" aria-pressed={sex === "male"} onClick={() => setSex("male")}><Icon name="mars" size={18} /> مرد</button>
          </div>
        </div>

        <div className="onb-field">
          <label className="onb-label" htmlFor="age">سن</label>
          <div className="ik-age">
            <input id="age" className="onb-input onb-input--ltr" type="text" inputMode="numeric" value={value}
              placeholder={toFaDigits(30)}
              onChange={(e) => setValue(normalizeDigits(e.target.value).replace(/\D/g, "").slice(0, 3))}
              aria-describedby="age-hint" />
            <div className="ik-caps ik-caps--unit" role="group" aria-label="واحدِ سن">
              {Object.entries(AGE_UNIT_FA).map(([u, fa]) => (
                <button key={u} type="button" className="ik-cap" aria-pressed={unit === u} onClick={() => setUnit(u)}>{fa}</button>
              ))}
            </div>
          </div>
          <p className="onb-note" id="age-hint">{toFaDigits(lo)} تا {toFaDigits(hi)} {AGE_UNIT_FA[unit]}. برای نوزاد و شیرخوار، روز یا ماه را بزنید.</p>
        </div>

        {months != null && months < 6 && (
          // هم‌راستا با موتور (P57/P63).
          <p className="onb-note">
            حالت نوزاد فعال می‌شود — شمارش خون با محدوده‌های مرجع ویژهٔ سن سنجیده می‌شود. گلبول قرمز (RBC) فقط در روزهای ۰ تا ۳ و ۸ تا ۲۸،
            و RDW-CV فقط در ماهِ اول، محدودهٔ نوزادی دارند؛ در بقیهٔ سه ماهِ اول سنجیده نمی‌شوند.
          </p>
        )}

        {askGA && (
          // P199: نمودارِ ساعتیِ بیلی‌روبین با منحنیِ همین دسته سنجیده می‌شود؛ «نمی‌دانم» = همان سنجشِ محتاطانه برای همهٔ نوزادانِ ≥ ۳۵ هفته.
          <div className="onb-field">
            <span className="onb-label" id="bga-l">نوزاد در چند هفتگی به دنیا آمد؟</span>
            <div className="ik-caps" role="group" aria-labelledby="bga-l">
              {BIRTH_GA_OPTIONS.map((o) => (
                <button key={o.v ?? "unknown"} type="button" className="ik-cap" aria-pressed={birthGA === o.v} onClick={() => setBirthGA(o.v)}>{o.fa}</button>
              ))}
            </div>
            <p className="onb-note">برای سنجیدنِ بیلی‌روبین (زردی) با نمودارِ مخصوصِ همان گروه. اگر نمی‌دانید، «نمی‌دانم» را بزنید.</p>
          </div>
        )}

        {canPregnant && (
          <div className="ik-chips" role="group" aria-label="بارداری">
            <button type="button" className="ik-chip" aria-pressed={pregnant} onClick={() => setPregnant((p) => !p)}><Icon name="check" size={14} /> الان باردار هستم</button>
          </div>
        )}

        {canPregnant && pregnant && (
          <div className="onb-field">
            <label className="onb-label" htmlFor="gest-w">هفتهٔ بارداری (اختیاری)</label>
            <input id="gest-w" className="onb-input" inputMode="numeric" autoComplete="off" value={gest}
              onChange={(e) => setGest(e.target.value)} placeholder="مثلاً ۱۲" aria-describedby="gest-h" />
            <p className="onb-note" id="gest-h">اگر هفته را نمی‌دانید خالی بگذارید؛ تفسیر بدونِ آن هم انجام می‌شود.</p>
          </div>
        )}

        <div className="onb-field">
          <span className="onb-label" id="cond-l">بیماریِ زمینه‌ای (هر کدام که پزشک تشخیص داده)</span>
          <div className="ik-chips" role="group" aria-labelledby="cond-l">
            {CONDITIONS.map((c) => (
              <button key={c.id} type="button" className="ik-chip" aria-pressed={sel.has(c.id)} onClick={() => toggle(c.id)}><Icon name="check" size={14} /> {c.fa}</button>
            ))}
            <button type="button" className="ik-chip ik-chip--none" aria-pressed={sel.has(NONE_ID)} onClick={() => toggle(NONE_ID)}><Icon name="check" size={14} /> هیچ‌کدام</button>
          </div>
          <p className="onb-note">بعضی از این‌ها تفسیر را دقیق‌تر می‌کنند؛ نتیجه می‌گوید کدام‌ها لحاظ شد.</p>
        </div>

        {pickable.length > 0 && (
          <div className="pk" role="radiogroup" aria-label="انتخاب پلن">
            <p className="pk-title">{planInfo.needsPlan ? "پلن خود را انتخاب کنید" : "ارتقای پلن (اختیاری)"}</p>
            {pickable.map((p) => (
              <button key={p.id} type="button" role="radio" aria-checked={pickedPlan === p.id} className="pk-opt" onClick={() => setPlanId(p.id)}>
                <span className="pk-dot" aria-hidden="true" />
                <span className="pk-main">
                  <span className="pk-name">{p.name}</span>
                  <span className="pk-sub">{toFaDigits(p.credits)} تفسیر</span>
                </span>
                <span className="pk-price"><b dir="ltr">{toFaDigits(p.price.toLocaleString("en-US"))}</b> تومان</span>
              </button>
            ))}
          </div>
        )}
        {planInfo?.needsPlan && planInfo.hasLatestResult && (
          <Link to="/app/photo?last=1" className="onb-link">مشاهدهٔ آخرین نتیجهٔ شما</Link>
        )}
        {planInfo && !planInfo.needsPlan && (
          <p className="pk-active">
            <span aria-hidden="true">✓</span> پلن فعال: <b>{planInfo.plans.find((p) => p.id === planInfo.planId)?.name.replace(/^پلن\s+/, "") || "—"}</b>
            {planInfo.credits > 0 && <> · {toFaDigits(planInfo.credits)} تفسیر باقی‌مانده</>}
          </p>
        )}

        {err && <p className="onb-err" role="alert">{err}</p>}
        <button type="submit" className="onb-primary" disabled={busy}>{editing ? "ذخیره" : pickedPlan ? "ادامه و پرداخت" : "ادامه"}</button>
      </form>
    </OnbShell>
  );
}
