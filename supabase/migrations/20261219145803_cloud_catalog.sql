grant usage on schema tmu_private to service_role;
grant select,insert,update on tmu_private.weeks,tmu_private.entries to service_role;

create function public.tmu_folders() returns table(week smallint, folder_id text)
language sql stable security invoker set search_path = ''
as $$ select week,folder_id from tmu_private.weeks order by week $$;

create function public.tmu_catalog() returns setof tmu_private.entries
language sql stable security invoker set search_path = ''
as $$ select * from tmu_private.entries where approved order by week desc, slug $$;

create function public.tmu_save(items jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
begin
  if jsonb_typeof(items) is distinct from 'array' then raise exception 'Expected an array'; end if;
  perform pg_advisory_xact_lock(270019);
  update tmu_private.entries set approved=false where approved;
  insert into tmu_private.entries(slug,week,title,body,course,contribution,outcome,photo,alt,approved)
  select slug,week,title,body,course,contribution,outcome,photo,alt,approved
  from jsonb_populate_recordset(null::tmu_private.entries,items)
  on conflict (slug) do update set week=excluded.week,title=excluded.title,
    body=excluded.body,course=excluded.course,contribution=excluded.contribution,
    outcome=excluded.outcome,photo=excluded.photo,alt=excluded.alt,approved=excluded.approved;
  return (select count(*)::integer from tmu_private.entries where approved);
end $$;

revoke all on function public.tmu_folders(), public.tmu_catalog(), public.tmu_save(jsonb) from public,anon,authenticated;
grant execute on function public.tmu_folders(), public.tmu_catalog(), public.tmu_save(jsonb) to service_role;
