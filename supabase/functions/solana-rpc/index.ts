const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const FALLBACK_RPC = "https://api.devnet.solana.com";
const MAX_BODY_BYTES = 256 * 1024;
const MAX_BATCH = 20;

/** Read-only methods plus transaction submission. Everything else is refused. */
const ALLOWED_METHODS = new Set([
  "getAccountInfo",
  "getMultipleAccounts",
  "getProgramAccounts",
  "getBalance",
  "getLatestBlockhash",
  "getBlockHeight",
  "getSlot",
  "getBlockTime",
  "getTransaction",
  "getSignaturesForAddress",
  "getSignatureStatuses",
  "getTokenAccountBalance",
  "getTokenAccountsByOwner",
  "getTokenSupply",
  "getTokenLargestAccounts",
  "getMinimumBalanceForRentExemption",
  "getFeeForMessage",
  "getRecentPrioritizationFees",
  "getEpochInfo",
  "getVersion",
  "getHealth",
  "isBlockhashValid",
  "simulateTransaction",
  "sendTransaction",
]);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

    const raw = await req.text();
    if (raw.length > MAX_BODY_BYTES) return json({ error: "Payload too large" }, 413);

    let payload: unknown;
    try {
      payload = JSON.parse(raw);
    } catch {
      return json({ error: "Invalid JSON" }, 400);
    }

    const calls = Array.isArray(payload) ? payload : [payload];
    if (calls.length === 0 || calls.length > MAX_BATCH) return json({ error: "Invalid batch size" }, 400);
    for (const c of calls) {
      const m = (c as { method?: unknown })?.method;
      if (typeof m !== "string" || !ALLOWED_METHODS.has(m)) {
        return json({ error: `Method not allowed: ${String(m)}` }, 403);
      }
    }

    const upstream = Deno.env.get("SOLANA_RPC_URL") || FALLBACK_RPC;
    const res = await fetch(upstream, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: raw,
    });

    return new Response(await res.text(), {
      status: res.status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    return json({ error: (error as Error).message }, 500);
  }
});
