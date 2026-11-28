/**
 * Görev servisi — tasks tablosunun tek erişim noktası.
 *
 * Yetki kuralı sunucuda: görevi yalnızca admin açar/düzenler/iptal eder;
 * kişi yalnızca kendisine atanan görevi tamamlar ya da geri açar.
 * RLS aynı kuralı veritabanında da uygular.
 */

import { createClient } from '@/lib/supabase/server';
import type { Task, TaskStatus } from '@/constants/tasks';
import { trDayRangeUTC, todayTR } from '@/lib/utils/dates';

const SELECT = '*, assignee:users!tasks_assignee_id_fkey(id, full_name, avatar_url)';

/** Tablo henüz yoksa (migration uygulanmadıysa) ekranlar boş liste gösterir. */
function isMissingTable(message: string | undefined): boolean {
  return Boolean(message && /relation .*tasks.* does not exist|Could not find the table/i.test(message));
}

export interface TaskListResult {
  tasks: Task[];
  missingTable: boolean;
}

export interface CreateTaskInput {
  title: string;
  notes: string | null;
  assignee_id: string;
  due_date: string;
  link_href: string | null;
  source_key: string | null;
}

export const taskService = {
  /**
   * Admin görünümü: açık görevlerin hepsi + bugün tamamlananlar.
   * `doneSinceDay` verilirse o günden beri tamamlananlar da gelir.
   */
  async getBoard(doneSinceDay: string = todayTR()): Promise<TaskListResult> {
    const supabase = await createClient();
    const since = trDayRangeUTC(doneSinceDay).start;
    const { data, error } = await supabase
      .from('tasks')
      .select(SELECT)
      .or(`status.eq.OPEN,and(status.eq.DONE,done_at.gte.${since})`)
      .order('due_date', { ascending: true })
      .limit(500);
    if (error) return { tasks: [], missingTable: isMissingTable(error.message) };
    return { tasks: (data ?? []) as Task[], missingTable: false };
  },

  /** Tüm görevler (Görevler sayfası) — durum süzgeçli, en yeni önce. */
  async getAll(status?: TaskStatus): Promise<TaskListResult> {
    const supabase = await createClient();
    let q = supabase.from('tasks').select(SELECT).order('due_date', { ascending: status !== 'DONE' }).limit(500);
    if (status) q = q.eq('status', status);
    const { data, error } = await q;
    if (error) return { tasks: [], missingTable: isMissingTable(error.message) };
    return { tasks: (data ?? []) as Task[], missingTable: false };
  },

  /** Kişinin kendi görevleri: açık olanlar + son 3 günde tamamladıkları. */
  async getMine(userId: string): Promise<TaskListResult> {
    const supabase = await createClient();
    const since = new Date(Date.now() - 3 * 86_400_000).toISOString();
    const { data, error } = await supabase
      .from('tasks')
      .select(SELECT)
      .eq('assignee_id', userId)
      .or(`status.eq.OPEN,and(status.eq.DONE,done_at.gte.${since})`)
      .order('due_date', { ascending: true })
      .limit(100);
    if (error) return { tasks: [], missingTable: isMissingTable(error.message) };
    return { tasks: (data ?? []) as Task[], missingTable: false };
  },

  async getById(id: string): Promise<Task | null> {
    const supabase = await createClient();
    const { data } = await supabase.from('tasks').select(SELECT).eq('id', id).maybeSingle();
    return (data as Task | null) ?? null;
  },

  /** Aynı öneriden açılmış, hâlâ açık bir görev var mı. */
  async findOpenBySource(sourceKey: string): Promise<Task | null> {
    const supabase = await createClient();
    const { data } = await supabase
      .from('tasks')
      .select(SELECT)
      .eq('source_key', sourceKey)
      .eq('status', 'OPEN')
      .limit(1)
      .maybeSingle();
    return (data as Task | null) ?? null;
  },

  async create(input: CreateTaskInput, createdBy: string): Promise<{ task?: Task; error?: string }> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('tasks')
      .insert({ ...input, created_by: createdBy })
      .select(SELECT)
      .single();
    if (error) return { error: isMissingTable(error.message) ? 'Görevler için 20261130 migration\'ı uygulanmalı.' : error.message };
    return { task: data as Task };
  },

  async setStatus(id: string, status: TaskStatus): Promise<{ error?: string }> {
    const supabase = await createClient();
    const { error } = await supabase
      .from('tasks')
      .update({
        status,
        done_at: status === 'DONE' ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    return error ? { error: error.message } : {};
  },

  async update(id: string, patch: Partial<Pick<Task, 'title' | 'notes' | 'assignee_id' | 'due_date'>>): Promise<{ error?: string }> {
    const supabase = await createClient();
    const { error } = await supabase
      .from('tasks')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', id);
    return error ? { error: error.message } : {};
  },
};
