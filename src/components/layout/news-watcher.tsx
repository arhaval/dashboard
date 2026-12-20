'use client';

/**
 * Yeni haber gelince ekranda bildirim çıkarır.
 *
 * Grok saat başı haber düşürüyor; panel açıkken bunu görmek için sayfayı
 * yenilemek gerekiyordu. Kabukta durur, hangi sayfada olursan ol çalışır.
 *
 * Sormayı sekme arkadayken durdurur: arka planda açık duran panel boşuna
 * istek atmasın. Öne gelince hemen bir kez sorar, aradaki haberler kaçmaz.
 */

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ToastStack, type ToastItem } from '@/components/ui/toast';

/** Kaç saniyede bir sorulacak. */
const ARALIK_SN = 60;
/** Son bakılan an; sekmeler arası ortak olsun diye localStorage. */
const ANAHTAR = 'haber-son-bakilan';

interface NewsRow {
  id: string;
  title: string;
  source_url: string | null;
  created_at: string;
}

export function NewsWatcher() {
  const [items, setItems] = React.useState<ToastItem[]>([]);
  const router = useRouter();

  // Telefonda bildirime basınca yönlendirmeyi UYGULAMA yapar: iOS'ta servis
  // çalışanının WindowClient.navigate() çağrısı desteklenmiyor. Servis çalışanı
  // uygulamayı öne getirip adresi mesajla yolluyor, gerisi burada.
  React.useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    function mesaj(event: MessageEvent) {
      const data = event.data as { type?: string; url?: string } | null;
      if (data?.type !== 'bildirim-tikla' || !data.url) return;
      // Yalnız kendi içimizde gezinilir; dışarıdan gelen adres yönlendirmez.
      if (!data.url.startsWith('/')) return;
      router.push(data.url);
    }

    navigator.serviceWorker.addEventListener('message', mesaj);
    return () => navigator.serviceWorker.removeEventListener('message', mesaj);
  }, [router]);

  React.useEffect(() => {
    let durduruldu = false;
    let zamanlayici: ReturnType<typeof setTimeout> | undefined;

    async function sor() {
      if (durduruldu || document.visibilityState !== 'visible') return;
      try {
        const since = window.localStorage.getItem(ANAHTAR);
        const url = since ? `/api/haber/son?since=${encodeURIComponent(since)}` : '/api/haber/son';
        const res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) return;

        const data = (await res.json()) as { news: NewsRow[]; now: string };
        window.localStorage.setItem(ANAHTAR, data.now);

        if (data.news.length === 0) return;
        setItems((onceki) => {
          const varolan = new Set(onceki.map((t) => t.id));
          const yeniler = data.news
            .filter((n) => !varolan.has(n.id))
            .map((n): ToastItem => ({
              id: n.id,
              title: n.title,
              body: 'Yeni haber · X Masası',
              href: '/social/x',
              tone: 'info',
            }));
          return [...yeniler, ...onceki];
        });
      } catch {
        // Ağ hatası bildirim göstermemekle sonuçlanır; panelin kendisini
        // düşürmesi için bir sebep değil.
      }
    }

    function planla() {
      zamanlayici = setTimeout(async () => {
        await sor();
        planla();
      }, ARALIK_SN * 1000);
    }

    function gorunurlukDegisti() {
      if (document.visibilityState === 'visible') void sor();
    }

    void sor();
    planla();
    document.addEventListener('visibilitychange', gorunurlukDegisti);

    return () => {
      durduruldu = true;
      if (zamanlayici) clearTimeout(zamanlayici);
      document.removeEventListener('visibilitychange', gorunurlukDegisti);
    };
  }, []);

  return (
    <ToastStack
      items={items}
      onDismiss={(id) => setItems((o) => o.filter((t) => t.id !== id))}
    />
  );
}
