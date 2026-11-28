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
    </section>
  );
};
