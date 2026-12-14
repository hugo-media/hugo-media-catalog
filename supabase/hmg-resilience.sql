-- Issued only by the authenticated bot. Bind a one-use capability to a draft and content hash.
create table hmg_private.photo_permits(
 token uuid primary key default gen_random_uuid(), draft uuid not null, digest text not null,
 expires timestamptz not null default now()+interval '2 minutes');
revoke all on hmg_private.photo_permits from public,anon,authenticated;
create function public.hmg_issue_photo(p_draft uuid,p_digest text) returns uuid
language plpgsql security definer set search_path='' as $$
declare t uuid;
begin
 delete from hmg_private.photo_permits where expires<now();
 insert into hmg_private.photo_permits(draft,digest) values(p_draft,p_digest) returning token into t;
 return t;
end;$$;
revoke all on function public.hmg_issue_photo(uuid,text) from public,anon,authenticated;
grant execute on function public.hmg_issue_photo(uuid,text) to service_role;
create function public.hmg_consume_photo(p_token uuid,p_digest text) returns uuid
language sql security definer set search_path='' as $$
 delete from hmg_private.photo_permits where token=p_token and digest=p_digest and expires>now() returning draft;
$$;
revoke all on function public.hmg_consume_photo(uuid,text) from public,authenticated;
grant execute on function public.hmg_consume_photo(uuid,text) to anon;

-- Independent of public read policies. No credentials, CRM tables or auth records.
create table hmg_private.shop_snapshots(created timestamptz primary key default now(),data jsonb not null);
revoke all on hmg_private.shop_snapshots from public,anon,authenticated,service_role;
create function hmg_private.snapshot_shop() returns void language plpgsql set search_path='' as $$
declare payload jsonb;
begin
 select jsonb_build_object(
 'products',(select jsonb_agg(t) from public.hmg_catalog_products t),
 'reviews',(select jsonb_agg(t) from public.hmg_catalog_reviews t),
 'settings',(select jsonb_agg(t) from public.hmg_catalog_settings t),
 'daily_picks',(select jsonb_agg(t) from public.hmg_catalog_daily_picks t),
 'versions',(select jsonb_agg(t) from public.hmg_catalog_versions t),
 'audit',(select jsonb_agg(t) from public.hmg_catalog_audit t),
 'events',(select jsonb_agg(t) from public.hmg_catalog_events t)
 ) into payload;
 if payload->>'products' is null then raise exception 'Empty catalog';end if;
 insert into hmg_private.shop_snapshots(data) values(payload);
 delete from hmg_private.shop_snapshots where created<now()-interval '7 days';
end;$$;
revoke all on function hmg_private.snapshot_shop() from public,anon,authenticated,service_role;
select hmg_private.snapshot_shop();
select cron.schedule('hmg-shop-snapshot','17 2 * * *','select hmg_private.snapshot_shop()');

-- Limit bursts even when a client bypasses the website.
create index if not exists hmg_session_time_idx on public.hmg_catalog_events(session_id,created_at desc);
create function hmg_private.filter_catalog_events() returns trigger language plpgsql security definer set search_path='' as $$
declare ua text:=coalesce(nullif(current_setting('request.headers',true),'')::jsonb->>'user-agent','');
begin
 if ua ~* '(bot\y|crawler|spider|headlesschrome|facebookexternalhit|lighthouse)' then return null;end if;
 if exists(select from public.hmg_catalog_events where session_id=new.session_id and created_at>now()-interval '1 minute' offset 119) then return null;end if;
 return new;
end;$$;
revoke all on function hmg_private.filter_catalog_events() from public,anon,authenticated;
create trigger hmg_filter_bots before insert on public.hmg_catalog_events for each row execute function hmg_private.filter_catalog_events();
