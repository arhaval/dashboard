/**
 * Günlük çalışma sistemi — saf hesap katmanı (veritabanı yok, test edilebilir).
 *
 * Yöneticinin her sabah sorduğu dört soru:
 *   1. Bugün ne yapmalıyız?   → buildMustDo   (geciken, bugün olan, senden bekleyen)
 *   2. Ne yapabiliriz?        → buildCanDo    (fırsatlar: hazır içerik, boş hat, ritim düşüşü)
 *   3. Bugün ne yaptık?       → buildDayMetrics + doneLines
 *   4. Haftanın ritmi nasıl?  → buildRhythm   (bu hafta ↔ son 4 hafta ortalaması)
 *
 * Her öneri bir yere tıklanır; ekibe verilebilecek olanlar `assign` taşır ve
 * tek tıkla görev olur. Aynı öneri için açık görev varsa `taskOpen` dolar ve
 * ikinci kez atanmaz.
 */

import {
  daysWaiting,
  deriveStage,
  staleLevel,
  type ContentQueueItem,
} from '@/app/(dashboard)/icerik-plani/content-queue.constants';
import { taskTiming, type Task } from '@/constants/tasks';
import { addDaysISO, trDayOf, weekStartOf } from '@/lib/utils/dates';

// ── Tipler ──────────────────────────────────────────────────────────────────

export type OpsTone = 'LATE' | 'WARN' | 'OK';

export interface OpsAssign {
  /** Görev başlığı önerisi (form açılınca dolu gelir). */
  title: string;
  href: string | null;
  suggestedAssigneeId: string | null;
  sourceKey: string;
}

export interface OpsItem {
  key: string;
  title: string;
  detail: string | null;
  href: string;
  tone: OpsTone;
  /**
   * Telefonda kart olarak gösterilen özet: büyük sayı + kısa etiket
   * ("78" · "Onay bekliyor"). Yalnız sayıyla anlatılabilen toplu işlerde var.
   */
  stat?: { value: string; label: string; note?: string | null };
  /** Telefonda satır başlığı (uzun başlık alt satıra iner): "Yayın planla". */
  short?: string;
  assign?: OpsAssign;
  /** Bu öneri için zaten açık görev varsa kimde olduğu. */
  taskOpen?: { assigneeName: string; dueDate: string };
}

export interface OpsWorkItem {
  id: string;
  user_id: string;
  work_type: 'STREAM' | 'VOICE' | 'EDIT';
  status: 'DRAFT' | 'APPROVED' | 'PAID';
  cost: number | null;
  map_count: number | null;
  work_date: string;
  created_at: string;
  match_name: string | null;
  content_name: string | null;
  user?: { full_name: string } | null;
}

export interface OpsStreamPlan {
  id: string;
  title: string;
  planned_date: string;
  assigned_to: string | null;
  assignee?: { full_name: string } | null;
}

export interface OpsTransaction {
  type: 'INCOME' | 'EXPENSE';
  amount: number;
}

export interface OpsUser {
  id: string;
  full_name: string;
}

export interface DayMetrics {
  date: string;
  streams: number;
  maps: number;
  voice: number;
  edit: number;
  published: number;
  publishedTitles: string[];
  tasksDone: number;
  tasksOpen: number;
  tasksOverdue: number;
  income: number;
  expense: number;
  /** Gün sonu cron'u doldurur; canlı görünümde null olabilir. */
  youtubeSubs: number | null;
  instagramFollowers: number | null;
  youtubeDelta: number | null;
  instagramDelta: number | null;
}

export interface RhythmRow {
  key: 'STREAM' | 'VOICE' | 'EDIT' | 'PUBLISHED';
  label: string;
  thisWeek: number;
  /** Son 4 tamamlanmış haftanın ortalaması. */
  average: number;
  /** Haftanın geçen kısmına göre beklenen (ortalama × geçen gün / 7). */
  expectedSoFar: number;
}

// ── Sabitler ────────────────────────────────────────────────────────────────

/** Bir içerik kaç gün kıpırdamazsa "takıldı" sayılır. */
export const STUCK_AFTER_DAYS = 7;
/** Öneri listelerinde her türden en fazla kaç kalem. */
const MAX_PER_KIND = 3;
/** Yayın planı bu kadar gün ileriye bakar. */
const PLAN_HORIZON_DAYS = 7;
/** Ritim ortalaması için kaç tamamlanmış hafta. */
export const RHYTHM_WEEKS = 4;

const tl = (n: number) => `${Math.round(n).toLocaleString('tr-TR')} ₺`;
const firstName = (n: string | null | undefined) => (n ?? '').split(' ')[0] || 'Atanmamış';

