export type Category = "fashion" | "restaurants" | "beauty";
export type Opportunity = "no_website" | "broken_website" | "weak_website" | "public_need";
type Candidate = {
  business_name: string; category: Category; country?: string; state?: string; city?: string;
  website_url?: string | null; public_business_email?: string | null; public_contact_page?: string | null;
  source_name: string; source_url: string; evidence?: Record<string, unknown>;
  public_need_evidence?: { url?: string; excerpt?: string; published_at?: string };
};
const allowedCategories: Category[] = ["fashion", "restaurants", "beauty"];
const clean = (v: unknown, max = 500) => typeof v === "string" ? v.trim().slice(0, max) : "";
const normalizeUrl = (raw: string) => {
  if (!raw) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
    if (!["http:", "https:"].includes(u.protocol) || !u.hostname || u.username || u.password) return null;
    return u.toString();
  } catch { return null; }
};
const safePublicHost = (url: URL) => {
  const h = url.hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) return false;
  if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.|::1$|fc|fd|fe80)/i.test(h)) return false;
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return false;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.includes(":")) return false;
  return true;
};
export async function inspectWebsite(raw: string) {
  const normalized = normalizeUrl(raw);
  if (!normalized) return { url: null, status: "invalid", reachable: false, final_url: null, http_status: null };
  let current = new URL(normalized);
  for (let hop = 0; hop <= 3; hop++) {
    if (!safePublicHost(current)) return { url: normalized, status: "blocked_host", reachable: false, final_url: null, http_status: null };
    try {
      const response = await fetch(current, { method: "HEAD", redirect: "manual", signal: AbortSignal.timeout(9000),
        headers: { "User-Agent": "ShopGlowSiteHealthChecker/1.0 (+https://shopglow.example)" } });
      if ([301,302,303,307,308].includes(response.status)) {
        const location = response.headers.get("location");
        if (!location || hop === 3) return { url: normalized, status: "redirect_error", reachable: false, final_url: current.toString(), http_status: response.status };
        current = new URL(location, current); continue;
      }
      if (response.status === 405 || response.status === 403) {
        const get = await fetch(current, { method: "GET", redirect: "manual", signal: AbortSignal.timeout(9000),
          headers: { "Range": "bytes=0-0", "User-Agent": "ShopGlowSiteHealthChecker/1.0" } });
        await get.body?.cancel();
        return { url: normalized, status: get.status < 500 ? "reachable" : "server_error", reachable: get.status < 500, final_url: current.toString(), http_status: get.status };
      }
      return { url: normalized, status: response.status >= 200 && response.status < 400 ? "reachable" : response.status >= 500 ? "server_error" : "http_error",
        reachable: response.status >= 200 && response.status < 400, final_url: current.toString(), http_status: response.status };
    } catch (e) {
      return { url: normalized, status: "unreachable", reachable: false, final_url: current.toString(), http_status: null };
    }
  }
  return { url: normalized, status: "redirect_error", reachable: false, final_url: null, http_status: null };
}
async function getPageSpeed(url: string) {
  const key = Deno.env.get("PAGESPEED_API_KEY");
  if (!key) return null;
  const endpoint = new URL("https://www.googleapis.com/pagespeedonline/v5/runPagespeed");
  endpoint.searchParams.set("url", url); endpoint.searchParams.set("strategy", "mobile");
  endpoint.searchParams.append("category", "PERFORMANCE"); endpoint.searchParams.append("category", "SEO");
  endpoint.searchParams.set("key", key);
  try {
    const r = await fetch(endpoint, { signal: AbortSignal.timeout(25000) });
    if (!r.ok) return null;
    const j = await r.json();
    const cats = j.lighthouseResult?.categories ?? {};
    return { performance: Math.round((cats.performance?.score ?? 0) * 100), seo: Math.round((cats.seo?.score ?? 0) * 100) };
  } catch { return null; }
}
export function scoreLead(input: { opportunity: Opportunity; confidence: string; websiteStatus?: string; pageSpeed?: {performance:number;seo:number}|null }) {
  let score = input.opportunity === "public_need" ? 92 : input.opportunity === "no_website" ? 86 : input.opportunity === "broken_website" ? 82 : 55;
  if (input.confidence === "high") score += 8;
  else if (input.confidence === "low" || input.confidence === "unverified") score -= 15;
  if (input.websiteStatus === "unreachable" || input.websiteStatus === "server_error") score += 4;
  if (input.pageSpeed && input.pageSpeed.performance < 50) score += 8;
  return Math.max(0, Math.min(100, score));
}
export async function discoverBatch(job: any, cursor: string | null) {
  const providerUrl = Deno.env.get("LEAD_PROVIDER_API_URL");
  const providerKey = Deno.env.get("LEAD_PROVIDER_API_KEY");
  if (!providerUrl || !providerKey) throw new Error("LEAD_PROVIDER_NOT_CONFIGURED");
  const endpoint = new URL(providerUrl);
  endpoint.searchParams.set("country", "US");
  endpoint.searchParams.set("state", job.state === "ALL" ? "" : job.state);
  endpoint.searchParams.set("categories", (job.categories ?? allowedCategories).join(","));
  endpoint.searchParams.set("opportunity_types", (job.opportunity_types ?? []).join(","));
  endpoint.searchParams.set("limit", "50");
  if (cursor) endpoint.searchParams.set("cursor", cursor);
  const response = await fetch(endpoint, { headers: { "Authorization": `Bearer ${providerKey}`, "Accept": "application/json" }, signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`LEAD_PROVIDER_HTTP_${response.status}`);
  const payload = await response.json();
  if (!Array.isArray(payload.businesses)) throw new Error("INVALID_PROVIDER_RESPONSE: expected businesses[]");
  const candidates: Candidate[] = payload.businesses.slice(0, 50).filter((b: any) => allowedCategories.includes(b.category)).map((b: any) => ({
    business_name: clean(b.business_name ?? b.name, 180),
    category: b.category as Category,
    country: "US", state: clean(b.state, 80), city: clean(b.city, 100),
    website_url: normalizeUrl(clean(b.website_url ?? b.website, 1000)),
    public_business_email: clean(b.public_business_email ?? b.business_email, 254).toLowerCase() || null,
    public_contact_page: normalizeUrl(clean(b.public_contact_page ?? b.contact_page, 1000)),
    source_name: clean(b.source_name ?? "Licensed provider", 100),
    source_url: normalizeUrl(clean(b.source_url, 1000)) ?? "",
    evidence: b.evidence && typeof b.evidence === "object" ? b.evidence : {},
    public_need_evidence: b.public_need_evidence && typeof b.public_need_evidence === "object" ? b.public_need_evidence : undefined,
  })).filter((b: Candidate) => b.business_name && b.source_url);
  return { candidates, nextCursor: typeof payload.next_cursor === "string" ? payload.next_cursor : null, exhausted: !payload.next_cursor };
}
export async function auditCandidate(c: Candidate) {
  const site = c.website_url ? await inspectWebsite(c.website_url) : null;
  let opportunity: Opportunity | null = "no_website";
  let confidence = c.website_url ? "medium" : "low";
  let evidence: Record<string, unknown> = { provider_evidence: c.evidence ?? {} };
  let pageSpeed: {performance:number;seo:number}|null = null;
  const needUrl = normalizeUrl(clean(c.public_need_evidence?.url, 1000));
  const needExcerpt = clean(c.public_need_evidence?.excerpt, 600);
  if (needUrl && needExcerpt.length >= 30) {
    opportunity = "public_need"; confidence = "high";
    evidence.public_need = { url: needUrl, excerpt: needExcerpt, published_at: clean(c.public_need_evidence?.published_at, 80) || null };
  }
  if (site) {
    evidence.website_check = site;
    if (!site.reachable && opportunity !== "public_need") {
      opportunity = "broken_website";
      confidence = site.status === "unreachable" ? "medium" : "high";
    } else if (site.reachable && opportunity !== "public_need") {
      pageSpeed = await getPageSpeed(site.final_url ?? site.url ?? c.website_url!);
      if (pageSpeed && pageSpeed.performance < 50) {
        opportunity = "weak_website"; evidence.pagespeed = pageSpeed; confidence = "high";
      } else {
        opportunity = null;
      }
    }
  }
  const score = opportunity ? scoreLead({ opportunity, confidence, websiteStatus: site?.status, pageSpeed }) : 0;
  const identity = (c.business_name + "|" + (site?.url ?? c.website_url ?? c.city + c.state)).toLowerCase().replace(/[^a-z0-9|]/g,"");
  const dedupeKey = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(identity));
  const dedupe = Array.from(new Uint8Array(dedupeKey)).map(x=>x.toString(16).padStart(2,"0")).join("");
  return { ...c, website_url: site?.url ?? c.website_url, website_status: site?.status ?? "not_listed",
    opportunity_type: opportunity, evidence_confidence: confidence, evidence, issue_summary: site ? `Website check: ${site.status}; HTTP ${site.http_status ?? "n/a"}.` : "No website supplied by the licensed source; absence is a candidate signal, not independently confirmed.",
    lead_score: score, dedupe_key: dedupe };
}
