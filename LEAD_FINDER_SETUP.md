# ShopGlow Lead Finder

A small lead-discovery page backed by the official Google Places API (New).

## What it does
- Searches one US state and optional city for a business category.
- Checks up to 20 Google Places results from one page.
- Returns businesses for which Google Places did not return a `websiteUri`.
- Displays public business name, formatted address, publicly listed phone number, and Google Maps listing.
- Exports the returned results as CSV.

**Important:** "No website listed" means only that the Places listing did not return a website URL. It is not proof that the business has no website. Review results manually before outreach. Do not use this to send unsolicited bulk messages.

## Deploy the search service
1. Create a Cloudflare Worker.
2. Paste the contents of `worker.js` into its editor and deploy.
3. In Worker **Settings → Variables and Secrets**, add a secret named `GOOGLE_MAPS_API_KEY`.
4. Use a Google Cloud project with Places API (New) enabled and billing configured. Restrict the key to the Places API and keep it only in the Worker secret. Never paste it into the browser page or commit it to GitHub.
5. Open `leads.html` and paste the deployed Worker URL into **Search service URL**.

## Publish the page
The file can be hosted as a static GitHub Pages page at `/leads.html` after the branch is merged or the Pages source is configured to publish this branch.

## Limits and compliance
- One text search page, up to 20 results per click.
- No automated scraping of Google Maps pages.
- No email or social-profile harvesting.
- Google Places API billing, storage, attribution, and usage terms apply. Review current Google Maps Platform terms before production use.
