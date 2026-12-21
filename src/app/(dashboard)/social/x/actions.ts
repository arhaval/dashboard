'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { userService } from '@/services';
import { tweetWriterService } from '@/services/tweet-writer.service';

/**
 * Haberi Fikir Havuzu'na alır.
 *
 * Haber masada duruyor ve birkaç günde değerini yitiriyor. Kalıcı olmasını
 * istediğin biri olursa kaynağı bırakır ve ekibin fikirlerine katılır:
 * oylanabilir, "Bu haftanın konuları" sıralamasına girer. Kaynak linki ve
 * taslak metin satırda kalır, kaybolmaz.
 *
 * Yalnız yönetici: havuzun neyle dolacağına ekip değil yönetici karar verir.
 */
/**
 * Haberin akıbetini işaretler: gireceğiz ya da geçiyoruz.
 *
 * Kararın asıl değeri sonradan bakmakta — hafta sonunda "nelerden kaçtık,
 * neleri girdik" sorusunun cevabı. Bu yüzden geçilen haber SİLİNMEZ,
 * işaretlenir; süzgeçle geri gelir.
 *
 * Aynı karara ikinci kez basmak kararı geri alır (işaret kalkar), yanlışlıkla
 * basıldığında düzeltmenin başka yolu olmasın diye.
 */
export async function decideNews(
  ideaId: string,
  decision: 'take' | 'skip'
): Promise<{ error?: string; decision?: 'take' | 'skip' | null }> {
  const user = await userService.getCurrentUser();
  if (!user) return { error: 'Oturum bulunamadı' };
  if (user.role !== 'ADMIN') return { error: 'Bu işlem için yetkin yok' };
  if (!ideaId) return { error: 'Haber bulunamadı' };

  const db = createAdminClient();

  const { data: mevcut, error: okumaHatasi } = await db
    .from('ideas')
    .select('news_decision')
    .eq('id', ideaId)
    .not('source', 'is', null)
    .maybeSingle();
  if (okumaHatasi) return { error: okumaHatasi.message };
  if (!mevcut) return { error: 'Haber bulunamadı' };

  const geriAl = mevcut.news_decision === decision;
  const yeni = geriAl ? null : decision;

  const { error } = await db
    .from('ideas')
    .update({
      news_decision: yeni,
      news_decided_at: yeni ? new Date().toISOString() : null,
      news_decided_by: yeni ? user.id : null,
    })
    .eq('id', ideaId);
  if (error) return { error: error.message };

  revalidatePath('/social/x');
  return { decision: yeni };
}

export async function moveNewsToPool(ideaId: string): Promise<{ error?: string }> {
  const user = await userService.getCurrentUser();
  if (!user) return { error: 'Oturum bulunamadı' };
  if (user.role !== 'ADMIN') return { error: 'Bu işlem için yetkin yok' };
  if (!ideaId) return { error: 'Haber bulunamadı' };

  const db = createAdminClient();

  // Yalnızca dış akıştan gelen satır taşınır: elle girilmiş bir fikrin
  // source'u zaten boş, bu çağrı onu değiştiremesin.
  const { data, error } = await db
    .from('ideas')
    .update({ source: null })
    .eq('id', ideaId)
    .not('source', 'is', null)
    .select('id');

  if (error) return { error: error.message };
  if (!data || data.length === 0) return { error: 'Haber bulunamadı ya da zaten havuzda' };

  revalidatePath('/social/x');
  revalidatePath('/fikir-havuzu');
  return {};
}

/**
 * Haberden tweet yazdırır (Claude). Hesabın kendi tutan tweetleri üslup
 * örneği olur; Grok'un hazır tweet'i modele VERİLMEZ, yoksa kopyalardı.
 */
export async function writeTweet(
  ideaId: string
): Promise<{ variants?: string[]; error?: string }> {
  const user = await userService.getCurrentUser();
  if (!user) return { error: 'Oturum bulunamadı' };
  if (user.role !== 'ADMIN') return { error: 'Bu işlem için yetkin yok' };
  if (!ideaId) return { error: 'Haber bulunamadı' };

  return tweetWriterService.write(ideaId);
}
