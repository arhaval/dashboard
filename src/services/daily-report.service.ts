/**
 * Gün özetleri — daily_reports tablosu.
 *
 *  • snapshot(day): gün sonu cron'u çağırır (oturum yok → admin client).
 *    O günün rakamlarını toplar, YouTube abone / Instagram takipçi sayısını
 *    çeker, önceki günün sayısıyla farkını yazar. Yöneticinin notuna dokunmaz.
 *  • getRecent / saveJournal / setPlanItemState: ana ekran ve Günlük (admin)
 *    — oturumlu client, RLS geçerli.
 *  • writtenDatesForCron: akşam hatırlatması (admin client).
 *
 * Rakamların hesabı lib/daily-ops.ts içinde (buildDayMetrics) — ekrandaki
 * canlı "bugün" ile dondurulan gün özeti aynı fonksiyondan çıkar.
 */

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { buildDayMetrics, type DayMetrics } from '@/lib/daily-ops';
import { addDaysISO, trDayRangeUTC } from '@/lib/utils/dates';
import { youtubeAnalyticsService } from '@/services/youtube-analytics.service';
import { instagramService } from '@/services/instagram.service';
import type { Task } from '@/constants/tasks';
import {
  applyPlanState,
  isWritten,
  parsePlan,
  planKey,
  type JournalDay,
  type PlanItem,
  type PlanState,
} from '@/lib/day-journal';

export interface DailyReport {
  report_date: string;
  metrics: DayMetrics | Record<string, never>;
  note: string | null;
  learned: string | null;
  plan: PlanItem[];
  updated_at: string;
}

export interface JournalInput {
  note: string;
  learned: string;
  plan: PlanItem[];
}

const SELECT = 'report_date, metrics, note, learned, plan, updated_at';

function isMissingTable(message: string | undefined): boolean {
  return Boolean(
    message &&
      /daily_reports|tasks|learned|plan/.test(message) &&
      /does not exist|Could not find the (table|.*column)/i.test(message)
  );
}

const MIGRATION_HINT = 'Günün notu için 20261201 migration’ı uygulanmalı.';

function writtenDatesOf(rows: Record<string, unknown>[]): string[] {
  return rows
    .map((r) => ({
      date: String(r.report_date),
      note: (r.note as string | null) ?? null,
      learned: (r.learned as string | null) ?? null,
      plan: parsePlan(r.plan),
    }))
    .filter(isWritten)
    .map((r) => r.date);
}

function toReport(row: Record<string, unknown>): DailyReport {
  return {
    report_date: String(row.report_date),
    metrics: (row.metrics ?? {}) as DailyReport['metrics'],
    note: (row.note as string | null) ?? null,
    learned: (row.learned as string | null) ?? null,
    plan: parsePlan(row.plan),
    updated_at: String(row.updated_at),
  };
}

export function toJournalDay(r: DailyReport): JournalDay {
  const m = r.metrics as Partial<DayMetrics>;
  return {
    date: r.report_date,
    note: r.note,
    learned: r.learned,
    plan: r.plan,
    metrics: m && typeof m === 'object' && 'date' in m ? (m as DayMetrics) : null,
  };
}