/** İçeriğin şu anki aşamasında topun kimde olduğu. */
function ownerOf(c: ContentQueueItem): string | null {
  const stage = deriveStage(c);
  if (stage === 'EDITOR') return c.edited_by ?? c.assigned_to;
  if (stage === 'SES') return c.voiced_by ?? c.assigned_to;
  return c.assigned_to ?? c.created_by;
}

/** Açık görevi öneriye bağlar: aynı source_key ile açık görev varsa işaretler. */
function attachOpenTasks(items: OpsItem[], tasks: Task[]): OpsItem[] {
  const open = new Map(
    tasks.filter((t) => t.status === 'OPEN' && t.source_key).map((t) => [t.source_key as string, t])
  );
  return items.map((it) => {
    const t = it.assign ? open.get(it.assign.sourceKey) : undefined;
    return t ? { ...it, taskOpen: { assigneeName: firstName(t.assignee?.full_name), dueDate: t.due_date } } : it;
  });
}

// ── 1. Bugün yapmalıyız ─────────────────────────────────────────────────────

export function buildMustDo(input: {
  today: string;
  now?: Date;
  workItems: OpsWorkItem[];
  content: ContentQueueItem[];
  streamPlans: OpsStreamPlan[];
  tasks: Task[];
  sponsorOverdue: { count: number; amount: number };
}): OpsItem[] {
  const { today } = input;
  const now = input.now ?? new Date();
  const items: OpsItem[] = [];

  // Bugünkü planlı yayınlar — kim, ne
  const todays = input.streamPlans.filter((p) => p.planned_date === today);
  if (todays.length) {
    items.push({
      key: 'STREAM_TODAY',
      title: todays.length === 1 ? `Bugün yayın: ${todays[0].title}` : `Bugün ${todays.length} yayın var`,
      stat: { value: String(todays.length), label: 'Bugün yayın' },
      detail: [...new Set(todays.map((p) => firstName(p.assignee?.full_name)))].join(', '),
      href: '/work-items/planla',
      tone: 'OK',
    });
  }

  // Tarihi geçmiş, hâlâ girilmemiş planlı yayınlar
  const overduePlans = input.streamPlans.filter((p) => p.planned_date < today);
  if (overduePlans.length) {
    items.push({
      key: 'STREAM_OVERDUE',
      title: `${overduePlans.length} planlı yayın girilmedi`,
      stat: { value: String(overduePlans.length), label: 'Girilmemiş yayın' },
      detail: [...new Set(overduePlans.map((p) => firstName(p.assignee?.full_name)))].join(', '),
      href: '/work-items/planla',
      tone: 'LATE',
    });
  }

  // Takılan içerik — en uzun bekleyenler, ekibe atanabilir
  const open = input.content.filter((c) => deriveStage(c) !== 'YAYINLANDI');
  open
    .map((c) => ({ c, days: daysWaiting(c.updated_at, now) ?? 0 }))
    .filter((x) => x.days >= STUCK_AFTER_DAYS)
    .sort((a, b) => b.days - a.days)
    .slice(0, MAX_PER_KIND)
    .forEach(({ c, days }) => {
      items.push({
        key: `STUCK_${c.id}`,
        title: `“${c.title}” ${days} gündür ilerlemiyor`,
        detail: deriveStageLabel(c),
        href: '/icerik-plani',
        tone: staleLevel(days) === 'LATE' ? 'LATE' : 'WARN',
        assign: {
          title: `“${c.title}” içeriğini ilerlet`,
          href: '/icerik-plani',
          suggestedAssigneeId: ownerOf(c),
          sourceKey: `content:${c.id}:stuck`,
        },
      });
    });

  // Planlanan yayın günü bugün ya da geçmiş, hâlâ yayınlanmamış içerik
  open
    .filter((c) => c.planned_date && c.planned_date <= today)
    .filter((c) => (daysWaiting(c.updated_at, now) ?? 0) < STUCK_AFTER_DAYS) // takılanlarda zaten var
    .sort((a, b) => (a.planned_date ?? '').localeCompare(b.planned_date ?? ''))
    .slice(0, MAX_PER_KIND)
    .forEach((c) => {
      const late = (c.planned_date ?? '') < today;
      items.push({
        key: `DUE_${c.id}`,
        title: late ? `“${c.title}” yayın tarihi geçti` : `“${c.title}” bugün yayınlanmalı`,
        detail: deriveStageLabel(c),
        href: '/icerik-plani',
        tone: late ? 'LATE' : 'WARN',
        assign: {
          title: `“${c.title}” yayına çıkar`,
          href: '/icerik-plani',
          suggestedAssigneeId: ownerOf(c),
          sourceKey: `content:${c.id}:due`,
        },
      });
    });

  // Senden bekleyenler — yöneticinin kendi işi, atanmaz
  const drafts = input.workItems.filter((w) => w.status === 'DRAFT');
  if (drafts.length) {
    const unpriced = drafts.filter((w) => w.cost == null || w.cost === 0).length;
    items.push({
      key: 'APPROVE',
      title: `${drafts.length} iş onayını bekliyor`,
      stat: { value: String(drafts.length), label: 'Onay bekliyor', note: unpriced ? `${unpriced} tanesi ücretsiz` : null },
      detail: unpriced ? `${unpriced} tanesinin ücreti yok` : null,
      href: '/work-items?status=DRAFT',
      tone: 'WARN',
    });
  }
  const payable = input.workItems.filter((w) => w.status === 'APPROVED' && w.cost);
  if (payable.length) {
    const payTotal = tl(payable.reduce((s, w) => s + (w.cost ?? 0), 0));
    items.push({
      key: 'PAY',
      title: `${payable.length} iş ödemeye hazır`,
      detail: payTotal,
      stat: { value: payTotal, label: 'Ödemeye hazır', note: `${payable.length} iş` },
      href: '/payments',
      tone: 'OK',
    });
  }
  if (input.sponsorOverdue.count) {
    items.push({
      key: 'SPONSOR_OVERDUE',
      title: `${input.sponsorOverdue.count} sponsor taksiti gecikti`,
      detail: tl(input.sponsorOverdue.amount),
      stat: { value: tl(input.sponsorOverdue.amount), label: 'Geciken taksit', note: `${input.sponsorOverdue.count} sponsor` },
      href: '/finance',
      tone: 'LATE',
    });
  }

  return attachOpenTasks(items, input.tasks);
}

