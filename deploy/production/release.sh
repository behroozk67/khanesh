#!/usr/bin/env bash
# Install root-owned, mode 0755, as /usr/local/sbin/khanesh-production.
# Requires the existing standard installation, reviewed by the operator at bootstrap.
set -euo pipefail
umask 077
export PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
base=/opt/khanesh
private=/opt/khanesh-deploy
repo=https://github.com/behroozk67/khanesh.git
branch=release/production
[[ $EUID -eq 0 ]] || exit 77

health() {
  systemctl is-active --quiet khanesh &&
    curl -fsS --max-time 5 http://127.0.0.1:8787/api/health |
    python3 -c 'import json,sys; d=json.load(sys.stdin); assert d.get("ok") is True and d.get("engine") == "on"'
}
verify() {
  health
  printf 'service=active engine=on commit='
  if [[ -f "$private/current-commit" ]]; then cat "$private/current-commit"; else echo unrecorded; fi
}
if [[ ${1:-} == verify && $# == 1 ]]; then verify; exit; fi
[[ $# == 2 && $1 == deploy && $2 =~ ^[a-f0-9]{40}$ ]] || exit 64
sha=$2
# No new production installation or firewall/SSH/nginx changes from a release.
[[ -d "$private" && ! -L "$private" && "$(stat -c %u:%a "$private")" == '0:700' ]]
exec 9>"$private/lock"
flock -n 9
health
[[ -d "$base/app" && ! -L "$base/app" && -d "$base/web" && ! -L "$base/web" ]]
grep -qx 'DB_FILE=/var/lib/khanesh/database.sqlite' /etc/khanesh/env
[[ -f /var/lib/khanesh/database.sqlite ]]
[[ ! -e "$base/app/.env" && ! -e "$base/app/database.sqlite" ]]
[[ -d "$base/app/node_modules" ]]
# Stage outside the active app. Only the dedicated unprivileged build account runs repo/npm code.
stage=$(mktemp -d /opt/khanesh-build.XXXXXX)
chown khbuild:khbuild "$stage"
cleanup() { rm -rf -- "$stage"; }
trap cleanup EXIT
as_build() { runuser -u khbuild -- env -i HOME="$stage" PATH="$PATH" "$@"; }
as_build git clone --quiet --depth 1 --branch "$branch" "$repo" "$stage/src"
[[ "$(as_build git -C "$stage/src" rev-parse HEAD)" == "$sha" ]]
as_build bash -c 'cd "$1/khanesh" && npm ci --no-audit --no-fund && npm run build' _ "$stage/src"
# Create only tracked backend source, excluding tests, dev-only files and local state.
as_build bash -c '
  set -euo pipefail
  mkdir "$1/app"
  cd "$1/src/khanesh-server"
  tar --exclude=node_modules --exclude=.env --exclude="database.sqlite*" --exclude="analysis-audit.jsonl*" --exclude=.traces --exclude=.tmp --exclude=.hermes --exclude=promptfoo --exclude="*.test.js" --exclude="_p*.mjs" --exclude="probe-*.mjs" -cf - . | tar -xf - -C "$1/app"
  cd "$1/app"
  npm ci --omit=dev --no-audit --no-fund
  if ! node -e "require(\"sqlite3\")"; then npm rebuild sqlite3 --build-from-source; fi
  node -e "require(\"sqlite3\")"
  node --check server.js
' _ "$stage"
[[ -s "$stage/src/khanesh/dist/index.html" && -s "$stage/app/server.js" ]]
# No bundle path may be a symlink. Do not follow package symlinks while changing ownership.
[[ ! -L "$stage/app" && ! -L "$stage/src/khanesh/dist" ]]
chown -hR khanesh:khanesh "$stage/app" "$stage/src/khanesh/dist"
# Keep app readable (no secrets live in /opt/khanesh/app) so khreview/Hermes can run scripts/review-export.mjs.
chmod -R a+rX "$stage/app" "$stage/src/khanesh/dist"
# Directory swaps must be renames on a single filesystem, not cross-device copies.
dev="$(stat -c %d "$base/app")"
for p in "$base/web" "$stage/app" "$stage/src/khanesh/dist" "$private"; do
  [[ "$(stat -c %d "$p")" == "$dev" ]]
done
backup="$private/backup-$(date -u +%Y%m%dT%H%M%S)-${sha:0:12}"
mkdir "$backup"
if [[ -f "$private/current-commit" ]]; then cp "$private/current-commit" "$backup/prior-commit"; fi
# Move only code directories. Database/env/downloads are external. No automatically restored DB.
stopped=0
app_moved=0
web_moved=0
rollback() {
  rc=$?
  trap - ERR INT TERM
  set +e
  if (( stopped )); then
    systemctl stop khanesh
    if (( app_moved )); then
      [[ ! -e "$base/app" ]] || mv "$base/app" "$backup/failed-app"
      mv "$backup/app" "$base/app"
    fi
    if (( web_moved )); then
      [[ ! -e "$base/web" ]] || mv "$base/web" "$backup/failed-web"
      mv "$backup/web" "$base/web"
    fi
    systemctl start khanesh
    printf 'Release failed; restored prior code. Check service and database compatibility.\n' >&2
  fi
  exit "$rc"
}
trap rollback ERR
trap 'false' INT TERM
stopped=1
systemctl stop khanesh
# Snapshot SQLite safely while the API is stopped. Keep it root-readable on the server only.
python3 - "$backup/database.sqlite" <<'PY'
import sqlite3, sys
src=sqlite3.connect("file:/var/lib/khanesh/database.sqlite?mode=ro",uri=True)
dst=sqlite3.connect(sys.argv[1])
src.backup(dst)
dst.close()
src.close()
PY
mv "$base/app" "$backup/app"; app_moved=1
mv "$base/web" "$backup/web"; web_moved=1
mv "$stage/app" "$base/app"
mv "$stage/src/khanesh/dist" "$base/web"
systemctl start khanesh
for i in $(seq 1 15); do if health; then break; fi; sleep 2; done
health
# Commit marker updated only after a healthy start.
printf '%s\n' "$sha" > "$private/current-commit.tmp"
mv "$private/current-commit.tmp" "$private/current-commit"
# Also record /opt/khanesh/app/RELEASE (0644) so read-only review-export.mjs and /taghirat can identify the running commit.
printf '%s\n' "$sha" > "$base/app/RELEASE.tmp"
chown khanesh:khanesh "$base/app/RELEASE.tmp"
chmod 644 "$base/app/RELEASE.tmp"
mv "$base/app/RELEASE.tmp" "$base/app/RELEASE"
stopped=0
trap - ERR INT TERM
verify
