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
import { confidenceTone } from '@/lib/news-draft';
import { FilterLink } from '@/components/ui/filter-chip';
import { EmptyState } from '@/components/ui/empty-state';
import { KpiCard } from '@/components/ui/kpi-card';
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel';
import { hostOf } from '@/lib/utils';
import { compactTR } from '@/lib/utils/formatters';
import { formatRatio } from '@/lib/what-works';
import { MEDIA_TYPE_LABELS, engagementOf, groupVerdict } from '@/lib/x-desk';
import type { NewsFilter, XDeskView } from '@/services/x-desk.service';
import { NewsDecisionButtons } from './news-actions';
import { NewsDialogFromUrl, NewsOpener } from './news-dialog';
import { TweetBox } from './tweet-box';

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

export function XDeskViewPanel({
  view,
  isAdmin,
  filter,
}: {
  view: XDeskView;
  isAdmin: boolean;
  filter: NewsFilter;
}) {
  return (
    // Haber en üstte: ekranın günlük işi bu — sabah açıldığında ilk görülmesi
    // gereken "bugün ne anlatabilirim". Sayılar ve ölçüm altında kalır;
    // onlara her gün değil arada bakılır.
    <div className="flex flex-col gap-5">
      <NewsSection view={view} isAdmin={isAdmin} filter={filter} />
      <NewsDialogFromUrl news={view.openNews} isAdmin={isAdmin} benchmarks={view.benchmarks} />
      <TodaySection view={view} />
      <WeekSection view={view} />
      <TopicsSection view={view} />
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

  // "Bugün" kart etiketlerinde değil üstte: dar kartta "Bugün görüntülenme"
  // kırpılıyordu ve ipucu rozetle aynı satırı paylaştığı için o da kesiliyordu.
  return (
    <div>
      <p className="mb-1 text-xs font-medium text-[var(--color-text-muted)]">Bugün</p>
      {/* Telefonda görüntülenme kartı tam genişlik (hem ana sayı, hem rozet
          ile ipucu dar kartta birbirini kırpıyordu), kalan ikisi yan yana.
          Geniş ekranda üçü eşit. */}
      <div className="grid grid-cols-2 gap-2 max-sm:[&>:first-child]:col-span-2 sm:grid-cols-3">
        <KpiCard
          label="Görüntülenme"
          info="Bugün (Türkiye saati) atılan tweet'lerin topladığı gösterim. Son 14 günün ortanca gününe göre değerlendirilir — ortalama değil, çünkü tek viral gün ortalamayı bozuyor. Gün sürerken beklenen değer geçen saate göre ölçeklenir."
          value={compactTR(today.impressions)}
          delta={
            <Badge tone={VERDICT_TONE[verdict.verdict]} size="sm">
              {VERDICT_TEXT[verdict.verdict]}
              {verdict.ratio != null && ` · beklenenin ${formatRatio(verdict.ratio)}`}
            </Badge>
          }
          hint={`dün ${compactTR(yesterday.impressions)}`}
        />
        <KpiCard
          label="Etkileşim"
          info="Beğeni, yanıt, repost, alıntı ve yer imlerinin toplamı."
          value={compactTR(today.engagements)}
          hint={`dün ${compactTR(yesterday.engagements)}`}
        />
        <KpiCard
          label="Tweet"
          info="Bugün atılan tweet sayısı. Retweet'ler sayılmaz."
          value={String(today.tweets)}
          hint={`dün ${yesterday.tweets}`}
        />
      </div>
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
        hint={`${week.from} – ${week.to}`}
      />
      <PanelBody>
        {/* Sayılar başlık ipucunda değil: PanelHeader ipucu tek satır ve
            kırpılıyor, telefonda hafta toplamı görünmüyordu. */}
        <div className="mb-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[13px] text-[var(--color-text-secondary)]">
          <span>
            <span className="mr-1 text-xs text-[var(--color-text-muted)]">tweet</span>
            {week.summary.tweets}
          </span>
          <span>
            <span className="mr-1 text-xs text-[var(--color-text-muted)]">görüntülenme</span>
            {compactTR(week.summary.impressions)}
          </span>
          <span>
            <span className="mr-1 text-xs text-[var(--color-text-muted)]">etkileşim</span>
            {compactTR(week.summary.engagements)}
          </span>
          {week.totalsFromX && (
            <span className="text-xs text-[var(--color-text-muted)]">X&apos;in kendi rakamı</span>
          )}
        </div>
        {week.best || week.mostViewed ? (
          // Aynı tweet ikisi birdense tek kart; iki kez göstermenin anlamı yok.
          <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
            {week.best && (
              <TweetCard
                tweet={week.best}
                caption={
                  week.mostViewed && week.mostViewed.tweet_id === week.best.tweet_id
                    ? 'Haftanın tweet’i — hem en çok sıçrayan hem en çok ulaşan'
                    : 'En çok sıçrayan'
                }
                note="Kendi türünün ortancasına göre beklenenin en üstüne çıkan tweet."
              />
            )}
            {week.mostViewed && week.mostViewed.tweet_id !== week.best?.tweet_id && (
              <TweetCard
                tweet={week.mostViewed}
                caption="En çok ulaşan"
                note="Ham gösterim sayısı en yüksek tweet."
              />
            )}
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

/** Haftanın öne çıkan tweet'i: metni, sayıları ve X bağlantısı. */
function TweetCard({
  tweet,
  caption,
  note,
}: {
  tweet: NonNullable<XDeskView['week']['best']>;
  caption: string;
  note: string;
}) {
  return (
    <div className="surface-control flex flex-col rounded-[var(--radius-md)] p-4">
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-[var(--color-text-muted)]">{caption}</span>
        {tweet.ratio != null && (
          <Badge tone="success" size="sm">türünün {formatRatio(tweet.ratio)}</Badge>
        )}
        {tweet.has_media && (
          <Badge tone="neutral" size="sm">{MEDIA_TYPE_LABELS[tweet.media_type]}</Badge>
        )}
      </div>

      <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed text-[var(--color-text-primary)]">
        {tweet.text}
      </p>

      <div className="mt-3 flex flex-wrap items-center gap-4 text-[13px] text-[var(--color-text-secondary)]">
        <span>
          <span className="mr-1 text-xs text-[var(--color-text-muted)]">görüntülenme</span>
          {compactTR(tweet.impressions ?? 0)}
        </span>
        <span>
          <span className="mr-1 text-xs text-[var(--color-text-muted)]">etkileşim</span>
          {compactTR(engagementOf(tweet))}
        </span>
        <a
          href={tweet.tweet_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[var(--color-text-primary)] underline underline-offset-2"
        >
          X&apos;te aç
          <ExternalLink className="h-3 w-3" aria-hidden />
        </a>
      </div>

      <p className="mt-2 text-xs text-[var(--color-text-muted)]">{note}</p>
    </div>
  );
}

// ── En çok görüntülenme alan konular ────────────────────────────────────────

function TopicsSection({ view }: { view: XDeskView }) {
  if (!view.hasTweets) return null;

  return (
    <Panel>
      <PanelHeader
        title="En çok görüntülenme alan konular"
        hint="Son 6 ay · görüntülenme ve kat"
      />
      <PanelBody>
        {view.topics.length === 0 ? (
          <p className="text-[13px] text-[var(--color-text-muted)]">
            Henüz bir konu hakkında yeterli tweet yok. Bir konunun sonuç vermesi için en az 10
            tweet gerekiyor; daha azından çıkan sonuç gürültü olur.
          </p>
        ) : (
          // Oyuncu / takım / turnuva / tema ayrı: "hangi oyuncu tutuyor"
          // ile "hangi turnuva tutuyor" ayrı sorular, tek listede karışıyordu.
          <div className="flex flex-col gap-4">
            {view.topics.map((bolum) => (
              <div key={bolum.group}>
                <p className="mb-1 text-xs font-medium text-[var(--color-text-muted)]">
                  {bolum.label}
                </p>
                <ul className="flex flex-col divide-y divide-[var(--color-border)]">
                  {bolum.topics.map((t) => (
                    <li
                      key={t.key}
                      className="flex flex-wrap items-center gap-2 py-2 first:pt-0 last:pb-0"
                    >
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
              </div>
            ))}
          </div>
        )}
      </PanelBody>
    </Panel>
  );
}

// ── Haber akışı ─────────────────────────────────────────────────────────────

const FILTRELER = [
  { key: 'pending', label: 'Bugün' },
  { key: 'old', label: 'Eski' },
  { key: 'take', label: 'Gireceğiz' },
  { key: 'skip', label: 'Geçtik' },
] as const;

const BOS_METIN: Record<NewsFilter, string> = {
  pending: 'Bugün yeni haber yok. Grok saat başı tarıyor.',
  old: 'Dünden kalan karar verilmemiş haber yok.',
  take: 'Henüz "gireceğim" dediğin haber yok.',
  skip: 'Henüz geçtiğin haber yok.',
};

function NewsSection({
  view,
  isAdmin,
  filter,
}: {
  view: XDeskView;
  isAdmin: boolean;
  filter: NewsFilter;
}) {
  const sayi = view.newsCounts;
  return (
    <Panel>
      <PanelHeader
        title="Haber akışı"
        hint="Grok'un getirdiği haberler. Karar ver, sonra hafta sonunda nelerden kaçtığını gör."
      />
      <PanelBody>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {FILTRELER.map((f) => (
            <FilterLink
              key={f.key}
              href={f.key === 'pending' ? '/social/x' : `/social/x?haber=${f.key}`}
              active={filter === f.key}
              count={sayi[f.key]}
            >
              {f.label}
            </FilterLink>
          ))}
        </div>

        {view.news.length === 0 ? (
          <p className="text-[13px] text-[var(--color-text-muted)]">{BOS_METIN[filter]}</p>
        ) : (
          // Her haber kendi kutusunda. Önce alt alta ince çizgiyle ayrılmış
          // satırlardı ve taslak, kaynak notları, düğmeler aynı blokta
          // olduğu için nerede bir haberin bitip diğerinin başladığı
          // seçilmiyordu. Taslak da listeden çıktı: tam metin pencerede.
          <ul className="flex flex-col gap-2">
            {view.news.map((n) => (
              <li key={n.id} className="surface-control rounded-[var(--radius-md)] p-3">
                <NewsOpener news={n} />

                {/* Rozetler listede: 23 haberi tararken hangisi resmî, hangisi
                    söylenti ve Grok hangisini "paylaş" diyor tek tek açmadan
                    görünsün. */}
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  {n.confidence && (
                    <Badge tone={confidenceTone(n.confidence)} size="sm">{n.confidence}</Badge>
                  )}
                  {n.advice && (
                    <Badge tone={n.advice === 'AT' ? 'success' : 'warning'} size="sm">
                      {n.advice === 'AT' ? 'Paylaş' : 'Bekle'}
                    </Badge>
                  )}
                  {n.decision && (
                    <Badge tone={n.decision === 'take' ? 'success' : 'neutral'} size="sm">
                      {n.decision === 'take' ? 'Gireceğiz' : 'Geçtik'}
                    </Badge>
                  )}
                  {n.sourceUrl && (
                    <a
                      href={n.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs text-[var(--color-text-muted)] underline underline-offset-2"
                    >
                      {hostOf(n.sourceUrl)}
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
                    </a>
                  )}
                </div>

                {/* Atılacak tweet varsa özet yerine O gösterilir: listede
                    asıl iş gören metin bu. */}
                {n.tweet ? (
                  <TweetBox text={n.tweet} />
                ) : (
                  n.preview && (
                    <p className="mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-[var(--color-text-secondary)]">
                      {n.preview}
                    </p>
                  )
                )}

                {isAdmin && (
                  <div className="mt-2 flex flex-wrap items-center gap-1">
                    <NewsDecisionButtons ideaId={n.id} decision={n.decision} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </PanelBody>
    </Panel>
  );
}
