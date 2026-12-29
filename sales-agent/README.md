# ShopGlow AI Sales Agent

A separate prospect-research and website-audit workspace for ShopGlow. It does not modify the public storefront.

## What the dashboard is designed to do

1. Start a server-side research job from **Start Search**.
2. Search the United States only, initially across Fashion, Restaurants, and Beauty.
3. Work toward a target of up to 1,000 qualified prospects, with a 60-minute job window and visible progress.
4. Deduplicate candidates, verify whether an official website exists, check whether it is reachable, and audit it.
5. Classify evidence-backed opportunities: no website, unavailable/broken website, measurable website improvements, or a public request for web-development help.
6. Prepare an individualized draft for each qualified lead.
7. Keep sending behind a human approval step and a suppression/opt-out check.

## Important: current implementation status

- [x] Isolated development branch: `sales-agent-foundation`.
- [x] Dashboard UI: `sales-agent/index.html`.
- [x] Initial database schema: `sales-agent/schema.sql`.
- [ ] Backend API and worker are not deployed yet.
- [ ] No lead-data provider is connected yet.
- [ ] No PageSpeed API key is configured yet.
- [ ] No email provider or sending domain is connected.

The dashboard intentionally shows a backend-not-connected state until the server API is deployed. Clicking Start Search before that will return a clear setup message, not pretend that a scan ran.

## Why the scanner does not scrape Google Maps

Google's current Maps Platform terms prohibit exporting, extracting, or scraping Maps content for use outside its services, including copying business names and addresses into an external prospect database. Use a business-data provider whose license explicitly permits prospect research, or another permitted public source. If a Google Maps integration is ever used, keep its content within the permitted Google Maps experience and follow its attribution and storage restrictions.

Official policy: https://developers.google.com/maps/documentation/places/web-service/policies

## Backend API contract

The dashboard expects a protected API at a configurable base URL:

- `POST /scan-jobs` with `market, state, target, categories, opportunity_types, require_human_approval, max_runtime_minutes`; returns `{ "job_id": "..." }`.
- `GET /scan-jobs/:id`; returns `status, target, scanned, qualified, no_website, site_issues, events[]`.
- `GET /leads?job_id=...`; returns `{ "leads": [...] }`.

The worker must continue independently of the browser session, use a queue, apply provider rate limits, and stop at the target or runtime limit. It must not rely on a browser tab staying open.

## Discovery and audit rules

- Do not automate the Google Maps website or export Maps content into the lead database.
- Connect only a source whose terms explicitly allow this business-prospecting use and the required data retention.
- Treat a missing website field as a *candidate signal*, not proof. Search for the official domain from another permitted source and record the evidence.
- For website checks, use a controlled HTTP checker and Google PageSpeed Insights only after an official domain has been identified. Store only the audit outputs allowed by the relevant API terms.
- Never bypass logins, CAPTCHAs, access controls, or robots restrictions.
- Do not collect personal/private contact details. Use public business contact channels.
- Deduplicate on a normalized business/domain identity before counting a lead toward the target.

## Outreach safeguards

Drafts are individualized using verified facts, such as the business category, official site status, and a specific observed usability/performance issue. Never invent a problem or claim that a site is missing without evidence.

Do not auto-send unsolicited Instagram/Facebook DMs. Any email integration must use accurate sender details, non-deceptive subject lines, a valid postal address, a working opt-out, and a suppression list; opt-outs must be honored. Keep approval before sending enabled by default.

## Configuration needed before live scanning

1. Deploy a protected backend and worker.
2. Choose a licensed US business-data provider and document its API terms and response schema.
3. Configure secrets server-side only (provider API key, PageSpeed key, database service key).
4. Add authenticated dashboard access and owner-only job permissions.
5. Run a small test batch, verify evidence and deduplication, then increase the target.
6. Connect an approved outreach provider only after review of applicable rules.

Never put provider, database service-role, or email credentials in the browser code.
