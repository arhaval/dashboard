'use client';

/**
 * Maç sonucu carousel'ının iki logosu ve kalıcı kaydı.
 *
 * Öncelik: bu posta elle yüklenen (kayıt başarısızsa) > takıma kayıtlı (panelin kaydı,
 * /api/gorsel/takim-logo) > depodaki renkli logo (logoRenk) > arhaval.com logosu.
 * Panelde yüklenen logo takıma KALICI kaydedilir; aynı takımın sonraki maçlarında kendiliğinden
 * gelir. arhaval.com'a yazılmaz. Logo hiçbir zaman büyütülmez; boyut denetimi şablonda.
 */

import { useCallback, useMemo, useState } from 'react';
import { takimAnahtari } from '@/lib/gorsel/arhaval-mac';
import { rakipLogoKaynagi, takimLogoKaynagi, type BitenMac, type LogoKaynagi } from '@/lib/gorsel/mac-sonucu';
import { gorselMacService } from '@/services/gorsel-mac.service';

export type LogoYeri = 'takim' | 'rakip';
export type LogoKokeni = 'post' | 'kayitli' | 'veri';
type Logolar = Record<LogoYeri, string | null>;
const BOS: Logolar = { takim: null, rakip: null };
const YERLER = ['takim', 'rakip'] as const;

/** Depodaki yol olduğu gibi gider; arhaval.com adresi tarayıcıda indirilir. */
async function logoHazirla(kaynak: LogoKaynagi): Promise<string | null> {
  if (!kaynak) return null;
  return kaynak.tur === 'varlik' ? kaynak.yol : gorselMacService.rakipLogosu(kaynak.adres);
}

const adi = (m: BitenMac, yer: LogoYeri) => m.takimlar[yer === 'takim' ? 0 : 1].ad;

export function useTakimLogolari(mac: BitenMac | null) {
  const [veri, setVeri] = useState<Logolar>(BOS);
  const [kayitli, setKayitli] = useState<Logolar>(BOS);
  const [post, setPost] = useState<Logolar>(BOS);
  const [yukleniyor, setYukleniyor] = useState(false);
  const [kayitHatasi, setKayitHatasi] = useState<string | null>(null);
  /** Kütüphane okunamadıysa post kilitli: kayıtlı logo yerine başka logo sessizce kullanılmaz. */
  const [kutuphaneHatasi, setKutuphaneHatasi] = useState<string | null>(null);

  /** Maç seçilince: arhaval.com/depo logoları ve takımlara kayıtlı logolar birlikte. */
  const hazirla = useCallback(async (m: BitenMac) => {
    setVeri(BOS); setKayitli(BOS); setPost(BOS); setKayitHatasi(null); setKutuphaneHatasi(null); setYukleniyor(true);
    const [takim, rakip, kayit] = await Promise.all([
      logoHazirla(takimLogoKaynagi(m)),
      logoHazirla(rakipLogoKaynagi(m)),
      gorselMacService.kayitliLogolar(YERLER.map((y) => adi(m, y))),
    ]);
    setVeri({ takim, rakip });
    if (kayit.ok) setKayitli({ takim: kayit.logolar[takimAnahtari(adi(m, 'takim'))] ?? null, rakip: kayit.logolar[takimAnahtari(adi(m, 'rakip'))] ?? null });
    else setKutuphaneHatasi(kayit.hata);
    setYukleniyor(false);
  }, []);

  /** Panelden yüklenen logo: önce bu posta, sonra takıma kalıcı kaydedilir. */
  const yukle = useCallback(async (yer: LogoYeri, logo: string) => {
    if (!mac) return;
    setKayitHatasi(null);
    setPost((p) => ({ ...p, [yer]: logo }));
    const sonuc = await gorselMacService.logoKaydet(adi(mac, yer), logo);
    if (sonuc.ok) {
      setKayitli((k) => ({ ...k, [yer]: logo }));
      setPost((p) => ({ ...p, [yer]: null }));
    } else {
      setKayitHatasi(`${adi(mac, yer)} logosu takıma kaydedilemedi, yalnız bu postta kullanılıyor (${sonuc.hata}).`);
    }
  }, [mac]);

  /** Kalıcı kaydı siler; arhaval.com / depo logosuna dönülür. */
  const kaydiSil = useCallback(async (yer: LogoYeri) => {
    if (!mac) return;
    setPost((p) => ({ ...p, [yer]: null }));
    if (!kayitli[yer]) return;
    if (await gorselMacService.logoKaydiSil(adi(mac, yer))) setKayitli((k) => ({ ...k, [yer]: null }));
    else setKayitHatasi(`${adi(mac, yer)} logosunun kaydı silinemedi.`);
  }, [mac, kayitli]);

  const logolar = useMemo<Logolar>(() => ({
    takim: post.takim ?? kayitli.takim ?? veri.takim,
    rakip: post.rakip ?? kayitli.rakip ?? veri.rakip,
  }), [post, kayitli, veri]);
  const koken = useMemo<Record<LogoYeri, LogoKokeni | null>>(() => ({
    takim: post.takim ? 'post' : kayitli.takim ? 'kayitli' : veri.takim ? 'veri' : null,
    rakip: post.rakip ? 'post' : kayitli.rakip ? 'kayitli' : veri.rakip ? 'veri' : null,
  }), [post, kayitli, veri]);

  return { logolar, koken, yukleniyor, kayitHatasi, kutuphaneHatasi, hazirla, yukle, kaydiSil };
}
