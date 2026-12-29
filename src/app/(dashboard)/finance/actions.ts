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
import { financeService } from '@/services/finance.service';
import { CATEGORIES_BY_TYPE } from '@/constants';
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

const ledgerSchema = z.object({
  type: z.enum(['INCOME', 'EXPENSE']),
  category: z.string().min(1).max(60),
  amount: z.number().positive().max(10_000_000),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  description: z.string().max(300).optional(),
  userId: z.uuid().optional(),
});

/**
 * Gerçekleşen gelir / gider: deftere doğrudan yazılan kayıt.
 *
 * Eskiden bu form Ödemeler sayfasının "Gerçekleşen" sekmesindeydi, oysa
 * yazdığı defter Finans'ta duruyordu: iki yerde bir iş. Kategori listesi tek
 * kaynaktan (`CATEGORIES_BY_TYPE`) gelir; uymayan kategori yazılamaz.
 */
export async function createTransactionAction(input: z.input<typeof ledgerSchema>): Promise<ActionResult> {
  if (!(await adminId())) return { success: false, error: 'Yetkisiz erişim.' };

  const parsed = ledgerSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: 'Tutar, tarih ya da kategori geçersiz.' };
  const { type, category, amount, date, description, userId } = parsed.data;

  if (!CATEGORIES_BY_TYPE[type].includes(category)) {
    return { success: false, error: 'Kategori bu kayıt türüne uymuyor.' };
  }
  if (date > todayTR()) return { success: false, error: 'Gelecek tarihli kayıt deftere yazılmaz; planlanan gider olarak ekle.' };

  const created = await financeService.create({
    type, category, amount, transaction_date: date,
    description: description || undefined,
    user_id: userId || undefined,
  });
  if (!created) return { success: false, error: 'Kayıt açılamadı, tekrar dene.' };

  revalidateFinance();
  revalidatePath('/payments');
  return { success: true };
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
