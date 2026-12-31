/**
 * Payments Server Actions
 * Admin-only actions for payment management
 */

'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { z } from 'zod';
import { paymentService, workItemService } from '@/services';
import { MAX_SETTLE_ITEMS, planSettlement } from '@/lib/payables';
import { notificationService } from '@/services/notification.service';
import { todayTR } from '@/lib/utils/dates';

interface ActionResult {
  success: boolean;
  error?: string;
}

/**
 * Notify the paid team member that their payment went through.
 *
 * Ekip dışı ödemede bildirilecek kimse yok: o kişinin panelde hesabı yok.
 */
async function notifyPaymentPaid(paymentId: string): Promise<void> {
  const payment = await paymentService.getById(paymentId);
  if (!payment?.user_id) return;
  await notificationService.notify({
    userIds: [payment.user_id],
    title: '💰 Ödemen yapıldı',
    body: `₺${Number(payment.amount).toLocaleString('tr-TR')} hesabına işlendi.`,
    url: '/payments',
    tag: `payment-${paymentId}`,
  });
}

/**
 * Verify current user is admin
 */
async function verifyAdmin(): Promise<{ isAdmin: boolean; userId?: string; error?: string }> {
  const supabase = await createClient();

  const {
    data: { user: authUser },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !authUser) {
    return { isAdmin: false, error: 'Unauthorized' };
  }

  const { data: dbUser, error: userError } = await supabase
    .from('users')
    .select('role')
    .eq('id', authUser.id)
    .single();

  if (userError || !dbUser) {
    return { isAdmin: false, error: 'User not found' };
  }

  if (dbUser.role !== 'ADMIN') {
    return { isAdmin: false, error: 'Forbidden: Admin access required' };
  }

  return { isAdmin: true, userId: authUser.id };
}

const settleSchema = z.object({
  userId: z.uuid(),
  lines: z.array(z.object({ id: z.uuid(), cost: z.number().nonnegative().max(1_000_000) })).min(1).max(MAX_SETTLE_ITEMS),
  pay: z.boolean(),
});

function revalidateMoney(): void {
  for (const path of ['/payments', '/work-items', '/finance', '/']) revalidatePath(path);
}

/**
 * Bir kişinin seçili işlerini tek seferde onaylar; `pay` ise hepsini TEK
 * ödemeye bağlayıp ödendi işaretler. Kurallar `lib/payables.ts` içinde.
 *
 * Adımlar sırayla: onay → ödeme kaydı → ödendi. Biri düşerse öncekiler geri
 * alınmaz ama kaybolmaz da: onaylanan iş bu listede, bekleyen ödeme
 * "Planlanan Ödemeler"de durur. Mesaj nerede kaldığını söyler.
 */
export async function settleWorkItems(input: z.input<typeof settleSchema>): Promise<ActionResult> {
  const adminCheck = await verifyAdmin();
  if (!adminCheck.isAdmin || !adminCheck.userId) return { success: false, error: adminCheck.error };

  const parsed = settleSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: 'Seçim ya da tutar geçersiz.' };
  const { userId, lines, pay } = parsed.data;

  const [items, linked] = await Promise.all([
    workItemService.getAll({ user_id: userId }),
    paymentService.getLinkedWorkItemIds(lines.map((l) => l.id)),
  ]);
  if (linked === null) return { success: false, error: 'Ödeme kayıtları okunamadı, hiçbir şey değişmedi. Tekrar dene.' };

  const result = planSettlement(items, lines, { adminId: adminCheck.userId, userId, linkedIds: linked });
  if ('error' in result) return { success: false, error: result.error };
  const { approve, ids, total } = result.plan;

  const approved = await Promise.all(approve.map((l) => workItemService.approveDraft(l.id, l.cost)));
  const failed = approved.filter((ok) => !ok).length;
  if (failed > 0) {
    revalidateMoney();
    return { success: false, error: `${failed} iş onaylanamadı, ödeme yapılmadı. Sayfayı yenileyip kontrol et.` };
  }

  if (!pay) {
    if (approve.length > 0) {
      const sum = approve.reduce((s, l) => s + l.cost, 0);
      await notificationService.notify({
        userIds: [userId],
        title: `✅ ${approve.length} işin onaylandı`,
        body: `Toplam ₺${sum.toLocaleString('tr-TR')}`,
        url: '/work-items',
        tag: 'work-approved',
      });
    }
    revalidateMoney();
    return { success: true };
  }

  const created = await paymentService.createFromWorkItems(userId, ids, adminCheck.userId);
  const payment = created.paymentId ? await paymentService.getById(created.paymentId) : null;
  // Tutar ekranda onaylananla aynı değilse ödendi DENMEZ (araya başka ödeme girmiş olabilir).
  if (!payment || Math.abs(Number(payment.amount) - total) > 0.005) {
    revalidateMoney();
    return { success: false, error: 'İşler onaylandı ama ödeme kaydı doğrulanamadı. "Planlanan Ödemeler" sekmesine bak.' };
  }
  const paid = await paymentService.markAsPaid(payment.id, adminCheck.userId);
  revalidateMoney();
  if (!paid.success) {
    return { success: false, error: 'Ödeme kaydı açıldı ama ödendi işaretlenemedi. "Planlanan Ödemeler" sekmesinden tamamla.' };
  }
  await notifyPaymentPaid(payment.id);
  return { success: true };
}

