-- Sales Agent API ownership and indexes
alter table public.scan_jobs add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.scan_jobs add column if not exists last_event text;
alter table public.sales_leads add column if not exists user_id uuid references auth.users(id) on delete cascade;

create index if not exists scan_jobs_user_created_idx on public.scan_jobs(user_id, created_at desc);
create index if not exists sales_leads_user_job_idx on public.sales_leads(user_id, job_id);

-- Only owners can read their own jobs/leads. Writes are performed by the
-- authenticated Edge Function using the server-side service role.
drop policy if exists "Owners can read own scan jobs" on public.scan_jobs;
create policy "Owners can read own scan jobs" on public.scan_jobs
for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Owners can read own sales leads" on public.sales_leads;
create policy "Owners can read own sales leads" on public.sales_leads
for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "Owners can read own outreach drafts" on public.outreach_drafts;
create policy "Owners can read own outreach drafts" on public.outreach_drafts
for select to authenticated using (
  exists (select 1 from public.sales_leads l where l.id = lead_id and l.user_id = (select auth.uid()))
);

-- No authenticated/public policies are granted for the suppression list.
