/**
 * Günün notu — Server Actions.
 *
 * Yalnızca admin yazar (gün kaydında gelir/gider rakamları da var; RLS de
 * yalnızca admin'e açık). Geçmiş güne yazılabilir — dün unutulan not
 * sonradan tamamlansın — ama ileri tarihe yazılamaz.
 */

'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { dailyReportService } from '@/services/daily-report.service';
import { JOURNAL_LIMITS, PLAN_STATES } from '@/lib/day-journal';
import { todayTR } from '@/lib/utils/dates';

interface ActionResult {
  success: boolean;
  error?: string;
}

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Geçersiz tarih')
  .refine((d) => d <= todayTR(), 'İleri tarihe not yazılamaz');

const planItem = z.object({
  text: z.string().trim().min(1).max(JOURNAL_LIMITS.planText, `Madde en fazla ${JOURNAL_LIMITS.planText} karakter`),
  done: z.boolean(),
});

const journalSchema = z.object({
  day,
  note: z.string().max(JOURNAL_LIMITS.note, `En fazla ${JOURNAL_LIMITS.note} karakter`),
  learned: z.string().max(JOURNAL_LIMITS.learned, `En fazla ${JOURNAL_LIMITS.learned} karakter`),
  plan: z.array(planItem.extend({ dropped: z.boolean().optional() })).max(JOURNAL_LIMITS.planItems, `En fazla ${JOURNAL_LIMITS.planItems} madde`),
});

const planStateSchema = z.object({
  days: z.array(day).min(1).max(JOURNAL_LIMITS.carryDays + 1),
  text: z.string().min(1).max(JOURNAL_LIMITS.planText),
  state: z.enum(PLAN_STATES),
});

async function isAdmin(): Promise<boolean> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;
  const { data } = await supabase.from('users').select('role').eq('id', user.id).single();
  return data?.role === 'ADMIN';
}

function revalidate() {
  revalidatePath('/');
  revalidatePath('/gunluk');
}

export async function saveDayJournalAction(input: z.input<typeof journalSchema>): Promise<ActionResult> {
  if (!(await isAdmin())) return { success: false, error: 'Yetkisiz' };

  const parsed = journalSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Geçersiz veri' };

  const { day: d, ...rest } = parsed.data;
  const { error } = await dailyReportService.saveJournal(d, rest);
  if (error) return { success: false, error };

  revalidate();
  return { success: true };
}

export async function setPlanItemStateAction(input: z.input<typeof planStateSchema>): Promise<ActionResult> {
  if (!(await isAdmin())) return { success: false, error: 'Yetkisiz' };

  const parsed = planStateSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Geçersiz veri' };

  const { days, text, state } = parsed.data;
  const { error } = await dailyReportService.setPlanItemState(days, text, state);
  if (error) return { success: false, error };

  revalidate();
  return { success: true };
}
