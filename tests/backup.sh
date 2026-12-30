#!/usr/bin/env bash
# Synthetic drill only. Run as an unprivileged user with PostgreSQL binaries on PATH.
set -euo pipefail
umask 077
root=$(mktemp -d)
unset PGSERVICE PGSERVICEFILE PGHOSTADDR PGOPTIONS PGUSER PGPASSWORD
export PGHOST=$root PGPORT=5432 PGDATABASE=postgres
export RESTIC_REPOSITORY=$root/repo RESTIC_PASSWORD_FILE=$root/key RESTIC_CACHE_DIR=$root/cache
export STORAGE_REMOTE=$root/buckets HEARTBEAT_URL=local-test
initdb -D "$root/db" -A trust >/dev/null
trap 'pg_ctl -D "$root/db" -m fast stop >/dev/null && rm -rf -- "$root"' EXIT
pg_ctl -D "$root/db" -l "$root/log" -o "-k $root -h ''" start
openssl rand -hex 32 > "$root/key"
mkdir -p "$STORAGE_REMOTE"/{documents,service-invoices,vehicle-photos,receipts}
printf test > "$STORAGE_REMOTE/documents/sample"
fixture=$STORAGE_REMOTE
if [[ -n ${TEST_SOURCE:-} ]]; then
  [[ $TEST_SOURCE =~ ^http://127[.]0[.]0[.]1:[0-9]+$ && $TEST_DEST =~ ^http://127[.]0[.]0[.]1:[0-9]+$ ]] || exit 1
  export AWS_ACCESS_KEY_ID=fixture AWS_SECRET_ACCESS_KEY=fixture AWS_DEFAULT_REGION=us-east-1
  export RESTIC_REPOSITORY="s3:$TEST_DEST/vehilo-drill"
  export RCLONE_CONFIG_DRILL_TYPE=s3 RCLONE_CONFIG_DRILL_PROVIDER=Other
  export RCLONE_CONFIG_DRILL_ENDPOINT=$TEST_SOURCE RCLONE_CONFIG_DRILL_ENV_AUTH=false
  export RCLONE_CONFIG_DRILL_ACCESS_KEY_ID=source RCLONE_CONFIG_DRILL_SECRET_ACCESS_KEY=source
  export STORAGE_REMOTE=drill:
  rclone copy "$fixture" "$STORAGE_REMOTE"
fi
restic init >/dev/null
psql -Xq -v ON_ERROR_STOP=1 <<'SQL'
create schema auth;
create schema storage;
create table auth.users(id uuid primary key);
create table auth.sessions(id uuid);
insert into auth.sessions values(gen_random_uuid());
create table auth.identities(user_id uuid references auth.users);
create table profiles(id uuid references auth.users);
create table vehicles(user_id uuid references auth.users);
insert into auth.users values(gen_random_uuid());
insert into auth.identities select * from auth.users;
insert into profiles select * from auth.users;
insert into vehicles select * from auth.users;
create table storage.buckets(id text);
create table storage.objects(bucket_id text,name text,metadata jsonb,version text,updated_at timestamptz);
insert into storage.buckets values ('documents'),('vehicle-photos'),('receipts'),('service-invoices');
insert into storage.objects values ('documents','sample','{"size":4}','1',now());
SQL
scripts/backup.sh
restic restore latest --target "$root/restore"
createdb recovered
grep -v " SCHEMA - public " "$root/restore/contents" > "$root/plan"
pg_restore --exit-on-error -L "$root/plan" -d recovered "$root/restore/database.dump"
test "$(psql -XAt -d recovered -c 'select count(*) from auth.users u join profiles using(id) join auth.identities i on i.user_id=u.id join vehicles v on v.user_id=u.id')" = 1
test "$(psql -XAt -d recovered -c 'select count(*) from auth.sessions')" = 0
cmp "$fixture/documents/sample" "$root/restore/files/documents/sample"
truncate -s 0 "$fixture/documents/sample"
if [[ -n ${TEST_SOURCE:-} ]]; then
  rclone copy "$fixture" "$STORAGE_REMOTE"
fi
if scripts/backup.sh >"$root/negative" 2>&1; then exit 1; fi
grep -q 'Storage inventory mismatch' "$root/negative"
echo 'Restore, account links, file and corruption checks passed'
