import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.0";
import { auditCandidate, discoverBatch } from "./discovery.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: cors });
const env = (key: string) => Deno.env.get(key) ?? "";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const supabaseUrl = env("SUPABASE_URL");
  const anonKey = env("SUPABASE_ANON_KEY");
  const serviceKey = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: "Server configuration incomplete." }, 503);

  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) return json({ error: "Sign-in required." }, 401);
  const authClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
  const { data: auth, error: authError } = await authClient.auth.getUser();
  if (authError || !auth.user) return json({ error: "Invalid session." }, 401);
  const db = createClient(supabaseUrl, serviceKey);

  const url = new URL(req.url);
  const parts = url.pathname.split("/").filter(Boolean);
  const routeIndex = parts.indexOf("sales-agent-api");
  const route = parts.slice(routeIndex + 1).join("/");

  if (req.method === "POST" && route === "scan-jobs") {
    let body: Record<string, unknown>;
    try { body = await req.json(); } catch { return json({ error: "Invalid JSON." }, 400); }
    const target = Number(body.target ?? 1000);
    const categories = Array.isArray(body.categories) ? body.categories.filter(x => ["fashion","restaurants","beauty"].includes(String(x))) : [];
    const opportunities = Array.isArray(body.opportunity_types) ? body.opportunity_types.filter(x => ["no_website","broken_website","weak_website","public_need"].includes(String(x))) : [];
    if (body.market !== "US" || !Number.isInteger(target) || target < 1 || target > 1000 || !categories.length || !opportunities.length) {
      return json({ error: "Invalid scan settings. US market, 1-1000 target, and valid categories/opportunity types are required." }, 400);
    }
    const { data, error } = await db.from("scan_jobs").insert({
      user_id: auth.user.id, market: "US", state: String(body.state ?? "ALL"),
      target, categories, opportunity_types: opportunities,
      require_human_approval: true, status: "queued", deadline_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    }).select("id,status,target").single();
    if (error) return json({ error: "Could not create scan job.", detail: error.message }, 500);
    return json({ job_id: data.id, status: data.status, target: data.target });
  }

  const statusMatch = route.match(/^scan-jobs\/([0-9a-f-]+)$/i);
  if (req.method === "GET" && statusMatch) {
    const { data, error } = await db.from("scan_jobs").select("*").eq("id", statusMatch[1]).eq("user_id", auth.user.id).maybeSingle();
    if (error) return json({ error: error.message }, 500);
    if (!data) return json({ error: "Job not found." }, 404);
    return json({ job_id: data.id, status: data.status, target: data.target, scanned: data.scanned,
      qualified: data.qualified, no_website: data.no_website, site_issues: data.site_issues,
      events: data.last_event ? [data.last_event] : [] });
  }

  if (req.method === "GET" && route === "leads") {
    const jobId = url.searchParams.get("job_id");
    if (!jobId) return json({ error: "job_id is required." }, 400);
    const { data: owned } = await db.from("scan_jobs").select("id").eq("id", jobId).eq("user_id", auth.user.id).maybeSingle();
    if (!owned) return json({ error: "Job not found." }, 404);
    const { data, error } = await db.from("sales_leads").select("id,business_name,category,website_url,opportunity_type,evidence_confidence,lead_score,issue_summary").eq("job_id", jobId).order("lead_score", { ascending: false }).limit(200);
    if (error) return json({ error: error.message }, 500);
    return json({ leads: data ?? [] });
  }

  if (req.method === "POST" && route === "worker/step") {
    let body: Record<string, unknown>;
    try { body = await req.json(); } catch { return json({ error: "Invalid JSON." }, 400); }
    const jobId = String(body.job_id ?? "");
    if (!/^[0-9a-f-]{36}$/i.test(jobId)) return json({ error: "A valid job_id is required." }, 400);
    const { data: job, error: jobError } = await db.from("scan_jobs").select("*").eq("id", jobId).eq("user_id", auth.user.id).maybeSingle();
    if (jobError || !job) return json({ error: "Job not found." }, 404);
    if (["completed","failed","cancelled"].includes(job.status)) return json({ status: job.status, done: true });
    if (job.deadline_at && Date.now() >= new Date(job.deadline_at).getTime()) {
      await db.from("scan_jobs").update({ status: "completed", finished_at: new Date().toISOString(), last_event: "Stopped at the 60-minute scan limit." }).eq("id", jobId);
      return json({ status: "completed", done: true, reason: "time_limit" });
    }
    const { data: recent } = await db.from("scan_jobs").select("last_batch_at").eq("id", jobId).maybeSingle();
    if (recent?.last_batch_at && Date.now() - new Date(recent.last_batch_at).getTime() < 12000) {
      return json({ error: "A batch is already running for this job. Retry shortly.", code: "BATCH_BUSY" }, 409);
    }
    await db.from("scan_jobs").update({ status: "running", started_at: job.started_at ?? new Date().toISOString(),
      last_batch_at: new Date().toISOString(), last_event: "Discovering and auditing a batch of up to 50 businesses." }).eq("id", jobId);
    try {
      const batch = await discoverBatch(job, job.provider_cursor ?? null);
      let scanned = Number(job.scanned ?? 0);
      let qualified = Number(job.qualified ?? 0);
      let noWebsite = Number(job.no_website ?? 0);
      let siteIssues = Number(job.site_issues ?? 0);
      let saved = 0;
      for (const candidate of batch.candidates) {
        if (qualified >= Number(job.target)) break;
        scanned++;
        if (!job.categories.includes(candidate.category)) continue;
        const lead = await auditCandidate(candidate);
        if (!lead.opportunity_type || !job.opportunity_types.includes(lead.opportunity_type)) continue;
        const row = { job_id: jobId, user_id: auth.user.id, business_name: lead.business_name,
          category: lead.category, country: "US", state: lead.state || null, city: lead.city || null,
          website_url: lead.website_url, website_status: lead.website_status, opportunity_type: lead.opportunity_type,
          source_name: lead.source_name, source_url: lead.source_url, evidence: lead.evidence,
          evidence_confidence: lead.evidence_confidence, issue_summary: lead.issue_summary,
          lead_score: lead.lead_score, public_business_email: lead.public_business_email,
          public_contact_page: lead.public_contact_page, dedupe_key: lead.dedupe_key };
        const { data: inserted, error: saveError } = await db.from("sales_leads").upsert(row, { onConflict: "dedupe_key", ignoreDuplicates: true }).select("id").maybeSingle();
        if (!saveError && inserted) { saved++; qualified++; if (lead.opportunity_type === "no_website") noWebsite++; if (["broken_website","weak_website"].includes(lead.opportunity_type)) siteIssues++; }
      }
      const done = qualified >= Number(job.target) || batch.exhausted;
      const { error: updateError } = await db.from("scan_jobs").update({
        scanned, qualified, no_website: noWebsite, site_issues: siteIssues,
        provider_cursor: batch.nextCursor, status: done ? "completed" : "running",
        finished_at: done ? new Date().toISOString() : null,
        last_batch_at: new Date().toISOString(),
        last_event: `Batch complete: ${batch.candidates.length} candidates inspected, ${saved} new leads saved.`,
        last_error: null,
      }).eq("id", jobId);
      if (updateError) throw updateError;
      return json({ status: done ? "completed" : "running", scanned, qualified, batch_candidates: batch.candidates.length, saved, done, next_cursor: batch.nextCursor });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown worker error";
      await db.from("scan_jobs").update({ status: "failed", last_error: message,
        error_message: message, finished_at: new Date().toISOString(), last_event: "Discovery batch failed." }).eq("id", jobId);
      return json({ error: message, code: message.includes("NOT_CONFIGURED") ? "PROVIDER_NOT_CONFIGURED" : "DISCOVERY_FAILED" }, 503);
    }
  }
  return json({ error: "Route not found." }, 404);
});
