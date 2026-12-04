#!/usr/bin/env bash
# اسکریپتِ پیش‌اجرای کرانِ Hermes (پروفایلِ khanesh-review): خروجیِ بی‌هویتِ تفسیرها را از سرورِ اصلی می‌گیرد.
# جای نصب: ~/.hermes/profiles/khanesh-review/scripts/khanesh-fetch.sh
# طرفِ سرورِ اصلی، کلید با command= اجباری فقط scripts/review-export.mjs را اجرا می‌کند (فقط‌خواندنی).
set -u
H="${HERMES_HOME:-$HOME/.hermes/profiles/khanesh-review}"
STATE="$H/review_since"
SINCE="$(cat "$STATE" 2>/dev/null | tr -cd 0-9)"
ERR="$(mktemp)"; trap 'rm -f "$ERR"' EXIT
OUT="$(timeout 90 ssh -q -T -i "$HOME/.ssh/khanesh_review" -o BatchMode=yes -o ConnectTimeout=20 \
  -o StrictHostKeyChecking=accept-new khreview@87.107.130.42 "$SINCE" 2>"$ERR")" || {
  echo "FETCH_FAILED: $(tail -c 300 "$ERR")"; exit 0; }
UNTIL="$(printf %s "$OUT" | python3 -c 'import sys,json; print(json.load(sys.stdin)["window"]["until"])' 2>/dev/null)" || {
  echo "FETCH_FAILED: invalid JSON: $(printf %s "$OUT" | head -c 300)"; exit 0; }
printf %s "$OUT"
# shortcut: state advances once fetched, so a run that later fails in the LLM step skips that window; use `hermes cron run` to redo by hand.
printf %s "$UNTIL" > "$STATE"