export const dailyReportService = {
  async getRecent(limit = 14): Promise<{ reports: DailyReport[]; missingTable: boolean }> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('daily_reports')
      .select(SELECT)
      .order('report_date', { ascending: false })
      .limit(limit);
    if (error) return { reports: [], missingTable: isMissingTable(error.message) };
    return { reports: (data ?? []).map(toReport), missingTable: false };
  },

  /** Not yazılmış günlerin tarihleri — seri sayacı için (en fazla bir yıl). */
  async getWrittenDates(): Promise<string[]> {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from('daily_reports')
      .select('report_date, note, learned, plan')
      .order('report_date', { ascending: false })
      .limit(366);
    if (error) return [];
    return writtenDatesOf(data ?? []);
  },

  async getDay(day: string): Promise<DailyReport | null> {
    const supabase = await createClient();
    const { data } = await supabase.from('daily_reports').select(SELECT).eq('report_date', day).maybeSingle();
    return data ? toReport(data) : null;
  },

  /** Akşam notunu yazar. Rakamlara (metrics) dokunmaz. */
  async saveJournal(day: string, input: JournalInput): Promise<{ error?: string }> {
    const supabase = await createClient();
    const { error } = await supabase.from('daily_reports').upsert(
      {
        report_date: day,
        note: input.note.trim() || null,
        learned: input.learned.trim() || null,
        plan: input.plan,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'report_date' }
    );
    if (error) return { error: isMissingTable(error.message) ? MIGRATION_HINT : error.message };
    return {};
  },

  /**
   * Plan maddesini işaretler (bitti / açık / vazgeçildi). Madde günden güne
   * taşındıysa yazıldığı bütün günlerde aynı anda güncellenir; madde metinle
   * (planKey) bulunur, sıra değişse de doğru madde.
   */
  async setPlanItemState(days: string[], text: string, state: PlanState): Promise<{ error?: string }> {
    const supabase = await createClient();
    const { data, error } = await supabase.from('daily_reports').select('report_date, plan').in('report_date', days);
    if (error) return { error: isMissingTable(error.message) ? MIGRATION_HINT : error.message };

    const key = planKey(text);
    const rows = (data ?? []).filter((r) => parsePlan(r.plan).some((p) => planKey(p.text) === key));
    if (!rows.length) return { error: 'Madde bulunamadı' };

    const now = new Date().toISOString();
    for (const r of rows) {
      const plan = parsePlan(r.plan).map((p) => (planKey(p.text) === key ? applyPlanState(p, state) : p));
      const { error: upErr } = await supabase
        .from('daily_reports')
        .update({ plan, updated_at: now })
        .eq('report_date', r.report_date);
      if (upErr) return { error: upErr.message };
    }
    return {};
  },

  /** Akşam hatırlatması (oturum yok, admin client): not yazılmış günler. */
  async writtenDatesForCron(): Promise<{ dates: string[]; error?: string }> {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from('daily_reports')
      .select('report_date, note, learned, plan')
      .order('report_date', { ascending: false })
      .limit(366);
    if (error) return { dates: [], error: error.message };
    return { dates: writtenDatesOf(data ?? []) };
  },

  /** Günün rakamlarını toplar ve dondurur. İdempotent: aynı gün tekrar çalışırsa üzerine yazar. */
  async snapshot(day: string): Promise<{ metrics?: DayMetrics; error?: string }> {
    const admin = createAdminClient();
    const { start, end } = trDayRangeUTC(day);

    const [work, content, tasksOpen, tasksDone, tx, prev, youtube, instagram] = await Promise.all([
      admin.from('work_items').select('work_type, map_count, created_at').gte('created_at', start).lt('created_at', end),
      admin.from('content_queue').select('title, status, published_date').eq('published_date', day),
      admin.from('tasks').select('status, due_date, done_at').eq('status', 'OPEN'),
      admin.from('tasks').select('status, due_date, done_at').eq('status', 'DONE').gte('done_at', start).lt('done_at', end),
      admin.from('transactions').select('type, amount').eq('transaction_date', day),
      admin.from('daily_reports').select('metrics').eq('report_date', addDaysISO(day, -1)).maybeSingle(),
      youtubeAnalyticsService.fetchSubscribers().catch(() => null),
      instagramService.fetchFollowers().catch(() => null),
    ]);

    const failed = [work, content, tasksOpen, tasksDone, tx].find((r) => r.error);
    if (failed?.error) return { error: failed.error.message };

    const prevMetrics = (prev.data?.metrics ?? null) as Partial<DayMetrics> | null;
    const metrics = buildDayMetrics({
      day,
      workItems: work.data ?? [],
      content: content.data ?? [],
      tasks: [...(tasksOpen.data ?? []), ...(tasksDone.data ?? [])] as Pick<Task, 'status' | 'due_date' | 'done_at'>[],
      transactions: tx.data ?? [],
      followers: { youtube, instagram },
      previous: prevMetrics
        ? { youtubeSubs: prevMetrics.youtubeSubs ?? null, instagramFollowers: prevMetrics.instagramFollowers ?? null }
        : null,
    });

    const { error } = await admin
      .from('daily_reports')
      .upsert({ report_date: day, metrics, updated_at: new Date().toISOString() }, { onConflict: 'report_date' });
    if (error) return { error: error.message };
    return { metrics };
  },
};
