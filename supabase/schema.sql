create extension if not exists "pgcrypto";

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')
  )
  on conflict (id) do update
  set
    email = excluded.email,
    name = coalesce(public.profiles.name, excluded.name),
    updated_at = now();

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;
revoke all on function public.handle_new_user() from anon;
revoke all on function public.handle_new_user() from authenticated;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  email text,
  currency text not null default 'EUR',
  distance_unit text not null default 'kilometers',
  fuel_volume_unit text not null default 'liters',
  energy_unit text not null default 'kWh',
  consumption_format text not null default 'L/100 km',
  electric_consumption_format text not null default 'kWh/100 km',
  language text not null default 'cs',
  theme text not null default 'system',
  default_reminder_notify_before_days integer not null default 14 check (default_reminder_notify_before_days >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  brand text not null,
  model text not null,
  generation text,
  trim text,
  year integer check (year is null or year between 1900 and 2100),
  vin text,
  license_plate text,
  powertrain_type text not null check (powertrain_type in ('petrol', 'diesel', 'hybrid', 'plug_in_hybrid', 'electric', 'lpg', 'cng')),
  fuel_type text,
  transmission text check (transmission is null or transmission in ('manual', 'automatic')),
  body_type text,
  engine text,
  power text,
  battery_capacity_kwh numeric check (battery_capacity_kwh is null or battery_capacity_kwh >= 0),
  fuel_tank_size numeric check (fuel_tank_size is null or fuel_tank_size >= 0),
  lpg_cng_tank_size numeric check (lpg_cng_tank_size is null or lpg_cng_tank_size >= 0),
  purchase_date date,
  purchase_mileage integer check (purchase_mileage is null or purchase_mileage >= 0),
  current_mileage integer not null default 0 check (current_mileage >= 0),
  purchase_price numeric check (purchase_price is null or purchase_price >= 0),
  current_value numeric check (current_value is null or current_value >= 0),
  currency text not null default 'EUR',
  insurance_provider text,
  primary_driver text,
  status text not null default 'active' check (status in ('active', 'sold', 'archived')),
  notes text,
  photo_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
add column if not exists default_reminder_notify_before_days integer not null default 14 check (default_reminder_notify_before_days >= 0);

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  date date not null,
  category text not null,
  description text not null,
  amount numeric not null check (amount >= 0),
  currency text not null default 'EUR',
  mileage integer check (mileage is null or mileage >= 0),
  payment_method text,
  notes text,
  receipt_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.energy_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  date date not null,
  mileage integer not null check (mileage >= 0),
  entry_type text not null check (entry_type in ('fuel', 'charging', 'lpg', 'cng')),
  fuel_type text check (fuel_type is null or fuel_type in ('petrol', 'diesel', 'lpg', 'cng', 'electricity')),
  quantity numeric not null check (quantity >= 0),
  quantity_unit text not null check (quantity_unit in ('liters', 'kWh', 'kg', 'gallons')),
  total_price numeric not null check (total_price >= 0),
  unit_price numeric check (unit_price is null or unit_price >= 0),
  full_tank boolean,
  full_charge boolean,
  fuel_station text,
  charging_location text,
  charging_type text check (charging_type is null or charging_type in ('home', 'workplace', 'public_ac', 'public_dc', 'other')),
  charging_provider text,
  battery_before_percent integer check (battery_before_percent is null or battery_before_percent between 0 and 100),
  battery_after_percent integer check (battery_after_percent is null or battery_after_percent between 0 and 100),
  driving_type text check (driving_type is null or driving_type in ('city', 'highway', 'mixed')),
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.service_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  date date not null,
  mileage integer not null check (mileage >= 0),
  service_type text not null,
  provider text,
  description text not null,
  parts_changed text,
  labor_cost numeric check (labor_cost is null or labor_cost >= 0),
  parts_cost numeric check (parts_cost is null or parts_cost >= 0),
  total_cost numeric not null check (total_cost >= 0),
  currency text not null default 'EUR',
  warranty_until_date date,
  warranty_until_mileage integer check (warranty_until_mileage is null or warranty_until_mileage >= 0),
  invoice_url text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.reminders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  type text not null check (type in ('date', 'mileage', 'combined')),
  title text not null,
  category text not null,
  due_date date,
  last_done_date date,
  last_done_mileage integer check (last_done_mileage is null or last_done_mileage >= 0),
  interval_days integer check (interval_days is null or interval_days >= 0),
  interval_months integer check (interval_months is null or interval_months >= 0),
  interval_years integer check (interval_years is null or interval_years >= 0),
  interval_km integer check (interval_km is null or interval_km >= 0),
  next_due_date date,
  next_due_mileage integer check (next_due_mileage is null or next_due_mileage >= 0),
  notify_before_days integer check (notify_before_days is null or notify_before_days >= 0),
  notify_before_km integer check (notify_before_km is null or notify_before_km >= 0),
  status text not null default 'upcoming' check (status in ('ok', 'upcoming', 'due_soon', 'overdue', 'done')),
  repeat_interval text,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  name text not null,
  category text not null,
  issue_date date,
  expiration_date date,
  file_url text,
  notes text,
  status text not null default 'valid' check (status in ('valid', 'expiring_soon', 'expired')),
  created_at timestamptz not null default now()
);

