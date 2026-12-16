/**
 * Finans genel bakış — Server Actions (admin-only)
 * Alacak tahsilatları: dış ortak ayı, sponsor taksiti, beklenen gelir.
 */

'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { financeOverviewService } from '@/services/finance-overview.service';
import { sponsorService } from '@/services/sponsor.service';
import { cashFlowService } from '@/services/cash-flow.service';
import { todayTR } from '@/lib/utils/dates';

interface ActionResult {
  success: boolean;
  error?: string;
}

async function adminId(): Promise<string | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from('users').select('role').eq('id', user.id).single();
  return data?.role === 'ADMIN' ? user.id : null;
}

function revalidateFinance() {
  revalidatePath('/finance');
  revalidatePath('/sponsorluklar');
  revalidatePath('/');
}

const collectSchema = z.object({
  clientId: z.string().uuid(),
  month: z.string().regex(/^\d{4}-\d{2}$/),
  amount: z.number().positive('Tutar sıfırdan büyük olmalı.'),
  collectedOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

/** Dış ortağın bir ayını tahsil et → gelir kaydı + tahsilat. */
export async function collectClientMonthAction(input: z.input<typeof collectSchema>): Promise<ActionResult> {
  const id = await adminId();
  if (!id) return { success: false, error: 'Yetkisiz' };

  const parsed = collectSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Geçersiz veri' };

  const res = await financeOverviewService.collectClientMonth({
    ...parsed.data,
    collectedOn: parsed.data.collectedOn ?? todayTR(),
    createdBy: id,
  });
  if (res.error) return { success: false, error: res.error };

  revalidateFinance();
  revalidatePath('/ekstra-isler');
  return { success: true };
}

/**
 * Sponsor taksiti tahsil edildi.
 * @param post true → gelir kaydı yaz; false → para zaten finansa girildi, sadece işaretle.
 */
export async function markSponsorDueAction(paymentId: string, post: boolean): Promise<ActionResult> {
  if (!(await adminId())) return { success: false, error: 'Yetkisiz' };
  if (!z.string().uuid().safeParse(paymentId).success) return { success: false, error: 'Geçersiz kayıt' };

  const today = todayTR();
  const res = post
    ? await sponsorService.markPaid(paymentId, today)
    : await sponsorService.markPaidWithoutPosting(paymentId, today);
  if (res.error) return { success: false, error: res.error };

  revalidateFinance();
  return { success: true };
}

/** Beklenen gelir tahsil edildi → gelir kaydı. */
export async function markExpectedIncomeAction(id: string): Promise<ActionResult> {
  return closeEntry(id, cashFlowService.markIncomeReceived);
}

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tarih seç.');
const entryBase = {
  title: z.string().trim().min(1, 'Başlık yaz.').max(200),
  amount: z.number().positive('Tutar sıfırdan büyük olmalı.'),
  notes: z.string().trim().max(1000).optional(),
};
const entrySchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('income'), ...entryBase, category: z.enum(['SPONSORLUK', 'REKLAM', 'TURNUVA', 'DIGER']), date: isoDate }),
  z.object({ kind: z.literal('expense'), ...entryBase, category: z.string().trim().min(1).max(60), date: isoDate }),
]);

/** Beklenen gelir ya da planlanan gider ekle (deftere henüz yazılmaz). */
export async function createPlannedEntryAction(input: unknown): Promise<ActionResult> {
  if (!(await adminId())) return { success: false, error: 'Yetkisiz' };
  const parsed = entrySchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Geçersiz veri' };

  const { title, amount, date } = parsed.data;
  const notes = parsed.data.notes || undefined;
  const res = parsed.data.kind === 'income'
    ? await cashFlowService.createIncome({ title, amount, notes, category: parsed.data.category, expected_date: date })
    : await cashFlowService.createExpense({ title, amount, notes, category: parsed.data.category, due_date: date });
  if (res.error) return { success: false, error: res.error };

  revalidateFinance();
  return { success: true };
}

async function closeEntry(id: string, run: (id: string) => Promise<{ error: string | null }>): Promise<ActionResult> {
  if (!(await adminId())) return { success: false, error: 'Yetkisiz' };
  if (!z.string().uuid().safeParse(id).success) return { success: false, error: 'Geçersiz kayıt' };
  const res = await run(id);
  if (res.error) return { success: false, error: res.error };
  revalidateFinance();
  return { success: true };
}

/** Planlanan gider ödendi → gider kaydı. */
export async function markPlannedExpenseAction(id: string): Promise<ActionResult> {
  return closeEntry(id, cashFlowService.markExpensePaid);
}

export async function cancelExpectedIncomeAction(id: string): Promise<ActionResult> {
  return closeEntry(id, cashFlowService.cancelIncome);
}

export async function cancelPlannedExpenseAction(id: string): Promise<ActionResult> {
  return closeEntry(id, cashFlowService.cancelExpense);
}
