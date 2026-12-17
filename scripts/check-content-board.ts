/**
 * İçerik panosunun kuralları — deterministik doğrulama.
 *
 *   pnpm check:content-board
 *
 * Veritabanına dokunmaz. Sınananlar: hangi kart nereye taşınabilir, metin
 * havuzu sayımı, ücretin kime açılacağı, düzeltmede ücret kaydına ne olacağı
 * ve yayın penceresinin bağlantıdan doğru kayıt çıkarması.
 */

import {
  billingChange, billingPlan, calendarWeeks, unscheduledLong, canPlanShoot, checkMove, compareCards, contentNo, countWords, editDue, formatLabel, initialStage, kindLabel, matchesFilters, notices,
  moveTargets, myTurn, resolvePublishedDate, shouldProgress, speechDuration, suggestedVoiceStatus, textPool, voiceDue,
  EMPTY_FILTERS, KIND_OPTIONS, type ContentStage, type FilterableCard, type StageCard,
} from '../src/lib/content-board';
import { daysWaiting, isOverdue, staleLevel, voiceRequestNotification, type PublicationInput } from '../src/app/(dashboard)/icerik-plani/content-queue.constants';
import { initialRows, rowsToPublications } from '../src/app/(dashboard)/icerik-plani/publish-form';
import { contentFieldsSchema, createContentSchema, publicationsSchema } from '../src/lib/validations/content';

let passed = 0;
const failures: string[] = [];

function check(name: string, condition: boolean, detail?: unknown) {
  if (condition) { passed += 1; return; }
  failures.push(detail === undefined ? name : `${name} — beklenmeyen: ${JSON.stringify(detail)}`);
}
function eq(name: string, actual: unknown, expected: unknown) {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  check(name, ok, ok ? undefined : { actual, expected });
}

// ── Taşıma kuralları ────────────────────────────────────────────────────────

const card = (over: Partial<StageCard> = {}): StageCard => ({
  stage: 'FIKIR', shoot_type: null, shoot_date: null, voice_status: 'GEREKLI_DEGIL', category: 'HABER', has_body: true, ...over,
});

eq('metinsiz kart "Metin hazır"a giremez', checkMove(card({ has_body: false }), 'METIN_HAZIR').kind, 'BLOCKED');
eq('"Metin hazır" tarih istemez', checkMove(card(), 'METIN_HAZIR'), { kind: 'OK' });
eq('çekim tarihsizse sorulur', checkMove(card({ shoot_type: 'STUDYO' }), 'CEKIM_PLANLANDI'), { kind: 'ASK', what: 'SHOOT_DATE' });
eq('çekim tarihi varsa doğrudan geçer', checkMove(card({ shoot_date: '2026-12-20' }), 'CEKIM_PLANLANDI'), { kind: 'OK' });
eq('stok içerik çekime giremez', checkMove(card({ shoot_type: 'STOK' }), 'CEKIM_PLANLANDI').kind, 'BLOCKED');
eq('stok içerik metinden kurguya atlar', checkMove(card({ stage: 'METIN_HAZIR', shoot_type: 'STOK' }), 'KURGUDA'), { kind: 'OK' });
check('stok içerikte menüde çekim yok', !moveTargets(card({ shoot_type: 'STOK' })).includes('CEKIM_PLANLANDI'));
eq('geri taşımak serbest', checkMove(card({ stage: 'KURGUDA' }), 'METIN_HAZIRLANIYOR'), { kind: 'OK' });
eq('yayınlamak bilgi ister', checkMove(card({ stage: 'YAYINA_HAZIR' }), 'YAYINLANDI'), { kind: 'ASK', what: 'PUBLISH' });
eq('ses beklerken yayınlanamaz', checkMove(card({ voice_status: 'BEKLENIYOR' }), 'YAYINLANDI').kind, 'BLOCKED');
eq('yayınlanan kart geri alınamaz', checkMove(card({ stage: 'YAYINLANDI' }), 'KURGUDA').kind, 'BLOCKED');
eq('yayınlanan kartın menüsü boş', moveTargets(card({ stage: 'YAYINLANDI' })), []);

check('hazır stüdyo metnine toplu çekim planlanır', canPlanShoot({ stage: 'METIN_HAZIR', shoot_type: 'STUDYO' }) && canPlanShoot({ stage: 'METIN_HAZIR', shoot_type: null }));
check('stok metne ve başka aşamadakine planlanmaz', !canPlanShoot({ stage: 'METIN_HAZIR', shoot_type: 'STOK' }) && !canPlanShoot({ stage: 'KURGUDA', shoot_type: 'STUDYO' }));

