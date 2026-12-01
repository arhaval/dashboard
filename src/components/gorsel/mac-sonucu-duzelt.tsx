'use client';

/**
 * Maç sonucu → "Düzelt": turnuva, aşama, takım adları ve iki logo YALNIZ bu post için değiştirilir;
 * arhaval.com'daki veriye yazılmaz. Boş alan veriden gelen yazıyı kullanır (yer tutucuda görünür).
 * Yazım kuralı (büyük harf, SINGAPUR) düzeltmeye de kendiliğinden uygulanır. Renk yoktur: palet sabit.
 */

import { useState } from 'react';
import { RotateCcw, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { LogoYeri } from '@/hooks/use-mac-sonucu';
import type { MacSonucuDuzeltme, MacSonucuMetinleri } from '@/lib/gorsel/mac-sonucu';
import { cn } from '@/lib/utils';
import { DurumSatiri } from './durum-satiri';

const LOGO_TURLERI = ['image/png', 'image/svg+xml', 'image/webp'];
const LOGO_AZAMI_BAYT = 2 * 1024 * 1024;

interface MacSonucuDuzeltProps {
  metinler: MacSonucuMetinleri;
  duzeltme: MacSonucuDuzeltme;
  onDuzeltme: (d: MacSonucuDuzeltme) => void;
  logolar: Record<LogoYeri, string | null>;
  elleLogo: Record<LogoYeri, string | null>;
  onLogo: (yer: LogoYeri, veri: string | null) => void;
  /** HD için yetersiz ya da eksik logolar: alanları en üste çıkar, uyarıyla gösterilir. */
  vurgula: LogoYeri[];
}

function Alan({ id, etiket, children }: { id: string; etiket: string; children: React.ReactNode }) {
  return <div className="flex min-w-0 flex-col gap-2"><Label htmlFor={id}>{etiket}</Label>{children}</div>;
}

interface LogoAlaniProps { yer: LogoYeri; ad: string; logo: string | null; elle: boolean; vurgu: boolean; onLogo: MacSonucuDuzeltProps['onLogo'] }

function LogoAlani({ yer, ad, logo, elle, vurgu, onLogo }: LogoAlaniProps) {
  const [hata, setHata] = useState<string | null>(null);
  const sec = (dosya: File | undefined) => {
    setHata(null);
    if (!dosya) return;
    if (!LOGO_TURLERI.includes(dosya.type)) { setHata('Logo PNG, SVG ya da WebP olmalı.'); return; }
    if (dosya.size > LOGO_AZAMI_BAYT) { setHata('Logo en fazla 2 MB olabilir.'); return; }
    const o = new FileReader();
    o.onload = () => onLogo(yer, typeof o.result === 'string' ? o.result : null);
    o.onerror = () => setHata('Dosya okunamadı.');
    o.readAsDataURL(dosya);
  };
  const src = logo && !logo.startsWith('data:') ? `/api/gorsel/varlik/${logo}` : logo;
  return (
    <div className={cn('flex min-w-0 flex-col gap-2', vurgu && 'rounded-[var(--radius-sm)] border border-[var(--color-warning)] bg-[var(--color-warning-muted)] p-3')}>
      <span className="text-sm font-medium text-[var(--color-text-primary)]">{ad} logosu</span>
      {vurgu && (
        <span className="text-xs text-[var(--color-warning)]">
          {logo ? 'HD için küçük; logo büyütülmez. Daha büyük bir dosya yükle (SVG ya da 800 px üstü PNG).' : 'Logo yok; yükle (SVG ya da 800 px üstü PNG).'}
        </span>
      )}
      <div className="flex items-center gap-3">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-text-primary)]">
          {/* eslint-disable-next-line @next/next/no-img-element -- data URL ya da yetkili varlık; carousel'daki beyaz kutunun aynısı */}
          {src ? <img src={src} alt={`${ad} logosu`} className="max-h-11 max-w-11 object-contain" /> : <span className="text-xs text-[var(--color-bg-primary)]">yok</span>}
        </span>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-sm)] border border-[var(--color-border)] px-3 py-2 text-sm text-[var(--color-text-primary)] hover:border-[var(--color-border-hover)] focus-within:ring-2 focus-within:ring-[var(--color-accent)]">
          <Upload className="h-4 w-4" />{logo ? 'Değiştir' : 'Logo yükle'}
          <input type="file" accept={LOGO_TURLERI.join(',')} className="sr-only" onChange={(e) => { sec(e.target.files?.[0]); e.target.value = ''; }} />
        </label>
        {elle && (
          <Button variant="ghost" size="sm" onClick={() => onLogo(yer, null)} title="arhaval.com logosuna dön">
            <RotateCcw className="mr-1 h-4 w-4" />Geri al
          </Button>
        )}
      </div>
      {hata && <DurumSatiri tur="hata">{hata}</DurumSatiri>}
    </div>
  );
}

export function MacSonucuDuzelt({ metinler, duzeltme, onDuzeltme, logolar, elleLogo, onLogo, vurgula }: MacSonucuDuzeltProps) {
  const ad = (i: 0 | 1, v: string) => {
    const adlar: [string, string] = [duzeltme.adlar?.[0] ?? '', duzeltme.adlar?.[1] ?? ''];
    adlar[i] = v;
    onDuzeltme({ ...duzeltme, adlar });
  };
  const logoAlanlari = (
    <div className="grid gap-4 sm:grid-cols-2">
      {(['takim', 'rakip'] as const).map((yer, i) => (
        <LogoAlani key={yer} yer={yer} ad={metinler.adlar[i]} logo={logolar[yer]} elle={Boolean(elleLogo[yer])} vurgu={vurgula.includes(yer)} onLogo={onLogo} />
      ))}
    </div>
  );
  // Logo sorunu varsa logo alanları en üstte; yoksa yazıların altında.
  return (
    <div className="flex flex-col gap-4">
      {vurgula.length > 0 && logoAlanlari}
      <p className="text-xs text-[var(--color-text-muted)]">
        Yalnız bu postu değiştirir; arhaval.com&apos;daki veri aynı kalır. Boş bırakılan alan veriden gelir. Büyük harf kuralı kendiliğinden uygulanır.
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
      {vurgula.length === 0 && logoAlanlari}
    </div>
  );
}
