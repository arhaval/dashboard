/**
 * Hesabın nabzı: solda son ölçülen gün ve 14 günlük grafik, sağda haftanın
 * tweet'i. Sayılar günde bir kez, gece yazılır; ne zaman yazıldığı görünür.
 * Tweet listesi yoktur (kullanıcı kararı 2026-12-20).
 */

import { BarPlot } from '@/components/charts/bar-plot';
import { Badge } from '@/components/ui/badge';
import { InfoHint } from '@/components/ui/info-hint';
import { Panel, PanelHeader } from '@/components/ui/panel';
import { clockTR, dayLabel, withoutMediaLink } from '@/lib/news-wire';
import { trDayOf, weekStartOf } from '@/lib/utils/dates';
import { compactTR } from '@/lib/utils/formatters';
import { formatRatio } from '@/lib/what-works';
import { MEDIA_TYPE_LABELS, engagementOf, type DaySummary, type DayVerdict, type GiveawayNote, type ScoredTweet } from '@/lib/x-desk';
import type { XDeskView } from '@/services/x-desk.service';
import { PostStats, XPost } from './x-post';

const VERDICT: Record<DayVerdict, { label: string; tone: 'success' | 'neutral' | 'warning' }> = {
  good: { label: 'İyi gidiyor', tone: 'success' },
  normal: { label: 'Normal seyir', tone: 'neutral' },
  low: { label: 'Düşük', tone: 'warning' },
  // Gün daha yaşanmadı; sabahın köründe "düşük" demek yanıltıyordu.
  pending: { label: 'Gün sürüyor', tone: 'neutral' },
};
const DAY_INFO = 'O gün atılan tweet\'lerin topladığı gösterim; son 14 günün ortanca gününe göre değerlendirilir. Yeni tweet\'lerin sayısı sonraki günlerde artmaya devam eder.';

function Figure({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-[var(--color-text-muted)]">{label}</dt>
      <dd className="mt-1 whitespace-nowrap text-[22px] leading-none tabular-nums sm:text-[26px] text-[var(--color-text-primary)]">{value}</dd>
      <dd className="mt-1.5 text-xs text-[var(--color-text-muted)]">{hint}</dd>
    </div>
  );
}

