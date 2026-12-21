grant usage on schema tmu_private to anon;
grant select(slug,week,title,body,course,contribution,outcome,photo,alt,approved)
  on tmu_private.entries to anon;
create policy tmu_approved_only on tmu_private.entries for select to anon using (approved is true);
create function public.tmu_published()
returns table(slug text,week smallint,title text,body text,course text,contribution text,outcome text,photo text,alt text)
language sql stable security invoker set search_path = '' as $$
  select e.slug,e.week,e.title,e.body,e.course,e.contribution,e.outcome,e.photo,e.alt
  from tmu_private.entries e where e.approved is true order by e.week desc,e.slug;
$$;
revoke all on function public.tmu_published() from public,authenticated;
grant execute on function public.tmu_published() to anon;
notify pgrst,'reload schema';
