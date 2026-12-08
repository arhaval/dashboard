'use client';

/**
 * Maç sonucu → kapak fotoğrafı paneli. Sürükle-bırak ya da tıkla-seç; altında küçük önizleme.
 * Önizlemede parlak kutu kapakta görünecek alandır; fotoğrafın üstüne tıklamak odağı
 * (`veri.odak`, 0–1) oraya taşır. Ok tuşları da odağı kaydırır.
 */

import { useState } from 'react';
import { ImageUp } from 'lucide-react';
import { GORSEL_KAPAK_ALANI, GORSEL_KAPAK_EN_AZ } from '@/constants/gorsel';
import type { KapakFoto } from '@/hooks/use-kapak-foto';
import { cn } from '@/lib/utils';
import { DurumSatiri } from './durum-satiri';

const TURLER = 'image/jpeg,image/png,image/webp';
const ADIM = 0.05;
type Odak = { x: number; y: number };

interface FotoAlaniProps {
  foto: KapakFoto | null;
  hata: string | null;
  odak: Odak;
  onFoto: (dosya: File) => void;
  onOdak: (odak: Odak) => void;
  /** Şablondaki fotoğraf alanı (px, 1080 sayfada); kırpma önizlemesi bu orana göre. Varsayılan maç sonucu kapağı. */
  alan?: { genislik: number; yukseklik: number };
  /** Önerilen en küçük kaynak boyutu (HD için). */
  enAz?: { genislik: number; yukseklik: number };
}

const sinirla = (v: number) => Math.min(1, Math.max(0, Math.round(v * 100) / 100));

/** Kapağa giren alan, fotoğrafa göre yüzde (şablondaki "cover" kırpmasıyla aynı hesap). */
function kirpma(foto: KapakFoto, odak: Odak, KAPAK_ORANI: number) {
  const oran = foto.genislik / foto.yukseklik;
  const g = oran > KAPAK_ORANI ? KAPAK_ORANI / oran : 1, y = oran > KAPAK_ORANI ? 1 : oran / KAPAK_ORANI;
  const sol = odak.x * (1 - g), ust = odak.y * (1 - y);
  return `inset(${ust * 100}% ${(1 - sol - g) * 100}% ${(1 - ust - y) * 100}% ${sol * 100}%)`;
}

function Odaklayici({ foto, odak, onOdak, oran }: { foto: KapakFoto; odak: Odak; onOdak: (o: Odak) => void; oran: number }) {
  const tikla = (e: React.MouseEvent<HTMLButtonElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onOdak({ x: sinirla((e.clientX - r.left) / r.width), y: sinirla((e.clientY - r.top) / r.height) });
  };
  const tus = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const d = { ArrowLeft: [-ADIM, 0], ArrowRight: [ADIM, 0], ArrowUp: [0, -ADIM], ArrowDown: [0, ADIM] }[e.key];
    if (!d) return;
    e.preventDefault();
    onOdak({ x: sinirla(odak.x + d[0]), y: sinirla(odak.y + d[1]) });
  };
  return (
    <button
      type="button"
      onClick={tikla}
      onKeyDown={tus}
      aria-label={`Kapak odağı: yatay %${Math.round(odak.x * 100)}, dikey %${Math.round(odak.y * 100)}. Tıkla ya da ok tuşlarıyla kaydır.`}
      className="relative block w-full max-w-sm cursor-crosshair overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-border)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)]"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- yerel data URL, next/image gerekmez */}
      <img src={foto.veri} alt="" className="block w-full opacity-35" />
      {/* Kırpma alanı hesaplanan geometri: tek yerde satır içi stil. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={foto.veri} alt="" className="absolute inset-0 block w-full" style={{ clipPath: kirpma(foto, odak, oran) }} />
    </button>
  );
}

export function FotoAlani({ foto, hata, odak, onFoto, onOdak, alan = GORSEL_KAPAK_ALANI, enAz = GORSEL_KAPAK_EN_AZ }: FotoAlaniProps) {
  const [ustunde, setUstunde] = useState(false);
  const birak = (e: React.DragEvent) => {
    e.preventDefault();
    setUstunde(false);
    const dosya = e.dataTransfer.files[0];
    if (dosya) onFoto(dosya);
  };
  const kucuk = foto && (foto.genislik < enAz.genislik || foto.yukseklik < enAz.yukseklik);

  return (
    <div className="flex flex-col gap-3">
      <label
        onDragOver={(e) => { e.preventDefault(); setUstunde(true); }}
        onDragLeave={() => setUstunde(false)}
        onDrop={birak}
        className={cn(
          'relative flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[var(--radius-md)] border border-dashed p-4 text-center transition-colors',
          'focus-within:ring-2 focus-within:ring-[var(--color-accent)]',
          ustunde ? 'border-[var(--color-accent)] bg-[var(--color-accent-muted)]' : 'border-[var(--color-border-hover)] bg-[var(--color-surface-sunken)] hover:border-[var(--color-text-muted)]',
        )}
      >
        <ImageUp className="h-5 w-5 text-[var(--color-text-muted)]" />
        <span className="text-sm text-[var(--color-text-primary)]">{foto ? 'Başka fotoğraf seç' : 'Fotoğrafı buraya sürükle ya da tıkla'}</span>
        <span className="text-xs text-[var(--color-text-muted)]">JPEG, PNG ya da WebP · en az {enAz.genislik}×{enAz.yukseklik}</span>
        <input type="file" accept={TURLER} className="sr-only" onChange={(e) => { const d = e.target.files?.[0]; if (d) onFoto(d); e.target.value = ''; }} />
      </label>

      <div className="flex min-w-0 flex-col gap-2">
        {hata && <DurumSatiri tur="hata">{hata}</DurumSatiri>}
        {foto ? (
          <>
            <Odaklayici foto={foto} odak={odak} onOdak={onOdak} oran={alan.genislik / alan.yukseklik} />
            <p className="text-xs text-[var(--color-text-muted)]">
              Parlak alan kapakta görünür. Kaydırmak için fotoğrafa tıkla; HLTV filigranı alanın içinde kalsın.
            </p>
            <p className={cn('truncate text-xs tabular-nums', kucuk ? 'text-[var(--color-warning)]' : 'text-[var(--color-text-muted)]')}>
              {foto.genislik}×{foto.yukseklik}{kucuk ? ` · küçük, en az ${enAz.genislik}×${enAz.yukseklik} olmalı` : ''} · {foto.ad}
            </p>
          </>
        ) : (
          !hata && <DurumSatiri tur="bos">Henüz fotoğraf yok. Yükleyince burada önizlemesi çıkar.</DurumSatiri>
        )}
      </div>
    </div>
  );
}
