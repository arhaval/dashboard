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
import { hostOf } from '@/lib/utils';
import type { NewsItem } from '@/services/x-desk.service';
import { NewsDecisionButtons, MoveToPoolButton } from './news-actions';

export function NewsDialog({
  news,
  isAdmin,
  onClose,
}: {
  news: NewsItem;
  isAdmin: boolean;
  onClose: () => void;
}) {
  const [kopyalandi, setKopyalandi] = React.useState(false);

  async function kopyala() {
    if (!news.draftText) return;
    try {
      await navigator.clipboard.writeText(news.draftText);
      setKopyalandi(true);
      window.setTimeout(() => setKopyalandi(false), 2000);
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

        {news.draftText && (
          <div className="mt-4 flex min-h-0 flex-1 flex-col">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[var(--color-text-muted)]">Gelen taslak</p>
              <Button type="button" variant="ghost" size="sm" onClick={kopyala}>
                {kopyalandi ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden />
                    Kopyalandı
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden />
                    Kopyala
                  </>
                )}
              </Button>
            </div>
            {/* Metin kalan yeri doldurur: tam ekranda kutu yukarıda asılı
                kalmasın, kısa metinde de kutu gereksiz uzamasın. */}
            <p className="surface-control flex-1 rounded-[var(--radius-md)] p-3 text-[14px] leading-relaxed whitespace-pre-wrap break-words text-[var(--color-text-secondary)] sm:max-h-[45vh] sm:flex-none sm:overflow-y-auto sm:text-[13px]">
              {news.draftText}
            </p>
          </div>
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
}: {
  news: NewsItem | null;
  isAdmin: boolean;
}) {
  const router = useRouter();
  if (!news) return null;
  return (
    <NewsDialog
      news={news}
      isAdmin={isAdmin}
      onClose={() => router.push('/social/x', { scroll: false })}
    />
  );
}
