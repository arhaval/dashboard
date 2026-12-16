/**
 * Günlük çalışma sisteminin (src/lib/daily-ops.ts + dates) deterministik doğrulaması.
 *
 *   pnpm exec tsx scripts/check-daily-ops.ts
 *
 * Kritik olanlar: Türkiye günü sınırları (UTC 21:00 = ertesi gün), haftanın
 * pazartesiden başlaması, ritim ortalaması, aynı öneriye ikinci görev
 * açılmaması, gün özetinin rakamları doğru sayması.
 */

import { buildCanDo, buildDayMetrics, buildMustDo, buildRhythm, summarizeDay } from '../src/lib/daily-ops';
import { addDaysISO, trDayOf, trDayRangeUTC, weekStartOf } from '../src/lib/utils/dates';
import { sortTasks, taskTiming, type Task } from '../src/constants/tasks';
import type { ContentQueueItem } from '../src/app/(dashboard)/icerik-plani/content-queue.constants';
import { applyPlanState, boardPlan, didDraft, groupByWeek, isWritten, journalStreak, parsePlan, planFromText, planSourceKey } from '../src/lib/day-journal';
import { buildWeek } from '../src/lib/week-plan';

let passed = 0;
const failures: string[] = [];
function eq(name: string, actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) === JSON.stringify(expected)) passed += 1;
  else failures.push(`${name} — beklenen ${JSON.stringify(expected)}, gelen ${JSON.stringify(actual)}`);
}

// ── Tarihler ────────────────────────────────────────────────────────────────
eq('addDays ay sonu', addDaysISO('2026-11-30', 1), '2026-12-01');
eq('addDays geri', addDaysISO('2026-12-01', -1), '2026-11-30');
eq('TR gün aralığı', trDayRangeUTC('2026-11-28'), { start: '2026-11-27T21:00:00.000Z', end: '2026-11-28T21:00:00.000Z' });
eq('UTC 21:30 → TR ertesi gün', trDayOf('2026-11-27T21:30:00Z'), '2026-11-28');
eq('UTC 20:59 → TR aynı gün', trDayOf('2026-11-27T20:59:00Z'), '2026-11-27');
eq('hafta başı cumartesi', weekStartOf('2026-11-28'), '2026-11-23');
eq('hafta başı pazar', weekStartOf('2026-11-29'), '2026-11-23');
eq('hafta başı pazartesi', weekStartOf('2026-11-23'), '2026-11-23');

// ── Görevler ────────────────────────────────────────────────────────────────
const today = '2026-11-28';
let seq = 0;
const task = (over: Partial<Task>): Task => ({
  id: over.id ?? `t${++seq}`, title: 'x', notes: null, assignee_id: 'u1', created_by: 'a',
  due_date: today, status: 'OPEN', done_at: null, link_href: null, source_key: null,
  created_at: '2026-11-20T10:00:00Z', updated_at: '2026-11-20T10:00:00Z',
  assignee: { id: 'u1', full_name: 'Engin Can Avcı', avatar_url: null }, ...over,
});
eq('geciken', taskTiming(task({ due_date: '2026-11-27' }), today), 'OVERDUE');
eq('bugün', taskTiming(task({}), today), 'TODAY');
eq('yaklaşan', taskTiming(task({ due_date: '2026-11-30' }), today), 'UPCOMING');
eq(
  'sıralama',
  sortTasks([task({ id: 'c', due_date: '2026-12-01' }), task({ id: 'b' }), task({ id: 'a', due_date: '2026-11-25' })], today).map((t) => t.id),
  ['a', 'b', 'c']
);

// ── İçerik önerileri ────────────────────────────────────────────────────────
const now = new Date('2026-11-28T09:00:00Z');
const content = (over: Partial<ContentQueueItem>): ContentQueueItem => ({
  id: 'c1', title: 'Video', platforms: ['YOUTUBE'], content_type: 'Video', status: 'HAZIRLANIYOR',
  content_text: null, voice_url: null, video_url: null, content_no: 1, stage: 'KURGUDA', stage_changed_at: '2026-11-26T09:00:00Z', category: null, shoot_type: null, timeliness: null, priority: 'NORMAL',
  shoot_date: null, owner_id: null, voice_status: 'BEKLENIYOR', description: null, edit_notes: null, media_links: [],
  text_version: 0, text_updated_at: null, text_updated_by: null,
  planned_date: null, published_date: null, notes: null, created_by: 'a', voiced_by: 'v1', edited_by: null,
  created_at: '2026-11-26T09:00:00Z', updated_at: '2026-11-26T09:00:00Z', ...over,
});