// ── İçerik türü ─────────────────────────────────────────────────────────────

const untyped = (over: Partial<StageCard> = {}) => card({ category: null, ...over });
eq('"Metin hazır"a geçerken tür sorulur', checkMove(untyped(), 'METIN_HAZIR'), { kind: 'ASK', what: 'KIND' });
eq('"Metin hazır" atlanınca da sorulur', [checkMove(untyped({ shoot_type: 'STOK' }), 'KURGUDA'), checkMove(untyped(), 'YAYINLANDI')], [{ kind: 'ASK', what: 'KIND' }, { kind: 'ASK', what: 'KIND' }]);
eq('eski serbest metin tür sayılmaz', checkMove(untyped({ category: 'Gündem Özel' }), 'METIN_HAZIR'), { kind: 'ASK', what: 'KIND' });
eq('yeni kart: metin ve tür varsa doğrudan havuza', [initialStage('', 'HABER'), initialStage('  ', null), initialStage('metin', null), initialStage('metin', 'HABER')], ['FIKIR', 'FIKIR', 'METIN_HAZIRLANIYOR', 'METIN_HAZIR']);
eq('metin yazmaya başlamak tür istemez', checkMove(untyped(), 'METIN_HAZIRLANIYOR'), { kind: 'OK' });
eq('çizgiyi geçmiş eski kart takılmaz', checkMove(untyped({ stage: 'KURGUDA' }), 'YAYINA_HAZIR'), { kind: 'OK' });
eq('metin boşsa önce o söylenir', checkMove(untyped({ has_body: false }), 'METIN_HAZIR').kind, 'BLOCKED');
eq('türler istenen sırada ve adla', KIND_OPTIONS.map((k) => k.label), ['Hikâye', 'Haber', 'Analiz', 'Belgesel', 'Bilgi', 'Yorum / Tartışma', 'Eğlence', 'Diğer']);
check('her kod veritabanı kuralına uyar ve tekildir', KIND_OPTIONS.every((k) => /^[A-Z][A-Z_]*$/.test(k.value)) && new Set(KIND_OPTIONS.map((k) => k.value)).size === KIND_OPTIONS.length);
eq('tür adı; tanınmayan eski değer aynen', [kindLabel('YORUM_TARTISMA'), kindLabel('Gündem Özel'), kindLabel(null)], ['Yorum / Tartışma', 'Gündem Özel', null]);
check('serbest metin tür sunucuda reddedilir', !createContentSchema.safeParse({ title: 'a', category: 'Gündem Özel' }).success);
check('tür, güncellik, çekim ve format bağımsızdır', createContentSchema.safeParse({ title: 'a', category: 'HIKAYE', timeliness: 'GUNDEM', shoot_type: 'HIBRIT', content_type: 'Short / Reels' }).success);

// ── Seslendirme ─────────────────────────────────────────────────────────────

const waitingVoice = { voice_status: 'BEKLENIYOR', voiced_by: null } as const;
eq('stüdyoda ses gerekmez', suggestedVoiceStatus('STUDYO', waitingVoice), 'GEREKLI_DEGIL');
eq('hibritte ses gerekmez', suggestedVoiceStatus('HIBRIT', waitingVoice), 'GEREKLI_DEGIL');
eq('stokta ses beklenir', suggestedVoiceStatus('STOK', { voice_status: 'GEREKLI_DEGIL', voiced_by: null }), 'BEKLENIYOR');
eq('seslendiren seçiliyse karara dokunulmaz', suggestedVoiceStatus('STUDYO', { voice_status: 'BEKLENIYOR', voiced_by: 'm' }), 'BEKLENIYOR');
eq('tamamlanan ses geri alınmaz', suggestedVoiceStatus('STUDYO', { voice_status: 'TAMAMLANDI', voiced_by: null }), 'TAMAMLANDI');

const voice = { ...card({ stage: 'METIN_HAZIR', voice_status: 'BEKLENIYOR' }), voiced_by: 'm' };
check('metin hazır + kişi belli → top seslendirende', voiceDue(voice));
check('metin yazılırken seslendiren uyandırılmaz', !voiceDue({ ...voice, stage: 'METIN_HAZIRLANIYOR' }));
check('metin boşsa seslendiren uyandırılmaz', !voiceDue({ ...voice, has_body: false }));
check('kurgu, ses gelince kurgucuda', editDue(card({ stage: 'KURGUDA', voice_status: 'TAMAMLANDI' })));
check('ses beklerken kurgu başlamaz', !editDue(card({ stage: 'KURGUDA', voice_status: 'BEKLENIYOR' })));

