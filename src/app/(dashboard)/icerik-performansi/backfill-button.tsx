'use client';

/**
 * YouTube geçmiş ölçüm noktalarını geri doldurma — tek seferlik bakım işlemi.
 *
 * İki adımlı bilerek: ilk tıklama HİÇBİR ŞEY YAZMAZ, yalnızca ne üretileceğini
 * gösterir. Kullanıcı gördüğünü onaylarsa ikinci adımda gerçekten yazılır.
 * Geçmişe veri yazan bir işlemin körlemesine tetiklenmemesi gerekir.
 */

import { useState } from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { History } from 'lucide-react';
import { backfillYoutubeCheckpoints } from './perf-actions';
import { Button } from '@/components/ui/button';

interface Result {
  publications?: number;
  snapshotsWritten?: number;
  skipped?: number;
  errors?: string[];
  error?: string;
}

export function BackfillButton() {
  const [preview, setPreview] = useState<Result | null>(null);
  const [applied, setApplied] = useState<Result | null>(null);
  const [pending, startTransition] = useActionTransition();

  function run(dryRun: boolean) {
    startTransition(async () => {
      const res = await backfillYoutubeCheckpoints(dryRun);
      if (dryRun) setPreview(res);
      else { setApplied(res); setPreview(null); }
    });
  }

  const shown = applied ?? preview;

  return (
    <div className="flex flex-col gap-2">
      <Button
        onClick={() => { setApplied(null); run(true); }}
        disabled={pending}
        title="YouTube Analytics günlük geçmişinden 24s/7g/30g noktalarını geriye dönük kurar. Instagram’da bu mümkün değildir."
        variant="secondary" size="xs" type="button"
      >
        <History className="h-3.5 w-3.5" />
        {pending ? 'Çalışıyor…' : 'Geçmişi geri doldur'}
      </Button>

      {shown && (
        <div
          className="rounded-[var(--radius-md)] p-3 text-xs bg-[var(--color-surface-sunken)] border border-[var(--color-border)]"
        >
          {shown.error ? (
            <p className="text-[var(--color-error)]">{shown.error}</p>
          ) : (
            <>
              <p className="text-[var(--color-text-secondary)]">
                {applied ? 'Yazıldı: ' : 'Önizleme (hiçbir şey yazılmadı): '}
                <b className="text-[var(--color-text-primary)]">{shown.snapshotsWritten ?? 0}</b> ölçüm noktası
                {' · '}{shown.publications ?? 0} bağlı YouTube yayını taranıyor
                {(shown.skipped ?? 0) > 0 && ` · ${shown.skipped} atlandı (zaten var ya da o nokta henüz gelmedi)`}
              </p>

              {(shown.errors?.length ?? 0) > 0 && (
                <details className="mt-1.5">
                  <summary className="cursor-pointer text-[var(--color-warning)]">
                    {shown.errors?.length} video için hata
                  </summary>
                  <ul className="mt-1 flex flex-col gap-0.5">
                    {shown.errors?.map((e) => (
                      <li key={e} className="text-[11px] text-[var(--color-text-muted)]">{e}</li>
                    ))}
                  </ul>
                </details>
              )}

              {!applied && (shown.snapshotsWritten ?? 0) > 0 && (
                <div className="mt-2 flex gap-2">
                  <Button
                    onClick={() => run(false)}
                    disabled={pending}
                    variant="default" size="xs" type="button"
                  >
                    Uygula
                  </Button>
                  <Button
                    onClick={() => setPreview(null)}
                    variant="ghost" size="xs" type="button"
                  >
                    Vazgeç
                  </Button>
                </div>
              )}

              {!applied && (shown.snapshotsWritten ?? 0) === 0 && (shown.errors?.length ?? 0) === 0 && (
                <p className="mt-1 text-[var(--color-text-muted)]">
                  Kurulabilecek yeni ölçüm noktası yok — ya hepsi zaten var ya da videolar henüz o yaşa gelmedi.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