const stuck = content({ id: 's1', title: 'Eski', stage_changed_at: '2026-11-10T09:00:00Z' });
const voiceWaiting = content({ id: 'v', title: 'Ses', stage_changed_at: '2026-11-27T09:00:00Z' });
const ready = content({ id: 'r', title: 'Hazır', stage: 'YAYINA_HAZIR', voice_status: 'TAMAMLANDI' });
const noOverdue = { count: 0, amount: 0 };

const must = buildMustDo({ today, now, workItems: [], content: [stuck, voiceWaiting], streamPlans: [], tasks: [], sponsorOverdue: noOverdue });
eq('takılan içerik mustDo', must.map((m) => m.key), ['STUCK_s1']);
eq('takılana öneri sahibi', must[0].assign?.suggestedAssigneeId, 'v1');

const shoots = buildMustDo({
  today, now, workItems: [], streamPlans: [], tasks: [], sponsorOverdue: noOverdue,
  content: [
    content({ id: 'bugun', stage: 'CEKIM_PLANLANDI', shoot_date: today }),
    content({ id: 'gecen', stage: 'CEKIM_PLANLANDI', shoot_date: '2026-11-27' }),
    content({ id: 'ileri', stage: 'CEKIM_PLANLANDI', shoot_date: '2026-12-20', stage_changed_at: '2026-10-01T09:00:00Z' }),
    content({ id: 'havuz', stage: 'METIN_HAZIR', stage_changed_at: '2026-09-01T09:00:00Z' }),
  ],
});
eq('çekimi gelen ve geçen uyarır; ileri tarihli çekim ve metin havuzu uyarmaz', shoots.map((m) => [m.key, m.tone]), [['SHOOT_gecen', 'LATE'], ['SHOOT_bugun', 'WARN']]);

eq('öneri doğrudan kendi kartını açar', [shoots[1].href, shoots[1].assign?.href], ['/icerik-plani?kart=bugun', '/icerik-plani?kart=bugun']);

const withTask = buildMustDo({
  today, now, workItems: [], content: [stuck], streamPlans: [],
  tasks: [task({ source_key: 'content:s1:stuck', due_date: '2026-11-29' })], sponsorOverdue: noOverdue,
});
eq('açık görev bağlanır', withTask[0].taskOpen, { assigneeName: 'Engin', dueDate: '2026-11-29' });

const can = buildCanDo({ today, now, content: [stuck, voiceWaiting, ready], streamPlans: [], rhythm: [], tasks: [] });
eq('canDo: takılan tekrar yok, hazır + ses + plan', can.map((c) => c.key), ['READY_r', 'VOICE_v', 'PLAN_STREAMS']);

const canPlanned = buildCanDo({
  today, now, content: [voiceWaiting], rhythm: [], tasks: [],
  streamPlans: [{ id: 'p', title: 'Maç', planned_date: '2026-11-30', assigned_to: 'u1' }],
});
eq('plan varsa uyarı yok', canPlanned.some((c) => c.key === 'PLAN_STREAMS'), false);

// ── Ritim ───────────────────────────────────────────────────────────────────
// Son 4 hafta: 8 kurgu (ort. 2), bu hafta (Pzt–Cmt, 6 gün) 0 → beklenen ~1.71
const pastEdits = ['2026-10-26', '2026-10-27', '2026-11-02', '2026-11-03', '2026-11-09', '2026-11-10', '2026-11-16', '2026-11-17'];
const rhythm = buildRhythm({
  today,
  workItems: [
    ...pastEdits.map((d) => ({ work_type: 'EDIT' as const, work_date: d })),
    { work_type: 'STREAM' as const, work_date: '2026-11-24' },
  ],
  content: [],
});
const edit = rhythm.find((r) => r.key === 'EDIT');
eq('ritim ort.', edit?.average, 2);
eq('ritim bu hafta', edit?.thisWeek, 0);
eq('ritim beklenen', Math.round((edit?.expectedSoFar ?? 0) * 100) / 100, 1.71);
eq('ritim yayın bu hafta', rhythm.find((r) => r.key === 'STREAM')?.thisWeek, 1);
const behind = buildCanDo({
  today, now, content: [voiceWaiting], rhythm, tasks: [],
  streamPlans: [{ id: 'p', title: 'M', planned_date: today, assigned_to: 'u' }],
});
eq('ritim geride uyarısı', behind.some((c) => c.key === 'RHYTHM_EDIT'), true);

