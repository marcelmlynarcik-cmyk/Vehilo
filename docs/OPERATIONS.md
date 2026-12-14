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