alter table public.reminders
add column if not exists document_id uuid references public.documents(id) on delete cascade;

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null check (length(endpoint) > 0),
  subscription jsonb not null,
  user_agent text,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reminder_push_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  reminder_id uuid not null references public.reminders(id) on delete cascade,
  push_subscription_id uuid not null references public.push_subscriptions(id) on delete cascade,
  notification_key text not null check (length(notification_key) > 0),
  success boolean not null default false,
  error text,
  sent_at timestamptz not null default now()
);

create index if not exists vehicles_user_id_idx on public.vehicles(user_id);
create index if not exists expenses_user_vehicle_date_idx on public.expenses(user_id, vehicle_id, date desc);
create index if not exists energy_entries_user_vehicle_date_idx on public.energy_entries(user_id, vehicle_id, date desc);
create index if not exists service_entries_user_vehicle_date_idx on public.service_entries(user_id, vehicle_id, date desc);
create index if not exists reminders_user_vehicle_status_idx on public.reminders(user_id, vehicle_id, status);
create index if not exists reminders_document_id_idx on public.reminders(document_id);
create index if not exists documents_user_vehicle_status_idx on public.documents(user_id, vehicle_id, status);
create index if not exists expenses_vehicle_id_idx on public.expenses(vehicle_id);
create index if not exists energy_entries_vehicle_id_idx on public.energy_entries(vehicle_id);
create index if not exists service_entries_vehicle_id_idx on public.service_entries(vehicle_id);
create index if not exists reminders_vehicle_id_idx on public.reminders(vehicle_id);
create index if not exists documents_vehicle_id_idx on public.documents(vehicle_id);
create unique index if not exists push_subscriptions_user_endpoint_key on public.push_subscriptions(user_id, endpoint);
create index if not exists push_subscriptions_user_enabled_idx on public.push_subscriptions(user_id, enabled);
create unique index if not exists reminder_push_notifications_once_idx on public.reminder_push_notifications(reminder_id, push_subscription_id, notification_key);
create index if not exists reminder_push_notifications_user_sent_idx on public.reminder_push_notifications(user_id, sent_at desc);

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists set_vehicles_updated_at on public.vehicles;
create trigger set_vehicles_updated_at
before update on public.vehicles
for each row execute function public.set_updated_at();

