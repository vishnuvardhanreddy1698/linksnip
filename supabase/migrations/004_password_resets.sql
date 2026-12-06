create table if not exists public.password_resets (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid        not null references public.users (id) on delete cascade,
  token_hash text        not null unique,
  expires_at timestamptz not null,
  used_at    timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists password_resets_user_id_idx on public.password_resets (user_id);
create index if not exists password_resets_token_hash_idx on public.password_resets (token_hash);

alter table public.password_resets enable row level security;

grant select, insert, update, delete on public.password_resets to service_role;

comment on column public.password_resets.token_hash is 'SHA-256 of the emailed token; the raw token is never stored';
