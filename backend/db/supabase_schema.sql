-- COCPEH production schema for Supabase Postgres.
-- Run this in Supabase SQL Editor, then create a public storage bucket named site-media.

create extension if not exists pgcrypto;

create table if not exists admin_profiles (
  id uuid primary key default gen_random_uuid(),
  username text unique not null,
  password_hash text not null,
  role text not null default 'editor' check (role in ('owner', 'editor', 'treasurer', 'viewer')),
  mfa_secret text,
  mfa_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);

create table if not exists content_blocks (
  id bigserial primary key,
  key text unique not null,
  page text default 'global',
  content_fr text,
  content_en text,
  content_ht text,
  image_url text,
  status text not null default 'published' check (status in ('draft', 'published', 'archived')),
  source_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists news_articles (
  id bigserial primary key,
  slug text unique not null,
  title_fr text not null,
  title_en text,
  title_ht text,
  content_fr text not null,
  content_en text,
  content_ht text,
  category text default 'General',
  excerpt_fr text,
  excerpt_en text,
  excerpt_ht text,
  image_url text,
  author text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  source_note text,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists projects (
  id bigserial primary key,
  title_fr text not null,
  title_en text,
  title_ht text,
  description_fr text not null,
  description_en text,
  description_ht text,
  status text not null default 'active' check (status in ('active', 'completed', 'paused')),
  publication_status text not null default 'draft' check (publication_status in ('draft', 'published', 'archived')),
  published_at timestamptz,
  department text,
  city text,
  theme text default 'General',
  year integer,
  lat numeric,
  lng numeric,
  image_url text,
  results text,
  budget numeric,
  source_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists project_images (
  id bigserial primary key,
  project_id bigint not null references projects(id) on delete cascade,
  image_url text not null,
  alt_text text,
  sort_order integer default 0
);

create table if not exists contacts (
  id bigserial primary key,
  name text not null,
  email text not null,
  phone text,
  subject text,
  message text not null,
  date timestamptz not null default now(),
  read boolean not null default false,
  status text not null default 'new',
  created_at timestamptz not null default now()
);

create table if not exists newsletter_subscribers (
  id bigserial primary key,
  email text unique not null,
  name text,
  lang text not null default 'fr',
  status text not null default 'subscribed',
  created_at timestamptz not null default now()
);

create table if not exists volunteers (
  id bigserial primary key,
  name text not null,
  email text not null,
  phone text,
  skills text,
  availability text,
  message text,
  type text not null default 'volunteer',
  status text not null default 'new',
  created_at timestamptz not null default now()
);

create table if not exists donations (
  id bigserial primary key,
  donor_name text,
  donor_email text,
  amount numeric not null,
  currency text not null default 'USD',
  payment_method text not null default 'stripe',
  frequency text not null default 'once',
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'refunded')),
  provider text,
  provider_session_id text,
  provider_payment_id text,
  checkout_url text,
  receipt_url text,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists donation_events (
  id bigserial primary key,
  donation_id bigint references donations(id) on delete set null,
  provider text not null,
  event_type text,
  event_id text unique,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists impact_stats (
  id bigserial primary key,
  key text unique not null,
  label_fr text not null,
  label_en text,
  label_ht text,
  value numeric not null default 0,
  suffix text,
  source_note text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  sort_order integer default 0,
  updated_at timestamptz not null default now()
);

create table if not exists partners (
  id bigserial primary key,
  name text not null,
  logo_url text,
  website_url text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  source_note text,
  sort_order integer default 0,
  created_at timestamptz not null default now()
);

create table if not exists team_members (
  id bigserial primary key,
  name text not null,
  role_fr text,
  role_en text,
  role_ht text,
  bio_fr text,
  bio_en text,
  bio_ht text,
  photo_url text,
  linkedin_url text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  sort_order integer default 0,
  created_at timestamptz not null default now()
);

create table if not exists testimonials (
  id bigserial primary key,
  author_name text not null,
  author_context_fr text,
  author_context_en text,
  author_context_ht text,
  quote_fr text not null,
  quote_en text,
  quote_ht text,
  image_url text,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  source_note text,
  sort_order integer default 0,
  created_at timestamptz not null default now()
);

create table if not exists reports (
  id bigserial primary key,
  title_fr text not null,
  title_en text,
  title_ht text,
  report_type text,
  file_url text,
  year integer,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  source_note text,
  created_at timestamptz not null default now()
);

create table if not exists settings (
  key text primary key,
  value text
);

create table if not exists audit_logs (
  id bigserial primary key,
  actor_id uuid,
  actor_username text,
  action text not null,
  entity_type text,
  entity_id text,
  details jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table admin_profiles enable row level security;
alter table content_blocks enable row level security;
alter table news_articles enable row level security;
alter table projects enable row level security;
alter table project_images enable row level security;
alter table contacts enable row level security;
alter table newsletter_subscribers enable row level security;
alter table volunteers enable row level security;
alter table donations enable row level security;
alter table donation_events enable row level security;
alter table impact_stats enable row level security;
alter table partners enable row level security;
alter table team_members enable row level security;
alter table testimonials enable row level security;
alter table reports enable row level security;
alter table settings enable row level security;
alter table audit_logs enable row level security;

insert into settings (key, value) values
  ('SITE_NAME', 'COCPEH'),
  ('CONTACT_EMAIL', 'cocpehorg@gmail.com'),
  ('CONTACT_PHONE', ''),
  ('RATE_USD', '132.5'),
  ('RATE_EUR', '144.2'),
  ('STAT_BENEFICIARIES', '0'),
  ('STAT_YEARS_ACTIVE', '0'),
  ('STAT_COUNTRIES', '1'),
  ('STAT_VOLUNTEERS', '0'),
  ('STAT_PARTNERS', '0')
on conflict (key) do nothing;

-- ============================================================
-- Ajouts : mediatheque, 2FA renforcee, revocation de session
-- Idempotent : peut etre rejoue sans risque.
-- ============================================================

alter table admin_profiles add column if not exists token_version integer not null default 0;
alter table admin_profiles add column if not exists email text;

create table if not exists media_assets (
  id uuid primary key default gen_random_uuid(),
  title text,
  url text not null,
  mime_type text,
  size_bytes bigint,
  alt_text text,
  folder text default 'general',
  uploaded_by text,
  created_at timestamptz not null default now()
);

create table if not exists mfa_backup_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references admin_profiles(id) on delete cascade,
  code_hash text not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists password_resets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references admin_profiles(id) on delete cascade,
  token_hash text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

alter table media_assets enable row level security;
alter table mfa_backup_codes enable row level security;
alter table password_resets enable row level security;

create index if not exists idx_media_created on media_assets (created_at desc);
create index if not exists idx_backup_codes_user on mfa_backup_codes (user_id);
create index if not exists idx_audit_created on audit_logs (created_at desc);

-- ============================================================
-- Ajouts : contenu par blocs (zones de page) et reseaux sociaux
-- Alignement sur backend/db/database.js. Idempotent.
-- ============================================================

alter table content_blocks add column if not exists zone text not null default '';
alter table content_blocks add column if not exists sort_order integer not null default 0;
alter table content_blocks add column if not exists block_type text not null default 'texte';
alter table content_blocks add column if not exists niveau text not null default '';
create index if not exists idx_content_blocks_zone on content_blocks (zone, sort_order);

create table if not exists social_links (
  id bigserial primary key,
  name text not null,
  url text not null,
  icon text default 'globe',
  status text not null default 'draft',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

alter table social_links enable row level security;