drop trigger if exists set_push_subscriptions_updated_at on public.push_subscriptions;
create trigger set_push_subscriptions_updated_at
before update on public.push_subscriptions
for each row execute function public.set_updated_at();

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.vehicles enable row level security;
alter table public.expenses enable row level security;
alter table public.energy_entries enable row level security;
alter table public.service_entries enable row level security;
alter table public.reminders enable row level security;
alter table public.documents enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.reminder_push_notifications enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.vehicles to authenticated;
grant select, insert, update, delete on public.expenses to authenticated;
grant select, insert, update, delete on public.energy_entries to authenticated;
grant select, insert, update, delete on public.service_entries to authenticated;
grant select, insert, update, delete on public.reminders to authenticated;
grant select, insert, update, delete on public.documents to authenticated;

revoke all on public.push_subscriptions from public;
revoke all on public.push_subscriptions from anon;
revoke all on public.push_subscriptions from authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

revoke all on public.reminder_push_notifications from public;
revoke all on public.reminder_push_notifications from anon;
revoke all on public.reminder_push_notifications from authenticated;

create policy "profiles_select_own" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "profiles_delete_own" on public.profiles for delete to authenticated using ((select auth.uid()) = id);

create policy "vehicles_select_own" on public.vehicles for select to authenticated using ((select auth.uid()) = user_id);
create policy "vehicles_insert_own" on public.vehicles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "vehicles_update_own" on public.vehicles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "vehicles_delete_own" on public.vehicles for delete to authenticated using ((select auth.uid()) = user_id);

create policy "expenses_select_own" on public.expenses for select to authenticated using ((select auth.uid()) = user_id);
create policy "expenses_insert_own" on public.expenses for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "expenses_update_own" on public.expenses for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "expenses_delete_own" on public.expenses for delete to authenticated using ((select auth.uid()) = user_id);

create policy "energy_entries_select_own" on public.energy_entries for select to authenticated using ((select auth.uid()) = user_id);
create policy "energy_entries_insert_own" on public.energy_entries for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "energy_entries_update_own" on public.energy_entries for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "energy_entries_delete_own" on public.energy_entries for delete to authenticated using ((select auth.uid()) = user_id);

create policy "service_entries_select_own" on public.service_entries for select to authenticated using ((select auth.uid()) = user_id);
create policy "service_entries_insert_own" on public.service_entries for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "service_entries_update_own" on public.service_entries for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "service_entries_delete_own" on public.service_entries for delete to authenticated using ((select auth.uid()) = user_id);

create policy "reminders_select_own" on public.reminders for select to authenticated using ((select auth.uid()) = user_id);
create policy "reminders_insert_own" on public.reminders for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "reminders_update_own" on public.reminders for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "reminders_delete_own" on public.reminders for delete to authenticated using ((select auth.uid()) = user_id);

create policy "documents_select_own" on public.documents for select to authenticated using ((select auth.uid()) = user_id);
create policy "documents_insert_own" on public.documents for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "documents_update_own" on public.documents for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "documents_delete_own" on public.documents for delete to authenticated using ((select auth.uid()) = user_id);

create policy "push_subscriptions_select_own" on public.push_subscriptions for select to authenticated using ((select auth.uid()) = user_id);
create policy "push_subscriptions_insert_own" on public.push_subscriptions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "push_subscriptions_update_own" on public.push_subscriptions for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "push_subscriptions_delete_own" on public.push_subscriptions for delete to authenticated using ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public)
values
  ('vehicle-photos', 'vehicle-photos', false),
  ('receipts', 'receipts', false),
  ('service-invoices', 'service-invoices', false),
  ('documents', 'documents', false)
on conflict (id) do nothing;

