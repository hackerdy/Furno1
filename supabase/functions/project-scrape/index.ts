import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

/** Only public http(s) URLs. Blocks localhost / private ranges so the scraper can't be pointed inward. */
function validUrl(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 500) return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const h = u.hostname.toLowerCase();
    if (
      h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") ||
      /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(h) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(h) || h.includes(":")
    ) return null;
    return u.toString();
  } catch {
    return null;
  }
}

/** Strip markdown noise and keep the first meaningful paragraphs. */
function summarize(md: string, max = 700): string | null {
  const text = md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_`>|]/g, "")
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 40 && !/^(cookie|accept|©|copyright)/i.test(l))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return null;
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastStop = cut.lastIndexOf(". ");
  return (lastStop > max * 0.5 ? cut.slice(0, lastStop + 1) : cut) + (lastStop > max * 0.5 ? "" : "…");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

    const body = await req.json().catch(() => ({}));
    const mint = typeof body.mint === "string" ? body.mint.trim() : "";
    const url = validUrl(body.url);
    if (!MINT_RE.test(mint)) return json({ error: "Invalid mint" }, 400);
    if (!url) return json({ error: "Invalid url" }, 400);

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Serve from cache when fresh. Cache is keyed by mint, so each token costs at most one scrape per day.
    const { data: cached } = await supabase
      .from("project_scrapes")
      .select("url, title, summary, og_image, scraped_at")
      .eq("mint", mint)
      .maybeSingle();

    if (cached && Date.now() - new Date(cached.scraped_at).getTime() < CACHE_TTL_MS) {
      return json({ ...cached, cached: true });
    }

    const apiKey = Deno.env.get("FIRECRAWL_API_KEY");
    if (!apiKey) {
      // Fall back to stale cache if we have one rather than failing outright.
      if (cached) return json({ ...cached, cached: true, stale: true });
      return json({ error: "Firecrawl API key not configured" }, 503);
    }

    const fc = await fetch("https://api.firecrawl.dev/v1/scrape", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ url, formats: ["markdown"], onlyMainContent: true, timeout: 20000 }),
    });

    if (!fc.ok) {
      if (cached) return json({ ...cached, cached: true, stale: true });
      return json({ error: `Scrape failed (${fc.status})` }, 502);
    }

    const result = await fc.json();
    const md: string = result?.data?.markdown ?? "";
    const meta = result?.data?.metadata ?? {};
    const pick = (v: unknown) => (Array.isArray(v) ? v[0] : v);
    const title = (pick(meta.ogTitle) || pick(meta.title) || null) as string | null;
    const metaDesc = (pick(meta.ogDescription) || pick(meta.description) || "") as string;
    const ogImage = validUrl(pick(meta.ogImage));
    const summary = summarize(md) ?? (metaDesc.trim() || null);

    const row = {
      mint,
      url,
      title: title ? String(title).slice(0, 200) : null,
      summary,
      og_image: ogImage,
      scraped_at: new Date().toISOString(),
    };

    await supabase.from("project_scrapes").upsert(row, { onConflict: "mint" });

    const { mint: _m, ...out } = row;
    return json({ ...out, cached: false });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Unknown error" }, 500);
  }
});
