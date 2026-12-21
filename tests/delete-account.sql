begin;
do $$
declare
  person uuid := gen_random_uuid();
  other_id uuid := gen_random_uuid();
  own_email text := person::text || '@example.invalid';
  other_email text := other_id::text || '@example.invalid';
begin
  insert into auth.users(id,email,email_confirmed_at,created_at)
  values(person,own_email,now(),now()),(other_id,other_email,now(),now());
  insert into public.vehicles(user_id,name,brand,model,powertrain_type) values(person,'test','test','test','petrol');
  if has_function_privilege('anon','public.delete_own_account(text)','execute') then raise exception 'anonymous'; end if;
  perform set_config('request.jwt.claim.sub','',true);
  if public.delete_own_account(own_email) then raise exception 'missing session'; end if;
  perform set_config('request.jwt.claim.sub',person::text,true);
  perform set_config('request.jwt.claim.role','authenticated',true);
  if public.delete_own_account(other_email) then raise exception 'wrong email'; end if;
  if public.delete_own_account(null) then raise exception 'empty'; end if;
  if not public.delete_own_account(own_email) then raise exception 'failed'; end if;
  if exists(select from auth.users where id=person) or exists(select from public.vehicles where user_id=person) then raise exception 'cascade'; end if;
  if not exists(select from auth.users where id=other_id) then raise exception 'other user'; end if;
  if public.delete_own_account(own_email) then raise exception 'duplicate'; end if;
end $$;
select 'ok' as self_delete;
rollback;
