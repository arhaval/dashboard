'use client';

/**
 * Maç günü postu, iki panel (Ana Sayfa'nın panel dili):
 *   Yaklaşan maçlar → satır satır; seçince form kendiliğinden dolar (elle de doldurulabilir)
 *   Post            → başlıkta seçili maç ve çıktı düğmeleri; içinde solda bilgiler, sağda önizleme
 */

import { useCallback, useMemo, useRef, useState } from 'react';
import { Panel, PanelBody, PanelHeader, PanelLabel } from '@/components/ui/panel';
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
    <div className="flex flex-col gap-4">
      <YaklasanMaclar {...yaklasan} seciliId={seciliMac} onSec={macSec} />

      <div ref={postPaneli} className="scroll-mt-6">
        <Panel aria-label="Maç günü postu">
          <PanelHeader
            title={secili ? `${secili.takimAd} – ${secili.rakipAd}` : 'Maç günü postu'}
            hint={donusum.ok ? `${takim} · ${form.turnuva} · ${form.saat}` : 'Maç seç ya da bilgileri elle doldur'}
            actions={<MacGunuCiktiDugmeleri d={indirme} />}
          />
          <div className="grid lg:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <PanelLabel>Bilgiler</PanelLabel>
              <PanelBody><MacGunuFormu form={form} onChange={degistir} /></PanelBody>
            </div>
            <div className="min-w-0 border-t border-[var(--color-border)] lg:border-l lg:border-t-0">
              <PanelLabel>Önizleme</PanelLabel>
              <PanelBody className="lg:w-[437px]">
                <MacGunuIndir form={form} donusum={donusum} secimNotlari={secimNotlari} d={indirme} />
              </PanelBody>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
