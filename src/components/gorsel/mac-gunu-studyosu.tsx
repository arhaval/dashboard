'use client';

/**
 * Maç günü postu, Ana Sayfa'nın iki sütunlu panel düzeni:
 *   sol: Yaklaşan maçlar (seçince form kendiliğinden dolar) + Bilgiler (elle de doldurulabilir)
 *   sağ: Önizleme paneli: başlıkta çıktı düğmeleri
 */

import { useCallback, useMemo, useRef, useState } from 'react';
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel';
import { GORSEL_TAKIMLAR } from '@/constants/gorsel';
import { MAC_GUNU_BOS_FORM, macGunuVerisi, type MacGunuForm } from '@/lib/gorsel/mac-gunu';
import { useYaklasanMaclar } from '@/hooks/use-yaklasan-maclar';
import { MacGunuFormu } from './mac-gunu-formu';
import { MacGunuCiktiDugmeleri, MacGunuIndir, useMacGunuIndir } from './mac-gunu-indir';
import { YaklasanMaclar } from './yaklasan-maclar';

export function MacGunuStudyosu() {
  const yaklasan = useYaklasanMaclar();
  const [form, setForm] = useState<MacGunuForm>(MAC_GUNU_BOS_FORM);
  const [seciliMac, setSeciliMac] = useState<string | null>(null);
  const [secimNotlari, setSecimNotlari] = useState<string[]>([]);
  const postPaneli = useRef<HTMLDivElement>(null);
  const donusum = useMemo(() => macGunuVerisi(form), [form]);
  const indirme = useMacGunuIndir(form, donusum);

  const degistir = useCallback((d: Partial<MacGunuForm>) => setForm((f) => ({ ...f, ...d })), []);
  const macSec = useCallback((id: string, yeni: MacGunuForm, notlar: string[]) => {
    setSeciliMac(id);
    setSecimNotlari(notlar);
    setForm((f) => ({ ...yeni, format: f.format }));
    postPaneli.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  const secili = yaklasan.maclar.find((m) => m.id === seciliMac);
  const takim = GORSEL_TAKIMLAR[form.takim]?.ad ?? form.takim;

  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="space-y-3">
        <YaklasanMaclar {...yaklasan} seciliId={seciliMac} onSec={macSec} />
        <Panel aria-label="Bilgiler">
          <PanelHeader title="Bilgiler" hint={donusum.ok ? `${takim} · ${form.turnuva} · ${form.saat}` : 'Maç seç ya da elle doldur'} />
          <PanelBody className="pt-4"><MacGunuFormu form={form} onChange={degistir} /></PanelBody>
        </Panel>
      </div>

      <div ref={postPaneli} className="scroll-mt-6">
        <Panel aria-label="Maç günü postu">
          <PanelHeader
            title={secili ? `${secili.takimAd} – ${secili.rakipAd}` : 'Önizleme'}
            hint="Sorun yoksa indir"
            actions={<MacGunuCiktiDugmeleri d={indirme} />}
          />
          <PanelBody className="pt-4">
            <MacGunuIndir form={form} donusum={donusum} secimNotlari={secimNotlari} d={indirme} />
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}
