/**
 * X Masası'nın görünümü. Veriyi sayfa verir; burası yalnızca çizer.
 *
 * ÖZET ekranıdır: tweet listesi YOKTUR. Kullanıcı kararı (2026-12-20):
 * "her tweeti istemiyorum, kalabalık olsun istemiyorum". Ham tweet'ler
 * veritabanına düşer çünkü "haftanın en iyisi" ve "hangi konu tuttu" onsuz
 * hesaplanmaz, ama ekrana gelmez.
 */

import { ExternalLink, MessageSquare } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/empty-state';
import { KpiCard } from '@/components/ui/kpi-card';
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel';
import { buttonClass } from '@/components/ui/button';
import { hostOf } from '@/lib/utils';
import { compactTR } from '@/lib/utils/formatters';
import { formatRatio } from '@/lib/what-works';
import { MEDIA_TYPE_LABELS, engagementOf, groupVerdict } from '@/lib/x-desk';
import type { XDeskView } from '@/services/x-desk.service';
import { MoveToPoolButton } from './news-actions';

const VERDICT_TEXT = {
  good: 'İyi gidiyor',
  normal: 'Normal seyir',
  low: 'Düşük',
  // Gün daha yaşanmadı; sabahın köründe "düşük" demek yanıltıyordu.
  pending: 'Gün sürüyor',
} as const;

const VERDICT_TONE = {
  good: 'success',
  normal: 'neutral',
  low: 'warning',
  pending: 'neutral',
} as const;

export function XDeskViewPanel({ view, isAdmin }: { view: XDeskView; isAdmin: boolean }) {
  return (
    <div className="flex flex-col gap-6">
      <TodaySection view={view} />
      <WeekSection view={view} />
      <TopicsSection view={view} />
      <NewsSection view={view} isAdmin={isAdmin} />
    </div>
  );
}

// ── Bugün ───────────────────────────────────────────────────────────────────

function TodaySection({ view }: { view: XDeskView }) {
  const { today, yesterday, verdict } = view;

  if (!view.hasTweets) {
    return (
      <EmptyState
        icon={MessageSquare}
        title="Tweet verisi henüz gelmedi"
        text="Grok her gece son 14 günün tweet'lerini yazıyor. İlk yükleme düşünce bugünün özeti, haftanın en çok tutan tweet'i ve konular burada görünecek."
      />
    );
  }

  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
      <KpiCard
        label="Bugün görüntülenme"
        info="Bugün (Türkiye saati) atılan tweet'lerin topladığı gösterim. Son 14 günün ortanca gününe göre değerlendirilir — ortalama değil, çünkü tek viral gün ortalamayı bozuyor. Gün sürerken beklenen değer geçen saate göre ölçeklenir."
        value={compactTR(today.impressions)}
        delta={
          <Badge tone={VERDICT_TONE[verdict.verdict]} size="sm">
            {VERDICT_TEXT[verdict.verdict]}
            {verdict.ratio != null && ` · beklenenin ${formatRatio(verdict.ratio)}`}
          </Badge>
        }
        hint={`Dün ${compactTR(yesterday.impressions)}`}
      />
      <KpiCard
        label="Bugün etkileşim"
        info="Beğeni, yanıt, repost, alıntı ve yer imlerinin toplamı."
        value={compactTR(today.engagements)}
        hint={`Dün ${compactTR(yesterday.engagements)}`}
      />
      <KpiCard
        label="Bugün tweet"
        info="Bugün atılan tweet sayısı. Retweet'ler sayılmaz."
        value={String(today.tweets)}
        hint={`Dün ${yesterday.tweets}`}
      />
    </div>
  );
}

// ── Haftanın en çok tutan tweet'i ───────────────────────────────────────────

