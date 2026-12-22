#!/usr/bin/env bash
# Install root-owned, mode 0755, as /usr/local/bin/khanesh-deploy-gate.
set -euo pipefail
cmd=${SSH_ORIGINAL_COMMAND:-}
case "$cmd" in
  verify) exec sudo -n /usr/local/sbin/khanesh-production verify ;;
  deploy\ *)
    sha=${cmd#deploy }
    [[ "$sha" =~ ^[a-f0-9]{40}$ ]] || exit 64
    exec sudo -n /usr/local/sbin/khanesh-production deploy "$sha"
    ;;
  *) echo 'Only verify and deploy <commit> are allowed.' >&2; exit 64 ;;
esac