create policy "vehicle_files_select_own"
on storage.objects for select to authenticated
using (
  bucket_id in ('vehicle-photos', 'receipts', 'service-invoices', 'documents')
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "vehicle_files_insert_own"
on storage.objects for insert to authenticated
with check (
  bucket_id in ('vehicle-photos', 'receipts', 'service-invoices', 'documents')
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "vehicle_files_update_own"
on storage.objects for update to authenticated
using (
  bucket_id in ('vehicle-photos', 'receipts', 'service-invoices', 'documents')
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id in ('vehicle-photos', 'receipts', 'service-invoices', 'documents')
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "vehicle_files_delete_own"
on storage.objects for delete to authenticated
using (
  bucket_id in ('vehicle-photos', 'receipts', 'service-invoices', 'documents')
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

-- Search Console. Only the server role can access the encrypted grant and report.
create table if not exists public.gsc_connections (
  admin_id uuid primary key references auth.users(id) on delete cascade,
  encrypted_token text not null,
  report jsonb not null
);
alter table public.gsc_connections enable row level security;
revoke all on public.gsc_connections from public, anon, authenticated;
grant select, insert, update, delete on public.gsc_connections to service_role;

-- Authenticated submissions go through the server for quotas and image decoding.
-- Keeping the bounded preview with its report makes retries and account deletion atomic.
create table if not exists public.feedback (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  category text not null check (category in ('bug','idea','comment')),
  message text not null check (char_length(btrim(message)) between 1 and 3000),
  image text check (octet_length(image) between 1 and 600000),
  has_image boolean generated always as (image is not null) stored,
  status text not null default 'new' check (status in ('new','open','resolved')),
  created_at timestamptz not null default now()
);
create index if not exists feedback_created on public.feedback (created_at desc);
create index if not exists feedback_by_user on public.feedback (user_id, created_at desc);
alter table public.feedback enable row level security;
revoke all on public.feedback from public, anon, authenticated;
grant select, insert on public.feedback to service_role;
grant update (status) on public.feedback to service_role;

-- Smart notifications are separate from routine reminder permissions.
alter table public.profiles add column if not exists smart_push boolean not null default false;
alter table public.profiles add column if not exists service_alert_limit integer
  check (service_alert_limit between 1 and 100000000);

create table if not exists public.smart_alert_events (
  user_id uuid not null references auth.users(id) on delete cascade,
  alert_key text not null check (char_length(alert_key) between 1 and 240),
  channel text not null,
  created_at timestamptz not null default now(),
  primary key(user_id, channel, alert_key)
);
alter table public.smart_alert_events enable row level security;
revoke all on public.smart_alert_events from public, anon, authenticated;
grant select, insert, delete on public.smart_alert_events to service_role;
alter table public.profiles add column if not exists monthly_push boolean not null default false;

-- One welcome delivery claim per verified account, accessible only on the server.
create table if not exists public.welcome_emails (
  user_id uuid primary key references auth.users(id) on delete cascade,
  claimed_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending','accepted','failed'))
);
alter table public.welcome_emails enable row level security;
revoke all on public.welcome_emails from public, anon, authenticated;
grant select,insert,update on public.welcome_emails to service_role;

alter table public.profiles add column if not exists monthly_email boolean not null default false;
create table if not exists public.monthly_emails (
  user_id uuid references auth.users(id) on delete cascade,
  month date not null,
  claimed_at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending','accepted','failed')),
  primary key(user_id, month)
);
alter table public.monthly_emails enable row level security;
revoke all on public.monthly_emails from public, anon, authenticated;
grant select,insert,update on public.monthly_emails to service_role;

-- Start a fresh observation period for existing accounts. No historical guesses.
create table if not exists public.account_activity (
  user_id uuid primary key references auth.users(id) on delete cascade,
  active_at timestamptz not null default now(),
  hello_at timestamptz, first_at timestamptz, final_at timestamptz,
  lease_until timestamptz
);
create table if not exists public.retired_files (
  bucket text not null, path text not null, primary key(bucket,path)
);
alter table public.account_activity enable row level security;
alter table public.retired_files enable row level security;
revoke all on public.account_activity,public.retired_files from public,anon,authenticated;
grant select,delete on public.retired_files to service_role;
grant select,update on public.account_activity to service_role;
insert into public.account_activity(user_id) select id from auth.users on conflict do nothing;

create or replace function public.record_activity() returns void
language sql security definer set search_path='' as $$
  insert into public.account_activity(user_id)
  select id from auth.users where id=auth.uid()
  on conflict(user_id) do update set active_at=now(),hello_at=null,first_at=null,final_at=null,lease_until=null
  where account_activity.active_at < now()-interval '10 minutes';
$$;
revoke all on function public.record_activity() from public,anon;
grant execute on function public.record_activity() to authenticated;

create or replace function public.account_visit() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_table_schema='auth' then
    if tg_op='UPDATE' and new.last_sign_in_at is not distinct from old.last_sign_in_at
      and new.email is not distinct from old.email then return null; end if;
    insert into public.account_activity(user_id,active_at) values(new.id,greatest(clock_timestamp(),new.last_sign_in_at))
    on conflict(user_id) do update set active_at=excluded.active_at,hello_at=null,first_at=null,final_at=null,lease_until=null;
  elsif auth.role()='authenticated' then
    perform public.record_activity();
  end if;
  return null;
end $$;
revoke all on function public.account_visit() from public,anon,authenticated;
drop trigger if exists vehilo_sign_in on auth.users;
create trigger vehilo_sign_in after insert or update of last_sign_in_at,email on auth.users
for each row execute function public.account_visit();
do $$
declare tab text;
begin
  foreach tab in array array['profiles','vehicles','expenses','service_entries','energy_entries','documents','reminders','feedback'] loop
    execute format('drop trigger if exists vehilo_activity on public.%I',tab);
    execute format('create trigger vehilo_activity after insert or update or delete on public.%I for each statement execute function public.account_visit()',tab);
  end loop;
end $$;

create or replace function public.inactive_accounts()
returns table(uid uuid,address text,lang text,seen timestamptz,deadline timestamptz,stage text)
language sql stable security definer set search_path='' as $$
  with candidates as (
    select a.*,u.email,p.language,
      greatest(a.active_at+case when exists(select from public.vehicles v where v.user_id=a.user_id)
        then interval '24 months' else interval '12 months' end,
        a.first_at+interval '30 days', a.final_at+interval '7 days') as due
    from public.account_activity a join auth.users u on u.id=a.user_id
    join public.profiles p on p.id=u.id
    where a.active_at+interval '6 months'<=now() and u.email_confirmed_at is not null
      and u.email is not null and (u.last_sign_in_at is null or u.last_sign_in_at<=a.active_at)
      and not exists(select from public.gsc_connections g where g.admin_id=u.id)
  )
  select user_id,email::text,language::text,active_at,due,
    case when lease_until>now() then null
      when first_at is null and due<=now()+interval '30 days' then 'first'
      when first_at is not null and final_at is null and due<=now()+interval '7 days' then 'final'
      when first_at is not null and final_at is not null and due<=now() then 'delete'
      when hello_at is null and first_at is null then 'hello' end
  from candidates order by user_id
$$;
revoke all on function public.inactive_accounts() from public,anon,authenticated;
grant execute on function public.inactive_accounts() to service_role;

-- Lock both records and recompute eligibility inside the deletion transaction.
create or replace function public.retire_account(target uuid, expected timestamptz, expected_email text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  perform 1 from auth.users where id=target for update;
  perform 1 from public.account_activity where user_id=target for update;
  if not exists(select from public.inactive_accounts() where uid=target and seen=expected
    and address=expected_email and stage='delete') then return false; end if;
  insert into public.retired_files(bucket,path)
    select bucket_id,name from storage.objects where split_part(name,'/',1)=target::text
      and bucket_id in ('vehicle-photos','receipts','service-invoices','documents')
      and (owner_id is null or owner_id=target::text)
    on conflict do nothing;
  delete from auth.users where id=target;
  return found;
end $$;
revoke all on function public.retire_account(uuid,timestamptz,text) from public,anon,authenticated;
grant execute on function public.retire_account(uuid,timestamptz,text) to service_role;

-- No caller-supplied user id. A stale form cannot delete a different account.
create or replace function public.delete_own_account(confirmation text)
returns boolean language plpgsql security definer set search_path='' as $$
declare target uuid := auth.uid();
begin
  if target is null or nullif(btrim(confirmation),'') is null then return false; end if;
  perform 1 from auth.users where id=target and lower(email)=lower(btrim(confirmation))
    and email_confirmed_at is not null for update;
  if not found then return false; end if;
  insert into public.retired_files(bucket,path)
    select bucket_id,name from storage.objects where split_part(name,'/',1)=target::text
      and bucket_id in ('vehicle-photos','receipts','service-invoices','documents')
      and (owner_id is null or owner_id=target::text)
    on conflict do nothing;
  delete from auth.users where id=target;
  return found;
end $$;
revoke all on function public.delete_own_account(text) from public,anon;
grant execute on function public.delete_own_account(text) to authenticated;

-- Vehicle sharing is a narrow projection. The original owner-only policies stay in force.
create table if not exists public.vehicle_shares (
 id uuid primary key default gen_random_uuid(),
 vehicle_id uuid not null references public.vehicles on delete cascade,
 owner_id uuid not null references auth.users on delete cascade,
 recipient text not null,
 member_id uuid references auth.users on delete cascade,
 access_mode text not null check(access_mode in ('read','drive')),
 expires_at timestamptz not null default now()+interval '7 days',
 unique(vehicle_id,recipient), unique(vehicle_id,member_id)
);
create index if not exists shares_member on public.vehicle_shares(member_id);
create index if not exists shares_recipient on public.vehicle_shares(recipient);
create table if not exists public.family_quota (
 owner_id uuid primary key references auth.users on delete cascade,
 since timestamptz not null default now(), sent integer not null default 1
);
create table if not exists public.family_authors (
 expense uuid unique references public.expenses on delete cascade,
 energy uuid unique references public.energy_entries on delete cascade,
 driver uuid references auth.users on delete set null,
 check(num_nonnulls(expense,energy)=1)
);
alter table public.vehicle_shares enable row level security;
alter table public.family_quota enable row level security;
alter table public.family_authors enable row level security;
revoke all on public.vehicle_shares,public.family_quota,public.family_authors from public,anon,authenticated;

create or replace function public.family_change(op text, item uuid, payload jsonb)
returns text language plpgsql security definer set search_path='' as $$
declare
 me uuid := auth.uid();
 address text;
 recipient_email text := lower(btrim(payload->>'email'));
 mode_name text := payload->>'mode';
 car public.vehicles%rowtype;
 share public.vehicle_shares%rowtype;
 entry uuid;
 kind text;
 km integer;
 cost numeric;
 volume numeric;
 full_flag boolean;
 day_key date;
begin
 select lower(email) into address from auth.users where id=me and email_confirmed_at is not null;
 if address is null then return 'denied'; end if;
 if op in ('invite','resend') then
   select * into car from public.vehicles where id=item and user_id=me and status='active' for update;
   if not found then return 'denied'; end if;
   if op='resend' then
     perform 1 from public.vehicle_shares
       where id::text=payload->>'share' and owner_id=me and vehicle_id=item
         and recipient=recipient_email and member_id is null and expires_at>now() for update;
     if not found then return 'denied'; end if;
   else
     if mode_name is null or mode_name not in ('read','drive') or recipient_email is null
       or length(recipient_email)>254 or recipient_email !~ '^[^@[:space:],;<>]+@[^@[:space:],;<>]+[.][^@[:space:],;<>]+$'
       or recipient_email=address then return 'invalid'; end if;
     delete from public.vehicle_shares where vehicle_id=item and member_id is null and expires_at<=now();
     if exists(select from public.vehicle_shares where vehicle_id=item and recipient=recipient_email) then return 'duplicate'; end if;
   end if;
   insert into public.family_quota as q(owner_id) values(me)
     on conflict(owner_id) do update set
       sent=case when q.since<=now()-interval '1 day' then 1 else q.sent+1 end,
       since=case when q.since<=now()-interval '1 day' then now() else q.since end
     where q.sent<10 or q.since<=now()-interval '1 day';
   if not found then return 'limit'; end if;
   if op='resend' then return 'invited'; end if;
   insert into public.vehicle_shares(vehicle_id,owner_id,recipient,access_mode)
     values(item,me,recipient_email,mode_name);
   return 'invited';
 end if;
 select * into share from public.vehicle_shares where id=item for update;
 if not found then return 'denied'; end if;
 if op='remove' and (share.owner_id=me or share.member_id=me or
    (share.member_id is null and share.recipient=address)) then
   delete from public.vehicle_shares where id=item;
   return 'removed';
 elsif op='mode' and share.owner_id=me and mode_name in ('read','drive') then
   update public.vehicle_shares set access_mode=mode_name where id=item;
   return 'changed';
 end if;
 select * into car from public.vehicles where id=share.vehicle_id and user_id=share.owner_id and status='active' for update;
 if not found then return 'denied'; end if;
 if op='accept' and share.member_id is null and share.recipient=address and share.expires_at>now() and me<>share.owner_id then
   update public.vehicle_shares set member_id=me where id=item;
   return 'accepted';
 end if;
 if op is null or share.member_id is distinct from me or share.access_mode<>'drive' or op not in ('expense','energy') then return 'denied'; end if;
 day_key := (payload->>'date')::date;
 km := nullif(payload->>'km','')::integer;
 cost := (payload->>'amount')::numeric;
 if day_key is null or day_key > (now() at time zone 'Europe/Prague')::date or day_key < date '1900-01-01'
    or cost is null or cost not between 0 and 100000000 or km not between 0 and 10000000 then return 'invalid'; end if;
 if op='expense' then
   if coalesce(length(btrim(payload->>'description')),0) not between 1 and 120 then return 'invalid'; end if;
   insert into public.expenses(user_id,vehicle_id,date,mileage,description,amount,currency,category)
     values(car.user_id,car.id,day_key,km,btrim(payload->>'description'),round(cost,2),car.currency,
       case when payload->>'category' in ('STK','Parkování','Pojištění','Dálniční známka','Pneumatiky','Mýto','Mytí a detailing')
       then payload->>'category' else 'Ostatní' end) returning id into entry;
   insert into public.family_authors(expense,driver) values(entry,me);
 else
   volume := (payload->>'quantity')::numeric;
   if volume is null or volume not between 0.001 and 100000 or km is null or km<=0 then return 'invalid'; end if;
   full_flag := coalesce((payload->>'full')::boolean,false);
   kind := case when car.powertrain_type='electric' or (car.powertrain_type='plug_in_hybrid' and payload->>'kind'='charging') then 'charging'
      when car.powertrain_type in ('lpg','cng') then car.powertrain_type else 'fuel' end;
   insert into public.energy_entries(user_id,vehicle_id,date,mileage,entry_type,fuel_type,quantity,quantity_unit,total_price,unit_price,full_tank,full_charge)
     values(car.user_id,car.id,day_key,km,kind,case when kind='charging' then 'electricity' else car.fuel_type end,volume,
     case kind when 'charging' then 'kWh' when 'cng' then 'kg' else 'liters' end,round(cost,2),round(cost/volume,2),
     case when kind<>'charging' then full_flag end,case when kind='charging' then full_flag end) returning id into entry;
   insert into public.family_authors(energy,driver) values(entry,me);
 end if;
 if km>car.current_mileage then update public.vehicles set current_mileage=km where id=car.id; end if;
 return 'saved';
end $$;

create or replace function public.family_list()
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'car',v.name,'vehicle',v.id,'mode',s.access_mode,
  'owner',s.owner_id=auth.uid(),'accepted',s.member_id is not null,'active',v.status='active',
  'email',case when s.owner_id=auth.uid() then s.recipient else u.email end,
  'km',case when s.member_id=auth.uid() then v.current_mileage end,
  'currency',v.currency,'power',v.powertrain_type,'expires',s.expires_at) order by v.name,s.recipient),'[]')
 from public.vehicle_shares s join public.vehicles v on v.id=s.vehicle_id and v.user_id=s.owner_id
 join auth.users u on u.id=s.owner_id
 where (s.member_id is not null or s.expires_at>now()) and
   (s.owner_id=auth.uid() or s.member_id=auth.uid() or (s.member_id is null and v.status='active' and
     exists(select from auth.users where id=auth.uid() and email_confirmed_at is not null and lower(email)=s.recipient)))
$$;

create or replace function public.family_history(car_id uuid, page_no integer)
returns jsonb language sql stable security definer set search_path='' as $$
 with car as (
  select v.* from public.vehicles v where v.id=car_id and (v.user_id=auth.uid() or
   (v.status='active' and exists(select from public.vehicle_shares s where s.vehicle_id=v.id and s.owner_id=v.user_id and s.member_id=auth.uid())))
 ), entries as (
  select e.id,e.date,e.created_at,e.description as title,e.amount,e.currency,e.mileage,a.driver,a.expense is null as owner,
    null::numeric quantity,null::text unit
  from car c join public.expenses e on e.vehicle_id=c.id and e.user_id=c.user_id left join public.family_authors a on a.expense=e.id
  union all
  select e.id,e.date,e.created_at,null,e.total_price,c.currency,e.mileage,a.driver,a.energy is null,e.quantity,e.quantity_unit
  from car c join public.energy_entries e on e.vehicle_id=c.id and e.user_id=c.user_id left join public.family_authors a on a.energy=e.id
 ), recent as (select * from entries order by date desc,created_at desc,id limit 21 offset greatest(0,least(page_no,5000))*20)
 select coalesce(jsonb_agg(jsonb_build_object('id',e.id,'date',date,'title',title,'amount',amount,'currency',e.currency,
  'km',mileage,'owner',owner,'author',p.name,'quantity',quantity,'unit',unit) order by date desc,e.created_at desc,e.id),'[]')
 from recent e left join public.profiles p on e.driver=p.id
$$;
revoke all on function public.family_change(text,uuid,jsonb),public.family_list(),public.family_history(uuid,integer) from public,anon;
grant execute on function public.family_change(text,uuid,jsonb),public.family_list(),public.family_history(uuid,integer) to authenticated;

-- Monthly aggregates expose the same records as family_history, without user IDs.
create or replace function public.family_month(car_id uuid, month_start date)
returns jsonb language sql stable security definer set search_path='' as $$
 with car as (
   select v.id,v.user_id,v.currency from public.vehicles v
   where v.id=car_id and (v.user_id=auth.uid() or
     (v.status='active' and exists(select from public.vehicle_shares s
       where s.vehicle_id=v.id and s.owner_id=v.user_id and s.member_id=auth.uid())))
 ), entries as (
   select a.driver,a.expense is null as owner,e.currency,e.amount as costs,0::numeric as energy
   from car c join public.expenses e on e.vehicle_id=c.id and e.user_id=c.user_id
   left join public.family_authors a on a.expense=e.id
   where e.date>=month_start and e.date<month_start+interval '1 month'
   union all
   select a.driver,a.energy is null,c.currency,0::numeric,e.total_price
   from car c join public.energy_entries e on e.vehicle_id=c.id and e.user_id=c.user_id
   left join public.family_authors a on a.energy=e.id
   where e.date>=month_start and e.date<month_start+interval '1 month'
 ), totals as (
   select driver,owner,currency,sum(costs) costs,sum(energy) energy,count(*) records
   from entries group by driver,owner,currency
 )
 select coalesce(jsonb_agg(jsonb_build_object('owner',t.owner,'author',nullif(btrim(p.name),''),
   'currency',t.currency,'costs',t.costs,'energy',t.energy,'records',t.records)
   order by t.currency,t.owner desc,t.costs+t.energy desc,t.driver),'[]'::jsonb)
 from totals t left join public.profiles p on p.id=t.driver
$$;
revoke all on function public.family_month(uuid,date) from public,anon;
grant execute on function public.family_month(uuid,date) to authenticated;
