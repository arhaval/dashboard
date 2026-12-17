'use server';

/**
 * Haftalık elle giriş: tarayıcıdan okunan alanlar (TikTok, X, Kick yayınları).
 * Yalnız admin yazar; değerler sunucuda platformun şemasıyla yeniden doğrulanır.
 */

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { WEEKLY_PLATFORMS, valuesSchema } from '@/lib/social-weekly';
import { userService } from '@/services';
import { socialWeeklyService } from '@/services/social-weekly.service';

const inputSchema = z.object({
  weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  platform: z.enum(WEEKLY_PLATFORMS),
  values: z.record(z.string(), z.number()),
});

export async function saveWeeklyEntry(input: z.infer<typeof inputSchema>): Promise<{ error?: string; written?: string[] }> {
  const user = await userService.getCurrentUser();
  if (user?.role !== 'ADMIN') return { error: 'Yetki yok' };

  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { error: 'Geçersiz giriş' };
  const values = valuesSchema(parsed.data.platform).safeParse(parsed.data.values);
  if (!values.success) return { error: 'Sayılar sıfır ya da pozitif tam sayı olmalı' };

  try {
    const written = await socialWeeklyService.upsert({
      weekStart: parsed.data.weekStart,
      platform: parsed.data.platform,
      values: values.data,
      source: 'tarayici',
    });
    revalidatePath('/social/haftalik');
    revalidatePath('/social');
    return { written };
  } catch (e) {
    return { error: e instanceof Error ? e.message : 'Kaydedilemedi' };
  }
}
