'use client';

/**
 * Maç günü → yaklaşan maçlar paneli: Türk takımı maçları (arhaval.com, HLTV; tarayıcıda okunur), satır satır.
 * Her maç paylaşılmaz: ekip paylaşacağını seçer, form kendiliğinden dolar.
 */

import { useState } from 'react';
import { Panel, PanelHeader } from '@/components/ui/panel';
import { GORSEL_MAC_PENCERESI_SAAT } from '@/constants/gorsel';
import { gunEtiketi, type GorselMacOzeti } from '@/lib/gorsel/arhaval-mac';
import type { MacGunuForm } from '@/lib/gorsel/mac-gunu';
import type { GorselMacFormSonucu } from '@/services/gorsel-mac.service';
import { DurumSatiri } from './durum-satiri';
import { MacKarti } from './mac-karti';
import { TakimLogosu } from './takim-logosu';

const kaynak = (adres: string | null) => (adres ? { tur: 'url' as const, adres } : null);

interface YaklasanMaclarProps {
  maclar: GorselMacOzeti[];
  yukleniyor: boolean;
  hata: string | null;
  hazirla: (id: string) => Promise<GorselMacFormSonucu>;
  seciliId: string | null;
  onSec: (id: string, form: MacGunuForm, notlar: string[]) => void;
}

const sar = (icerik: React.ReactNode) => <div className="p-4">{icerik}</div>;

function Liste({ maclar, yukleniyor, hata, hazirla, seciliId, onSec }: YaklasanMaclarProps) {
  const [bekleyen, setBekleyen] = useState<string | null>(null);
  const [secimHatasi, setSecimHatasi] = useState<string | null>(null);

  if (yukleniyor) return sar(<DurumSatiri tur="yukleniyor">Yaklaşan maçlar arhaval.com&apos;dan alınıyor…</DurumSatiri>);
  if (hata) return sar(<DurumSatiri tur="hata">Maç listesi alınamadı. Aşağıdaki formu elle doldurabilirsin.</DurumSatiri>);
  if (maclar.length === 0) {
    return (
      <p className="px-4 py-6 text-sm text-[var(--color-text-muted)]">
        Önümüzdeki {GORSEL_MAC_PENCERESI_SAAT / 24} günde Türk takımlarının maçı görünmüyor. Aşağıdaki formu elle doldurabilirsin.
      </p>
    );
  }

  const sec = async (id: string) => {
    setBekleyen(id);
    setSecimHatasi(null);
    const sonuc = await hazirla(id);
    setBekleyen(null);
    if (sonuc.ok) onSec(id, sonuc.form, sonuc.notlar);
    else setSecimHatasi(sonuc.hata);
  };

  return (
    <>
      <ul className="divide-y divide-[var(--color-border)]">
        {maclar.map((m) => (
          <MacKarti
            key={m.id}
            logolar={<><TakimLogosu kaynak={kaynak(m.takimLogoUrl)} ad={m.takimAd} /><TakimLogosu kaynak={kaynak(m.rakipLogoUrl)} ad={m.rakipAd} /></>}
            baslik={<>{m.takimAd} <span className="mx-1 text-[var(--color-text-muted)]">–</span> {m.rakipAd}<span className="ml-2 font-mono font-semibold">{m.saat ?? '—'}</span></>}
            ust={m.turnuvaSatiri}
            zaman={m.baslangic ? gunEtiketi(m.baslangic) : 'Tarih yok'}
            secili={m.id === seciliId}
            kilit={m.engeller[0] ? `${m.engeller[0]}.` : null}
            not={m.notlar.length ? `${m.notlar.length} kontrol notu` : undefined}
            yukleniyor={bekleyen === m.id}
            onSec={() => void sec(m.id)}
          />
        ))}
      </ul>
      {secimHatasi && sar(<DurumSatiri tur="hata">{secimHatasi}</DurumSatiri>)}
    </>
  );
}

export function YaklasanMaclar(p: YaklasanMaclarProps) {
  return (
    <Panel>
      <PanelHeader
        title="Yaklaşan maçlar"
        count={p.yukleniyor ? undefined : p.maclar.length}
        hint={`Önümüzdeki ${GORSEL_MAC_PENCERESI_SAAT / 24} gün · paylaşacağın maçı seç, form kendiliğinden dolar`}
      />
      <Liste {...p} />
    </Panel>
  );
}
