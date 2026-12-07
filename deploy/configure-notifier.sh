#!/usr/bin/env bash
# تنظیم متغیرهای اعلان پیام به تلگرام و ایمیل در سرور
#   HOST=<server-ip> SSH_KEY=<path-to-key> bash deploy/configure-notifier.sh
set -euo pipefail
: "${HOST:?HOST را بده}"
KEY="${SSH_KEY:-$HOME/.ssh/id_ed25519}"

BOT_TOKEN="${TELEGRAM_NOTIFY_BOT_TOKEN:-}"
CHAT_ID="${TELEGRAM_NOTIFY_CHAT_ID:-}"
TG_RELAY="${TELEGRAM_API_BASE:-https://api.telegram.org}"
NOTIFY_EMAIL_ADDR="${NOTIFY_EMAIL:-}"
SMTP_USER_VAL="${SMTP_USER:-}"
SMTP_PASS_VAL="${SMTP_PASS:-}"
SMTP_HOST_VAL="${SMTP_HOST:-smtp.gmail.com}"
SMTP_PORT_VAL="${SMTP_PORT:-465}"

{
  [ -n "$BOT_TOKEN" ]         && printf 'TELEGRAM_NOTIFY_BOT_TOKEN=%s\n' "$BOT_TOKEN"
  [ -n "$CHAT_ID" ]           && printf 'TELEGRAM_NOTIFY_CHAT_ID=%s\n' "$CHAT_ID"
  [ -n "$TG_RELAY" ]          && printf 'TELEGRAM_API_BASE=%s\n' "$TG_RELAY"
  [ -n "$NOTIFY_EMAIL_ADDR" ] && printf 'NOTIFY_EMAIL=%s\n' "$NOTIFY_EMAIL_ADDR"
  [ -n "$SMTP_USER_VAL" ]     && printf 'SMTP_USER=%s\n' "$SMTP_USER_VAL"
  [ -n "$SMTP_PASS_VAL" ]     && printf 'SMTP_PASS=%s\n' "$SMTP_PASS_VAL"
  [ -n "$SMTP_HOST_VAL" ]     && printf 'SMTP_HOST=%s\n' "$SMTP_HOST_VAL"
  [ -n "$SMTP_PORT_VAL" ]     && printf 'SMTP_PORT=%s\n' "$SMTP_PORT_VAL"
  true
} | ssh -i "$KEY" -o StrictHostKeyChecking=accept-new -o BatchMode=yes "root@$HOST" 'set -euo pipefail
ENV=/etc/khanesh/env
cp -a "$ENV" "$ENV.bak-$(date +%Y%m%d-%H%M%S)"
TMP=$(mktemp)

# فیلتر متغیرهای قبلی اعلان و افزودن مقادیر جدید بدون ارزیابی شل روی کاراکترهای خاص رمزها
grep -E "^[A-Z0-9_]+=" "$ENV" | grep -vE "^(TELEGRAM_NOTIFY_BOT_TOKEN|TELEGRAM_NOTIFY_CHAT_ID|TELEGRAM_API_BASE|NOTIFY_EMAIL|SMTP_USER|SMTP_PASS|SMTP_HOST|SMTP_PORT)=" > "$TMP" || true
cat >> "$TMP"

chown root:khanesh "$TMP"
chmod 640 "$TMP"
mv "$TMP" "$ENV"
echo "Notifier environment variables configured."
systemctl restart khanesh
sleep 4
systemctl is-active khanesh'
