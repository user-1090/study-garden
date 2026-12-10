begin;
create table if not exists public.garden_events (
 owner uuid not null references auth.users on delete cascade,
 seq bigint generated always as identity, body jsonb not null,
 id uuid not null, primary key(owner,id), unique(owner,seq)
);
alter table public.garden_events enable row level security;
drop policy if exists own_events on public.garden_events;
create policy own_events on public.garden_events for select using(auth.uid()=owner);
revoke all on public.garden_events from public,anon,authenticated;
grant select on public.garden_events to authenticated;
create or replace function public.garden_apply(event jsonb) returns text
language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); k text:=event->>'kind'; eid uuid:=(event->>'id')::uuid; bal bigint; delta bigint:=0; original jsonb;
begin
 if uid is null then raise exception 'login required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 if exists(select from public.garden_events where owner=uid and id=eid) then return 'ok'; end if;
 if length(event::text)>64000 or k is null or k not in ('earn','spend','undo','config') then raise exception 'invalid event'; end if;
 if k in ('earn','spend') then
 if coalesce(event->>'xp','') !~ '^[0-9]{1,10}$' or (event->>'xp')::bigint>1000000000 then raise exception 'invalid amount'; end if;
 if k='earn' and (event->>'sec')::bigint>0 and exists (
 select from public.garden_events e
 cross join lateral jsonb_array_elements(coalesce(e.body->'spans',jsonb_build_array(jsonb_build_array((e.body->>'at')::bigint-(e.body->>'sec')::bigint*1000,(e.body->>'at')::bigint)))) prior
 cross join lateral jsonb_array_elements(coalesce(event->'spans',jsonb_build_array(jsonb_build_array((event->>'at')::bigint-(event->>'sec')::bigint*1000,(event->>'at')::bigint)))) incoming
 where e.owner=uid and e.body->>'kind'='earn' and (e.body->>'sec')::bigint>0
 and (prior->>0)::bigint < (incoming->>1)::bigint and (incoming->>0)::bigint < (prior->>1)::bigint
 and not exists(select from public.garden_events u where u.owner=uid and u.body->>'kind'='undo' and u.body->>'target'=e.id::text)
 ) then return 'overlap';end if;
 if k='spend' then delta:=-(event->>'xp')::bigint; end if;
 elsif k='undo' then
 select body into original from public.garden_events where owner=uid and id=(event->>'target')::uuid and body->>'kind' in ('earn','spend');
 if original is null then return 'missing'; end if;
 if exists(select from public.garden_events where owner=uid and body->>'kind'='undo' and body->>'target'=event->>'target') then return 'duplicate';end if;
 if original->>'kind'='earn' then delta:=-(original->>'xp')::bigint;end if;
 end if;
 if delta<0 then
 select coalesce(sum(case when e.body->>'kind'='earn' then 1 else -1 end*(e.body->>'xp')::bigint),0) into bal from public.garden_events e where e.owner=uid and e.body->>'kind' in ('earn','spend') and not exists(select from public.garden_events u where u.owner=uid and u.body->>'kind'='undo' and u.body->>'target'=e.id::text);
 if bal+delta<0 then return 'insufficient';end if;
 end if;
 insert into public.garden_events(owner,body,id) values(uid,event,eid);
 return 'ok';
end $$;
revoke all on function public.garden_apply(jsonb) from public,anon;
grant execute on function public.garden_apply(jsonb) to authenticated;
create or replace function public.garden_restore(expected_seq bigint, changes jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); item jsonb; result text;
begin
 if uid is null then raise exception 'login required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(uid::text,0));
 if (select coalesce(max(seq),0) from public.garden_events where owner=uid) <> expected_seq then
 raise exception '其他设备已更新，请同步后重试'; end if;
 for item in select value from jsonb_array_elements(changes) loop
 result:=public.garden_apply(item);
 if result<>'ok' then raise exception '恢复失败 %',result; end if;
 end loop;
end $$;
revoke all on function public.garden_restore(bigint,jsonb) from public,anon;
grant execute on function public.garden_restore(bigint,jsonb) to authenticated;
commit;