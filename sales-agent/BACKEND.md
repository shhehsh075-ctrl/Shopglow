# Backend implementation notes

## Current API function

`supabase/functions/sales-agent-api/index.ts` provides authenticated routes:
- POST `/sales-agent-api/scan-jobs` creates an owned US-only job (max target 1,000).
- GET `/sales-agent-api/scan-jobs/:id` reads status for the owner.
- GET `/sales-agent-api/leads?job_id=...` reads leads belonging to the owner's job.
- POST `/sales-agent-api/worker/step` intentionally refuses to run until a licensed discovery provider is configured.

## Important execution architecture

Do not keep one Supabase Edge Function invocation open for an hour. The production design is a durable queue and bounded worker batches, repeatedly scheduled until the job reaches its target or 60-minute deadline. The dashboard is only the control surface; it must not be responsible for keeping the scan alive.

## Provider contract still required

Before real discovery can run, select a provider whose current contract permits US business prospecting, data retention, and use in a CRM. Implement its adapter to return:
`business_name, category, state, city, website_url, public_business_email, public_contact_page, source_name, source_url`.

Never treat a missing website field in one directory as proof that the business has no website. Verify against independent permitted sources. Use official domains for PageSpeed audits. Never scrape Google Maps or export Maps content into the lead database.

## Required server secrets

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (server only)
- `LEAD_PROVIDER_API_KEY` (after provider selection)
- `PAGESPEED_API_KEY` (optional but recommended)

Do not add any of these to frontend JavaScript or commit them to Git.

## Outreach

This API deliberately does not send messages. Add draft generation after verified lead evidence exists. Sending needs a separate provider, approval workflow, suppression checks, accurate sender identity, and applicable legal compliance. No unsolicited automated Instagram/Facebook DMs.
