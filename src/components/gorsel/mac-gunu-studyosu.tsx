'use client';

/**
 * Maç günü postu, üç adım:
 *   1. Maçı seç             → yaklaşan maçtan form kendiliğinden dolar (elle de doldurulabilir)
 *   2. Bilgileri kontrol et → takım, rakip, turnuva satırı, saat, yayın
 *   3. Kontrol et ve indir  → önizleme, kontrol notları, çıktı düğmeleri
 */

import { useCallback, useMemo, useRef, useState } from 'react';
import { GORSEL_TAKIMLAR } from '@/constants/gorsel';
import { MAC_GUNU_BOS_FORM, macGunuVerisi, type MacGunuForm } from '@/lib/gorsel/mac-gunu';
import { useYaklasanMaclar } from '@/hooks/use-yaklasan-maclar';
import { Adim } from './adim';
import { MacGunuFormu } from './mac-gunu-formu';
import { MacGunuIndir } from './mac-gunu-indir';
import { YaklasanMaclar } from './yaklasan-maclar';

export function MacGunuStudyosu() {
  const yaklasan = useYaklasanMaclar();
  const [form, setForm] = useState<MacGunuForm>(MAC_GUNU_BOS_FORM);
  const [seciliMac, setSeciliMac] = useState<string | null>(null);
  const [secimNotlari, setSecimNotlari] = useState<string[]>([]);
  const formAdimi = useRef<HTMLDivElement>(null);
  const donusum = useMemo(() => macGunuVerisi(form), [form]);

  const degistir = useCallback((d: Partial<MacGunuForm>) => setForm((f) => ({ ...f, ...d })), []);
  const macSec = useCallback((id: string, yeni: MacGunuForm, notlar: string[]) => {
    setSeciliMac(id);
    setSecimNotlari(notlar);
    setForm((f) => ({ ...yeni, format: f.format }));
    formAdimi.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const secili = yaklasan.maclar.find((m) => m.id === seciliMac);
  const takim = GORSEL_TAKIMLAR[form.takim]?.ad ?? form.takim;

  return (
    <div className="flex flex-col gap-4">
      <Adim
        no={1}
        baslik="Maçı seç"
        durum={secili ? 'tamam' : 'aktif'}
        ozet={secili ? `${secili.takimAd} – ${secili.rakipAd} · ${secili.saat ?? 'saat yok'}` : 'Yaklaşan maçlardan paylaşacağını seç ya da formu elle doldur'}
      >
        <YaklasanMaclar {...yaklasan} seciliId={seciliMac} onSec={macSec} />
      </Adim>

      <div ref={formAdimi} className="scroll-mt-6">
        <Adim
          no={2}
          baslik="Bilgileri kontrol et"
          durum={donusum.ok ? 'tamam' : 'aktif'}
          ozet={donusum.ok ? `${takim} · ${form.turnuva} · ${form.saat}` : 'Eksik alanları doldur'}
        >
          <MacGunuFormu form={form} onChange={degistir} />
        </Adim>
      </div>

      <Adim
        no={3}
        baslik="Kontrol et ve indir"
        durum={donusum.ok ? 'aktif' : 'bekliyor'}
        ozet={donusum.ok ? 'Önizlemeye bak, sorun yoksa indir' : 'Form tamamlanınca önizleme burada görünür'}
      >
        <MacGunuIndir form={form} donusum={donusum} secimNotlari={secimNotlari} />
      </Adim>
    </div>
  );
}
