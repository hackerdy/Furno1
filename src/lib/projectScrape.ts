/** Client for the `project-scrape` edge function (Firecrawl, cached server-side for 24h per mint). */

export interface ProjectScrape {
  url: string;
  title: string | null;
  summary: string | null;
  og_image: string | null;
  scraped_at: string;
  cached: boolean;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export async function fetchProjectScrape(mint: string, url: string, signal?: AbortSignal): Promise<ProjectScrape | null> {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return null;
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/project-scrape`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ mint, url }),
      signal,
    });
    if (!res.ok) return null;
    const data = (await res.json()) as ProjectScrape;
    return data.title || data.summary ? data : null;
  } catch {
    return null;
  }
}
