'use client';

/**
 * Haberin tam metni.
 *
 * Listede yalnız başlık ve kaynak duruyor; taslak, kaynak notları ve "Türk
 * ilgisi" satırları yan yana girince yirmi haber okunamaz bir yığına
 * dönüşüyordu. Ayrıntı buraya alındı: tek haber, tam metin, kopyalanabilir.
 *
 * Telefondaki bildirim de doğrudan buraya açılır (?acik=<id>).
 */

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { Button, buttonClass } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { hostOf } from '@/lib/utils';
import {
  DISPLAY_LABELS,
  NOTE_LABELS,
  confidenceTone,
  linkify,
  parseNewsDraft,
  stripAdvice,
} from '@/lib/news-draft';
import { verifyClaims, type Benchmark } from '@/lib/x-benchmarks';
import type { NewsItem } from '@/services/x-desk.service';
import { NewsDecisionButtons, MoveToPoolButton } from './news-actions';
import { TweetWriter } from './tweet-writer';

/** Metindeki adresleri tıklanabilir yapar. */
function Linked({ text }: { text: string }) {
  return (
    <>
      {linkify(text).map((p, i) =>
        p.href ? (
          <a
            key={i}
            href={p.href}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all text-[var(--color-text-primary)] underline underline-offset-2"
          >
            {p.text}
          </a>
        ) : (
          <React.Fragment key={i}>{p.text}</React.Fragment>
        )
      )}
    </>
  );
}

