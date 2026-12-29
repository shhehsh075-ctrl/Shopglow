# ShopGlow AI Sales Agent

A separate prospect-research and website-audit workspace for ShopGlow. It does not modify the public storefront.

## Discovery pipeline now implemented in the development branch

1. Authenticated US-only scan-job creation, owner checks, and a 60-minute deadline.
2. Provider adapter with cursor pagination and batches capped at 50 candidates.
3. Category filtering for Fashion, Restaurants, and Beauty.
4. Website reachability checks with redirect limits, short timeouts, and private-host blocking.
5. PageSpeed mobile performance checks when a server-side key is configured.
6. Evidence-based opportunity classification, confidence labels, lead scoring, and deduplication.
7. Owner-scoped lead storage and progress reporting.
8. Public-need evidence support, requiring a source URL and a meaningful excerpt.
9. Human approval remains required; this system does not send outreach.

## Important deployment status

- [x] Isolated development branch: sales-agent-foundation.
- [x] Dashboard authentication UI and API calls.
- [x] Discovery and website-audit engine code.
- [x] Provider adapter contract and database migration for worker cursors/deadlines.
- [ ] Supabase migration has not been applied.
- [ ] Edge Function has not been deployed.
- [ ] A licensed business-data provider has not been selected or connected.
- [ ] PageSpeed key has not been configured.
- [ ] No live search has been run and no leads have been collected.

This is a code implementation, not a live or deployed search service yet.

## Provider selection is the remaining data dependency

The engine expects a licensed provider whose written terms allow US business prospecting and CRM retention. Read [PROVIDER-CONTRACT.md](PROVIDER-CONTRACT.md) for the exact request and response shape. Do not assume that an API returning business results also permits storing those results in a lead database. For example, Brave Search API terms prohibit storing search results, so it is not suitable as the persistent lead database without a different written agreement. Yelp Fusion also documents that its business search omits businesses with no reviews, so it cannot be treated as a complete source for this use case.

Never scrape Google Maps or export its listing content into the CRM. Official policy: https://developers.google.com/maps/documentation/places/web-service/policies

## Dashboard setup

1. Deploy the Sales Agent Edge Function and apply the migrations to the intended Supabase project after checking the target project.
2. Copy config.example.js to config.js and fill in the Supabase project URL and public publishable/anon key. config.js is git-ignored. Never put a service-role key or provider key in it.
3. Configure server-side Supabase secrets and a licensed provider adapter using PROVIDER-CONTRACT.md.
4. Sign in with a Supabase Auth account.
5. Start a small test run first.

The dashboard currently drives bounded worker batches while the page remains open. Closing the tab pauses the batch loop. A persistent scheduled worker/queue still needs to be configured before claiming that jobs continue independently of the browser.

## Opportunity confidence

- No website: a provider record without a website is only a low-confidence candidate. It is not described as independently verified absence.
- Broken website: based on a failed reachability check; temporary network failures are kept at medium confidence.
- Weak website: only classified when PageSpeed returns a low mobile performance score.
- Public need: requires a source URL and a meaningful public excerpt.

## Outreach safeguards

The API does not send messages. Any future sending integration needs an approval workflow, suppression checks, accurate sender identity, and applicable compliance. Do not automate unsolicited Instagram/Facebook DMs. Email outreach must support opt-outs and honor them.
