'use client';

/**
 * Maç günü → adım 3: önizleme + çıktı düğmeleri + kontrol notları. Şablon denetimi boş değilse
 * düğmeler kapalıdır (dosya teslim edilmez kuralı); sebep sade cümleyle, ham metin "Ayrıntı"da.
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

interface MacGunuIndirProps {
  form: MacGunuForm;
  donusum: MacGunuDonusum;
  secimNotlari: string[];
}

export function MacGunuIndir({ form, donusum, secimNotlari }: MacGunuIndirProps) {
  const [denetim, setDenetim] = useState<{ uyarilar: string[]; notlar: string[] }>({ uyarilar: [], notlar: [] });
  const { calisan, hata, uyarilar: sunucu, indir } = useGorselIndir(SABLON);
  const onDenetim = useCallback((uyarilar: string[], notlar: string[]) => setDenetim({ uyarilar, notlar }), []);
  const veri = donusum.ok ? donusum.veri : null;
  // HD çıktı fotoğrafların HD boyda olmasını ister; şablon büyütmeyi zaten reddeder, düğme baştan kapalı.
  const hdYok = GORSEL_TAKIMLAR[form.takim]?.hdFoto === false;
  const kapali = (c: GorselCikti) => c === 'post-hd' && hdYok;
  const engel = veri ? denetim.uyarilar : [];

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
      <SablonOnizleme
        sablon={SABLON}
        format={form.format}
        veri={veri}
        onDenetim={onDenetim}
        bosMetin="Formdaki eksikler tamamlanınca önizleme çıkar"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          {GORSEL_SABLONLAR[SABLON].ciktilar.map((c, i) => (
            <Button
              key={c}
              variant={i === 0 ? 'default' : 'secondary'}
              disabled={!veri || engel.length > 0 || calisan !== null || kapali(c)}
              title={kapali(c) ? 'Bu takımın fotoğrafları HD için yeterli değil' : undefined}
              isLoading={calisan === c}
              onClick={() => veri && indir(c, veri)}
            >
              {calisan !== c && <Download className="mr-2 h-4 w-4" />}
              {GORSEL_CIKTILAR[c].etiket}
            </Button>
          ))}
        </div>
        {hdYok && <p className="text-xs text-[var(--color-text-muted)]">HD kapalı: bu takımın fotoğrafları HD için yeterli değil.</p>}
        {!donusum.ok && <UyariListesi baslik="Eksik bilgi" maddeler={donusum.hatalar} ton="uyari" cevir={false} />}
        <UyariListesi baslik="Bu hâliyle indirilemez" maddeler={engel} ton="uyari" />
        <UyariListesi
          baslik="Paylaşmadan önce kontrol et"
          maddeler={[...secimNotlari, ...(veri ? denetim.notlar : [])]}
          ton="bilgi"
          cevir={false}
        />
        <UyariListesi baslik="Dosya teslim edilmedi" maddeler={[...sunucu, ...(hata ? [hata] : [])]} ton="hata" />
      </div>
    </div>
  );
}
