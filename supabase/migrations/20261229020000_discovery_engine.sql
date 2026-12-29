-- Bounded discovery worker state
alter table public.scan_jobs add column if not exists provider_cursor text;
alter table public.scan_jobs add column if not exists deadline_at timestamptz;
alter table public.scan_jobs add column if not exists last_batch_at timestamptz;
alter table public.scan_jobs add column if not exists last_error text;
create index if not exists scan_jobs_running_deadline_idx on public.scan_jobs(status, deadline_at);
