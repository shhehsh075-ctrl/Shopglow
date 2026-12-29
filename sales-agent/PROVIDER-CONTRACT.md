# Licensed discovery provider contract

The engine does not scrape Google Maps, Yelp pages, social networks, or search-result pages. It accepts a provider API only after its contract has been reviewed for commercial prospecting, CRM storage, retention, and permitted enrichment.

## Server-side secrets

- LEAD_PROVIDER_API_URL: HTTPS endpoint for the licensed provider's business-search API.
- LEAD_PROVIDER_API_KEY: provider credential. Never expose it in the dashboard or commit it.
- PAGESPEED_API_KEY: optional Google PageSpeed Insights key. Without it, a reachable website is not automatically labeled weak.
- Existing Supabase URL, anon key, and service-role key remain server-only.

## Request contract

The engine sends an authenticated GET request to LEAD_PROVIDER_API_URL with country=US, selected state, comma-separated supported categories, opportunity_types, limit=50, and an opaque cursor when present. Header: Authorization: Bearer LEAD_PROVIDER_API_KEY.

## Required JSON response

```json
{
  "businesses": [
    {
      "business_name": "Example business",
      "category": "fashion",
      "state": "NY",
      "city": "Brooklyn",
      "website_url": "https://example.com",
      "public_business_email": "hello@example.com",
      "public_contact_page": "https://example.com/contact",
      "source_name": "Licensed business-data provider",
      "source_url": "https://provider.example/record/123",
      "evidence": {},
      "public_need_evidence": {
        "url": "https://public-source.example/post/123",
        "excerpt": "Business is publicly requesting a new ecommerce website...",
        "published_at": "2026-12-20"
      }
    }
  ],
  "next_cursor": "opaque-provider-cursor"
}
```

businesses is required. Categories must be fashion, restaurants, or beauty. source_url must point to the provider's record or a public source supporting the candidate. public_need_evidence is optional and accepted only with a valid source URL and meaningful excerpt. Do not send private, inferred, or purchased personal contact details.

## Qualification behavior

- A missing website in a provider record is saved as a low-confidence candidate, not a verified no-website claim.
- Website HTTP checks follow a small number of redirects, reject local/private hostnames, and time out quickly.
- A failed reachability check can qualify as a broken-site candidate; transient network failures remain medium confidence.
- A reachable site is labeled weak only when PageSpeed returns a low mobile performance score. Otherwise it is not classified as a website-improvement lead.
- Public requests require source URL plus excerpt; the engine stores the evidence and labels it high confidence.
- Leads are deduplicated by normalized business/site identity before counting toward the target.
- Each worker call handles at most 50 candidates. Repeat calls until the target is met, provider pagination is exhausted, or the 60-minute job deadline is reached.

## Provider approval checklist

Before adding a provider key, verify in its current written terms that commercial prospecting is permitted; private CRM storage and retention are permitted; business website and public business-contact fields may be used; source URLs and attribution requirements are retained; and rate limits and pagination match the adapter contract.

Search APIs whose terms prohibit storing result data are not valid lead-database providers. A provider's ability to return business results does not, by itself, grant CRM storage rights.
