begin;
do $$
declare
 a uuid:=gen_random_uuid();
 b uuid:=gen_random_uuid();
 c uuid:=gen_random_uuid();
 v uuid:=gen_random_uuid();
 s uuid;
 m date:=date_trunc('month',current_date)::date;
 summary jsonb;
 request jsonb;
 original jsonb;
 entry jsonb:=jsonb_build_object('date',current_date,'km',100,'amount',250,'description','test','quantity',10);
begin
 insert into auth.users(id,email,email_confirmed_at,created_at)
 select id,id::text||'@example.invalid',now(),now() from unnest(array[a,b,c]) id;
 insert into public.vehicles(id,user_id,name,brand,model,powertrain_type,status)
 values(v,a,'test','test','test','petrol','active');
 perform set_config('request.jwt.claim.sub',a::text,true);
 if public.family_change('invite',v,jsonb_build_object('email',b::text||'@example.invalid','mode','read')) is distinct from 'invited' then raise exception 'invite'; end if;
 select id into strict s from public.vehicle_shares where vehicle_id=v;
 request:=jsonb_build_object('share',s,'email',b::text||'@example.invalid','mode','drive');
 select to_jsonb(t) into original from public.vehicle_shares t where id=s;
 if public.family_change('invite',v,request)<>'duplicate' then raise exception 'duplicate'; end if;
 if public.family_change('resend',v,request||'{"email":"other@example.invalid"}')<>'denied'
    or public.family_change('resend',gen_random_uuid(),request)<>'denied' then raise exception 'wrong target'; end if;
 perform set_config('request.jwt.claim.sub',c::text,true);
 if public.family_change('resend',v,request)<>'denied' then raise exception 'non-owner'; end if;
 if public.family_change('accept',s,'{}')<>'denied' or public.family_list()<>'[]' then raise exception 'outsider'; end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 update public.vehicle_shares set expires_at=now()-interval '1 minute' where id=s;
 if public.family_change('accept',s,'{}')<>'denied' then raise exception 'expired'; end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 if public.family_change('resend',v,request)<>'denied' then raise exception 'expired resend'; end if;
 update public.vehicle_shares set expires_at=(original->>'expires_at')::timestamptz where id=s;
 for i in 1..9 loop
   if public.family_change('resend',v,request) is distinct from 'invited' then raise exception 'resend %',i; end if;
 end loop;
 if (select to_jsonb(t) from public.vehicle_shares t where vehicle_id=v) is distinct from original then raise exception 'changed invitation'; end if;
 if public.family_change('resend',v,request)<>'limit'
    or public.family_change('invite',v,request||'{"email":"other@example.invalid"}')<>'limit' then raise exception 'quota'; end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 if public.family_list()->0->>'accepted' is distinct from 'false' or public.family_list()->0->>'km' is not null then raise exception 'pending privacy'; end if;
 if public.family_change('accept',s,'{}')<>'accepted' then raise exception 'accept'; end if;
 if exists(select from public.vehicles where user_id=b) or public.family_list()->0->>'vehicle' is distinct from v::text then raise exception 'guest without cars'; end if;
 if public.family_change('energy',s,entry)<>'denied' or public.family_change('mode',s,'{"mode":"drive"}')<>'denied' then raise exception 'read'; end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 if public.family_change('resend',v,request)<>'denied' then raise exception 'accepted resend'; end if;
 if public.family_change('mode',s,'{"mode":"drive"}')<>'changed' then raise exception 'mode'; end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 if public.family_change('expense',s,entry)<>'saved' or public.family_change('energy',s,entry)<>'saved' then raise exception 'add'; end if;
 if jsonb_array_length(public.family_history(v,0))<>2 or public.family_history(v,0)->0->>'owner'<>'false' or (select current_mileage from public.vehicles where id=v)<>100 then raise exception 'history'; end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 insert into public.expenses(user_id,vehicle_id,date,description,amount,currency,category)
 select a,v,current_date,'owner',10,'CZK','Ostatní' from generate_series(1,21);
 insert into public.expenses(user_id,vehicle_id,date,description,amount,currency,category)
 values(a,v,m-1,'previous',15,'CZK','Ostatní'),(a,v,current_date,'other',5,'EUR','Ostatní');
 summary:=public.family_month(v,m);
 if jsonb_array_length(summary)<>3 or not summary @> '[{"owner":false,"energy":250,"costs":250,"records":2},{"owner":true,"costs":210,"currency":"CZK"},{"owner":true,"costs":5,"currency":"EUR"}]' then raise exception 'month totals %',summary; end if;
 perform set_config('request.jwt.claim.sub',c::text,true);
 if public.family_month(v,m)<>'[]' then raise exception 'outsider totals'; end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 if public.family_month(v,m) is distinct from summary then raise exception 'member totals'; end if;
 update public.vehicles set status='archived' where id=v;
 if public.family_month(v,m)<>'[]' or public.family_change('expense',s,entry)<>'denied' then raise exception 'archived'; end if;
 update public.vehicles set status='active' where id=v;
 perform set_config('request.jwt.claim.sub',a::text,true);
 perform public.family_change('remove',s,'{}');
 if public.family_change('resend',v,request)<>'denied' then raise exception 'removed resend'; end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 if public.family_month(v,m)<>'[]' or public.family_list()<>'[]' or public.family_history(v,0)<>'[]' or public.family_change('expense',s,entry)<>'denied' then raise exception 'revocation'; end if;
end $$;
select 'ok' as family;
rollback;
