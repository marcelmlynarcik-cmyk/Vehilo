# Vehilo operations

## Read-only checks

Run `python3 scripts/check_operations.py` from the repository root in the configured Cloud environment. It uses SUPABASE_ACCESS_TOKEN and VERCEL_TOKEN through their respective API hosts. It reads service health, schema metadata, bucket visibility, deployment metadata and backup listings. It makes no backup and sends no notifications.

- Exit 0 means the configured checks passed, including a listed completed database backup within 36 hours. A restore drill is still necessary.
- Exit 1 means a check failed or could not run. Review any UNKNOWN and REVIEW lines. The policy comparison is intentionally strict. Inspect approved schema changes before updating the expected expressions.
- Exit 2 means only the backup freshness check needs review. Verify restore options and timestamps in Supabase Database Backups. An empty API list does not prove that no provider backup exists.

The command runs on demand. No external scheduler or paging service is configured here.

## Notification monitoring

In Vercel production logs filter for the reminder-push event after the daily 07:00 UTC schedule. Allow for the provider scheduling window. Check the deployment, cron settings and HTTP status if no event appears. A 401 calls for checking the production CRON_SECRET binding. Never paste the token into logs. A 500 calls for checking Supabase availability, VAPID configuration and failed counts before retrying. Running the endpoint can send real messages.

The owner dashboard counts enabled subscriptions and the current outcome of records attempted in the last 24 hours. Counts include immediate sends. Retries update the same record. Deleted subscriptions can remove their history. Acceptance by the push service does not confirm display. A pending record can mean an interrupted request. Investigate before retrying to avoid duplicate messages.

## Recovery drill

1. Confirm a dated restore point in Supabase and record its age. Select an isolated restore target. Keep cron, production OAuth, webhooks and external delivery disabled there.
2. Maintain an independent encrypted copy of Storage objects and a manifest of bucket, path, size and checksum. Database backups cover metadata only. Use a private destination with restricted access, retention and deletion rules. Keep exports outside the repository and build artifacts.
3. Restore the database to the isolated target using provider-supported recovery. Restore matching object versions separately. Compare table counts, bucket settings and object checksums.
4. Use two test accounts to verify owner-only access to vehicle photos, invoices, receipts and documents. Verify signed links expire. Run the reminder tests with mock delivery.
5. Record the backup timestamp, elapsed recovery time, missing data and operator approval before considering any production cutover. Remove temporary copies according to the agreed retention policy.

## Daily encrypted backup (prepared, activation requires infrastructure)

Target a 24-hour recovery point. Use a small always-on Linux host outside Vercel
and Supabase, with PostgreSQL 17 clients, Python 3, rclone, Restic 0.18+, curl
and systemd. The timer runs at 02:15 UTC with up to ten minutes of jitter.
Allow RAM for two full plaintext copies in /run plus cache. Disable swap or
encrypt it. Use a dedicated encrypted volume if the data outgrows tmpfs.

1. Provision a private off-site Restic repository in a separate account with
   immutable versions or an append-only server. Use independent maintenance
   credentials. Escrow the random repository password offline. Check provider
   storage, read, request and egress charges before activation. Each verification
   reads the source twice and restores the entire snapshot once.
2. Install scripts/backup.sh under /opt/vehilo/scripts as root. Create an
   unprivileged vehilo-backup user. Supply /etc/vehilo/backup.env (root 0600)
   with PGHOST, PGPORT, PGUSER, PGDATABASE, PGSSLMODE=verify-full, PGSSLROOTCERT,
   PGPASSFILE, RCLONE_CONFIG, STORAGE_REMOTE, RESTIC_REPOSITORY,
   RESTIC_PASSWORD_FILE, destination credentials and HEARTBEAT_URL. Use absolute
   paths outside home, private credential files and a direct or session pool
   connection. Use a read-only role with complete visibility including RLS,
   Auth and Storage. Test pg_dump access. The rclone S3 remote must point to the
   Supabase project root with all buckets, for example STORAGE_REMOTE=supabase:.
   Restrict and rotate secrets. Never put them in Git or client variables.
3. Initialize the repository once with restic init. Configure an independent
   HTTPS heartbeat accepting success at the configured URL and failure at /fail.
   Require alerts for failure and silence over 30 hours. Never set local-test
   outside synthetic tests. Check actual alert receipt, including a missed job.
4. Install both ops units under /etc/systemd/system, run systemctl daemon-reload,
   then systemctl start vehilo-backup.service. Check the journal, remote
   snapshot ID and heartbeat. Restore from another host before running
   systemctl enable --now vehilo-backup.timer. Confirm the next two scheduled
   runs independently. No production timer or alert is provisioned by Git.
5. Review retention monthly with separate credentials. Start with 14 daily
   and 4 weekly snapshots. Preview restic forget --tag vehilo --group-by tags
   --keep-daily 14 --keep-weekly 4 --dry-run. Respect retention locks and
   deletion obligations. Pruning is never part of the backup job.

### Recovery scope and evidence

The archive contains public, auth and storage in one PostgreSQL snapshot.
It omits session, refresh token, one-time token and flow state rows. Protect
the dump as sensitive personal and authentication data. Storage is separate.
Inventory changes during export fail the job. Empty buckets are recorded.
The daily check restores the exact snapshot, verifies hashes and reads the
archive. Run tests/backup.sh on an isolated Linux test host with initdb,
pg_ctl and openssl on PATH to exercise actual SQL restore with synthetic data.

Monthly, restore a recent remote snapshot in an isolated compatible Supabase
environment. Follow the recovery drill above. Review pg_restore --list and
prepare a selective plan for the target version. Preserve managed schemas,
roles, extensions and triggers. Restore users and identities with original
UUIDs before dependent public rows. Avoid duplicate profile creation by
reviewing signup triggers. Recreate private buckets and policies and upload
files through Storage APIs with their original paths and ownership. Do not
import storage.objects into live Storage. Compare SHA256SUMS, row counts,
ownership, RLS and family permissions, then test fresh Google login using
test credentials. Keep OAuth configuration, deployment secrets and external
integrations in a separate secure recovery inventory. Record recovery time,
snapshot ID, discrepancies and alert results. A local drill cannot establish
provider backup availability, PITR or live recoverability.

### S3 transport rehearsal

Run `python3 tests/backup-s3.py` from the repository root in an isolated
Python environment with moto[server] 5.2.7 and boto3. Use the same CLI tools
as for tests/backup.sh. The test starts two loopback S3 endpoints with
disposable keys, creates the four source buckets, copies an object, backs up
to a separate encrypted Restic repository and restores into a new database.
A size mismatch must fail the next export. This does not test vendor access,
TLS, billing, immutable retention or external alerts.

For production, configure dedicated Supabase S3 credentials in the protected
rclone config with env_auth=false. Never use destination keys for rclone.
Use a private bucket in a separate account. For Cloudflare R2 Standard,
use the exact S3 endpoint shown for the selected jurisdiction, for example
RESTIC_REPOSITORY=s3:https://ACCOUNT.eu.r2.cloudflarestorage.com/BUCKET
for EU jurisdiction. Scope AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY to
the destination bucket only. Keep the Restic password in a different vault.
Verify retention independently. A writable bucket alone does not protect
against deletion. Avoid a blanket retention lock on Restic's locks/ prefix.

Forecast monthly traffic before enabling the timer. At 30 runs, copying and
checking every source object consumes roughly 60 times the Storage size in
source reads, plus database exports. Restoring every snapshot reads about
30 times a full backup from the destination. Monitor both providers' quotas.