function deriveStageLabel(c: ContentQueueItem): string {
  const s = deriveStage(c);
  return s === 'METIN' ? 'Metin yazılıyor' : s === 'SES' ? 'Seslendirme bekliyor' : s === 'EDITOR' ? 'Kurguda' : 'Hazır, yayınlanmadı';
}

// ── 2. Ne yapabiliriz ───────────────────────────────────────────────────────

export function buildCanDo(input: {
  today: string;
  now?: Date;
  content: ContentQueueItem[];
  streamPlans: OpsStreamPlan[];
  rhythm: RhythmRow[];
  tasks: Task[];
}): OpsItem[] {
  const { today } = input;
  const now = input.now ?? new Date();
  const items: OpsItem[] = [];

  // Önceki listede zaten olanları (takılan / tarihi gelen) tekrar önermeyelim.
  const fresh = input.content.filter(
    (c) =>
      deriveStage(c) !== 'YAYINLANDI' &&
      (daysWaiting(c.updated_at, now) ?? 0) < STUCK_AFTER_DAYS &&
      !(c.planned_date && c.planned_date <= today)
  );

  const byStage = (stage: ReturnType<typeof deriveStage>) =>
    fresh.filter((c) => deriveStage(c) === stage).sort((a, b) => a.updated_at.localeCompare(b.updated_at));

  byStage('HAZIR').slice(0, MAX_PER_KIND).forEach((c) =>
    items.push({
      key: `READY_${c.id}`,
      title: `“${c.title}” hazır — yayınlanabilir`,
      detail: c.planned_date ? `Plan: ${c.planned_date.slice(8, 10)}.${c.planned_date.slice(5, 7)}` : 'Yayın tarihi yok',
      href: '/icerik-plani',
      tone: 'OK',
      assign: { title: `“${c.title}” yayınla`, href: '/icerik-plani', suggestedAssigneeId: ownerOf(c), sourceKey: `content:${c.id}:publish` },
    })
  );

  byStage('SES').slice(0, MAX_PER_KIND).forEach((c) =>
    items.push({
      key: `VOICE_${c.id}`,
      title: `“${c.title}” seslendirme bekliyor`,
      detail: c.voiced_by || c.assigned_to ? null : 'Kimseye atanmamış',
      href: '/icerik-plani',
      tone: c.voiced_by || c.assigned_to ? 'OK' : 'WARN',
      assign: { title: `“${c.title}” seslendir`, href: '/icerik-plani', suggestedAssigneeId: c.voiced_by ?? c.assigned_to, sourceKey: `content:${c.id}:voice` },
    })
  );

  byStage('EDITOR').slice(0, MAX_PER_KIND).forEach((c) =>
    items.push({
      key: `EDIT_${c.id}`,
      title: `“${c.title}” kurgu bekliyor`,
      detail: c.edited_by ? null : 'Editör atanmamış',
      href: '/icerik-plani',
      tone: c.edited_by ? 'OK' : 'WARN',
      assign: { title: `“${c.title}” kurgusunu yap`, href: '/icerik-plani', suggestedAssigneeId: c.edited_by, sourceKey: `content:${c.id}:edit` },
    })
  );

  // Önümüzdeki günlerde planlı yayın yok
  const horizon = addDaysISO(today, PLAN_HORIZON_DAYS);
  const upcoming = input.streamPlans.filter((p) => p.planned_date >= today && p.planned_date <= horizon);
  if (!upcoming.length) {
    items.push({
      key: 'PLAN_STREAMS',
      title: `Önümüzdeki ${PLAN_HORIZON_DAYS} günde planlı yayın yok`,
      short: 'Yayın planla',
      detail: 'Yayıncılara maç planla, bildirim gitsin',
      href: '/work-items/planla',
      tone: 'WARN',
    });
  }

  // Hat boş: üretimde (metin → kurgu) hiç içerik yok
  const inPipeline = input.content.filter((c) => {
    const s = deriveStage(c);
    return s !== 'YAYINLANDI' && s !== 'HAZIR';
  });
  if (!inPipeline.length) {
    items.push({
      key: 'PIPELINE_EMPTY',
      title: 'Üretimde içerik yok',
      short: 'Fikirden içerik',
      detail: 'Fikir havuzundan bir fikri içeriğe çevir',
      href: '/fikir-havuzu',
      tone: 'WARN',
    });
  }

  // Ritim: bu hafta ortalamanın gerisinde kalan kalemler
  input.rhythm
    .filter((r) => r.average >= 1 && r.thisWeek < Math.floor(r.expectedSoFar))
    .forEach((r) =>
      items.push({
        key: `RHYTHM_${r.key}`,
        title: `Bu hafta ${r.thisWeek} ${r.label.toLocaleLowerCase('tr-TR')} — ortalama ${fmtAvg(r.average)}/hafta`,
        detail: `Bu güne kadar ~${Math.floor(r.expectedSoFar)} olmalıydı`,
        href: r.key === 'STREAM' ? '/work-items/planla' : '/icerik-plani',
        tone: 'WARN',
      })
    );

  return attachOpenTasks(items, input.tasks);
}