export function NewsDialog({
  news,
  isAdmin,
  benchmarks,
  onClose,
}: {
  news: NewsItem;
  isAdmin: boolean;
  benchmarks: Benchmark[];
  onClose: () => void;
}) {
  const [kopyalanan, setKopyalanan] = React.useState<string | null>(null);
  const taslak = React.useMemo(() => parseNewsDraft(news.draftText), [news.draftText]);
  // Kaynak notlarda tekrar edilmez: bağlantı pencerenin en üstünde duruyor.
  const notlar = taslak.fields.filter((f) => NOTE_LABELS.includes(f.label));
  // Grok gerekçesinde sayı veriyor; kendi verimizde karşılığı varsa işaretlenir.
  // Tutmayan sayı "yanlış" sayılmaz — Grok'un tanımı bizimkinden farklı olabilir.
  const dogrulamalar = React.useMemo(
    () => verifyClaims(taslak.fields.find((f) => f.label === 'Öneri')?.value ?? '', benchmarks),
    [taslak, benchmarks]
  );

  async function kopyala(metin: string, anahtar: string) {
    try {
      await navigator.clipboard.writeText(metin);
      setKopyalanan(anahtar);
      window.setTimeout(() => setKopyalanan(null), 2000);
    } catch {
      // Panoya yazma izni yoksa metin zaten ekranda ve seçilebilir.
    }
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={news.title}
      // Telefonda TAM EKRAN. Alttan açılan küçük şerit kalıyordu ve ekranın
      // yarısından fazlası boş karartıydı: okunan şey metin, yer ona gitmeli.
      // Geniş ekranda kart olarak kalır.
      className="max-sm:h-[100dvh] max-sm:max-h-none max-sm:rounded-none"
      footer={
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={`/motor?fikir=${news.id}`}
            className={buttonClass({ size: 'sm' })}
            data-autofocus
          >
            Metin yaz
          </a>
          {isAdmin && <NewsDecisionButtons ideaId={news.id} decision={news.decision} />}
        </div>
      }
    >
      {/* Başlık Dialog'un kendi başlık satırında; burada tekrar edilmez. */}
      <div className="flex min-h-full flex-col">
        {/* "Havuza al" seyrek kullanılır; alt çubukta dört düğme telefonda
            tek satıra sığmayıp taşıyordu. */}
        <div className="flex items-center justify-between gap-2">
          {news.sourceUrl ? (
            <a
              href={news.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-w-0 items-center gap-1 text-xs text-[var(--color-text-muted)] underline underline-offset-2"
            >
              <span className="truncate">{hostOf(news.sourceUrl)}</span>
              <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
            </a>
          ) : (
            <span />
          )}
          {isAdmin && <MoveToPoolButton ideaId={news.id} />}
        </div>

        {/* Durum satırı: iki saniyede okunan iki şey — habere güvenilir mi,
            paylaşılsın mı. Taslağın içinde düz yazı olarak kayboluyordu. */}
        {(taslak.confidence || taslak.advice) && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {taslak.confidence && (
              <Badge tone={confidenceTone(taslak.confidence)}>{taslak.confidence}</Badge>
            )}
            {taslak.advice && (
              <Badge tone={taslak.advice === 'AT' ? 'success' : 'warning'}>
                {taslak.advice === 'AT' ? 'Paylaş' : 'Bekle'}
              </Badge>
            )}
          </div>
        )}

        {/* En değerli parça: atmaya hazır tweet. Kendi kutusunda, beyaz
            yazıyla ve kendi kopyalama düğmesiyle. */}
        {taslak.tweet && (
          <section className="mt-4">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              {/* Paneldeki "Tweet" bölümünden ayrılsın: biri Grok'un yazdığı,
                  diğeri hesabın kendi tutan tweetlerinden türetilen. */}
              <p className="text-xs font-medium text-[var(--color-text-muted)]">
                Grok&apos;un tweet&apos;i
              </p>
              <Button type="button" variant="ghost" size="sm" onClick={() => kopyala(taslak.tweet!, 'tweet')}>
                {kopyalanan === 'tweet' ? (
                  <><Check className="h-3.5 w-3.5" aria-hidden /> Kopyalandı</>
                ) : (
                  <><Copy className="h-3.5 w-3.5" aria-hidden /> Kopyala</>
                )}
              </Button>
            </div>
            <p className="surface-control rounded-[var(--radius-md)] p-3 text-[15px] leading-relaxed whitespace-pre-wrap break-words text-[var(--color-text-primary)]">
              {taslak.tweet}
            </p>
          </section>
        )}

        {isAdmin && <TweetWriter ideaId={news.id} />}

        {taslak.summary && (
          <section className="mt-4">
            <p className="mb-1 text-xs font-medium text-[var(--color-text-muted)]">Özet</p>
            <p className="text-[14px] leading-relaxed whitespace-pre-wrap break-words text-[var(--color-text-secondary)]">
              <Linked text={taslak.summary} />
            </p>
          </section>
        )}

        {notlar.length > 0 && (
          <section className="mt-5 flex flex-col gap-3.5 border-t border-[var(--color-border)] pt-4">
            {notlar.map((f) => (
              <div key={f.label}>
                <p className="text-xs font-medium text-[var(--color-text-muted)]">
                  {DISPLAY_LABELS[f.label] ?? f.label}
                </p>
                <p className="mt-1 text-[13px] leading-relaxed break-words text-[var(--color-text-secondary)]">
                  <Linked text={f.label === 'Öneri' ? stripAdvice(f.value) : f.value} />
                </p>
                {f.label === 'Öneri' && benchmarks.length > 0 && (
                  <div className="surface-control mt-2 rounded-[var(--radius-md)] p-2.5">
                    <p className="mb-1.5 text-xs font-medium text-[var(--color-text-muted)]">
                      Bizim verimiz · tweet başına medyan görüntülenme
                    </p>
                    <ul className="flex flex-col gap-1">
                      {benchmarks.map((b) => {
                        const tutan = dogrulamalar.find((d) => d.benchmark.key === b.key);
                        return (
                          <li key={b.key} className="flex items-center gap-1.5 text-xs">
                            {tutan ? (
                              <Check
                                className="h-3.5 w-3.5 shrink-0 text-[var(--color-success)]"
                                aria-label="Grok'un verdiği sayıyla örtüşüyor"
                              />
                            ) : (
                              <span className="h-3.5 w-3.5 shrink-0" aria-hidden />
                            )}
                            <span className="flex-1 truncate text-[var(--color-text-muted)]">
                              {b.label}
                            </span>
                            <span className="tabular-nums text-[var(--color-text-secondary)]">
                              {b.median.toLocaleString('tr-TR')}
                            </span>
                            <span className="text-[var(--color-text-muted)]">{b.count} tweet</span>
                          </li>
                        );
                      })}
                    </ul>
                    {dogrulamalar.length > 0 && (
                      <p className="mt-1.5 text-xs text-[var(--color-text-muted)]">
                        ✓ Grok&apos;un verdiği{' '}
                        {dogrulamalar.map((d) => d.text).join(', ')} sayısı bizim verimizle örtüşüyor.
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </section>
        )}

        {/* Grok biçimi değiştirirse hiçbir şey kaybolmasın. */}
        {notlar.length === 0 && !taslak.summary && !taslak.tweet && news.draftText && (
          <p className="mt-4 text-[14px] leading-relaxed whitespace-pre-wrap break-words text-[var(--color-text-secondary)]">
            {news.draftText}
          </p>
        )}
      </div>
    </Dialog>
  );
}

/**
 * Listedeki başlık. Yalnız adresi değiştirir; pencereyi sayfa çizer.
 *
 * Pencere önce burada çiziliyordu, yani YALNIZ listedeki haberler açılabiliyordu.
 * Bildirim günler sonra açılabilir ve o haber karar verilmiş ya da listenin
 * dışında kalmış olabilir — o zaman bildirime basınca hiçbir şey açılmıyordu.
 */
export function NewsOpener({ news }: { news: NewsItem }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => router.push(`?acik=${news.id}`, { scroll: false })}
      className="text-left text-[13px] font-medium text-[var(--color-text-primary)] hover:underline"
    >
      {news.title}
    </button>
  );
}

/** Adresten gelen haberi açar; kapanınca ?acik düşer. */
export function NewsDialogFromUrl({
  news,
  isAdmin,
  benchmarks,
}: {
  news: NewsItem | null;
  isAdmin: boolean;
  benchmarks: Benchmark[];
}) {
  const router = useRouter();
  if (!news) return null;
  return (
    <NewsDialog
      news={news}
      isAdmin={isAdmin}
      benchmarks={benchmarks}
      onClose={() => router.push('/social/x', { scroll: false })}
    />
  );
}
