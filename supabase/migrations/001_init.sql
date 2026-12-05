-- ============================================================
-- LinkSnip — initial schema
-- Run this in the Supabase SQL Editor (or `supabase db push`).
-- ============================================================

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------
-- 1. users
-- ------------------------------------------------------------
create table if not exists public.users (
  id            uuid primary key default gen_random_uuid(),
  name          text        not null check (char_length(name) between 1 and 60),
  email         text        not null unique,
  password_hash text        not null,
  created_at    timestamptz not null default now()
);

create index if not exists users_email_idx on public.users (lower(email));

-- ------------------------------------------------------------
-- 2. links
-- ------------------------------------------------------------
create table if not exists public.links (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid        not null references public.users (id) on delete cascade,
  original_url text        not null,
  short_code   text        not null unique,
  title        text,
  clicks       integer     not null default 0,
  is_active    boolean     not null default true,
  created_at   timestamptz not null default now(),
  constraint links_short_code_format check (short_code ~ '^[A-Za-z0-9-]{1,20}$'),
  constraint links_original_url_len  check (char_length(original_url) <= 2048)
);

create index if not exists links_user_id_created_at_idx
  on public.links (user_id, created_at desc);

-- ------------------------------------------------------------
-- 3. clicks
-- ------------------------------------------------------------
create table if not exists public.clicks (
  id         uuid primary key default gen_random_uuid(),
  link_id    uuid        not null references public.links (id) on delete cascade,
  clicked_at timestamptz not null default now(),
  referrer   text,
  user_agent text
);

create index if not exists clicks_link_id_clicked_at_idx
  on public.clicks (link_id, clicked_at desc);

-- ------------------------------------------------------------
-- 4. Atomic click counter
-- Used by the redirect endpoint so concurrent redirects never
-- lose an increment (read-modify-write in the API would).
-- ------------------------------------------------------------
create or replace function public.increment_link_clicks(p_link_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  update public.links
     set clicks = clicks + 1
   where id = p_link_id;
$$;

-- ------------------------------------------------------------
-- 5. Row Level Security
-- The Express API connects with the service_role key, which
-- bypasses RLS. These policies are the second line of defence:
-- they block the anon/public key from ever touching other
-- people's rows if it is ever exposed to a browser.
-- ------------------------------------------------------------
alter table public.users  enable row level security;
alter table public.links  enable row level security;
alter table public.clicks enable row level security;

-- users: owner reads / updates own row only
drop policy if exists "users_select_own" on public.users;
create policy "users_select_own" on public.users
  for select using (auth.uid() = id);

drop policy if exists "users_update_own" on public.users;
create policy "users_update_own" on public.users
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- links: owner CRUD only
drop policy if exists "links_select_own" on public.links;
create policy "links_select_own" on public.links
  for select using (auth.uid() = user_id);

drop policy if exists "links_insert_own" on public.links;
create policy "links_insert_own" on public.links
  for insert with check (auth.uid() = user_id);

drop policy if exists "links_update_own" on public.links;
create policy "links_update_own" on public.links
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "links_delete_own" on public.links;
create policy "links_delete_own" on public.links
  for delete using (auth.uid() = user_id);

-- clicks: anyone may insert (the public redirect logs them),
-- but only the link owner may read them
drop policy if exists "clicks_insert_any" on public.clicks;
create policy "clicks_insert_any" on public.clicks
  for insert with check (true);

drop policy if exists "clicks_select_link_owner" on public.clicks;
create policy "clicks_select_link_owner" on public.clicks
  for select using (
    exists (
      select 1 from public.links l
       where l.id = clicks.link_id
         and l.user_id = auth.uid()
    )
  );
