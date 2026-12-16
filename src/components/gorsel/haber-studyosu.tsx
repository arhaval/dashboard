'use client';

/**
 * Haber postu, Ana Sayfa'nın iki sütunlu panel düzeni:
 *   sol: Haber (başlık, açıklama) + Haber fotoğrafı (odak seçilir)
 *   sağ: Önizleme paneli: başlıkta indir düğmesi; altında kontrol ve notlar
 * Kilitli şablon: gorsel/sablonlar/haber.html (kurallar gorsel/BENIOKU.md "Haber postu").
 */

import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Panel, PanelBody, PanelHeader } from '@/components/ui/panel';
import { Textarea } from '@/components/ui/textarea';
import { GORSEL_HABER_FOTO_ALANI, GORSEL_HABER_SINIR } from '@/constants/gorsel';
import { useHaber } from '@/hooks/use-haber';
import { FotoAlani } from './foto-alani';
import { KaydetKutusu, KaydetPenceresi } from './kaydet-kutusu';
import { SablonOnizleme } from './sablon-onizleme';
import { UyariListesi } from './uyari-listesi';

export function HaberStudyosu() {
  const h = useHaber();
  return (
    <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="space-y-3">
        <Panel aria-label="Haber">
          <PanelHeader title="Haber" hint="Başlık tek satır, BÜYÜK HARFLE ve haberin kendisi (ör. KARRIGAN VE KYOUSUKE YEDEKTE); açıklama en çok 2 satır, başlığı tekrar etmez; tarih yazma" />
          <PanelBody className="flex flex-col gap-4 pt-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="haber-baslik" required>Başlık</Label>
              <Input id="haber-baslik" value={h.form.baslik} maxLength={GORSEL_HABER_SINIR.baslik} placeholder="AURORA PLAYOFF BİLETİNİ ALDI!"
                onChange={(e) => h.setForm((f) => ({ ...f, baslik: e.target.value }))} />
              <p className="text-xs text-[var(--color-text-muted)]">Postta yazdığın gibi çıkar; sonu genelde &quot;!&quot;. Sığmazsa punto küçülür, satır kırılmaz.</p>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="haber-aciklama" required>Açıklama</Label>
              <Textarea id="haber-aciklama" rows={3} value={h.form.aciklama} maxLength={GORSEL_HABER_SINIR.aciklama}
                placeholder="Başlığın vermediği bilgi: kim, ne." onChange={(e) => h.setForm((f) => ({ ...f, aciklama: e.target.value }))} />
              <p className="text-xs tabular-nums text-[var(--color-text-muted)]">{h.form.aciklama.length}/{GORSEL_HABER_SINIR.aciklama}</p>
            </div>
          </PanelBody>
        </Panel>
        <Panel aria-label="Haber fotoğrafı">
          <PanelHeader title="Haber fotoğrafı" hint="Haberin kendi karesi; HLTV filigranı, bahis sponsoru, yarım yüz kadrajda olmasın" />
          <PanelBody className="pt-4">
            <FotoAlani foto={h.foto} hata={h.fotoHatasi} odak={h.odak} onFoto={h.fotoSec} onOdak={h.setOdak}
              alan={GORSEL_HABER_FOTO_ALANI} enAz={GORSEL_HABER_FOTO_ALANI} />
          </PanelBody>
        </Panel>
      </div>

      <Panel aria-label="Haber önizlemesi">
        <PanelHeader
          title="Önizleme"
          hint="1080×1440 · 2x çizim, gren"
          actions={(
            <Button size="sm" variant={h.hazir ? 'default' : 'secondary'} disabled={h.calisan} isLoading={h.calisan} onClick={h.hazir ? h.indir : h.pencereyiAc}>
              {!h.calisan && <Download className="h-4 w-4" />}İndir
            </Button>
          )}
              />
        <PanelBody className="flex flex-col gap-4 pt-4">
          <SablonOnizleme sablon="haber" format="post" veri={h.veri} onDenetim={h.onDenetim} bosMetin="Başlık, açıklama ve fotoğraf girilince önizleme çıkar" baslik="Haber önizlemesi" boy="kucuk" />
          {h.eksikler.length + h.sorunlar.length > 0 && <UyariListesi baslik="İndirmeden önce" cumleler={h.eksikler} maddeler={h.sorunlar} ton="uyari" />}
          {h.dosyalar && <KaydetKutusu dosyalar={h.dosyalar} onPencereAc={h.pencereyiAc} />}
          <UyariListesi baslik="Paylaşmadan önce bak" maddeler={h.notlar} ton="bilgi" cevir={false} />
        </PanelBody>
      </Panel>

      <KaydetPenceresi acik={h.pencereAcik} onKapat={h.pencereyiKapat} dosyalar={h.dosyalar} eksikler={h.eksikler} sorunlar={h.sorunlar} />
    </div>
  );
}
