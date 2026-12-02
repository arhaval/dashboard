/**
 * /api/gorsel/takim-logo — takıma kalıcı kaydedilen logolar (Görsel Stüdyosu).
 *
 *   GET    ?ad=A&ad=B       → { logolar: { [anahtar]: { ad, logo (data URL), genislik, yukseklik } } }
 *   PUT    { ad, logo }     → takıma kaydeder (eski kaydın yerine geçer)
 *   DELETE ?ad=A            → kaydı siler
 *
 * Yetki: oturum + 'visual-studio' sayfa yetkisi. Girdi zod ile doğrulanır. arhaval.com'a yazılmaz.
 */

import { gorselYetkisiniDogrula } from '@/lib/gorsel/yetki';
import { takimLogoAdlariSchema, takimLogoKayitSchema } from '@/lib/validations/gorsel';
import { gorselTakimLogoService } from '@/services/gorsel-takim-logo.service';

export const runtime = 'nodejs';

const yetkiYaniti = (status: 401 | 403) => Response.json({ error: status === 401 ? 'Unauthorized' : 'Forbidden' }, { status });

export async function GET(request: Request) {
  const yetki = await gorselYetkisiniDogrula();
  if (!yetki.ok) return yetkiYaniti(yetki.status);
  const adlar = takimLogoAdlariSchema.safeParse(new URL(request.url).searchParams.getAll('ad'));
  if (!adlar.success) return Response.json({ error: adlar.error.flatten() }, { status: 400 });
  try {
    return Response.json({ logolar: await gorselTakimLogoService.getir(adlar.data) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : 'Kayıtlı logolar okunamadı' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const yetki = await gorselYetkisiniDogrula();
  if (!yetki.ok) return yetkiYaniti(yetki.status);
  const govde = takimLogoKayitSchema.safeParse(await request.json().catch(() => null));
  if (!govde.success) return Response.json({ error: govde.error.flatten() }, { status: 400 });
  const { ad, logo, genislik, yukseklik } = govde.data;
  const sonuc = await gorselTakimLogoService.kaydet(ad, logo, yetki.kullaniciId, { genislik, yukseklik });
  return sonuc.ok ? Response.json({ anahtar: sonuc.anahtar }) : Response.json({ error: sonuc.hata }, { status: 400 });
}

export async function DELETE(request: Request) {
  const yetki = await gorselYetkisiniDogrula();
  if (!yetki.ok) return yetkiYaniti(yetki.status);
  const adlar = takimLogoAdlariSchema.safeParse(new URL(request.url).searchParams.getAll('ad'));
  if (!adlar.success || adlar.data.length !== 1) return Response.json({ error: 'Tek takım adı gerekli' }, { status: 400 });
  const sonuc = await gorselTakimLogoService.sil(adlar.data[0]);
  return sonuc.ok ? Response.json({ ok: true }) : Response.json({ error: sonuc.hata }, { status: 400 });
}
