/**
 * Dışarıdan veri yazan uçların kimlik doğrulaması.
 *
 * `/api/ingest/*` uçları oturum ara katmanından muaftır (dış servis çerez
 * taşımaz), bu yüzden kendilerini doğrulamak zorundalar. Desen cron'larla
 * aynı: `Authorization: Bearer <INGEST_TOKEN>`.
 *
 * Cron sırrından AYRI bir değişken kullanılıyor. Biri sızarsa yalnızca o
 * iptal edilir; ortak sır olsaydı Grok'un token'ını değiştirmek bütün cron
 * işlerini de durdururdu.
 *
 * Üretimde sır ZORUNLU: tanımlı değilse uç 503 döner. Aksi hâlde bu uçlar
 * internete açık yazma kapısı olurdu — fikir havuzuna ve sosyal metriklere
 * kimliksiz kayıt girerdi.
 */

/** Devam edilebiliyorsa null, edilemiyorsa dönülecek yanıt. */
export function denyIngest(request: Request): Response | null {
  const token = process.env.INGEST_TOKEN;

  if (!token) {
    if (process.env.NODE_ENV === 'production') {
      return Response.json({ error: 'INGEST_TOKEN tanımlı değil' }, { status: 503 });
    }
    return null; // yerel geliştirme
  }

  const header = request.headers.get('authorization');
  if (header !== `Bearer ${token}`) {
    return Response.json({ error: 'Yetkisiz' }, { status: 401 });
  }

  return null;
}
