-- SoundVault Supabase Setup (Run once in Supabase Dashboard -> SQL Editor -> New Query)

-- 1. Create the public 'music' storage bucket
insert into storage.buckets (id, name, public)
values ('music', 'music', true)
on conflict (id) do nothing;

-- 2. Create the tracks metadata table
create table if not exists public.tracks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  artist text not null default 'Unknown Artist',
  album text not null default 'Unknown Album',
  file_path text not null unique,
  size bigint not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Enable access for your personal app (no login required for single-user personal vault)
alter table public.tracks enable row level security;

drop policy if exists "Allow public read tracks" on public.tracks;
create policy "Allow public read tracks"
  on public.tracks for select
  using (true);

drop policy if exists "Allow public insert tracks" on public.tracks;
create policy "Allow public insert tracks"
  on public.tracks for insert
  with check (true);

drop policy if exists "Allow public delete tracks" on public.tracks;
create policy "Allow public delete tracks"
  on public.tracks for delete
  using (true);

-- 4. Storage bucket policies for 'music'
drop policy if exists "Public read music" on storage.objects;
create policy "Public read music"
  on storage.objects for select
  using (bucket_id = 'music');

drop policy if exists "Public upload music" on storage.objects;
create policy "Public upload music"
  on storage.objects for insert
  with check (bucket_id = 'music');

drop policy if exists "Public delete music" on storage.objects;
create policy "Public delete music"
  on storage.objects for delete
  using (bucket_id = 'music');
