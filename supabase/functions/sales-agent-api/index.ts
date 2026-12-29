import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.0";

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
      require_human_approval: true, status: "queued",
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
    // A single bounded batch is processed per call. A scheduled worker/queue must call
    // this endpoint repeatedly; never keep a single Edge Function invocation alive for an hour.
    return json({ error: "Discovery provider is not configured. Add a licensed provider adapter before processing.", code: "PROVIDER_NOT_CONFIGURED" }, 503);
  }
  return json({ error: "Route not found." }, 404);
});
