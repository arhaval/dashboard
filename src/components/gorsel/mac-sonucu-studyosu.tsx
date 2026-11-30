'use client';

/**
 * Maç sonucu + istatistik carousel'ı: biten maçı SEÇ → skor, haritalar ve iki tablo
 * arhaval.com verisinden kendiliğinden dolar → kapak fotoğrafını yükle → iki sayfayı indir.
 * Hiza sunucuda ölçülerek yapılır (lib/gorsel/hiza); önizleme hizadan önceki hâldir.
 */

import { useCallback, useMemo, useState } from 'react';
import { AlertTriangle, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { GORSEL_SABLONLAR } from '@/constants/gorsel';
import { macSonucuVerisi } from '@/lib/gorsel/mac-sonucu';
import { useBitenMaclar } from '@/hooks/use-biten-maclar';
import { useGorselIndir } from '@/hooks/use-gorsel-indir';
import { gorselMacService } from '@/services/gorsel-mac.service';
import { BitenMaclar } from './biten-maclar';
import { SablonOnizleme } from './sablon-onizleme';

const SABLON = 'mac-sonucu';
const SAYFALAR = ['sonuc', 'tablo'] as const;
type Sayfa = (typeof SAYFALAR)[number];

function Uyari({ baslik, maddeler }: { baslik: string; maddeler: string[] }) {
  if (maddeler.length === 0) return null;
  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-sunken)] p-4">
      <p className="mb-2 flex items-center gap-2 text-sm font-medium text-[var(--color-warning)]"><AlertTriangle className="h-4 w-4" />{baslik}</p>
      <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--color-text-secondary)] [overflow-wrap:anywhere]">{maddeler.map((m) => <li key={m}>{m}</li>)}</ul>
    </div>
  );
}

export function MacSonucuStudyosu() {
  const biten = useBitenMaclar();
  const [seciliId, setSeciliId] = useState<string | null>(null);
  const [rakipLogo, setRakipLogo] = useState<string | null>(null);
  const [foto, setFoto] = useState<string | null>(null);
  const [odak, setOdak] = useState({ x: 0.5, y: 0.5 });
  const [hatalar, setHatalar] = useState<string[]>([]);
  const [denetim, setDenetim] = useState<Record<Sayfa, string[]>>({ sonuc: [], tablo: [] });
  const { calisan, hata, uyarilar: sunucu, indir } = useGorselIndir(SABLON);

  const mac = biten.maclar.find((m) => m.id === seciliId) ?? null;
  const veriler = useMemo(() => {
    if (!mac || !foto || !rakipLogo) return null;
    const v = SAYFALAR.map((s) => macSonucuVerisi(mac, foto, rakipLogo, s, odak));
    const eksik = v.flatMap((d) => (d.ok ? [] : d.hatalar));
    return eksik.length ? { eksik } : { sonuc: v[0].ok ? v[0].veri : null, tablo: v[1].ok ? v[1].veri : null };
  }, [mac, foto, rakipLogo, odak]);

  const sec = useCallback(async (id: string) => {
    setSeciliId(id); setRakipLogo(null); setHatalar([]);
    const m = biten.maclar.find((x) => x.id === id);
    const url = m?.takimlar[1].logoUrl;
    const logo = url ? await gorselMacService.rakipLogosu(url) : null;
    if (logo) setRakipLogo(logo); else setHatalar([`${m?.takimlar[1].ad ?? 'Rakip'} logosu indirilemedi`]);
  }, [biten.maclar]);

  const fotoSec = async (dosya: File | undefined) => {
    if (!dosya) return;
    const s = await gorselMacService.fotoHazirla(dosya);
    if (s.ok) setFoto(s.foto); else setHatalar([s.hata]);
  };
  const denetimSonuc = useCallback((u: string[]) => setDenetim((d) => ({ ...d, sonuc: u })), []);
  const denetimTablo = useCallback((u: string[]) => setDenetim((d) => ({ ...d, tablo: u })), []);

  const hazir = veriler && 'sonuc' in veriler && veriler.sonuc && veriler.tablo ? veriler : null;
  const ikisiniIndir = async () => {
    if (!hazir?.sonuc || !hazir.tablo) return;
    if (await indir('post-hd', hazir.sonuc)) await indir('post-hd', hazir.tablo);
  };

  return (
    <Card>
      <CardHeader><CardTitle>{GORSEL_SABLONLAR[SABLON].ad}</CardTitle></CardHeader>
      <CardContent className="flex flex-col gap-6">
        <BitenMaclar ozetler={biten.ozetler} yukleniyor={biten.yukleniyor} hata={biten.hata} seciliId={seciliId} onSec={sec} />
        {mac && (
          <div className="grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
            <div className="flex min-w-0 flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="ms-foto" required>Kapak fotoğrafı</Label>
                <Input id="ms-foto" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => fotoSec(e.target.files?.[0])} />
                <p className="text-xs text-[var(--color-text-muted)]">HD (2160×2880) iner: fotoğraf en az 2160×1716 olmalı. HLTV filigranı kadrajda kalmalı.</p>
              </div>
              {(['x', 'y'] as const).map((e) => (
                <div key={e} className="flex flex-col gap-2">
                  <Label htmlFor={`ms-odak-${e}`}>{e === 'x' ? 'Yatay odak' : 'Dikey odak'}</Label>
                  <Input id={`ms-odak-${e}`} type="range" min={0} max={1} step={0.05} value={odak[e]} onChange={(v) => setOdak((o) => ({ ...o, [e]: Number(v.target.value) }))} />
                </div>
              ))}
              <Button disabled={!hazir || calisan !== null} isLoading={calisan !== null} onClick={ikisiniIndir}>
                <Download className="mr-2 h-4 w-4" />İki sayfayı indir
              </Button>
              <Uyari baslik="Eksik" maddeler={[...hatalar, ...(veriler && 'eksik' in veriler ? veriler.eksik ?? [] : []), ...(!foto ? ['Kapak fotoğrafı yüklenmedi'] : [])]} />
              <Uyari baslik="Şablon denetimi (bu hâliyle indirilemez)" maddeler={hazir ? [...denetim.sonuc, ...denetim.tablo] : []} />
              <Uyari baslik="Dosya teslim edilmedi" maddeler={[...sunucu, ...(hata ? [hata] : [])]} />
            </div>
            <div className="flex flex-wrap gap-4">
              <SablonOnizleme sablon={SABLON} format="post" veri={hazir?.sonuc ?? null} onDenetim={denetimSonuc} />
              <SablonOnizleme sablon={SABLON} format="post" veri={hazir?.tablo ?? null} onDenetim={denetimTablo} />
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
