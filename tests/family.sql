begin;
do $$
declare
 a uuid:=gen_random_uuid();
 b uuid:=gen_random_uuid();
 c uuid:=gen_random_uuid();
 v uuid:=gen_random_uuid();
 s uuid;
 entry jsonb:=jsonb_build_object('date',current_date,'km',100,'amount',250,'description','test','quantity',10);
begin
 insert into auth.users(id,email,email_confirmed_at,created_at)
 select id,id::text||'@example.invalid',now(),now() from unnest(array[a,b,c]) id;
 insert into public.vehicles(id,user_id,name,brand,model,powertrain_type,status)
 values(v,a,'test','test','test','petrol','active');
 perform set_config('request.jwt.claim.sub',a::text,true);
 if public.family_change('invite',v,jsonb_build_object('email',b::text||'@example.invalid','mode','read')) is distinct from 'invited' then raise exception 'invite'; end if;
 select id into strict s from public.vehicle_shares where vehicle_id=v;
 perform set_config('request.jwt.claim.sub',c::text,true);
 if public.family_change('accept',s,'{}')<>'denied' or public.family_list()<>'[]' then raise exception 'outsider'; end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 update public.vehicle_shares set expires_at=now()-interval '1 minute' where id=s;
 if public.family_change('accept',s,'{}')<>'denied' then raise exception 'expired'; end if;
 update public.vehicle_shares set expires_at=now()+interval '1 day' where id=s;
 if public.family_change('accept',s,'{}')<>'accepted' then raise exception 'accept'; end if;
 if public.family_change('energy',s,entry)<>'denied' or public.family_change('mode',s,'{"mode":"drive"}')<>'denied' then raise exception 'read'; end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 if public.family_change('mode',s,'{"mode":"drive"}')<>'changed' then raise exception 'mode'; end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 if public.family_change('expense',s,entry)<>'saved' or public.family_change('energy',s,entry)<>'saved' then raise exception 'add'; end if;
 if jsonb_array_length(public.family_history(v,0))<>2 or public.family_history(v,0)->0->>'owner'<>'false' or (select current_mileage from public.vehicles where id=v)<>100 then raise exception 'history'; end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.family_change('remove',s,'{}');
 perform set_config('request.jwt.claim.sub',b::text,true);
 if public.family_history(v,0)<>'[]' or public.family_change('expense',s,entry)<>'denied' then raise exception 'revocation'; end if;
end $$;
select 'ok' as family;
rollback;