// ── Bildirimler ─────────────────────────────────────────────────────────────

type N = Parameters<typeof notices>[1];
const n = (over: Partial<N> = {}): N => ({ ...card(), voiced_by: 'ses', edited_by: 'kurgu', owner_id: 'sahip', created_by: 'ekleyen', ...over });
const who = (before: N | null, after: N) => notices(before, after).map((x) => `${x.kind}>${'userId' in x.to ? x.to.userId : x.to.role}`);
const text = n({ stage: 'METIN_HAZIR', voice_status: 'BEKLENIYOR' });
eq('metin hazır olunca seslendirene', who({ ...text, stage: 'METIN_HAZIRLANIYOR' }, text), ['VOICE>ses']);
eq('seslendiren değişince yenisine', who(text, { ...text, voiced_by: 'yeni' }), ['VOICE>yeni']);
eq('aynı kişiye ikinci kez gitmez', who(text, { ...text }), []);
eq('ses "Metin hazır"da teslim edilince sorumluya', who(text, { ...text, voice_status: 'TAMAMLANDI' }), ['VOICE_DONE>sahip']);
eq('sorumlu yoksa kartı ekleyene', who({ ...text, owner_id: null }, { ...text, owner_id: null, voice_status: 'TAMAMLANDI' }), ['VOICE_DONE>ekleyen']);
const editing = n({ stage: 'KURGUDA', voice_status: 'BEKLENIYOR' });
eq('ses kurguda teslim edilince kurgucuya', who(editing, { ...editing, voice_status: 'TAMAMLANDI' }), ['EDIT>kurgu']);
eq('ses beklerken kurguya geçince kurgucu uyandırılmaz', who(text, { ...text, stage: 'KURGUDA' }), []);
eq('kurgucu seçilmemişse bütün editörlere', who(n({ stage: 'CEKIM_PLANLANDI' }), n({ stage: 'KURGUDA', edited_by: null })), ['EDIT>EDITOR']);
eq('yayına hazır olunca admine', who(n({ stage: 'KURGUDA' }), n({ stage: 'YAYINA_HAZIR' })), ['READY>ADMIN']);
eq('yayınlanmış kartı düzeltmek kimseyi rahatsız etmez', who(n({ stage: 'YAYINLANDI', voice_status: 'TAMAMLANDI' }), n({ stage: 'YAYINLANDI', voice_status: 'TAMAMLANDI', voiced_by: 'b' })), []);

// ── Ücret: kartı taşıyana değil işi yapana ──────────────────────────────────

eq('ses ve kurgu için iki taslak', billingPlan({ voice_status: 'TAMAMLANDI', voiced_by: 'm', edited_by: 'e' }),
  [{ work_type: 'VOICE', user_id: 'm' }, { work_type: 'EDIT', user_id: 'e' }]);
eq('ses gerekmiyorsa seslendirme ücreti yok', billingPlan({ voice_status: 'GEREKLI_DEGIL', voiced_by: 'm', edited_by: 'e' }), [{ work_type: 'EDIT', user_id: 'e' }]);
eq('kimse seçilmediyse taslak yok', billingPlan({ voice_status: 'TAMAMLANDI', voiced_by: null, edited_by: null }), []);

const plan = (user_id: string) => [{ work_type: 'EDIT' as const, user_id }];
const job = (status: string, user_id = 'a') => [{ id: 'w1', user_id, work_type: 'EDIT', status }];
eq('kişi değişmediyse ücret kaydına dokunulmaz', billingChange('EDIT', plan('a'), plan('a'), job('DRAFT')), { kind: 'NONE' });
eq('taslakken kişi düzeltilir, yenisi açılmaz', billingChange('EDIT', plan('a'), plan('b'), job('DRAFT')), { kind: 'REASSIGN', jobId: 'w1', userId: 'b' });
eq('ödenmiş kaydın kişisi değişmez', billingChange('EDIT', plan('a'), plan('b'), job('PAID')).kind, 'BLOCKED');
eq('onaylanmış kaydın kişisi değişmez', billingChange('EDIT', plan('a'), plan('b'), job('APPROVED')).kind, 'BLOCKED');
eq('unutulan kişi sonradan eklenince taslak açılır', billingChange('EDIT', [], plan('b'), []), { kind: 'OPEN', job: { work_type: 'EDIT', user_id: 'b' } });
eq('taslak varken kişi boşaltılamaz', billingChange('EDIT', plan('a'), [], job('DRAFT')).kind, 'BLOCKED');
eq('admin taslağı sildiyse yeniden açılmaz', billingChange('EDIT', plan('a'), plan('a'), []), { kind: 'NONE' });

