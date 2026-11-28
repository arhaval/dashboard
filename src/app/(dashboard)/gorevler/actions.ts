/**
 * Görevler — Server Actions. (Günün notu: gunluk/actions.ts)
 *
 * Yetki: görevi açan/düzenleyen/iptal eden yalnızca admin. Kişi yalnızca
 * kendisine atanan görevi "Tamam" der ya da geri açar. RLS aynı kuralı
 * veritabanında da uygular; burada kullanıcıya anlaşılır hata dönmek için
 * ayrıca denetlenir.
 */

'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { taskService } from '@/services/task.service';
import { notificationService } from '@/services/notification.service';
import { TASK_NOTES_MAX, TASK_TITLE_MAX } from '@/constants/tasks';

interface ActionResult {
  success: boolean;
  error?: string;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const taskSchema = z.object({
  title: z.string().trim().min(1, 'Görev yazın').max(TASK_TITLE_MAX, `En fazla ${TASK_TITLE_MAX} karakter`),
  notes: z.string().trim().max(TASK_NOTES_MAX).nullable().transform((v) => v || null),
  assignee_id: z.string({ message: 'Kişi seçin' }).uuid('Kişi seçin'),
  due_date: z.string().regex(DATE, 'Son tarih seçin'),
  link_href: z.string().regex(/^\/[^\s]*$/).nullable(),
  source_key: z.string().max(200).nullable(),
});

async function currentUser(): Promise<{ id: string; role: string } | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from('users').select('role').eq('id', user.id).single();
  return data ? { id: user.id, role: data.role } : null;
}

function revalidate() {
  revalidatePath('/');
  revalidatePath('/gorevler');
}

export async function createTaskAction(input: z.input<typeof taskSchema>): Promise<ActionResult> {
  const me = await currentUser();
  if (me?.role !== 'ADMIN') return { success: false, error: 'Yetkisiz' };

  const parsed = taskSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Geçersiz veri' };

  // Aynı öneriden ikinci görev açılmasın.
  if (parsed.data.source_key) {
    const existing = await taskService.findOpenBySource(parsed.data.source_key);
    if (existing) return { success: false, error: `Bu iş zaten ${existing.assignee?.full_name ?? 'birine'} atanmış.` };
  }

  const { task, error } = await taskService.create(parsed.data, me.id);
  if (!task) return { success: false, error: error ?? 'Görev eklenemedi.' };

  if (task.assignee_id !== me.id) {
    const [, m, d] = task.due_date.split('-');
    await notificationService.notify({
      userIds: [task.assignee_id],
      title: '📌 Yeni görev',
      body: `${task.title} · son tarih ${d}.${m}`,
      url: '/',
      tag: `task-${task.id}`,
    });
  }

  revalidate();
  return { success: true };
}

const statusSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['OPEN', 'DONE', 'CANCELLED']),
});

export async function setTaskStatusAction(input: z.input<typeof statusSchema>): Promise<ActionResult> {
  const me = await currentUser();
  if (!me) return { success: false, error: 'Oturum yok' };

  const parsed = statusSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: 'Geçersiz veri' };

  const task = await taskService.getById(parsed.data.id);
  if (!task) return { success: false, error: 'Görev bulunamadı' };

  const isAdmin = me.role === 'ADMIN';
  const isOwner = task.assignee_id === me.id;
  // Kişi yalnızca kendi görevini tamamlar / geri açar; iptal yöneticinin işi.
  if (!isAdmin && !(isOwner && parsed.data.status !== 'CANCELLED')) {
    return { success: false, error: 'Yetkisiz' };
  }

  const { error } = await taskService.setStatus(task.id, parsed.data.status);
  if (error) return { success: false, error };

  // Kişi tamamlayınca görevi veren yöneticiye haber ver.
  if (parsed.data.status === 'DONE' && !isAdmin && task.created_by && task.created_by !== me.id) {
    await notificationService.notify({
      userIds: [task.created_by],
      title: '✅ Görev tamamlandı',
      body: `${task.assignee?.full_name?.split(' ')[0] ?? 'Ekip'}: ${task.title}`,
      url: '/',
      tag: `task-${task.id}`,
    });
  }

  revalidate();
  return { success: true };
}

const updateSchema = taskSchema.pick({ title: true, notes: true, assignee_id: true, due_date: true }).extend({
  id: z.string().uuid(),
});

export async function updateTaskAction(input: z.input<typeof updateSchema>): Promise<ActionResult> {
  const me = await currentUser();
  if (me?.role !== 'ADMIN') return { success: false, error: 'Yetkisiz' };

  const parsed = updateSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message ?? 'Geçersiz veri' };

  const { id, ...patch } = parsed.data;
  const before = await taskService.getById(id);
  if (!before) return { success: false, error: 'Görev bulunamadı' };

  const { error } = await taskService.update(id, patch);
  if (error) return { success: false, error };

  // Görev başka birine geçtiyse yeni kişiye haber ver.
  if (patch.assignee_id !== before.assignee_id && patch.assignee_id !== me.id) {
    await notificationService.notify({
      userIds: [patch.assignee_id],
      title: '📌 Yeni görev',
      body: patch.title,
      url: '/',
      tag: `task-${id}`,
    });
  }

  revalidate();
  return { success: true };
}