// ── Gün özeti ───────────────────────────────────────────────────────────────
const metrics = buildDayMetrics({
  day: today,
  workItems: [
    { work_type: 'STREAM', map_count: 3, created_at: '2026-11-27T21:30:00Z' }, // TR 00:30 → bugün
    { work_type: 'STREAM', map_count: 2, created_at: '2026-11-27T20:30:00Z' }, // TR dün 23:30
    { work_type: 'VOICE', map_count: null, created_at: '2026-11-28T10:00:00Z' },
  ],
  content: [{ title: 'Yeni video', status: 'YAYINLANDI', published_date: today }],
  tasks: [
    { status: 'DONE', due_date: today, done_at: '2026-11-28T08:00:00Z' },
    { status: 'OPEN', due_date: '2026-11-26', done_at: null },
  ],
  transactions: [{ type: 'INCOME', amount: 30000 }, { type: 'EXPENSE', amount: 1500 }],
  followers: { youtube: 1210, instagram: null },
  previous: { youtubeSubs: 1200, instagramFollowers: 800 },
});
eq(
  'özet sayılar',
  [metrics.streams, metrics.maps, metrics.voice, metrics.published, metrics.tasksDone, metrics.tasksOverdue, metrics.income, metrics.expense],
  [1, 3, 1, 1, 1, 1, 30000, 1500]
);
eq('abone farkı', [metrics.youtubeDelta, metrics.instagramDelta], [10, null]);
eq(
  'özet metni',
  summarizeDay(metrics),
  '1 yayın (3 harita), 1 seslendirme girildi. 1 içerik yayınlandı: “Yeni video”. 1 görev tamamlandı, 1 görev gecikmede. 30.000 ₺ gelir ve 1.500 ₺ gider kaydedildi. YouTube +10 abone.'
);
eq(
  'boş gün',
  summarizeDay(buildDayMetrics({ day: today, workItems: [], content: [], tasks: [], transactions: [] })),
  'Bugün panele kayıt girilmedi.'
);

// ── Günün notu ──────────────────────────────────────────────────────────────
eq(
  'plan metinden: işaretler, boşluk, tekrar',
  planFromText('- Sangal toplantısı\n\n• Maç postu\n1. sangal toplantısı\n[ ] Video metni'),
  [{ text: 'Sangal toplantısı', done: false }, { text: 'Maç postu', done: false }, { text: 'Video metni', done: false }]
);
eq(
  'plan düzenlenince biten korunur',
  planFromText('Maç postu\nYeni madde', [{ text: 'Maç postu', done: true }]),
  [{ text: 'Maç postu', done: true }, { text: 'Yeni madde', done: false }]
);
eq('plan en fazla 10', planFromText(Array.from({ length: 14 }, (_, i) => `m${i}`).join('\n')).length, 10);
eq('bozuk jsonb', parsePlan([{ text: ' a ', done: true }, { foo: 1 }, null, { text: '' }]), [{ text: 'a', done: true }]);
eq('bozuk jsonb (dizi değil)', parsePlan({ text: 'a' }), []);

eq('seri: bugün yazıldı', journalStreak(['2026-11-28', '2026-11-27', '2026-11-26', '2026-11-24'], today),
  { streak: 3, writtenToday: true, missedYesterday: false });
eq('seri: bugün henüz yok, dünden say', journalStreak(['2026-11-27', '2026-11-26'], today),
  { streak: 2, writtenToday: false, missedYesterday: false });
eq('seri: dün atlandı', journalStreak(['2026-11-25'], today),
  { streak: 0, writtenToday: false, missedYesterday: true });
eq('seri: hiç yazılmamış → dürtme yok', journalStreak([], today),
  { streak: 0, writtenToday: false, missedYesterday: false });
eq('seri: ay sınırı', journalStreak(['2026-12-01', '2026-11-30'], '2026-12-01').streak, 2);

eq('yazıldı mı: sadece plan', isWritten({ note: null, learned: '  ', plan: [{ text: 'x', done: false }] }), true);
eq('yazıldı mı: boş', isWritten({ note: '  ', learned: null, plan: [] }), false);
eq('taslak', didDraft([{ who: 'Engin', text: 'yayın girdi: X' }, { who: null, text: '30 bin gelir' }]),
  '- Engin yayın girdi: X\n- 30 bin gelir');

const weeks = groupByWeek([
  { date: '2026-11-23', note: 'a', learned: null, plan: [{ text: 'p', done: true }, { text: 'q', done: false }], metrics: { ...metrics, date: '2026-11-23' } },
  { date: '2026-11-28', note: null, learned: null, plan: [], metrics: { ...metrics, date: '2026-11-28' } },
  { date: '2026-11-22', note: 'pazar', learned: null, plan: [], metrics: null },
]);
eq('hafta grupları', weeks.map((w) => [w.weekStart, w.days.map((d) => d.date)]),
  [['2026-11-23', ['2026-11-28', '2026-11-23']], ['2026-11-16', ['2026-11-22']]]);