const fmtAvg = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1).replace('.', ','));

// ── 3. Ritim ────────────────────────────────────────────────────────────────

export function buildRhythm(input: {
  today: string;
  workItems: Pick<OpsWorkItem, 'work_type' | 'work_date'>[];
  content: Pick<ContentQueueItem, 'status' | 'published_date'>[];
}): RhythmRow[] {
  const week0 = weekStartOf(input.today);
  const weeks = Array.from({ length: RHYTHM_WEEKS }, (_, i) => addDaysISO(week0, -7 * (i + 1)));
  const oldest = weeks[weeks.length - 1];

  const count = (dates: string[]) => {
    let thisWeek = 0;
    let past = 0;
    for (const d of dates) {
      if (d >= week0 && d <= input.today) thisWeek++;
      else if (d >= oldest && d < week0) past++;
    }
    return { thisWeek, average: Math.round((past / RHYTHM_WEEKS) * 10) / 10 };
  };

  const [y, m, d] = input.today.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const daysElapsed = ((dow + 6) % 7) + 1; // pazartesi = 1 … pazar = 7

  const rows: { key: RhythmRow['key']; label: string; dates: string[] }[] = [
    { key: 'STREAM', label: 'Yayın', dates: input.workItems.filter((w) => w.work_type === 'STREAM').map((w) => w.work_date) },
    { key: 'VOICE', label: 'Seslendirme', dates: input.workItems.filter((w) => w.work_type === 'VOICE').map((w) => w.work_date) },
    { key: 'EDIT', label: 'Kurgu', dates: input.workItems.filter((w) => w.work_type === 'EDIT').map((w) => w.work_date) },
    {
      key: 'PUBLISHED',
      label: 'Yayınlanan içerik',
      dates: input.content.filter((c) => c.status === 'YAYINLANDI' && c.published_date).map((c) => c.published_date as string),
    },
  ];

  return rows.map((r) => {
    const c = count(r.dates);
    return { key: r.key, label: r.label, ...c, expectedSoFar: (c.average * daysElapsed) / 7 };
  });
}

