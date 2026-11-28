import { ExternalLink, Globe, MessageCircle, Send, Twitter } from 'lucide-react';
import type { PoolView } from '@/lib/furnoTypes';
import type { ProjectLink } from '@/lib/projectInfo';
import { useProjectInfo } from '@/hooks/useProjectInfo';

const iconFor = (kind: ProjectLink['kind']) => {
  switch (kind) {
    case 'website':
      return Globe;
    case 'twitter':
      return Twitter;
    case 'telegram':
      return Send;
    case 'discord':
      return MessageCircle;
    default:
      return ExternalLink;
  }
};

export const ProjectInfo = ({ pool }: { pool: PoolView }) => {
  const info = useProjectInfo(pool.mint);
  // Pool description is set by the creator; fall back to token metadata.
  const description = pool.description || info.data?.description || null;
  const links = info.data?.links ?? [];

  if (info.loading) {
    return (
      <section className="pop-card mb-10 p-5">
        <div className="h-6 w-40 animate-pulse rounded-xl bg-muted" />
        <div className="mt-4 h-12 w-full animate-pulse rounded-xl bg-muted" />
      </section>
    );
  }

  return (
    <section className="pop-card mb-10 p-5">
      <h2 className="mb-3 text-xl font-extrabold">Project info</h2>
      {description ? (
        <p className="mb-4 max-w-3xl text-sm leading-relaxed text-muted-foreground">{description}</p>
      ) : (
        <p className="mb-4 text-sm text-muted-foreground">No description published for this token.</p>
      )}
      {links.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {links.map((l) => {
            const Icon = iconFor(l.kind);
            return (
              <a
                key={l.url}
                href={l.url}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-card px-3 py-1.5 text-sm font-semibold transition-colors hover:bg-secondary"
              >
                <Icon className="h-4 w-4" /> {l.label}
              </a>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No website or social links found on DexScreener or in the token metadata.</p>
      )}

      {info.scraping && (
        <div className="mt-5 flex gap-4 rounded-2xl border-2 border-ink bg-secondary/40 p-4">
          <div className="h-16 w-24 shrink-0 animate-pulse rounded-xl bg-muted" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
            <div className="h-3 w-full animate-pulse rounded bg-muted" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
          </div>
        </div>
      )}

      {info.scrape && (
        <a
          href={info.scrape.url}
          target="_blank"
          rel="noreferrer noopener"
          className="group mt-5 flex flex-col gap-4 rounded-2xl border-2 border-ink bg-card p-4 transition-colors hover:bg-secondary sm:flex-row"
        >
          {info.scrape.og_image && (
            <img
              src={info.scrape.og_image}
              alt=""
              loading="lazy"
              className="h-28 w-full shrink-0 rounded-xl border-2 border-ink object-cover sm:h-20 sm:w-32"
              onError={(e) => (e.currentTarget.style.display = 'none')}
            />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              From the project site · {new URL(info.scrape.url).hostname.replace(/^www\./, '')}
            </p>
            {info.scrape.title && (
              <h3 className="mt-1 flex items-center gap-1.5 truncate font-extrabold">
                {info.scrape.title}
                <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60 group-hover:opacity-100" />
              </h3>
            )}
            {info.scrape.summary && (
              <p className="mt-1.5 line-clamp-4 text-sm leading-relaxed text-muted-foreground">{info.scrape.summary}</p>
            )}
          </div>
        </a>
      )}
    </section>
  );
};
