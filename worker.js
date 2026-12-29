const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type"
};
const json = (body, status=200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json; charset=utf-8" }
});
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    if (url.pathname !== "/search") return json({ error: "Not found." }, 404);
    if (request.method !== "POST") return json({ error: "Use POST." }, 405);
    if (!env.GOOGLE_MAPS_API_KEY) return json({ error: "Server setup is incomplete: Google Places API key is missing." }, 503);
    let input;
    try { input = await request.json(); } catch { return json({ error: "Invalid JSON request." }, 400); }
    const state = String(input.state || "").trim().slice(0, 60);
    const city = String(input.city || "").trim().slice(0, 80);
    const category = String(input.category || "").trim().slice(0, 100);
    if (!state || !category) return json({ error: "State and business type are required." }, 400);
    const textQuery = [category, city, state, "USA"].filter(Boolean).join(", ");
    try {
      const upstream = await fetch("https://places.googleapis.com/v1/places:searchText", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": env.GOOGLE_MAPS_API_KEY,
          "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.nationalPhoneNumber,places.websiteUri,places.googleMapsUri"
        },
        body: JSON.stringify({ textQuery, pageSize: 20, regionCode: "US" })
      });
      const payload = await upstream.json();
      if (!upstream.ok) return json({ error: payload.error?.message || "Google Places search failed." }, upstream.status);
      const places = Array.isArray(payload.places) ? payload.places : [];
      const leads = places.filter(p => !p.websiteUri).map(p => ({
        placeId: p.id || "",
        name: p.displayName?.text || "Unnamed business",
        address: p.formattedAddress || "",
        phone: p.nationalPhoneNumber || "",
        website: "",
        mapsUrl: p.googleMapsUri || (p.id ? "https://www.google.com/maps/search/?api=1&query_place_id=" + encodeURIComponent(p.id) : "https://www.google.com/maps")
      }));
      return json({ checked: places.length, leads, note: "No website URL was returned in the Google Places listing. This does not prove the business has no website." });
    } catch (error) {
      return json({ error: "Search service could not be reached." }, 502);
    }
  }
};