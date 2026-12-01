'use client';

/**
 * Maç günü → adım 1: yaklaşan Türk takımı maçları (arhaval.com, HLTV; tarayıcıda okunur), kart kart.
 * Her maç paylaşılmaz: ekip paylaşacağını seçer, form kendiliğinden dolar.
 */

import { useState } from 'react';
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

export function YaklasanMaclar({ maclar, yukleniyor, hata, hazirla, seciliId, onSec }: YaklasanMaclarProps) {
  const [bekleyen, setBekleyen] = useState<string | null>(null);
  const [secimHatasi, setSecimHatasi] = useState<string | null>(null);

  if (yukleniyor) return <DurumSatiri tur="yukleniyor">Yaklaşan maçlar arhaval.com&apos;dan alınıyor…</DurumSatiri>;
  if (hata) return <DurumSatiri tur="hata">Maç listesi alınamadı. Aşağıdaki formu elle doldurabilirsin.</DurumSatiri>;
  if (maclar.length === 0) {
    return (
      <DurumSatiri tur="bos">
        Önümüzdeki {GORSEL_MAC_PENCERESI_SAAT / 24} günde Türk takımlarının maçı görünmüyor. Formu elle doldurabilirsin.
      </DurumSatiri>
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
    <div className="flex flex-col gap-3">
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {maclar.map((m) => (
          <MacKarti
            key={m.id}
            ust={m.turnuvaSatiri}
            zaman={m.baslangic ? gunEtiketi(m.baslangic) : 'Tarih yok'}
            secili={m.id === seciliId}
            kilit={m.engeller[0] ? `${m.engeller[0]}.` : null}
            not={m.notlar.length ? `${m.notlar.length} kontrol notu` : undefined}
            yukleniyor={bekleyen === m.id}
            onSec={() => void sec(m.id)}
          >
            <span className="flex items-center gap-3">
              {([[m.takimAd, m.takimLogoUrl], null, [m.rakipAd, m.rakipLogoUrl]] as const).map((t, i) => t ? (
                <span key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
                  <TakimLogosu kaynak={kaynak(t[1])} ad={t[0]} />
                  <span className="w-full truncate text-xs font-medium text-[var(--color-text-primary)]">{t[0]}</span>
                </span>
              ) : (
                <span key={i} className="shrink-0 font-mono text-2xl font-semibold text-[var(--color-text-primary)]">{m.saat ?? '—'}</span>
              ))}
            </span>
          </MacKarti>
        ))}
      </ul>
      {secimHatasi && <DurumSatiri tur="hata">{secimHatasi}</DurumSatiri>}
    </div>
  );
}
