-- Isolated lifecycle exercise. Never commit the synthetic account.
begin;
do $$
declare
  person uuid := gen_random_uuid();
  address_test text := person::text || '@example.invalid';
  stamp timestamptz := now()-interval '25 months';
begin
  insert into auth.users(id,email,email_confirmed_at,created_at) values(person,address_test,now(),now());
  update public.account_activity set active_at=now()-interval '6 months' where user_id=person;
  if not exists(select from public.inactive_accounts() where uid=person and stage='hello') then raise exception 'missing hello'; end if;
  update public.account_activity set active_at=now()-interval '12 months' where user_id=person;
  if not exists(select from public.inactive_accounts() where uid=person and stage='first') then raise exception 'missing first'; end if;
  insert into public.vehicles(user_id,name,brand,model,powertrain_type,status) values(person,'test','test','test','petrol','archived');
  if exists(select from public.inactive_accounts() where uid=person and stage='first') then raise exception 'archived vehicle'; end if;
  update public.account_activity set active_at=stamp,first_at=now()-interval '31 days' where user_id=person;
  if not exists(select from public.inactive_accounts() where uid=person and stage='final') then raise exception 'missing final'; end if;
  if public.retire_account(person,stamp,address_test) then raise exception 'missing notice'; end if;
  update public.account_activity set final_at=now()-interval '6 days' where user_id=person;
  if public.retire_account(person,stamp,address_test) then raise exception 'short notice'; end if;
  update public.account_activity set final_at=now()-interval '8 days' where user_id=person;
  perform set_config('request.jwt.claim.sub',person::text,true);
  perform public.record_activity();
  if public.retire_account(person,stamp,address_test) then raise exception 'returned'; end if;
  update public.account_activity set active_at=stamp,first_at=now()-interval '31 days',final_at=now()-interval '8 days' where user_id=person;
  if not public.retire_account(person,stamp,address_test) then raise exception 'not removed'; end if;
  if exists(select from public.vehicles where user_id=person) then raise exception 'cascade'; end if;
end $$;
select 'ok' as lifecycle;
rollback;
