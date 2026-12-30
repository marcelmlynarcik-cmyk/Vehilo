#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
: "${PGDATABASE:?}" "${RESTIC_REPOSITORY:?}" "${RESTIC_PASSWORD_FILE:?}" "${STORAGE_REMOTE:?}"
: "${HEARTBEAT_URL:?}"
notify() {
  [[ $HEARTBEAT_URL == local-test ]] && return
  curl --proto '=https' -fsS --retry 2 --max-time 15 -o /dev/null "$HEARTBEAT_URL$1"
}
work=$(mktemp -d)
cleanup() {
  local status=$?
  rm -rf -- "$work"
  if (( status )); then notify /fail || true; fi
  exit "$status"
}
trap cleanup EXIT
mkdir "$work/export"
cd "$work/export"
export PGOPTIONS="-c default_transaction_read_only=on"
inventory() {
  psql -XAt -v ON_ERROR_STOP=1 -c "
    select json_build_object('bucket',b.id,'name',o.name,'size',o.metadata->>'size',
      'version',o.version,'updated',o.updated_at)
    from storage.buckets b left join storage.objects o on b.id=o.bucket_id
    order by b.id,o.name"
}
inventory > objects.jsonl
# Keep Auth UUIDs and public foreign keys in the same consistent database snapshot.
pg_dump -Fc -n public -n auth -n storage \
  --exclude-table-data=auth.sessions --exclude-table-data=auth.refresh_tokens \
  --exclude-table-data=auth.one_time_tokens --exclude-table-data=auth.flow_state \
  -f database.dump
pg_restore --list database.dump > contents
for table in 'auth users' 'auth identities' 'public profiles' 'public vehicles' 'storage objects'; do
  grep -Fq " TABLE DATA $table " contents
done
mkdir files
# Destination S3 credentials must never be sent to the source endpoint.
(
  unset AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN AWS_PROFILE
  export AWS_SHARED_CREDENTIALS_FILE=/dev/null AWS_CONFIG_FILE=/dev/null AWS_EC2_METADATA_DISABLED=true
  rclone copy "$STORAGE_REMOTE" files --log-level ERROR
  rclone check "$STORAGE_REMOTE" files --download --log-level ERROR
)
inventory > after.jsonl
cmp objects.jsonl after.jsonl
python3 - <<'PY'
import json
from pathlib import Path
rows = [json.loads(line) for line in Path('objects.jsonl').read_text().splitlines()]
if not {'vehicle-photos','documents','receipts','service-invoices'} <= {r['bucket'] for r in rows}:
    raise SystemExit('Missing bucket')
expected = {r['bucket']+'/'+r['name']: int(r['size']) for r in rows if r['name'] is not None}
actual = {str(p.relative_to('files')): p.stat().st_size for p in Path('files').rglob('*') if p.is_file()}
if expected != actual:
    raise SystemExit('Storage inventory mismatch')
PY
find files database.dump objects.jsonl -type f -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS
restic backup --tag vehilo . --json > "$work/result"
snapshot=$(python3 -c 'import json,sys; print(json.loads(list(sys.stdin)[-1])["snapshot_id"])' < "$work/result")
restic restore "$snapshot" --target "$work/check" --verify
cd "$work/check"
sha256sum --check --quiet SHA256SUMS
pg_restore -f /dev/null database.dump
notify ""
echo "Verified Vehilo snapshot $snapshot"