// ── Metin havuzu, filtre, sıra ──────────────────────────────────────────────

eq('havuz yalnız "Metin hazır"ı sayar', textPool([
  { stage: 'METIN_HAZIR', shoot_type: 'STOK' }, { stage: 'METIN_HAZIR', shoot_type: 'STUDYO' }, { stage: 'METIN_HAZIR', shoot_type: 'STUDYO' },
  { stage: 'METIN_HAZIR', shoot_type: null }, { stage: 'KURGUDA', shoot_type: 'HIBRIT' },
]), { total: 4, STOK: 1, STUDYO: 2, HIBRIT: 0, unset: 1 });

const row = (over: Partial<FilterableCard>): FilterableCard => ({
  content_no: 12, title: 'İlk Major Hikâyesi', stage: 'METIN_HAZIR', shoot_type: 'STUDYO', content_type: 'Video', timeliness: 'ZAMANSIZ',
  priority: 'NORMAL', category: 'BELGESEL', shoot_date: null, planned_date: null, created_at: '2026-12-01', ...over,
});
const f = (over: Partial<typeof EMPTY_FILTERS>) => ({ ...EMPTY_FILTERS, ...over });
check('stüdyo + hazır metin birlikte süzülür', matchesFilters(row({}), f({ asama: 'METIN_HAZIR', cekim: 'STUDYO' })));
check('başka çekim türü elenir', !matchesFilters(row({ shoot_type: 'STOK' }), f({ asama: 'METIN_HAZIR', cekim: 'STUDYO' })));
check('çekim türü seçilmemiş olanlar bulunur', matchesFilters(row({ shoot_type: null }), f({ cekim: 'YOK' })));
check('Türkçe küçük harfle aranır', matchesFilters(row({}), f({ ara: 'ilk major' })));
check('içerik numarasıyla aranır', matchesFilters(row({}), f({ ara: '#0012' })));
check('içerik türü diğer filtrelerle birlikte çalışır',
  matchesFilters(row({}), f({ tur: 'BELGESEL', cekim: 'STUDYO', guncellik: 'ZAMANSIZ', format: 'Video', oncelik: 'NORMAL' })) && !matchesFilters(row({}), f({ tur: 'HABER', cekim: 'STUDYO' })));
check('türü seçilmemişler bulunur', matchesFilters(row({ category: null }), f({ tur: 'YOK' })) && !matchesFilters(row({}), f({ tur: 'YOK' })));
eq('sıra: öncelik, sonra tarih', [
  row({ title: 'tarihsiz' }), row({ title: 'düşük', priority: 'DUSUK', planned_date: '2026-12-01' }),
  row({ title: 'yakın', planned_date: '2026-12-20' }), row({ title: 'acil', priority: 'ACIL' }),
].sort(compareCards).map((c) => c.title), ['acil', 'yakın', 'tarihsiz', 'düşük']);

eq('numara biçimi', [contentNo(7), contentNo(1234)], ['#0007', '#1234']);
eq('format adı; eski format aynen', [formatLabel('Short / Reels'), formatLabel('Gönderi / Post'), formatLabel(null)], ['Reels', 'Gönderi / Post', null]);
eq('kelime sayısı', [countWords('  bir  iki\nüç '), countWords(''), countWords(null)], [3, 0, 0]);
eq('seslendirme süresi', [speechDuration(85), speechDuration(170), speechDuration(255)], ['30 sn', '1 dk', '1 dk 30 sn']);
check('ileri tarihli çekim takılmış sayılmaz', !shouldProgress({ stage: 'CEKIM_PLANLANDI', shoot_date: '2026-12-20' }, '2026-12-16'));

// ── Yayın kaydı ─────────────────────────────────────────────────────────────

