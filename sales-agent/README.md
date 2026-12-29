# ShopGlow AI Sales Agent

A separate, backend-first prospect research and website-audit system for ShopGlow. This project is intentionally isolated from the public ShopGlow website.

## Initial scope

- Market: United States only.
- Prospect groups:
  - Businesses with no discoverable website.
  - Businesses whose public website is unavailable or has measurable technical/usability issues.
  - Businesses publicly advertising that they need a website, redesign, or web-development help.
- First milestone: discover, deduplicate, audit, score, and save prospects.
- Outreach is a later milestone and must use approved channels, platform permissions, suppression lists, and human review where required.

## Lead pipeline

1. **Discover** candidates from permitted business-data sources and public business directories whose terms allow this use.
2. **Normalize** business names, domains, locations, and publicly listed business contact details.
3. **Deduplicate** using normalized domain and business identity.
4. **Check website** availability and basic technical signals.
5. **Audit** reachable websites with Google PageSpeed Insights (mobile and desktop) and record performance, accessibility, SEO, and best-practice signals.
6. **Classify** the opportunity: no website, unavailable website, technical issues, or explicit website-development need.
7. **Score** evidence quality and potential fit. Never label a site as “bad” from one score alone.
8. **Review** before any outreach. Keep opt-outs and do-not-contact records.

## Suggested lead record

- business_name
- website_url
- website_status
- country (US)
- state
- city
- business_category
- public_business_email (if available)
- public_contact_page
- source_name
- source_url
- audit_timestamp
- mobile_performance_score
- desktop_performance_score
- accessibility_score
- seo_score
- issue_summary
- opportunity_type
- evidence_confidence
- lead_score
- outreach_status
- do_not_contact

## Technical direction

- Frontend: a dedicated dashboard, separate from the ShopGlow marketing site.
- Backend: a server-side application and database; do not put API keys in browser code.
- Website audit: Google PageSpeed Insights API.
- Discovery: pluggable providers; select only sources whose API terms permit business prospecting and storage.
- Queue: rate-limited jobs with retries, caching, and daily quotas.
- Safety: no login-wall bypassing, no CAPTCHA bypassing, no harvesting private/personal data, no automated Instagram/Facebook cold-DM behavior, and no deceptive outreach.

## Compliance notes

Commercial email to US businesses is still subject to CAN-SPAM. Messages must use accurate sender information and subject lines, include the required postal address and opt-out method, and honor opt-outs. Maintain a suppression list and do not contact businesses that have opted out. Review current legal requirements before enabling campaigns.

## Milestones

- [x] Create isolated development branch.
- [x] Define first-milestone scope and data model.
- [ ] Build dashboard and lead database.
- [ ] Connect an approved US business-data source.
- [ ] Implement website availability checks and PageSpeed audits.
- [ ] Implement evidence-based opportunity scoring.
- [ ] Add human-reviewed, compliant outreach workflow.
