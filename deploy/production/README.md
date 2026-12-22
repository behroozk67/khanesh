# Production deployment connection

Target: existing Azmayar service at 87.107.130.42. The GitHub-hosted SSH reachability check succeeded on 2026-12-21 (run 50809243327).

## One-time setup by the existing server administrator

Do not run production release until the actual systemd unit, Node version, paths, local runtime files, DB_FILE and backup/restore procedure have been verified. The script supports the standard /opt/khanesh/app and /opt/khanesh/web installation, /etc/khanesh/env and /var/lib/khanesh/database.sqlite. It intentionally refuses an alternative layout. It handles API and website code, not Android APK distribution, service/nginx changes, or database rollback. Preserve existing cron jobs, Hermes access, TLS configuration and patient data.

1. Generate a dedicated Ed25519 key locally on the administrator's machine. Do not reuse the root key or share the private key or server password in chat. Obtain the host public key directly from the authenticated server (e.g. /etc/ssh/ssh_host_ed25519_key.pub) and compare its fingerprint using ssh-keygen.
2. Create an SSH-only account khdeploy (locked password, /bin/bash required for forced command), and a separate locked unprivileged build account khbuild (nologin). The khdeploy home and .ssh directory must be root-owned and not writable by khdeploy; the public authorized_keys file must be readable by SSH (root-owned 0644). Add only the generated public key, prefixed with `restrict,command="/usr/local/bin/khanesh-deploy-gate"`. Do not disable existing SSH authentication or change the firewall.
3. Install gate.sh root:root 0755 at /usr/local/bin/khanesh-deploy-gate and release.sh root:root 0755 at /usr/local/sbin/khanesh-production. Create /opt/khanesh-deploy root:root 0700. Validate syntax and actual deployment assumptions on the server. Use a root-owned sudoers fragment with only the following commands, and validate it with visudo -cf before installing:
   ```
   khdeploy ALL=(root) NOPASSWD: /usr/local/sbin/khanesh-production verify, /usr/local/sbin/khanesh-production deploy *
   ```
   The forced-command gate and root script each validate the exact allowed command and a 40-character commit SHA. No interactive shell or arbitrary command is provided.
4. In GitHub settings for behroozk67/khanesh, create the environment production with deployment branch restrictions allowing only ops/production-deploy and release/production. Restrict branch writes to authorized maintainers. Store the private key as environment secret PROD_SSH_KEY and the authenticated server's known_hosts line as PROD_SSH_KNOWN_HOSTS (IP, key type, public host key). An authenticated gh CLI on the administrator's machine may set the secrets using input redirection; do not print the private key. No secret is stored in Git.
5. Test locally with the deployment key: SSH command verify should succeed and an arbitrary command such as id should be rejected by the gate. Do not execute deploy. Rerun the failed Production release workflow on ops/production-deploy to verify authentication from GitHub and confirm the service is active. Report only success/failure, the verified current commit marker if available, and any architecture mismatch. An unrecorded commit means we have not verified production version; do not guess it.
6. Before the first real release, review the deployment scripts with the actual server environment. Test staging/build/rollback using non-production service/data or a safe rehearsal. Never automatically restore a patient database snapshot over live data. Database schema changes must be compatible with the old code or use a separately reviewed migration/rollback process.

## Future release

Merge reviewed code and the workflow into main (normal review). Advance release/production to the exact tested commit only when a production release is authorized. The workflow runs backend tests/coverage and frontend lint/build, authenticates to the restricted SSH command, and the server stages a clone from release/production matching that commit, builds as khbuild, snapshots SQLite locally, preserves the prior app and web directories, restarts the existing service, checks /api/health, and records the commit after successful health checks. On detected startup/health failure it attempts to restore the previous code. Verify the workflow log and the server commit marker; API health alone is not proof of clinical correctness. Do not force-push or deploy arbitrary branches.

The ops/production-deploy branch performs only a verify command. No production code is deployed from it.
