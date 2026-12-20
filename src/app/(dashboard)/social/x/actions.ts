'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { userService } from '@/services';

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
