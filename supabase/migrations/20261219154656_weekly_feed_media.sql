-- The publication transaction supplies the editorial order within each week.
alter table tmu_private.entries add column feed_position integer;
grant select(feed_position) on tmu_private.entries to anon;

create or replace function public.tmu_published()
returns table(slug text,week smallint,title text,body text,course text,contribution text,outcome text,photo text,alt text)
language sql stable security invoker set search_path = '' as $$
  select e.slug,e.week,e.title,e.body,e.course,e.contribution,e.outcome,e.photo,e.alt
  from tmu_private.entries e where e.approved is true
  order by e.week desc,e.feed_position nulls last,e.slug
$$;

-- Only reviewed, EXIF-free derivatives. Never store Drive metadata here.
create table tmu_private.web_photos (
  photo text primary key check (photo = encode(sha256(full_image),'hex')),
  full_image bytea not null,
  thumbnail bytea not null
);
alter table tmu_private.web_photos enable row level security;
revoke all on tmu_private.web_photos from public,anon,authenticated;
grant select on tmu_private.web_photos to anon;
grant select,insert on tmu_private.web_photos to service_role;
create policy visible_photos on tmu_private.web_photos for select to anon
using (exists (select 1 from tmu_private.entries e
               where e.approved is true and e.photo=web_photos.photo));

create function public.tmu_photo(photo_id text, small boolean)
returns text language sql stable security invoker set search_path = '' as $$
  select replace(encode(case when small then p.thumbnail else p.full_image end,'base64'),chr(10),'')
  from tmu_private.web_photos p where p.photo=photo_id
    and exists (select 1 from tmu_private.entries e where e.approved and e.photo=p.photo)
$$;
revoke all on function public.tmu_photo(text,boolean) from public,anon,authenticated;
grant execute on function public.tmu_photo(text,boolean) to anon;
notify pgrst,'reload schema';