function WeekSection({ view }: { view: XDeskView }) {
  if (!view.hasTweets) return null;
  const { week } = view;

  return (
    <Panel>
      <PanelHeader
        title="Bu hafta"
        hint={`${week.from} – ${week.to} · ${week.summary.tweets} tweet · ${compactTR(week.summary.impressions)} görüntülenme · ${compactTR(week.summary.engagements)} etkileşim`}
      />
      <PanelBody>
        {week.best ? (
          <div className="surface-control rounded-[var(--radius-md)] p-4">
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-[var(--color-text-muted)]">Haftanın en çok tutanı</span>
              {week.best.ratio != null && (
                <Badge tone="success" size="sm">
                  türünün {formatRatio(week.best.ratio)}
                </Badge>
              )}
              {week.best.has_media && (
                <Badge tone="neutral" size="sm">{MEDIA_TYPE_LABELS[week.best.media_type]}</Badge>
              )}
            </div>

            <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--color-text-primary)]">
              {week.best.text}
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-4 text-[13px] text-[var(--color-text-secondary)]">
              <span>
                <span className="mr-1 text-xs text-[var(--color-text-muted)]">görüntülenme</span>
                {compactTR(week.best.impressions ?? 0)}
              </span>
              <span>
                <span className="mr-1 text-xs text-[var(--color-text-muted)]">etkileşim</span>
                {compactTR(engagementOf(week.best))}
              </span>
              <a
                href={week.best.tweet_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[var(--color-text-primary)] underline underline-offset-2"
              >
                X&apos;te aç
                <ExternalLink className="h-3 w-3" aria-hidden />
              </a>
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-[var(--color-text-muted)]">
            Bu hafta henüz sayıları oturmuş tweet yok. Bir tweet&apos;in gösterimleri ilk iki günde
            toplanır; o süre dolmadan ölçüye girmez.
          </p>
        )}
      </PanelBody>
    </Panel>
  );
}

// ── En çok görüntülenme alan konular ────────────────────────────────────────

function TopicsSection({ view }: { view: XDeskView }) {
  if (!view.hasTweets) return null;

  return (
    <Panel>
      <PanelHeader
        title="En çok görüntülenme alan konular"
        hint="Son 6 ay. Kat, konunun tweet'lerinin kendi türünün ortancasına oranı — toplamda önde olan konu katta geride olabilir."
      />
      <PanelBody>
        {view.topics.length === 0 ? (
          <p className="text-[13px] text-[var(--color-text-muted)]">
            Henüz bir konu hakkında yeterli tweet yok. Bir konunun sonuç vermesi için en az 10
            tweet gerekiyor; daha azından çıkan sonuç gürültü olur.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-[var(--color-border)]">
            {view.topics.map((t) => (
              <li key={t.key} className="flex flex-wrap items-center gap-2 py-2 first:pt-0 last:pb-0">
                <span className="flex-1 truncate text-[13px] text-[var(--color-text-primary)]">
                  {t.label}
                </span>
                <span className="text-xs text-[var(--color-text-muted)]">{t.count} tweet</span>
                <span className="tabular-nums text-[13px] text-[var(--color-text-secondary)]">
                  {compactTR(t.impressions)}
                </span>
                <Badge
                  tone={
                    groupVerdict(t.ratio) === 'works'
                      ? 'success'
                      : groupVerdict(t.ratio) === 'fails'
                        ? 'warning'
                        : 'neutral'
                  }
                  size="sm"
                >
                  {formatRatio(t.ratio)}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </PanelBody>
    </Panel>
  );
}

// ── Haber akışı ─────────────────────────────────────────────────────────────

function NewsSection({ view, isAdmin }: { view: XDeskView; isAdmin: boolean }) {
  return (
    <Panel>
      <PanelHeader
        title="Haber akışı"
        count={view.news.length}
        hint="Grok'un getirdiği haberler. Beğendiğini Motor'a yollayıp metnini yazdırabilir ya da kalıcı olsun diye Fikir Havuzu'na alabilirsin."
      />
      <PanelBody>
        {view.news.length === 0 ? (
          <p className="text-[13px] text-[var(--color-text-muted)]">
            Açık haber yok. Grok her gece yeni haberleri buraya düşürüyor.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-[var(--color-border)]">
            {view.news.map((n) => (
              <li key={n.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="min-w-0 flex-1 text-[13px] font-medium text-[var(--color-text-primary)]">
                    {n.title}
                  </p>
                  <span className="flex shrink-0 items-start gap-1">
                    {isAdmin && <MoveToPoolButton ideaId={n.id} />}
                    <a
                      href={`/motor?fikir=${n.id}`}
                      className={buttonClass({ variant: 'ghost', size: 'sm' })}
                    >
                      Metin yaz
                    </a>
                  </span>
                </div>

                {n.sourceUrl && (
                  <a
                    href={n.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 inline-flex items-center gap-1 text-xs text-[var(--color-text-muted)] underline underline-offset-2"
                  >
                    {hostOf(n.sourceUrl)}
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
                  </a>
                )}

                {n.draftText && (
                  <p className="mt-2 line-clamp-3 whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--color-text-secondary)]">
                    {n.draftText}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </PanelBody>
    </Panel>
  );
}
