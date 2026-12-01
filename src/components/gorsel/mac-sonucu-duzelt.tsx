'use client';

/**
 * Maç sonucu → "Düzelt": turnuva, aşama ve takım adları YALNIZ bu post için değiştirilir; logolar
 * takıma kalıcı kaydedilir (takim-logo-alani). arhaval.com'daki veriye hiçbiri yazılmaz. Boş alan veriden gelen yazıyı kullanır (yer tutucuda görünür).
 * Yazım kuralı (büyük harf, SINGAPUR) düzeltmeye de kendiliğinden uygulanır. Renk yoktur: palet sabit.
 */

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { LogoKokeni, LogoYeri } from '@/hooks/use-takim-logolari';
import type { MacSonucuDuzeltme, MacSonucuMetinleri } from '@/lib/gorsel/mac-sonucu';
import type { LogoSorunu } from '@/lib/gorsel/uyari';
import { DurumSatiri } from './durum-satiri';
import { TakimLogoAlani } from './takim-logo-alani';

interface MacSonucuDuzeltProps {
  metinler: MacSonucuMetinleri;
  duzeltme: MacSonucuDuzeltme;
  onDuzeltme: (d: MacSonucuDuzeltme) => void;
  logolar: Record<LogoYeri, string | null>;
  koken: Record<LogoYeri, LogoKokeni | null>;
  onLogo: (yer: LogoYeri, logo: string) => void;
  onKaydiSil: (yer: LogoYeri) => void;
  /** Kalıcı kayıt başarısızsa (logo yalnız bu postta kullanılır). */
  kayitHatasi: string | null;
  /** HD için yetersiz ya da eksik logolar: alanları en üste çıkar, uyarıyla gösterilir. */
  vurgula: Partial<Record<LogoYeri, LogoSorunu | 'yok'>>;
}

function Alan({ id, etiket, children }: { id: string; etiket: string; children: React.ReactNode }) {
  return <div className="flex min-w-0 flex-col gap-2"><Label htmlFor={id}>{etiket}</Label>{children}</div>;
}

export function MacSonucuDuzelt({ metinler, duzeltme, onDuzeltme, logolar, koken, onLogo, onKaydiSil, kayitHatasi, vurgula }: MacSonucuDuzeltProps) {
  const ad = (i: 0 | 1, v: string) => {
    const adlar: [string, string] = [duzeltme.adlar?.[0] ?? '', duzeltme.adlar?.[1] ?? ''];
    adlar[i] = v;
    onDuzeltme({ ...duzeltme, adlar });
  };
  const logoAlanlari = (
    <div className="grid gap-4 sm:grid-cols-2">
      {(['takim', 'rakip'] as const).map((yer, i) => (
        <TakimLogoAlani key={yer} yer={yer} ad={metinler.adlar[i]} logo={logolar[yer]} koken={koken[yer]} sorun={vurgula[yer] ?? null} onYukle={onLogo} onKaydiSil={onKaydiSil} />
      ))}
      {kayitHatasi && <div className="sm:col-span-2"><DurumSatiri tur="hata">{kayitHatasi}</DurumSatiri></div>}
    </div>
  );
  // Logo sorunu varsa logo alanları en üstte; yoksa yazıların altında.
  return (
    <div className="flex flex-col gap-4">
      {Object.keys(vurgula).length > 0 && logoAlanlari}
      <p className="text-xs text-[var(--color-text-muted)]">
        Yazılar yalnız bu postu değiştirir; arhaval.com&apos;daki veri aynı kalır. Boş bırakılan alan veriden gelir. Büyük harf kuralı kendiliğinden uygulanır.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Alan id="ms-turnuva" etiket="Turnuva">
          <Input id="ms-turnuva" maxLength={40} placeholder={metinler.turnuva} value={duzeltme.turnuva ?? ''} onChange={(e) => onDuzeltme({ ...duzeltme, turnuva: e.target.value })} />
        </Alan>
        <Alan id="ms-asama" etiket="Aşama">
          <Input id="ms-asama" maxLength={40} placeholder={metinler.asama} value={duzeltme.asama ?? ''} onChange={(e) => onDuzeltme({ ...duzeltme, asama: e.target.value })} />
        </Alan>
        {([0, 1] as const).map((i) => (
          <Alan key={i} id={`ms-ad-${i}`} etiket={i === 0 ? 'Takım adı' : 'Rakip adı'}>
            <Input id={`ms-ad-${i}`} maxLength={24} placeholder={metinler.adlar[i]} value={duzeltme.adlar?.[i] ?? ''} onChange={(e) => ad(i, e.target.value)} />
          </Alan>
        ))}
      </div>
      {Object.keys(vurgula).length === 0 && logoAlanlari}
    </div>
  );
}