// ── 4. Bugün ne yaptık ──────────────────────────────────────────────────────

export function buildDayMetrics(input: {
  day: string;
  /** O gün GİRİLEN işler (created_at o gün). */
  workItems: Pick<OpsWorkItem, 'work_type' | 'map_count' | 'created_at'>[];
  content: Pick<ContentQueueItem, 'title' | 'status' | 'published_date'>[];
  tasks: Pick<Task, 'status' | 'due_date' | 'done_at'>[];
  /** O günün tarihli defter kayıtları. */
  transactions: OpsTransaction[];
  followers?: { youtube: number | null; instagram: number | null };
  previous?: Pick<DayMetrics, 'youtubeSubs' | 'instagramFollowers'> | null;
}): DayMetrics {
  const { day } = input;
  const entered = input.workItems.filter((w) => trDayOf(w.created_at) === day);
  const published = input.content.filter((c) => c.status === 'YAYINLANDI' && c.published_date === day);
  const done = input.tasks.filter((t) => t.status === 'DONE' && t.done_at && trDayOf(t.done_at) === day);
  const open = input.tasks.filter((t) => t.status === 'OPEN');

  const yt = input.followers?.youtube ?? null;
  const ig = input.followers?.instagram ?? null;
  const prevYt = input.previous?.youtubeSubs ?? null;
  const prevIg = input.previous?.instagramFollowers ?? null;

  return {
    date: day,
    streams: entered.filter((w) => w.work_type === 'STREAM').length,
    maps: entered.filter((w) => w.work_type === 'STREAM').reduce((s, w) => s + (w.map_count ?? 0), 0),
    voice: entered.filter((w) => w.work_type === 'VOICE').length,
    edit: entered.filter((w) => w.work_type === 'EDIT').length,
    published: published.length,
    publishedTitles: published.map((c) => c.title).slice(0, 10),
    tasksDone: done.length,
    tasksOpen: open.length,
    tasksOverdue: open.filter((t) => taskTiming(t as Task, day) === 'OVERDUE').length,
    income: input.transactions.filter((t) => t.type === 'INCOME').reduce((s, t) => s + Number(t.amount), 0),
    expense: input.transactions.filter((t) => t.type === 'EXPENSE').reduce((s, t) => s + Number(t.amount), 0),
    youtubeSubs: yt,
    instagramFollowers: ig,
    youtubeDelta: yt != null && prevYt != null ? yt - prevYt : null,
    instagramDelta: ig != null && prevIg != null ? ig - prevIg : null,
  };
}

const signed = (n: number) => (n > 0 ? `+${n.toLocaleString('tr-TR')}` : n.toLocaleString('tr-TR'));

/** Günün özeti — tek paragraf, gazete dili. Boş gün de söylenir. */
export function summarizeDay(m: DayMetrics): string {
  const parts: string[] = [];

  const work: string[] = [];
  if (m.streams) work.push(`${m.streams} yayın${m.maps ? ` (${m.maps} harita)` : ''}`);
  if (m.voice) work.push(`${m.voice} seslendirme`);
  if (m.edit) work.push(`${m.edit} kurgu`);
  if (work.length) parts.push(`${work.join(', ')} girildi.`);

  if (m.published) {
    const titles = m.publishedTitles.slice(0, 3).map((t) => `“${t}”`).join(', ');
    parts.push(`${m.published} içerik yayınlandı${titles ? `: ${titles}${m.published > 3 ? ' …' : ''}` : ''}.`);
  }

  if (m.tasksDone || m.tasksOverdue) {
    const t: string[] = [];
    if (m.tasksDone) t.push(`${m.tasksDone} görev tamamlandı`);
    if (m.tasksOverdue) t.push(`${m.tasksOverdue} görev gecikmede`);
    parts.push(`${t.join(', ')}.`);
  }

  if (m.income || m.expense) {
    const p: string[] = [];
    if (m.income) p.push(`${tl(m.income)} gelir`);
    if (m.expense) p.push(`${tl(m.expense)} gider`);
    parts.push(`${p.join(' ve ')} kaydedildi.`);
  }

  const social: string[] = [];
  if (m.youtubeDelta != null) social.push(`YouTube ${signed(m.youtubeDelta)} abone`);
  if (m.instagramDelta != null) social.push(`Instagram ${signed(m.instagramDelta)} takipçi`);
  if (social.length) parts.push(`${social.join(', ')}.`);

  return parts.length ? parts.join(' ') : 'Bugün panele kayıt girilmedi.';
}
