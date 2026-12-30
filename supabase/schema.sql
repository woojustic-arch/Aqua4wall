-- AquaWall 親子互動數位水族箱 — Supabase Schema
-- 請於 Supabase SQL Editor 中貼上並執行此檔案

-- 1. 建立生物資料表
create table if not exists public.creatures (
  id uuid default gen_random_uuid() primary key,
  name text not null,                 -- 生物名稱
  image_url text not null,            -- Supabase Storage 去背後透明 PNG 網址
  movement_type text not null,        -- 'swimmer' | 'jellyfish' | 'ray' | 'seahorse' | 'shrimp' | 'bottom_crawler' | 'glass_cleaner'
  size text default 'M',              -- 'S' | 'M' | 'L'
  facing_direction text default 'right', -- 'left' | 'right' 原圖朝向
  is_visible boolean default true,    -- 是否在畫面顯示
  is_preset boolean default false,    -- 是否為內建範例生物
  created_at timestamptz default now()
);

-- 2. 授予公開角色資料表權限並開啟 Row Level Security
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.creatures to anon, authenticated;

alter table public.creatures enable row level security;

drop policy if exists "Allow public read creatures" on public.creatures;
create policy "Allow public read creatures"
  on public.creatures for select
  using (true);

drop policy if exists "Allow public insert creatures" on public.creatures;
create policy "Allow public insert creatures"
  on public.creatures for insert
  with check (true);

drop policy if exists "Allow public update creatures" on public.creatures;
create policy "Allow public update creatures"
  on public.creatures for update
  using (true);

drop policy if exists "Allow public delete creatures" on public.creatures;
create policy "Allow public delete creatures"
  on public.creatures for delete
  using (true);

-- 3. 安全開啟 Supabase Realtime（可重複執行不報錯）
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'creatures'
  ) then
    alter publication supabase_realtime add table public.creatures;
  end if;
end $$;

-- 4. 建立透明 PNG 儲存桶 (Bucket)
insert into storage.buckets (id, name, public)
values ('creatures', 'creatures', true)
on conflict (id) do nothing;

drop policy if exists "Allow public view creature images" on storage.objects;
create policy "Allow public view creature images"
  on storage.objects for select
  using (bucket_id = 'creatures');

drop policy if exists "Allow public upload creature images" on storage.objects;
create policy "Allow public upload creature images"
  on storage.objects for insert
  with check (bucket_id = 'creatures');

drop policy if exists "Allow public delete creature images" on storage.objects;
create policy "Allow public delete creature images"
  on storage.objects for delete
  using (bucket_id = 'creatures');
