-- ============================================================
-- LinkSnip — hashed click IP
-- ============================================================
-- Storing raw IPs is personal data; a salted SHA-256 is enough to spot
-- abusive traffic without holding an identifier.
alter table public.clicks add column if not exists ip_hash text;

comment on column public.clicks.ip_hash is 'SHA-256 of salt|ip — never the raw address';
