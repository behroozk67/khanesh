"""دستورهای تلگرامِ بات بازبینی آزمایار (پروفایل khanesh-review) — فقط‌خواندنی، بی‌مدل.

/tafsirha  تعدادِ تفسیرهای ۲۴ ساعتِ اخیر (بدونِ تفسیرهای توسعه‌دهنده؛ فیلتر سمتِ سرورِ اصلی است)
/barresi   اجرای همین حالای کرانِ بازبینی روی ۲۴ ساعتِ اخیر؛ گزارش مثلِ گزارشِ روزانه همین‌جا می‌آید
/menu      فهرستِ دستورها

نصب: ~/.hermes/profiles/khanesh-review/plugins/ و `hermes -p khanesh-review plugins enable khanesh-review-cmds`.
در پروفایلِ default نصب نشود: گیت‌وی دستورِ پلاگین را از پروفایلِ همان بات می‌خواند («Unrecognized slash command»).
نگهبانِ _mine فقط احتیاط است.
"""
from __future__ import annotations

import json
import subprocess
import time
from pathlib import Path

PROFILE = "khanesh-review"
JOB_ID = "f69968d3c459"
HOME = Path.home()
PROFILE_HOME = HOME / ".hermes" / "profiles" / PROFILE
HERMES_BIN = str(HOME / ".local" / "bin" / "hermes")
SSH = ["ssh", "-q", "-T", "-i", str(HOME / ".ssh" / "khanesh_review"), "-o", "BatchMode=yes",
       "-o", "ConnectTimeout=10", "khreview@87.107.130.42"]

MENU = ("📋 دستورهای بات بازبینی آزمایار\n\n"
        "/tafsirha — تعداد تفسیرهای ۲۴ ساعت اخیر\n"
        "/barresi — بررسی مشکلات و باگ ها در ۲۴ ساعت اخیر (گزارش چند دقیقه بعد می آید)\n"
        "/menu — همین فهرست")

FA = str.maketrans("0123456789", "۰۱۲۳۴۵۶۷۸۹")
fa = lambda n: str(n).translate(FA)


def _mine() -> bool:
    try:
        from gateway.session_context import get_session_env
        return get_session_env("HERMES_SESSION_PROFILE") == PROFILE
    except Exception:
        return False


def count_text(rep: dict) -> str:
    fc = rep.get("flag_counts", {})
    lines = [
        "📊 تفسیرهای ۲۴ ساعت اخیر (بدون تفسیرهای خودت)",
        f"کل: {fa(rep.get('total', 0))}",
        f"موفق: {fa(rep.get('completed', 0))}",
        f"ناموفق: {fa(fc.get('failed', 0))}",
        f"پرسش ناسازگاری سن یا جنسیت: {fa(fc.get('patient_mismatch_asked', 0))}",
    ]
    return "\n".join(lines)


def tafsirha(_args: str = ""):
    if not _mine():
        return None
    try:
        out = subprocess.run(SSH + [str(int(time.time()) - 86400)], capture_output=True, text=True, timeout=25)
        return count_text(json.loads(out.stdout))
    except Exception as e:  # شبکه یا JSON — پیامِ کوتاه، نه سکوت
        return f"⚠️ داده از سرور گرفته نشد:\n{type(e).__name__}"


def barresi(_args: str = ""):
    if not _mine():
        return None
    # بی‌فایلِ وضعیت، اسکریپتِ پیش‌اجرا ۲۴ ساعتِ اخیر را می‌گیرد (khanesh-fetch.sh).
    (PROFILE_HOME / "review_since").unlink(missing_ok=True)
    # «cron run» کار را در همان پروسه اجرا می‌کند (~۱–۳ دقیقه) و گیت‌وی پس از ۳۰ ثانیه دستور را رها می‌کند ⇒ جدا و بی‌انتظار.
    try:
        subprocess.Popen([HERMES_BIN, "-p", PROFILE, "cron", "run", JOB_ID], stdin=subprocess.DEVNULL,
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True)
    except OSError:
        return "⚠️ بررسی شروع نشد. دوباره امتحان کن."
    return "🔎 بررسی ۲۴ ساعت اخیر شروع شد. گزارش تا چند دقیقه دیگر همین جا می آید."


def menu(_args: str = ""):
    return MENU if _mine() else None


def register(ctx) -> None:
    ctx.register_command("tafsirha", tafsirha, description="تعداد تفسیرهای ۲۴ ساعت اخیر")
    ctx.register_command("barresi", barresi, description="بررسی مشکلات و باگ ها")
    ctx.register_command("menu", menu, description="فهرست دستورها")
