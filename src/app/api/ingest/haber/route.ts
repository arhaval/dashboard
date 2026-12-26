/**
 * Haberleri dışarıdan kabul eder (Grok her gece yazar) ve Fikir Havuzu'na düşürür.
 *
 *   POST /api/ingest/haber
 *   Authorization: Bearer <INGEST_TOKEN>
 *   { "title": "...", "summary": "...", "source_url": "https://...",
 *     "draft_text": "...", "category": "CONTENT" }
 *
 * Neden ayrı bir haber tablosu yok: Fikir Havuzu'nda değerlendirme ve üretime
 * aktarma hattı zaten kurulu, Görsel Stüdyosu'nda da haber postu şablonu var.
 * Haber oraya düşünce fikirden posta giden yol kendiliğinden işliyor.
 *
 * Kayıt OPEN ve yazarsız açılır: onaylamayı insan yapar. Dışarıdan gelen bir
 * haberin kendiliğinden üretime girmesi istenmiyor.
 */

import { createAdminClient } from '@/lib/supabase/admin';
import { denyIngest } from '@/lib/ingest-auth';
import { notificationService } from '@/services/notification.service';
import { newsMatchService } from '@/services/news-match.service';
import { haberSchema } from '@/lib/ingest/x-stats';

export const dynamic = 'force-dynamic';

const KAYNAK = 'grok';

/** Aynı bağlantı ikinci kez gelirse çakışan tekil indeksin kodu. */
const UNIQUE_VIOLATION = '23505';

export async function POST(request: Request) {
  const denied = denyIngest(request);
  if (denied) return denied;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Gövde geçerli JSON değil' }, { status: 400 });
  }

  const parsed = haberSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: 'Geçersiz gövde', details: parsed.error.issues.map((i) => i.message) },
      { status: 400 }
    );
  }

  const { title, summary, source_url, draft_text, category } = parsed.data;
  const db = createAdminClient();

  const { data, error } = await db
    .from('ideas')
    .insert({
      title,
      summary: summary ?? null,
      source_url,
      draft_text: draft_text ?? null,
      category,
      source: KAYNAK,
      status: 'OPEN',
      // author_id bilerek boş: bunu bir ekip üyesi yazmadı.
    })
    .select('id')
    .single();

  if (error) {
    // Grok her gece çalışıyor; aynı haberi tekrar göndermesi hata değil.
    if (error.code === UNIQUE_VIOLATION) {
      return Response.json({ ok: true, duplicate: true, source_url }, { status: 200 });
    }
    return Response.json({ error: error.message }, { status: 500 });
  }

  // Aynı haberin kopyası ya da çoktan attığımız haber masayı ve telefonu
  // yormaz. Yerleştirme olmazsa haber yeni sayılır: fazlası, kaçırmaktan iyidir.
  const place = await newsMatchService.settle(data.id).catch(() => 'new' as const);
  if (place !== 'new') return Response.json({ ok: true, id: data.id, duplicate: true, reason: place, source_url });

  // Telefona bildirim. Haber bozulabilir bir şey — sabah panele bakana kadar
  // beklemek çoğu haberi kaçırmak demek.
  //
  // Yönetici ve Haber rolü. Ekibin TAMAMINA gitmiyor: Grok saat başı tarıyor
  // ve hacim sınırı yok, günde 20-30 bildirim çıkabilir — masayla işi olmayan
  // kişi bu yükte bildirimleri kapatır. Haber rolünün tek işi bu masa.
  //
  // notify kendi hatasını yutar: bildirim gönderilememesi haberin
  // kaydedilmesini geçersiz kılmaz.
  await notificationService.notify({
    // Haber rolünün tek işi bu masa; haberi ilk duyması gereken o.
    roles: ['ADMIN', 'NEWS'],
    title: 'Yeni haber',
    body: title,
    // Doğrudan o haberin penceresine açılır: bildirime basan kişi listede
    // haberi aramasın, tam metni ve kopyalama düğmesini hemen görsün.
    url: `/social/x?acik=${data.id}`,
    // Aynı haber için ikinci bildirim üst üste binsin, yığılmasın.
    tag: `haber-${data.id}`,
  });

  return Response.json({ ok: true, id: data.id, source_url });
}
