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
    <Dialog open onClose={onClose} title={news.title}>
      {/* Başlık Dialog'un kendi başlık satırında; burada tekrar edilmez. */}
      {news.sourceUrl && (
        <a
          href={news.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs text-[var(--color-text-muted)] underline underline-offset-2"
        >
          {hostOf(news.sourceUrl)}
          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
        </a>
      )}

      {news.draftText && (
        <div className="mt-4">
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
          <p className="surface-control max-h-[45vh] overflow-y-auto rounded-[var(--radius-md)] p-3 text-[13px] leading-relaxed whitespace-pre-wrap break-words text-[var(--color-text-secondary)]">
            {news.draftText}
          </p>
        </div>
      )}

      {/* Telefonda alt sekme çubuğu pencerenin altını kapatıyordu ve işlem
          düğmeleri görünmüyordu; çubuğun yüksekliği kadar boşluk bırakılıyor. */}
      <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-[var(--color-border)] pt-4 pb-[57px] lg:pb-0">
        <a
          href={`/motor?fikir=${news.id}`}
          className={buttonClass({ size: 'sm' })}
          data-autofocus
        >
          Metin yaz
        </a>
        {isAdmin && <NewsDecisionButtons ideaId={news.id} decision={news.decision} />}
        {isAdmin && <MoveToPoolButton ideaId={news.id} />}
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