const now = new Date('2026-12-16T12:00:00Z');
const fresh = initialRows({ existing: [], contentType: 'Short / Reels', now });
eq('Reels → Instagram işaretli gelir', fresh.filter((r) => r.checked).map((r) => r.platform), ['INSTAGRAM']);
const fill = (platform: string, url: string) => fresh.map((r) => ({ ...r, checked: r.platform === platform, url: r.platform === platform ? url : '' }));
const first = (platform: string, url: string) => { const r = rowsToPublications(fill(platform, url), []); return r.error ?? r.publications?.[0].external_id; };
eq('YouTube kimliği', [first('YOUTUBE', 'https://youtu.be/dQw4w9WgXcQ'), first('YOUTUBE', 'https://www.youtube.com/shorts/dQw4w9WgXcQ')], ['dQw4w9WgXcQ', 'dQw4w9WgXcQ']);
eq('Instagram kısa kodu', first('INSTAGRAM', 'https://www.instagram.com/reel/C9xYzAbCdEf/'), 'C9xYzAbCdEf');
check('yanlış bağlantı platformu söyler', String(first('INSTAGRAM', 'https://youtu.be/dQw4w9WgXcQ')).startsWith('Instagram'));
eq('platform seçilmeden yayınlanamaz', rowsToPublications(fresh.map((r) => ({ ...r, checked: false })), []).error, 'En az bir platform seç.');
const old: PublicationInput[] = [{
  platform: 'TIKTOK', url: null, external_id: null, views: 6352, likes: 164, comments: 12, impressions: null, shares: 4, saves: 18,
  followers_gained: 6, published_at: '2026-08-01T18:00:00.000Z', title: null,
}];
const roundTrip = rowsToPublications(initialRows({ existing: old, contentType: 'Video', now }), old);
eq('düzeltme penceresi elle girilen sayıları korur', roundTrip.publications?.[0], {
  platform: 'TIKTOK', url: null, external_id: null, published_at: '2026-08-01T18:00:00.000Z', title: null, views: 6352, likes: 164, comments: 12,
  impressions: null, shares: 4, saves: 18, followers_gained: 6,
});
check('kayıt sunucu doğrulamasından geçer', publicationsSchema.safeParse(roundTrip.publications).success);
eq('yayın günü: en erken platform', resolvePublishedDate(['2026-12-10', '2026-12-08'], null, '2026-12-16'), '2026-12-08');
eq('tarih girilmediyse bugün', resolvePublishedDate([null], null, '2026-12-16'), '2026-12-16');
eq('eksik tarihli eski kayıt ileri atılmaz', resolvePublishedDate([null, '2026-08-10'], '2026-08-01', '2026-12-16'), '2026-08-01');

// ── Girdi doğrulama ─────────────────────────────────────────────────────────

check('yalnız başlıkla fikir eklenir', createContentSchema.safeParse({ title: 'Fikir' }).success);
check('başlıksız eklenmez', !createContentSchema.safeParse({ title: '  ' }).success);
check('tanınmayan alan reddedilir', !createContentSchema.safeParse({ title: 'a', status: 'YAYINLANDI' }).success);
check('javascript: bağlantısı reddedilir', !contentFieldsSchema.shape.voice_url.safeParse('javascript:alert(1)').success);

// ── Bekleme ve gecikme ──────────────────────────────────────────────────────

const NOW = new Date('2026-10-19T12:00:00Z');

eq('aynı gün hareket = 0 gün', daysWaiting('2026-10-19T09:00:00Z', NOW), 0);
eq('dün hareket = 1 gün',      daysWaiting('2026-10-18T09:00:00Z', NOW), 1);
eq('on gün önce = 10 gün',     daysWaiting('2026-10-09T09:00:00Z', NOW), 10);
eq('tarih yoksa null',         daysWaiting(null, NOW), null);
eq('geçersiz tarih null',      daysWaiting('bozuk', NOW), null);
// Saat farkından negatif gün çıkmasın.
eq('gelecek tarih 0 gün',      daysWaiting('2026-10-20T09:00:00Z', NOW), 0);

eq('6 gün normal',      staleLevel(6), 'OK');
eq('7 gün dikkat',      staleLevel(7), 'WARN');
eq('13 gün dikkat',     staleLevel(13), 'WARN');
eq('14 gün geç kaldı',  staleLevel(14), 'LATE');
eq('ölçülemeyen normal', staleLevel(null), 'OK');

eq('planlanan gün geçti, yayınlanmadı → gecikme',
  isOverdue('2026-10-18', 'KURGUDA', '2026-10-19'), true);
eq('bugün planlı → gecikme değil',
  isOverdue('2026-10-19', 'KURGUDA', '2026-10-19'), false);
