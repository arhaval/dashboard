'use client';

/**
 * Görsel Stüdyosu → haber postu akışı: başlık + açıklama + fotoğraf (odaklı) → önizleme denetimi → indir.
 * Kurallar şablonda (gorsel/sablonlar/haber.html): başlık tek satır, açıklama en çok 2 satır, fotoğraf
 * büyütülmez. Denetim boş değilse dosya üretilmez; düğmeye basınca sebebi pencerede yazar. Telefonda
 * dosya kaydetme penceresiyle verilir (dokunuştan sonra kendiliğinden indirme engelleniyor).
 */

import { useCallback, useMemo, useState } from 'react';
import { haberVeriSchema, type HaberVeri } from '@/lib/validations/gorsel';
import { indirt, useGorselIndir } from '@/hooks/use-gorsel-indir';
import { useKapakFoto } from '@/hooks/use-kapak-foto';

export interface HaberForm { baslik: string; aciklama: string }
type Denetim = { uyarilar: string[]; notlar: string[] };

const dokunmatik = () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

export function useHaber() {
  const [form, setForm] = useState<HaberForm>({ baslik: '', aciklama: '' });
  const kapak = useKapakFoto();
  const [denetim, setDenetim] = useState<Denetim>({ uyarilar: [], notlar: [] });
  const indirme = useGorselIndir('haber');
  const [cizilen, setCizilen] = useState<{ imza: string; dosya: File } | null>(null);
  const [pencereAcik, setPencereAcik] = useState(false);

  const { foto, odak } = kapak;
  /** Sade Türkçe eksikler (form) ve şemaya göre geçerli veri. */
  const { veri, eksikler } = useMemo((): { veri: HaberVeri | null; eksikler: string[] } => {
    const e: string[] = [];
    if (!form.baslik.trim()) e.push('Başlık yazılmadı.');
    if (!form.aciklama.trim()) e.push('Açıklama yazılmadı.');
    if (!foto) e.push('Haber fotoğrafı yüklenmedi.');
    if (e.length || !foto) return { veri: null, eksikler: e };
    const s = haberVeriSchema.safeParse({ ...form, foto: foto.veri, odak });
    return s.success ? { veri: s.data, eksikler: [] } : { veri: null, eksikler: s.error.issues.map((i) => i.message) };
  }, [form, foto, odak]);

  const imza = useMemo(() => (veri ? JSON.stringify([veri.baslik, veri.aciklama, foto?.ad, foto?.veri.length, odak]) : null), [veri, foto, odak]);
  const dosya = cizilen && imza && cizilen.imza === imza ? cizilen.dosya : null;
  const sorunlar = [...(veri ? denetim.uyarilar : []), ...indirme.uyarilar, ...(indirme.hata ? [indirme.hata] : [])];
  const hazir = Boolean(veri) && eksikler.length === 0 && (veri ? denetim.uyarilar.length === 0 : false);

  const onDenetim = useCallback((uyarilar: string[], notlar: string[]) => setDenetim({ uyarilar, notlar }), []);
  const { ciz } = indirme;
  const indir = useCallback(async () => {
    if (!veri || !imza) return;
    setCizilen(null);
    const d = await ciz('post', veri);
    if (d) setCizilen({ imza, dosya: d });
    if (dokunmatik()) setPencereAcik(true);
    else if (d) indirt(d, d.name);
  }, [veri, imza, ciz]);

  return {
    form, setForm, ...kapak, veri, eksikler, sorunlar, hazir,
    notlar: veri ? denetim.notlar : [], onDenetim, calisan: indirme.calisan !== null, indir, dosya,
    pencereAcik, pencereyiAc: useCallback(() => setPencereAcik(true), []), pencereyiKapat: useCallback(() => setPencereAcik(false), []),
  };
}