export function PulseSection({ view }: { view: XDeskView }) {
  const { day, updatedAt, latest, previous, verdict, recent, week, giveaways } = view;
  const updated = updatedAt && `Son güncelleme ${dayLabel(trDayOf(updatedAt), day).toLocaleLowerCase('tr')} ${clockTR(updatedAt)} · her gece yenilenir`;
  const best = recent.reduce((top, d, i) => (d.impressions > recent[top].impressions ? i : top), 0);
  const same = week.best?.tweet_id === week.mostViewed?.tweet_id;

  return (
    <div className="grid gap-2 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <Panel className="flex flex-col">
        <PanelHeader title={dayLabel(latest.day, day)} hint={updated} actions={<>
          <Badge tone={VERDICT[verdict.verdict].tone}>
            {VERDICT[verdict.verdict].label}{verdict.ratio != null && ` · beklenenin ${formatRatio(verdict.ratio)}`}
          </Badge>
          <InfoHint text={DAY_INFO} />
        </>} />
        <dl className="grid grid-cols-3 gap-3 px-4 py-4 sm:gap-4">
          <Figure label="Görüntülenme" value={compactTR(latest.impressions)} hint={`önceki gün ${compactTR(previous.impressions)}`} />
          <Figure label="Etkileşim" value={compactTR(latest.engagements)} hint={`önceki gün ${compactTR(previous.engagements)}`} />
          <Figure label="Tweet" value={String(latest.tweets)} hint={`önceki gün ${previous.tweets}`} />
        </dl>
        <p className="px-4 pt-2 text-[13px] text-[var(--color-text-muted)]">Son 14 gün, günlük görüntülenme</p>
        <BarPlot className="min-h-[220px] flex-1 px-4 pb-4 pt-5" highlightIndex={best} clipOutlier calloutPrefix="En iyi gün" format={compactTR}
          data={recent.map((d) => ({ label: String(Number(d.day.slice(8))), value: d.impressions }))} />
        {giveaways.map((g) => <GiveawayLine key={g.day} note={g} total={recent.find((d) => d.day === g.day)} today={day} />)}
      </Panel>

      <Panel className="flex flex-col">
        <PanelHeader title={week.from === weekStartOf(day) ? 'Bu hafta' : 'Geçen hafta'} hint="Pazartesiden başlayarak atılan tweet'lerin toplamı" />
        <dl className="grid grid-cols-3 gap-4 px-4 py-4 text-sm">
          {([['Görüntülenme', week.summary.impressions], ['Etkileşim', week.summary.engagements], ['Tweet', week.summary.tweets]] as const).map(([label, n]) => (
            <div key={label}>
              <dt className="text-[13px] text-[var(--color-text-muted)]">{label}</dt>
              <dd className="mt-0.5 text-[17px] tabular-nums text-[var(--color-text-primary)]">{compactTR(n)}</dd>
            </div>
          ))}
        </dl>
        <div className="flex flex-1 flex-col gap-2 px-4 pb-4">
          {week.best && <WeekTweet tweet={week.best} caption={same ? 'Haftanın tweet\'i' : 'En çok sıçrayan'} today={day} />}
          {week.mostViewed && !same && <WeekTweet tweet={week.mostViewed} caption="En çok ulaşan" today={day} />}
          {!week.best && !week.mostViewed && (
            <p className="py-2 text-sm text-[var(--color-text-muted)]">Haftanın tweet&apos;i henüz belli değil. Bir tweet&apos;in sayıları iki günde oturur, ölçüye ondan sonra girer.</p>
          )}
        </div>
      </Panel>
    </div>
  );
}

/** Çekiliş günü: sayılar neden yüksek ve çekilişsiz ne olurdu. */
function GiveawayLine({ note, total, today }: { note: GiveawayNote; total?: DaySummary; today: string }) {
  return (
    <p className="border-t border-[var(--color-border)] px-4 py-2.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
      <Badge size="sm" tone="warning">Çekiliş</Badge>{' '}
      {dayLabel(note.day, today)} {clockTR(note.at)}: <a href={note.url} target="_blank" rel="noopener noreferrer" className="text-[var(--color-text-primary)] underline underline-offset-2">çekiliş tweet&apos;i</a>{' '}
      {compactTR(note.impressions)} görüntülenme ve {compactTR(note.engagements)} etkileşim getirdi.
      {total && <> Çekiliş dışında o gün {compactTR(total.impressions - note.impressions)} görüntülenme, {compactTR(total.engagements - note.engagements)} etkileşim var.</>}{' '}
      Günün değerlendirmesine ve &quot;ne tutuyor&quot; hesaplarına girmez.
    </p>
  );
}

function WeekTweet({ tweet, caption, today }: { tweet: ScoredTweet; caption: string; today: string }) {
  return (
    <div>
      <p className="mb-2 flex flex-wrap items-center gap-1.5 text-[13px] text-[var(--color-text-secondary)]">
        {caption}
        {tweet.ratio != null && <Badge tone="success" size="sm">türünün {formatRatio(tweet.ratio)}</Badge>}
        {tweet.has_media && <Badge size="sm">{MEDIA_TYPE_LABELS[tweet.media_type]}</Badge>}
      </p>
      <XPost text={withoutMediaLink(tweet.text, tweet.has_media)} meta={dayLabel(trDayOf(tweet.posted_at), today)}
        footer={<PostStats impressions={tweet.impressions ?? 0} engagements={engagementOf(tweet)} url={tweet.tweet_url} />} />
    </div>
  );
}
