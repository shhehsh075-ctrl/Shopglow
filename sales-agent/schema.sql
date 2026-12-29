-- ShopGlow Sales Agent: initial database schema
-- Run only in the dedicated Sales Agent Supabase project, not the ShopGlow storefront project.
create extension if not exists pgcrypto;

create table if not exists public.scan_jobs (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'queued' check (status in ('queued','running','completed','failed','cancelled')),
  market text not null default 'US' check (market = 'US'),
  state text not null default 'ALL',
  target integer not null default 1000 check (target between 1 and 1000),
  scanned integer not null default 0,
  qualified integer not null default 0,
  no_website integer not null default 0,
  site_issues integer not null default 0,
  categories text[] not null default array['fashion','restaurants','beauty'],
  opportunity_types text[] not null default array['no_website','broken_website','weak_website','public_need'],
  require_human_approval boolean not null default true,
  started_at timestamptz,
  finished_at timestamptz,
  error_message text,
  created_at timestamptz not null default now()
);

create table if not exists public.sales_leads (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references public.scan_jobs(id) on delete set null,
  business_name text not null,
  category text,
  country text not null default 'US' check (country = 'US'),
  state text,
  city text,
  website_url text,
  website_status text,
  opportunity_type text not null,
  source_name text not null,
  source_url text,
  evidence jsonb not null default '{}'::jsonb,
  evidence_confidence text not null default 'unverified' check (evidence_confidence in ('unverified','low','medium','high')),
  mobile_performance_score integer,
  desktop_performance_score integer,
  accessibility_score integer,
  seo_score integer,
  issue_summary text,
  lead_score integer not null default 0 check (lead_score between 0 and 100),
  public_business_email text,
  public_contact_page text,
  dedupe_key text not null unique,
  do_not_contact boolean not null default false,
  created_at timestamptz not null default now(),
  audited_at timestamptz
);

create table if not exists public.outreach_drafts (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.sales_leads(id) on delete cascade,
  channel text not null check (channel in ('email','contact_form','manual')),
  subject text,
  body text not null,
  status text not null default 'draft' check (status in ('draft','approved','sent','rejected','suppressed')),
  approved_by uuid,
  approved_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  unique (lead_id, channel)
);

create table if not exists public.suppression_list (
  id uuid primary key default gen_random_uuid(),
  normalized_contact text not null unique,
  reason text not null default 'opt_out',
  created_at timestamptz not null default now()
);

create index if not exists sales_leads_job_idx on public.sales_leads(job_id);
create index if not exists sales_leads_opportunity_idx on public.sales_leads(opportunity_type);
create index if not exists scan_jobs_status_idx on public.scan_jobs(status, created_at);

-- Security is intentionally deny-by-default. Use authenticated dashboard access
-- and server-side service-role functions; never expose the service-role key in browser code.
alter table public.scan_jobs enable row level security;
alter table public.sales_leads enable row level security;
alter table public.outreach_drafts enable row level security;
alter table public.suppression_list enable row level security;
