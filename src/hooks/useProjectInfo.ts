import { useEffect, useState } from 'react';
import { useConnection } from '@solana/wallet-adapter-react';
import { fetchProjectInfo, type ProjectInfo } from '@/lib/projectInfo';
import { fetchProjectScrape, type ProjectScrape } from '@/lib/projectScrape';

export function useProjectInfo(mint?: string) {
  const { connection } = useConnection();
  const [data, setData] = useState<ProjectInfo | null>(null);
  const [loading, setLoading] = useState(!!mint);
  const [scrape, setScrape] = useState<ProjectScrape | null>(null);
  const [scraping, setScraping] = useState(false);

  useEffect(() => {
    if (!mint) return;
    const ctrl = new AbortController();
    setLoading(true);
    setScrape(null);
    fetchProjectInfo(connection, mint, ctrl.signal)
      .then((d) => {
        if (ctrl.signal.aborted) return;
        setData(d);
        // Links render immediately; the website scrape fills in afterwards.
        const site = d.links.find((l) => l.kind === 'website');
        if (!site) return;
        setScraping(true);
        fetchProjectScrape(mint, site.url, ctrl.signal)
          .then((s) => {
            if (!ctrl.signal.aborted) setScrape(s);
          })
          .finally(() => {
            if (!ctrl.signal.aborted) setScraping(false);
          });
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setData(null);
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
  }, [mint, connection]);

  return { data, loading, scrape, scraping };
}
