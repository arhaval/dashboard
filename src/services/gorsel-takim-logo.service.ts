/**
 * Görsel Stüdyosu: takıma kalıcı kaydedilen logolar. SUNUCUDA çalışır (servis anahtarı).
 *
 * Tablo `gorsel_takim_logolari` + özel depolama kutusu `gorsel-logolar` (migration
 * 20261202_gorsel_takim_logolari). Panel bir kez daha iyi bir logo yükler; aynı takımın
 * sonraki maçlarında logo kendiliğinden gelir. arhaval.com'a yazılmaz.
 * Erişim denetimi çağıran API'de (/api/gorsel/takim-logo, 'visual-studio' yetkisi).
 */

import { createAdminClient } from '@/lib/supabase/admin';
import { takimAnahtari } from '@/lib/gorsel/arhaval-mac';

const KUTU = 'gorsel-logolar';
const TABLO = 'gorsel_takim_logolari';
const BICIM: Record<string, { uzanti: 'png' | 'svg' | 'webp'; tur: string }> = {
  'image/png': { uzanti: 'png', tur: 'image/png' },
  'image/svg+xml': { uzanti: 'svg', tur: 'image/svg+xml' },
  'image/webp': { uzanti: 'webp', tur: 'image/webp' },
};

export interface KayitliTakimLogosu {
  ad: string;
  /** Şablonun kabul ettiği data URL. */
  logo: string;
  genislik: number | null;
  yukseklik: number | null;
}

function cozumle(dataUrl: string): { tur: string; bayt: Buffer } | null {
  const m = dataUrl.match(/^data:(image\/(?:png|svg\+xml|webp));base64,([A-Za-z0-9+/=]+)$/);
  return m ? { tur: m[1], bayt: Buffer.from(m[2], 'base64') } : null;
}

export const gorselTakimLogoService = {
  /** Adları verilen takımların kayıtlı logoları (anahtara göre); kaydı olmayan dönmez. */
  async getir(adlar: string[]): Promise<Record<string, KayitliTakimLogosu>> {
    const anahtarlar = [...new Set(adlar.map(takimAnahtari).filter(Boolean))];
    if (anahtarlar.length === 0) return {};
    const admin = createAdminClient();
    const { data, error } = await admin.from(TABLO).select('anahtar, ad, dosya_yolu, bicim, genislik, yukseklik').in('anahtar', anahtarlar);
    if (error) throw new Error(error.message);
    const sonuc: Record<string, KayitliTakimLogosu> = {};
    await Promise.all((data ?? []).map(async (s) => {
      const { data: dosya } = await admin.storage.from(KUTU).download(s.dosya_yolu);
      if (!dosya) return;
      const tur = s.bicim === 'svg' ? 'image/svg+xml' : `image/${s.bicim}`;
      const b64 = Buffer.from(await dosya.arrayBuffer()).toString('base64');
      sonuc[s.anahtar] = { ad: s.ad, logo: `data:${tur};base64,${b64}`, genislik: s.genislik, yukseklik: s.yukseklik };
    }));
    return sonuc;
  },

  /**
   * Logoyu takıma kaydeder (aynı takımın eski kaydının yerine geçer). Görsel sunucuda işlenmez:
   * sharp yalnız çizim ucuna paketleniyor (Vercel'de bu uçta "libvips" hatası verirdi); boyut
   * tarayıcının ölçtüğü bilgi. Biçim ve boyut sınırı şemada (gorselYuklenenLogoSchema).
   * `kullaniciId` null: komut satırından kayıt (scripts/gorsel-logo-vektor.ts).
   */
  async kaydet(ad: string, dataUrl: string, kullaniciId: string | null, boyut: { genislik?: number; yukseklik?: number } = {}): Promise<{ ok: true; anahtar: string } | { ok: false; hata: string }> {
    const anahtar = takimAnahtari(ad);
    const cozum = cozumle(dataUrl);
    const bicim = cozum ? BICIM[cozum.tur] : undefined;
    if (!anahtar || !cozum || !bicim || cozum.bayt.length === 0) return { ok: false, hata: 'Logo PNG, SVG ya da WebP olmalı.' };

    const admin = createAdminClient();
    const yol = `${anahtar}.${bicim.uzanti}`;
    const { data: eski } = await admin.from(TABLO).select('dosya_yolu').eq('anahtar', anahtar).maybeSingle();
    const { error: yukleme } = await admin.storage.from(KUTU).upload(yol, cozum.bayt, { contentType: bicim.tur, upsert: true });
    if (yukleme) return { ok: false, hata: yukleme.message };
    const { error } = await admin.from(TABLO).upsert({
      anahtar, ad: ad.trim(), dosya_yolu: yol, bicim: bicim.uzanti,
      genislik: boyut.genislik ?? null, yukseklik: boyut.yukseklik ?? null,
      yukleyen: kullaniciId, updated_at: new Date().toISOString(),
    });
    if (error) return { ok: false, hata: error.message };
    // Biçim değiştiyse (png → svg) eski dosya kalmasın.
    if (eski?.dosya_yolu && eski.dosya_yolu !== yol) await admin.storage.from(KUTU).remove([eski.dosya_yolu]);
    return { ok: true, anahtar };
  },

  /** Takımın kayıtlı logosunu siler (arhaval.com / depo logosuna dönülür). */
  async sil(ad: string): Promise<{ ok: true } | { ok: false; hata: string }> {
    const anahtar = takimAnahtari(ad);
    if (!anahtar) return { ok: false, hata: 'Takım adı geçersiz.' };
    const admin = createAdminClient();
    const { data: eski } = await admin.from(TABLO).select('dosya_yolu').eq('anahtar', anahtar).maybeSingle();
    const { error } = await admin.from(TABLO).delete().eq('anahtar', anahtar);
    if (error) return { ok: false, hata: error.message };
    if (eski?.dosya_yolu) await admin.storage.from(KUTU).remove([eski.dosya_yolu]);
    return { ok: true };
  },
};
