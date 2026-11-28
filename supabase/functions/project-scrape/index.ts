import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { PublicKey } from "npm:@solana/web3.js@1.98.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
/** Hard ceiling on fresh Firecrawl scrapes per rolling 24h, across all tokens. */
const DAILY_SCRAPE_CAP = 300;
const METADATA_PROGRAM = new PublicKey("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s");
const RPC_URLS = [
  Deno.env.get("SOLANA_RPC_URL"),
  "https://api.devnet.solana.com",
  "https://api.mainnet-beta.solana.com",
].filter(Boolean) as string[];

const normalize = (u: string) => u.trim().replace(/\/+$/, "").toLowerCase();

const timeout = (ms: number) => AbortSignal.timeout(ms);

/** Websites DexScreener lists for this mint. */
async function dexWebsites(mint: string): Promise<string[]> {
  try {
    const res = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${mint}`, { signal: timeout(8000) });
    if (!res.ok) return [];
    const j = await res.json();
    const out: string[] = [];
    for (const p of j?.pairs ?? []) {
      if (p?.chainId !== "solana") continue;
      for (const w of p?.info?.websites ?? []) {
        const v = validUrl(w?.url);
        if (v) out.push(v);
      }
    }
    return out;
  } catch {
    return [];
  }
}

/** Website declared in the token's own Metaplex metadata JSON. */
async function metadataWebsites(mint: string): Promise<string[]> {
  try {
    const [pda] = PublicKey.findProgramAddressSync(
      [new TextEncoder().encode("metadata"), METADATA_PROGRAM.toBytes(), new PublicKey(mint).toBytes()],
      METADATA_PROGRAM,
    );
    let data: Uint8Array | null = null;
    for (const rpc of RPC_URLS) {
      try {
        const r = await fetch(rpc, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jsonrpc: "2.0", id: 1, method: "getAccountInfo",
            params: [pda.toBase58(), { encoding: "base64" }],
          }),
          signal: timeout(8000),
        });
        const b64 = (await r.json())?.result?.value?.data?.[0];
        if (b64) {
          data = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
          break;
        }
      } catch { /* try next RPC */ }
    }
    if (!data) return [];
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    const dec = new TextDecoder();
    let o = 1 + 32 + 32;
    const readStr = () => {
      const len = view.getUint32(o, true);
      const s = dec.decode(data!.subarray(o + 4, o + 4 + len)).replace(/\0+$/, "");
      o += 4 + len;
      return s;
    };
    readStr();
    readStr();
    let uri = readStr().trim();
    if (uri.startsWith("ipfs://")) uri = `https://ipfs.io/ipfs/${uri.slice(7).replace(/^ipfs\//, "")}`;
    const safe = validUrl(uri);
    if (!safe) return [];
    const res = await fetch(safe, { signal: timeout(8000) });
    if (!res.ok) return [];
    const j = await res.json();
    return [j?.website, j?.external_url].map(validUrl).filter(Boolean) as string[];
  } catch {
    return [];
  }
}

/** The submitted URL must be one this mint publicly declares. Stops arbitrary mint/URL pairs from spending credits. */
async function urlBelongsToMint(mint: string, url: string): Promise<boolean> {
  const want = normalize(url);
  const [dex, meta] = await Promise.all([dexWebsites(mint), metadataWebsites(mint)]);
  return [...dex, ...meta].some((u) => normalize(u) === want);
}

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

    // Cache miss: before spending a credit, prove this mint actually declares this website.
    if (!(await urlBelongsToMint(mint, url))) {
      return json({ error: "URL is not listed for this token" }, 403);
    }

    // Global daily budget. Serve stale data if we have it, otherwise refuse.
    const since = new Date(Date.now() - CACHE_TTL_MS).toISOString();
    const { count } = await supabase
      .from("project_scrapes")
      .select("mint", { count: "exact", head: true })
      .gte("scraped_at", since);
    if ((count ?? 0) >= DAILY_SCRAPE_CAP) {
      if (cached) return json({ ...cached, cached: true, stale: true });
      return json({ error: "Daily scrape limit reached" }, 429);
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
