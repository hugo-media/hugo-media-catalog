create or replace function public.hmg_watch(p_ok boolean,p_ack text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare s hmg_private.watch_state;db bigint;files bigint;level_db int;level_files int;issue text;backup boolean;
begin
 if p_ack is not null then
  update hmg_private.watch_state set last_alert=p_ack,previous_delivery=now() where id=true;
  return '{}'::jsonb;
 end if;
 update hmg_private.watch_state set failures=case when p_ok then 0 else failures+1 end,
 checked=now(), last_ok=case when p_ok then now() else last_ok end where id=true returning * into s;
 db:=pg_database_size(current_database());
 select coalesce(sum((metadata->>'size')::bigint),0) into files from storage.objects;
 select coalesce(max(x),0) into level_db from unnest(array[50,75,90]) x where db*100>=500000000::bigint*x;
 select coalesce(max(x),0) into level_files from unnest(array[50,75,90]) x where files*100>=1000000000::bigint*x;
 select exists(select from hmg_private.shop_snapshots where created>now()-interval '27 hours') into backup;
 if s.failures=1 then return '{}'::jsonb;end if;
 issue:=concat_ws(' / ',case when s.failures>=2 then 'Сайт або каталог недоступний чи працює з резервної копії' end,
 case when not backup then 'Немає свіжої копії за 27 годин' end,
 case when level_db>0 then 'База даних досягла порога '||level_db||'% від 500 МБ' end,
 case when level_files>0 then 'Storage досяг порога '||level_files||'% від 1 ГБ' end);
 if issue=s.last_alert then return '{}'::jsonb;end if;
 return jsonb_build_object('issue',issue);
end;$$;
select hmg_private.run_watch();
