'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { userService } from '@/services';
import { newsMatchService } from '@/services/news-match.service';
import { xSeriesService } from '@/services/x-series.service';
import { SERIES_KEY } from '@/lib/x-series';
import { z } from 'zod';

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

const linkSchema = z.object({
  newsId: z.uuid(),
  /** x.com/hesap/status/123… */
  tweetUrl: z.string().regex(/\/status\/\d+/, 'Tweet bağlantısı olmalı: x.com/…/status/…'),
});

async function requireAdmin(): Promise<{ error?: string }> {
  const user = await userService.getCurrentUser();
  if (!user) return { error: 'Oturum bulunamadı' };
  return user.role === 'ADMIN' ? {} : { error: 'Bu işlem için yetkin yok' };
}

/** Kendiliğinden eşleşmeyen tweet'i habere elle bağlar. */
export async function linkTweetToNews(newsId: string, tweetUrl: string): Promise<{ error?: string }> {
  const denied = await requireAdmin();
  if (denied.error) return denied;
  const parsed = linkSchema.safeParse({ newsId, tweetUrl });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const tweetId = parsed.data.tweetUrl.match(/\/status\/(\d+)/)?.[1] ?? '';
  try {
    const found = await newsMatchService.linkManually(newsId, tweetId);
    if (!found) return { error: 'Bu tweet henüz panele gelmedi. Tweet\'ler her gece gelir, yarın bağlayabilirsin.' };
  } catch {
    return { error: 'Bağlanamadı, tekrar dene' };
  }
  revalidatePath('/social/x');
  return {};
}

/** Yanlış eşleşmeyi koparır; tweet bir daha kendiliğinden bağlanmaz. */
export async function unlinkTweet(tweetId: string): Promise<{ error?: string }> {
  const denied = await requireAdmin();
  if (denied.error) return denied;
  if (!z.string().regex(/^\d+$/).safeParse(tweetId).success) return { error: 'Tweet bulunamadı' };
  try {
    await newsMatchService.unlink(tweetId);
  } catch {
    return { error: 'Bağ koparılamadı, tekrar dene' };
  }
  revalidatePath('/social/x');
  return {};
}

const seriesSchema = z.object({
  key: z.string().regex(SERIES_KEY, 'Fikir tanınmadı'),
  title: z.string().trim().min(1).max(120),
  tweet: z.string().trim().min(1).max(1000),
});

/** Özel içerik fikrini seçer ya da geçer; ikisi de bir daha önerilmez. */
export async function decideSeries(
  idea: { key: string; title: string; tweet: string },
  decision: 'take' | 'skip' | null
): Promise<{ error?: string }> {
  const user = await userService.getCurrentUser();
  if (!user) return { error: 'Oturum bulunamadı' };
  if (user.role !== 'ADMIN') return { error: 'Bu işlem için yetkin yok' };
  const parsed = seriesSchema.safeParse(idea);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (!z.enum(['take', 'skip']).nullable().safeParse(decision).success) return { error: 'Karar tanınmadı' };
  try {
    await xSeriesService.decide(parsed.data, decision, user.id);
  } catch {
    return { error: 'Kaydedilemedi, tekrar dene' };
  }
  revalidatePath('/social/x');
  return {};
}
