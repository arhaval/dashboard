'use client';

/**
 * Maç günü → post paneli: önizleme + kontrol notları (gövde) ve çıktı düğmeleri (panel başlığı).
 * Şablon denetimi boş değilse düğmeler kapalıdır (dosya teslim edilmez kuralı); sebep sade cümleyle,
 * ham metin "Ayrıntı"da. Durum tek yerde (useMacGunuIndir), iki parça da onu okur.
 */

import { useCallback, useState } from 'react';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GORSEL_CIKTILAR, GORSEL_SABLONLAR, GORSEL_TAKIMLAR, type GorselCikti } from '@/constants/gorsel';
import type { MacGunuDonusum, MacGunuForm } from '@/lib/gorsel/mac-gunu';
import { useGorselIndir } from '@/hooks/use-gorsel-indir';
import { SablonOnizleme } from './sablon-onizleme';
import { UyariListesi } from './uyari-listesi';

const SABLON = 'mac-gunu';

export function useMacGunuIndir(form: MacGunuForm, donusum: MacGunuDonusum) {
  const [denetim, setDenetim] = useState<{ uyarilar: string[]; notlar: string[] }>({ uyarilar: [], notlar: [] });
  const indirme = useGorselIndir(SABLON);
  const onDenetim = useCallback((uyarilar: string[], notlar: string[]) => setDenetim({ uyarilar, notlar }), []);
  const veri = donusum.ok ? donusum.veri : null;
  // HD çıktı fotoğrafların HD boyda olmasını ister; şablon büyütmeyi zaten reddeder, düğme baştan kapalı.
  const hdYok = GORSEL_TAKIMLAR[form.takim]?.hdFoto === false;
  return { ...indirme, denetim, onDenetim, veri, hdYok, engel: veri ? denetim.uyarilar : [] };
}
export type MacGunuIndirDurumu = ReturnType<typeof useMacGunuIndir>;

/** Panel başlığındaki çıktı düğmeleri. */
export function MacGunuCiktiDugmeleri({ d }: { d: MacGunuIndirDurumu }) {
  const kapali = (c: GorselCikti) => c === 'post-hd' && d.hdYok;
  return (
    <>
      {GORSEL_SABLONLAR[SABLON].ciktilar.map((c, i) => (
        <Button
          key={c}
          size="sm"
          variant={i === 0 ? 'default' : 'secondary'}
          disabled={!d.veri || d.engel.length > 0 || d.calisan !== null || kapali(c)}
          title={kapali(c) ? 'Bu takımın fotoğrafları HD için yeterli değil' : undefined}
          isLoading={d.calisan === c}
          onClick={() => d.veri && d.indir(c, d.veri)}
        >
          {d.calisan !== c && <Download className="mr-2 h-4 w-4" />}
          {GORSEL_CIKTILAR[c].etiket}
        </Button>
      ))}
    </>
  );
}

interface MacGunuIndirProps {
  form: MacGunuForm;
  donusum: MacGunuDonusum;
  secimNotlari: string[];
  d: MacGunuIndirDurumu;
}

/** Önizleme ve altında kontrol kutuları. */
export function MacGunuIndir({ form, donusum, secimNotlari, d }: MacGunuIndirProps) {
  return (
    <div className="flex flex-col gap-4">
      <SablonOnizleme
        sablon={SABLON}
        format={form.format}
        veri={d.veri}
        onDenetim={d.onDenetim}
        bosMetin="Formdaki eksikler tamamlanınca önizleme çıkar"
      />
      {d.hdYok && <p className="text-xs text-[var(--color-text-muted)]">HD kapalı: bu takımın fotoğrafları HD için yeterli değil.</p>}
      {!donusum.ok && <UyariListesi baslik="Eksik bilgi" maddeler={donusum.hatalar} ton="uyari" cevir={false} />}
      <UyariListesi baslik="Bu hâliyle indirilemez" maddeler={d.engel} ton="uyari" />
      <UyariListesi
        baslik="Paylaşmadan önce kontrol et"
        maddeler={[...secimNotlari, ...(d.veri ? d.denetim.notlar : [])]}
        ton="bilgi"
        cevir={false}
      />
      <UyariListesi baslik="Dosya teslim edilmedi" maddeler={[...d.uyarilar, ...(d.hata ? [d.hata] : [])]} ton="hata" />
    </div>
  );
}
