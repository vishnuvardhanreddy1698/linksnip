-- ============================================================
-- LinkSnip — role grants
-- ============================================================
-- Newer Supabase projects do not automatically grant the API roles
-- (anon / authenticated / service_role) privileges on tables created by
-- migrations, so the first request fails with:
--
--   42501  permission denied for table users
--   hint: GRANT SELECT, INSERT ON public.users TO service_role;
--
-- RLS policies are still the actual gate — these grants only let a role
-- reach the table at all. Row Level Security then decides which rows it
-- can see or change.
-- ============================================================

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete
  on public.users, public.links, public.clicks
  to anon, authenticated, service_role;

grant usage, select
  on all sequences in schema public
  to anon, authenticated, service_role;

grant execute
  on function public.increment_link_clicks(uuid)
  to anon, authenticated, service_role;
