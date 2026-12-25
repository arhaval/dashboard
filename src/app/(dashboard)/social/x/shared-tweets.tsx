'use client';

/** Haberden atılan tweet ve sonucu; yanlış eşleşme buradan düzeltilir. */

import { useState } from 'react';
import { Link2, Unlink } from 'lucide-react';
import { Badge, type BadgeTone } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { gapLabel } from '@/lib/news-wire';
import { formatRatio } from '@/lib/what-works';
import { groupVerdict } from '@/lib/x-desk';
import type { NewsItem, SharedTweet } from '@/services/x-desk.service';
import { linkTweetToNews, unlinkTweet } from './actions';
import { useNewsAction } from './news-actions';
import { PostStats, XPost } from './x-post';

const VERDICT: Record<ReturnType<typeof groupVerdict>, { tone: BadgeTone; label: string }> = {
  works: { tone: 'success', label: 'Tuttu' },
  even: { tone: 'neutral', label: 'Ortalama' },
  fails: { tone: 'warning', label: 'Tutmadı' },
};

function Outcome({ ratio, measured }: { ratio: number | null; measured: boolean }) {
  if (!measured) return <Badge size="sm">Sayılar bu gece gelir</Badge>;
  if (ratio == null) return <Badge size="sm">Sayılar oturuyor</Badge>;
  const { tone, label } = VERDICT[groupVerdict(ratio)];
  return <Badge size="sm" tone={tone}>{label} · türünün {formatRatio(ratio)}</Badge>;
}

export function SharedTweets({ news, isAdmin }: { news: NewsItem; isAdmin: boolean }) {
  return (
    <ul className="space-y-4">
      {news.tweets.map((t, i) => <SharedTweetItem key={t.id} tweet={t} newsAt={news.createdAt} lead={i === 0} isAdmin={isAdmin} />)}
    </ul>
  );
}

function SharedTweetItem({ tweet, newsAt, lead, isAdmin }: { tweet: SharedTweet; newsAt: string; lead: boolean; isAdmin: boolean }) {
  const { pending, error, run } = useNewsAction();
  const worked = tweet.ratio != null && groupVerdict(tweet.ratio) === 'works';
  return (
    <li>
      <div className="mb-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-[var(--color-text-secondary)]">
        <Outcome ratio={tweet.ratio} measured={tweet.measured} />
        <span>Haberden {gapLabel(newsAt, tweet.postedAt)}{tweet.match === 'draft' && ', Grok\'un metniyle'} atıldı</span>
      </div>
      <XPost text={tweet.text} tone={lead && worked ? 'success' : undefined}
        footer={<PostStats impressions={tweet.measured ? tweet.impressions : null} engagements={tweet.engagements} url={tweet.url} />} />
      {isAdmin && (
        <Button size="xs" variant="ghost" className="mt-2" disabled={pending} onClick={() => run(() => unlinkTweet(tweet.id))}>
          <Unlink className="h-3.5 w-3.5" aria-hidden /> Bu haberin tweet&apos;i değil
        </Button>
      )}
      {error && <p role="alert" className="mt-1 text-xs text-[var(--color-error)]">{error}</p>}
    </li>
  );
}

/** Eşleşme her gece kendiliğinden kurulur; beklemek istemeyen ya da kaçan buradan bağlanır. */
export function LinkTweetForm({ newsId }: { newsId: string }) {
  const { pending, error, run } = useNewsAction();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');

  if (!open) {
    return (
      <Button size="xs" variant="ghost" className="mt-2" onClick={() => setOpen(true)}>
        <Link2 className="h-3.5 w-3.5" aria-hidden /> Bunu attım
      </Button>
    );
  }
  return (
    <form className="mt-3 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); run(() => linkTweetToNews(newsId, url.trim())); }}>
      <div className="min-w-0 flex-1 basis-56">
        <Input autoFocus required aria-label="Tweet bağlantısı" placeholder="Tweet'in linkini yapıştır" value={url} onChange={(e) => setUrl(e.target.value)} />
      </div>
      <Button type="submit" size="sm" variant="secondary" disabled={pending}>{pending ? 'Bağlanıyor…' : 'Bağla'}</Button>
      <p className="w-full text-xs leading-relaxed text-[var(--color-text-muted)]">
        Haber &quot;Attıklarımız&quot;a geçer, sonucu orada görünür. Yapmasan da olur: panel her gece attıklarını haberlerle kendisi eşleştirir.
      </p>
      {error && <p role="alert" className="w-full text-xs text-[var(--color-error)]">{error}</p>}
    </form>
  );
}
