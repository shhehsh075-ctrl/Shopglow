# Backend implementation notes

## API routes

The authenticated Edge Function provides:
- POST /sales-agent-api/scan-jobs: creates an owned US-only job, target up to 1,000, with a 60-minute deadline.
- GET /sales-agent-api/scan-jobs/:id: returns status and progress for the owner.
- GET /sales-agent-api/leads?job_id=...: returns leads for the owner's job.
- POST /sales-agent-api/worker/step: processes one bounded batch of up to 50 provider candidates.

## Discovery engine

discovery.ts implements:
- A server-side provider adapter with cursor pagination.
- Business/category normalization and input validation.
- Website HTTP checks with redirect limits, timeouts, and local/private host blocking.
- PageSpeed mobile performance/SEO checks when PAGESPEED_API_KEY is configured.
- Evidence/confidence assignment, lead scoring, and stable deduplication.
- Public website-help request evidence (source URL + excerpt).

The adapter contract is documented in sales-agent/PROVIDER-CONTRACT.md. The provider must be contractually permitted to support commercial prospecting and CRM storage. No provider is currently connected.

## Worker orchestration limitation

The dashboard calls worker/step in bounded batches and polls the job. Keep the dashboard open while a run is active. This is not yet a durable background queue and will pause if the browser closes. Configure a trusted scheduler/queue to invoke bounded worker batches before claiming unattended operation. Do not keep a single Edge Function invocation open for an hour.

## Required server-side secrets

- SUPABASE_URL
- SUPABASE_ANON_KEY
- SUPABASE_SERVICE_ROLE_KEY (server only)
- LEAD_PROVIDER_API_URL
- LEAD_PROVIDER_API_KEY
- PAGESPEED_API_KEY (optional)

Never put service-role or provider credentials in the dashboard. The browser may use only the public Supabase publishable/anon key.

## Deployment state

No migration has been applied and no Edge Function has been deployed in the Supabase project. The code is committed only to the sales-agent-foundation GitHub branch. Review the target Supabase project and migrations before deployment.

## Outreach

The API deliberately does not send messages. Draft generation and sending remain separate work. Sending requires a human approval workflow, suppression checks, accurate sender identity, and compliance review. No unsolicited automated Instagram/Facebook DMs.
