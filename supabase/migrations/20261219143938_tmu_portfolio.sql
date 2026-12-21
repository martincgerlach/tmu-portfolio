-- Only the local build process can read source materials.
create schema tmu_private;
revoke all on schema tmu_private from public, anon, authenticated;
create table tmu_private.weeks (
  week smallint primary key check (week between 0 and 18),
  folder_id text not null unique check (folder_id ~ '^[A-Za-z0-9_-]+$')
);
create table tmu_private.entries (
  slug text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  week smallint not null references tmu_private.weeks,
  title text not null check (length(trim(title)) > 0),
  body text not null check (length(trim(body)) > 0),
  course text check (course in ('CRI 300','CSE 100','EID 100','GCM 810')),
  contribution text,
  outcome text,
  photo text check (photo ~ '^[a-f0-9]{64}$'),
  alt text,
  approved boolean not null default false,
  check (course is null or (coalesce(trim(contribution),'') <> '' and coalesce(trim(outcome),'') <> '')),
  check (photo is null or coalesce(trim(alt),'') <> '')
);
alter table tmu_private.weeks enable row level security;
alter table tmu_private.entries enable row level security;
revoke all on all tables in schema tmu_private from public, anon, authenticated;