eq('hafta toplamı', [weeks[0].totals.streams, weeks[0].totals.maps, weeks[0].totals.written, weeks[0].totals.planDone, weeks[0].totals.planTotal],
  [2, 6, 1, 1, 2]);

// ── Taşınan plan ────────────────────────────────────────────────────────────
const P = (text: string, done = false, dropped = false) => ({ text, done, ...(dropped ? { dropped: true } : {}) });
const board = boardPlan([
  { date: '2026-11-27', plan: [P('Dünkü yeni'), P('Bitti dün', true), P('Vazgeçilen', false, true)] }, // bugün 28 → dün 27
  { date: '2026-11-25', plan: [P('Sangal ara'), P('eski bitmiş', true)] },
  { date: '2026-11-26', plan: [P('sangal  ARA')] }, // aynı madde, farklı yazım
  { date: '2026-11-10', plan: [P('Çok eski')] }, // 14 günden eski → düşer
  { date: '2026-11-28', plan: [P('Bugün yazılan yarının işi')] }, // bugünün planı yarına
], today);
eq('pano planı: sıra ve içerik', board.map((b) => [b.text, b.done, b.waitingDays]), [
  ['Dünkü yeni', false, 0],
  ['Bitti dün', true, 0],
  ['sangal  ARA', false, 2],
]);
eq('taşınan madde bütün günleri', board.find((b) => b.text === 'sangal  ARA')?.days, ['2026-11-26', '2026-11-25']);
eq('son hali geçerli: dün bitirildiyse kapanır',
  boardPlan([{ date: '2026-11-25', plan: [P('x')] }, { date: '2026-11-26', plan: [P('X', true)] }], today).length, 0);
eq('vazgeç işareti korunur', planFromText('Vazgeçilen\nyeni', [P('vazgeçilen', false, true)]),
  [{ text: 'Vazgeçilen', done: false, dropped: true }, { text: 'yeni', done: false }]);
eq('durum uygula', [applyPlanState(P('a'), 'done'), applyPlanState(P('a', true), 'dropped'), applyPlanState(P('a', false, true), 'open')],
  [{ text: 'a', done: true }, { text: 'a', done: false, dropped: true }, { text: 'a', done: false }]);
eq('görev anahtarı yazımdan bağımsız', planSourceKey('Sangal  ara'), planSourceKey(' sangal ARA'));

// ── Bu hafta ───────────────────────────────────────────────────────────────
const wk = buildWeek({
  today,
  streamPlans: [
    { id: 'a', title: 'EF maçı', planned_date: '2026-11-29', assignee: { full_name: 'Engin Can Avcı' } },
    { id: 'b', title: 'Eski', planned_date: '2026-11-27' }, // geçmiş → haftada yok
    { id: 'c', title: 'Uzak', planned_date: '2026-12-05' }, // 7 günün dışında (28 + 6 = 4 Ara)
  ],
  content: [
    content({ id: 'k1', title: 'Video', planned_date: '2026-12-01' }),
    content({ id: 'k2', title: 'Yayında', planned_date: '2026-12-01', stage: 'YAYINLANDI' }),
    content({ id: 'k3', title: 'Çekim', stage: 'CEKIM_PLANLANDI', shoot_date: '2026-12-02' }),
  ],
  tasks: [task({ id: 'g1', title: 'Post', due_date: '2026-11-30' }), task({ id: 'g2', due_date: '2026-11-30', status: 'DONE' })],
  tomorrowPlan: [P('Sangal ara'), P('bitti', true), P('vazgeç', false, true)],
});
eq('hafta 7 gün, bugünden', [wk.days.length, wk.days[0].date, wk.days[6].date], [7, '2026-11-28', '2026-12-04']);
eq('hafta günlere dağılım', wk.days.map((d) => d.items.map((i) => i.kind).join(',')),
  ['', 'STREAM,PLAN', 'TASK', 'CONTENT', 'SHOOT', '', '']);
eq('hafta: kim', wk.days[1].items[0].meta, 'Engin');
eq('hafta özeti', [wk.summary.streams, wk.summary.content, wk.summary.tasks, wk.summary.noStreamDays.length, wk.summary.emptyDays.length, wk.summary.tomorrowPlanned],
  [1, 1, 1, 5, 2, true]);

if (failures.length) {
  console.error(`✗ ${failures.length} hata (${passed} geçti)`);
  failures.forEach((f) => console.error('  - ' + f));
  process.exit(1);
}
console.log(`✓ daily-ops: ${passed} kontrol geçti`);