eq('yayınlanan içerik gecikmez',
  isOverdue('2026-09-01', 'YAYINLANDI', '2026-10-19'), false);
eq('tarihi olmayan kart gecikmez',
  isOverdue(null, 'KURGUDA', '2026-10-19'), false);

// ── Bildirim metni ───────────────────────────────────────────────────────

const notice = voiceRequestNotification('Soulfly');
check('bildirim başlığı seslendirmeyi söyler', notice.title.includes('Seslendirme'), notice.title);
check('bildirim gövdesi içerik adını taşır', notice.body.includes('Soulfly'), notice.body);
check('bildirim ne yapılacağını söyler', notice.body.includes('link'), notice.body);

// ── Sıra sende ──────────────────────────────────────────────────────────────

const turn = (over: Partial<StageCard & { voiced_by: string | null; edited_by: string | null; id: string }>) =>
  ({ id: 'x', voiced_by: null, edited_by: null, ...card(over), ...over });
const turnCards = [
  turn({ id: 'ses', stage: 'METIN_HAZIR', voice_status: 'BEKLENIYOR', voiced_by: 'mete' }),
  turn({ id: 'metinsiz', stage: 'METIN_HAZIR', voice_status: 'BEKLENIYOR', voiced_by: 'mete', has_body: false }),
  turn({ id: 'baskasi', stage: 'METIN_HAZIR', voice_status: 'BEKLENIYOR', voiced_by: 'ali' }),
  turn({ id: 'kurgu', stage: 'KURGUDA', voice_status: 'TAMAMLANDI' }),
  turn({ id: 'kurgu-sesbekler', stage: 'KURGUDA', voice_status: 'BEKLENIYOR', voiced_by: 'mete' }),
];
eq('seslendiren yalnız kendi metni hazır kartını görür', myTurn(turnCards, 'mete', 'VOICE').map((t) => [t.card.id, t.kind]), [['ses', 'VOICE'], ['kurgu-sesbekler', 'VOICE']]);
eq('atanmamış kurgu kurgucu rolüne düşer, ses bekleyen düşmez', myTurn(turnCards, 'huzeyfe', 'EDITOR').map((t) => t.card.id), ['kurgu']);
eq('yönetici atanmamış kurguyu görmez', myTurn(turnCards, 'hamit', 'ADMIN').length, 0);

// ── Takvim ──────────────────────────────────────────────────────────────────

type Cal = { id: string; stage: ContentStage; content_type: string | null; planned_date: string | null; shoot_date: string | null };
const cal = (id: string, over: Partial<Cal> = {}): Cal => ({ id, stage: 'METIN_HAZIR', content_type: 'Video', planned_date: null, shoot_date: null, ...over });
const calCards = [
  cal('uzun', { planned_date: '2026-12-19' }),
  cal('reels', { content_type: 'Short / Reels', planned_date: '2026-12-22' }),
  cal('cekim', { stage: 'CEKIM_PLANLANDI', shoot_date: '2026-12-18', planned_date: '2026-12-30' }),
  cal('tarihsiz'),
  cal('eski', { stage: 'YAYINLANDI', planned_date: '2026-12-01' }),
];
const weeks = calendarWeeks(calCards, '2026-12-17');
eq('takvim bu haftanın pazartesisinden başlar', [weeks[0].start, weeks[0].end], ['2026-12-14', '2026-12-20']);
eq('altı hafta', weeks.length, 6);
eq('hafta içi sıra tarihe göre, çekim ayrı satır', weeks[0].entries.map((e) => [e.card.id, e.kind]), [['cekim', 'CEKIM'], ['uzun', 'YAYIN']]);
check('uzun video olan hafta işaretli', weeks[0].hasLong);
check('yalnız Reels olan hafta uzun videosuz', !weeks[1].hasLong);
check('çekimdeki kartın yayını kendi haftasında', weeks[2].entries.some((e) => e.card.id === 'cekim' && e.kind === 'YAYIN'));
check('geçmiş hafta takvimde yok', !weeks.some((w) => w.entries.some((e) => e.card.id === 'eski')));
eq('tarihsiz uzun video ayrıca listelenir', unscheduledLong(calCards).map((c) => c.id), ['tarihsiz']);

// ── Sonuç ───────────────────────────────────────────────────────────────────

console.log(`\n${passed} kontrol geçti.`);
if (failures.length > 0) {
  console.error(`\n${failures.length} kontrol BAŞARISIZ:`);
  for (const f of failures) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log('Tümü başarılı ✓');