const directSchema = z.object({
  /** Ekip üyesine ödeme. payeeName ile birlikte verilemez. */
  userId: z.uuid().optional(),
  /** Ekipte olmayan kişinin adı: tek ödeme için hesap açmaya gerek kalmasın. */
  payeeName: z.string().trim().min(2).max(120).optional(),
  amount: z.number().positive().max(1_000_000),
  // Gelecek tarih RPC'de de reddedilir; burada hata mesajı Türkçe çıksın diye.
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  notes: z.string().max(300).optional(),
}).refine((v) => Boolean(v.userId) !== Boolean(v.payeeName), {
  message: 'Ya ekipten bir kişi seç ya da ekip dışı bir isim yaz.',
});

/**
 * İşe bağlı olmayan ödeme: prim, elden kapama, eski borç.
 *
 * Ödemeyi YAPILMIŞ olarak kaydeder — panel olmuş bir ödemeyi yazıyor, plan
 * tutmuyor. Defter satırını da RPC açar, bu yüzden tek adım.
 */
export async function createDirectPayment(input: z.input<typeof directSchema>): Promise<ActionResult> {
  const adminCheck = await verifyAdmin();
  if (!adminCheck.isAdmin || !adminCheck.userId) return { success: false, error: adminCheck.error };

  const parsed = directSchema.safeParse(input);
  if (!parsed.success) {
    const kime = parsed.error.issues.find((i) => i.message.startsWith('Ya ekipten'));
    return { success: false, error: kime?.message ?? 'Tutar ya da tarih geçersiz.' };
  }
  const { userId, payeeName, amount, paymentDate, notes } = parsed.data;

  if (paymentDate > todayTR()) return { success: false, error: 'Gelecek tarihli ödeme kaydedilemez.' };
  if (userId === adminCheck.userId) return { success: false, error: 'Kendine ödeme yazamazsın.' };

  const created = await paymentService.createDirect({
    userId, payeeName, adminUserId: adminCheck.userId, amount, paymentDate, notes,
  });
  if (!created.paymentId) {
    return { success: false, error: 'Ödeme kaydedilemedi, hiçbir şey değişmedi. Tekrar dene.' };
  }

  revalidateMoney();
  await notifyPaymentPaid(created.paymentId);
  return { success: true };
}

/**
 * Create a payment from approved work items
 * Business logic is in RPC - this action only handles auth and revalidation
 */
export async function createPaymentFromWorkItems(
  userId: string,
  workItemIds: string[],
  notes?: string
): Promise<ActionResult> {
  const adminCheck = await verifyAdmin();

  if (!adminCheck.isAdmin || !adminCheck.userId) {
    return { success: false, error: adminCheck.error };
  }

  // RPC handles: admin check, self-payment prevention, idempotency, atomic operation
  const result = await paymentService.createFromWorkItems(
    userId,
    workItemIds,
    adminCheck.userId,
    notes
  );

  if (!result.paymentId) {
    return { success: false, error: result.error };
  }

  // Revalidate all related pages
  revalidatePath('/payments');
  revalidatePath('/work-items');
  revalidatePath('/');  // Dashboard - for team member profiles

  return { success: true };
}

/**
 * Mark a payment as paid (creates transaction record)
 * Business logic is in RPC - atomic operation
 */
export async function markPaymentAsPaid(paymentId: string): Promise<ActionResult> {
  const adminCheck = await verifyAdmin();

  if (!adminCheck.isAdmin || !adminCheck.userId) {
    return { success: false, error: adminCheck.error };
  }

  // RPC handles: admin check, self-payment prevention, status validation, atomic update
  const result = await paymentService.markAsPaid(paymentId, adminCheck.userId);

  if (!result.success) {
    return { success: false, error: result.error };
  }

  await notifyPaymentPaid(paymentId);

  // Revalidate all related pages
  revalidatePath('/payments');
  revalidatePath('/work-items');
  revalidatePath('/finance');
  revalidatePath('/');  // Dashboard - for team member profiles

  return { success: true };
}

/**
 * Cancel a pending payment
 * Business logic is in RPC - atomic operation, reverts work items if needed
 */
/**
 * Mark multiple payments as paid in sequence
 * Each payment is processed atomically via RPC
 */
export async function bulkMarkPaymentsAsPaid(
  paymentIds: string[]
): Promise<{ success: boolean; paidCount: number; failedCount: number; errors: string[] }> {
  const adminCheck = await verifyAdmin();

  if (!adminCheck.isAdmin || !adminCheck.userId) {
    return { success: false, paidCount: 0, failedCount: paymentIds.length, errors: [adminCheck.error || 'Yetkisiz'] };
  }

  let paidCount = 0;
  const errors: string[] = [];

  for (const paymentId of paymentIds) {
    const result = await paymentService.markAsPaid(paymentId, adminCheck.userId);
    if (result.success) {
      paidCount++;
      await notifyPaymentPaid(paymentId);
    } else {
      errors.push(result.error || `Ödeme ${paymentId} başarısız`);
    }
  }

  // Revalidate all related pages
  revalidatePath('/payments');
  revalidatePath('/work-items');
  revalidatePath('/finance');
  revalidatePath('/');

  return {
    success: errors.length === 0,
    paidCount,
    failedCount: errors.length,
    errors,
  };
}

/**
 * Cancel a pending payment
 * Business logic is in RPC - atomic operation, reverts work items if needed
 */
export async function cancelPayment(paymentId: string): Promise<ActionResult> {
  const adminCheck = await verifyAdmin();

  if (!adminCheck.isAdmin || !adminCheck.userId) {
    return { success: false, error: adminCheck.error };
  }

  // RPC handles: admin check, status validation, work item reversion
  const result = await paymentService.cancel(paymentId, adminCheck.userId);

  if (!result.success) {
    return { success: false, error: result.error };
  }

  // Revalidate all related pages
  revalidatePath('/payments');
  revalidatePath('/work-items');
  revalidatePath('/');  // Dashboard - for team member profiles

  return { success: true };
}
