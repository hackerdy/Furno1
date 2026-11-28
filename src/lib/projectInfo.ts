import { PublicKey, type Connection } from '@solana/web3.js';

/** Project links + description pulled from DexScreener and the token's Metaplex metadata. No backend, no keys. */

export interface ProjectLink {
  label: string;
  url: string;
  kind: 'website' | 'twitter' | 'telegram' | 'discord' | 'other';
}

export interface ProjectInfo {
  description: string | null;
  links: ProjectLink[];
}

const METADATA_PROGRAM = new PublicKey('metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s');

const toHttp = (uri: string): string => {
  if (uri.startsWith('ipfs://')) return `https://ipfs.io/ipfs/${uri.slice(7).replace(/^ipfs\//, '')}`;
  return uri;
};

const safeUrl = (u: unknown): string | null => {
  if (typeof u !== 'string') return null;
  try {
    const url = new URL(u.trim());
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
};

const kindFor = (type: string): ProjectLink['kind'] => {
  const t = type.toLowerCase();
  if (t.includes('twitter') || t === 'x') return 'twitter';
  if (t.includes('telegram')) return 'telegram';
  if (t.includes('discord')) return 'discord';
  if (t.includes('web')) return 'website';
  return 'other';
};

const hostLabel = (url: string) => new URL(url).hostname.replace(/^www\./, '');

interface DexInfoPair {
  chainId: string;
  liquidity?: { usd?: number };
  info?: {
    websites?: { label?: string; url?: string }[];
    socials?: { type?: string; url?: string }[];
  };
}

async function fetchDexLinks(mint: string, signal?: AbortSignal): Promise<ProjectLink[]> {
  try {
    const res = await fetch(`https://api.dexscreener.com/latest/dex/tokens/${mint}`, { signal });
    if (!res.ok) return [];
    const json = (await res.json()) as { pairs?: DexInfoPair[] | null };
    const pair = (json.pairs ?? [])
      .filter((p) => p.chainId === 'solana' && p.info)
      .sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0))[0];
    if (!pair?.info) return [];
    const links: ProjectLink[] = [];
    for (const w of pair.info.websites ?? []) {
      const url = safeUrl(w.url);
      if (url) links.push({ label: w.label || hostLabel(url), url, kind: 'website' });
    }
    for (const s of pair.info.socials ?? []) {
      const url = safeUrl(s.url);
      if (url) links.push({ label: s.type ? s.type[0].toUpperCase() + s.type.slice(1) : hostLabel(url), url, kind: kindFor(s.type ?? '') });
    }
    return links;
  } catch {
    return [];
  }
}

/** Reads the Metaplex metadata account for the mint and returns its off-chain JSON URI. */
async function fetchMetadataUri(connection: Connection, mint: string): Promise<string | null> {
  const mintKey = new PublicKey(mint);
  const [pda] = PublicKey.findProgramAddressSync(
    [new TextEncoder().encode('metadata'), METADATA_PROGRAM.toBytes(), mintKey.toBytes()],
    METADATA_PROGRAM,
  );
  const acc = await connection.getAccountInfo(pda);
  if (!acc) return null;
  const data = acc.data;
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const dec = new TextDecoder();
  let o = 1 + 32 + 32; // key, update authority, mint
  const readStr = () => {
    const len = view.getUint32(o, true);
    const s = dec.decode(data.subarray(o + 4, o + 4 + len)).replace(/\0+$/, '');
    o += 4 + len;
    return s;
  };
  readStr(); // name
  readStr(); // symbol
  const uri = readStr().trim();
  return uri || null;
}

async function fetchOffchainJson(
  uri: string,
  signal?: AbortSignal,
): Promise<{ description: string | null; links: ProjectLink[] }> {
  try {
    const res = await fetch(toHttp(uri), { signal });
    if (!res.ok) return { description: null, links: [] };
    const json = (await res.json()) as Record<string, unknown>;
    const description = typeof json.description === 'string' && json.description.trim() ? json.description.trim() : null;
    const links: ProjectLink[] = [];
    const site = safeUrl(json.website) ?? safeUrl(json.external_url);
    if (site) links.push({ label: hostLabel(site), url: site, kind: 'website' });
    const tw = safeUrl(json.twitter);
    if (tw) links.push({ label: 'Twitter', url: tw, kind: 'twitter' });
    const tg = safeUrl(json.telegram);
    if (tg) links.push({ label: 'Telegram', url: tg, kind: 'telegram' });
    const dc = safeUrl(json.discord);
    if (dc) links.push({ label: 'Discord', url: dc, kind: 'discord' });
    return { description, links };
  } catch {
    return { description: null, links: [] };
  }
}

export async function fetchProjectInfo(connection: Connection, mint: string, signal?: AbortSignal): Promise<ProjectInfo> {
  const [dexLinks, meta] = await Promise.all([
    fetchDexLinks(mint, signal),
    fetchMetadataUri(connection, mint)
      .then((uri) => (uri ? fetchOffchainJson(uri, signal) : { description: null, links: [] as ProjectLink[] }))
      .catch(() => ({ description: null, links: [] as ProjectLink[] })),
  ]);

  // DexScreener links first (curated), then metadata links, de-duplicated by URL.
  const seen = new Set<string>();
  const links = [...dexLinks, ...meta.links].filter((l) => {
    const key = l.url.replace(/\/$/, '').toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { description: meta.description, links };
}
