"""Read-only Vehilo production checks. No customer rows or token values in output."""
import json
import os
import sys
import urllib.request
from datetime import datetime, timezone, timedelta

PROJECT = "https://api.supabase.com/v1/projects/elqjzqufqjwiqsqqwhen/"
TABLES = {"profiles", "vehicles", "expenses", "energy_entries", "service_entries",
          "documents", "reminders", "push_subscriptions"}
LOG = "reminder_push_notifications"
BUCKETS = {"vehicle-photos", "receipts", "service-invoices", "documents"}
COMMANDS = {"SELECT", "INSERT", "UPDATE", "DELETE"}
STORAGE_RULE = ("((bucket_id = ANY (ARRAY['vehicle-photos'::text, 'receipts'::text, "
                "'service-invoices'::text, 'documents'::text])) AND "
                "((storage.foldername(name))[1] = (( SELECT auth.uid() AS uid))::text))")


def request(path, query=None, *, vercel=False):
    url = "https://api.vercel.com/v9/projects/vehilo" if vercel else PROJECT + path
    token = os.environ["VERCEL_TOKEN" if vercel else "SUPABASE_ACCESS_TOKEN"]
    data = json.dumps({"query": query}).encode() if query else None
    req = urllib.request.Request(url, data=data, headers={
        "Authorization": "Bearer " + token, "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=20) as response:
        return json.load(response)


def sql(query):
    return request("database/query/read-only", query)


def policies_match(rows):
    expected = {(name, cmd) for name in TABLES | {"storage.objects"} for cmd in COMMANDS}
    for row in rows:
        key = row["name"], row["cmd"]
        if key not in expected or not row["authenticated"]:
            return False
        expected.remove(key)
        column = "id" if row["name"] == "profiles" else "user_id"
        rule = f"(( SELECT auth.uid() AS uid) = {column})"
        if row["name"] == "storage.objects":
            rule = STORAGE_RULE
        if row["cmd"] != "INSERT" and row["qual"] != rule:
            return False
        if row["cmd"] in {"INSERT", "UPDATE"} and row["with_check"] != rule:
            return False
    return not expected


def permissions():
    rows = sql("""
      select tablename, rowsecurity,
        has_table_privilege('anon',format('public.%I',tablename),'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') anon_access,
        has_table_privilege('authenticated',format('public.%I',tablename),'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') user_access
      from pg_tables where schemaname='public'""")
    return ({row["tablename"] for row in rows} == TABLES | {LOG}
            and all(row["rowsecurity"] and not row["anon_access"] and
                    (row["tablename"] != LOG or not row["user_access"]) for row in rows))


def policies():
    return policies_match(sql("""
      select case when schemaname='storage' then 'storage.objects' else tablename end as name,
        cmd, roles='{authenticated}' as authenticated, qual, with_check
      from pg_policies where schemaname='public' or (schemaname='storage' and tablename='objects')"""))


def storage():
    rows = sql("select id, public from storage.buckets")
    return {r["id"] for r in rows} == BUCKETS and all(not r["public"] for r in rows)


def health():
    rows = request("health?services=auth&services=rest&services=storage")
    return {r["name"] for r in rows if r["status"] == "ACTIVE_HEALTHY"} == {"auth", "rest", "storage"}


def deployment():
    project = request("", vercel=True)
    target = project["targets"]["production"]
    jobs = project["crons"]
    return (target["readyState"] == "READY" and "www.vehilo.eu" in target["alias"]
            and jobs.get("enabledAt") and any(job["path"] == "/api/cron/reminder-push"
            and job["schedule"] == "0 7 * * *" for job in jobs["definitions"]))


def backups():
    info = request("database/backups")
    print("PITR", info.get("pitr_enabled"), "WAL-G", info.get("walg_enabled"))
    cutoff = datetime.now(timezone.utc) - timedelta(hours=36)
    return any(b["status"] == "COMPLETED" and
               datetime.fromisoformat(b["inserted_at"].replace("Z", "+00:00")) >= cutoff
               for b in info["backups"])


def main():
    status = 0
    for check in (health, permissions, policies, storage, deployment, backups):
        try:
            ok = check()
        except Exception as exc:
            print("UNKNOWN", check.__name__, type(exc).__name__, getattr(exc, "code", ""))
            status = 1
            continue
        print("OK" if ok else "REVIEW", check.__name__)
        if not ok:
            status = 2 if check == backups and status == 0 else 1
    return status


if __name__ == "__main__":
    sys.exit(main())
