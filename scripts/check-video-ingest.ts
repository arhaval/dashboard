/**
 * Video önerisi sözleşmesi ve tekrar kontrolü.
 *
 *   pnpm check:video-ingest
 */

import {
  bodyOf,
  dedupeKey,
  duplicateOf,
  ideaWarnings,
  rowFields,
  videoIdeaSchema,
  type ExistingIdea,
  type VideoFormat,
} from '../src/lib/ingest/video-ideas';
import { durationBands, bandOf, coveredTopics, openingStats, subscriberDrivers, thinTopics, type TimedItem } from '../src/lib/video-lessons';
import { OPENING_GOOD } from '../src/lib/content-forecast';

let passed = 0;
const failures: string[] = [];
function eq(name: string, got: unknown, want: unknown) {
  if (JSON.stringify(got) === JSON.stringify(want)) { passed += 1; return; }
  failures.push(`${name}\n      beklenen: ${JSON.stringify(want)}\n      gelen:    ${JSON.stringify(got)}`);
}

const HLTV = 'https://www.hltv.org/news/23082/fnatic-beat-space-soldiers';
const VOD = 'https://www.youtube.com/watch?v=IBHTbRN7Klk';

const gecerli = {
  title: 'Space Soldiers, WESG finalinde Mirage\'da 14-7 öndeyken kupayı kaçırdı',
  format: 'REELS' as const,
  category: 'HIKAYE' as const,
  summary: 'WESG 2017 dünya finalinde Space Soldiers fnatic\'e 2-1 yenildi.',
  hook: 'Skor 14-7\'ydi ve Space Soldiers kupaya çok yakındı.',
  story_flow: 'Olay: WESG 2017 finali. Gelişme: Mirage 14-7. Sonuç: fnatic dokuz raunt aldı.',
  source_urls: [HLTV],
  footage_urls: [VOD],
  footage_timecodes: [{ url: VOD, at: '44:30', note: '14-7 tabelası' }],
  verification: 'DOGRULANDI' as const,
  est_seconds_min: 45,
  est_seconds_max: 75,
  difficulty: 'ORTA' as const,
  timeliness: 'ZAMANSIZ' as const,
  players: ['XANTARES', 'MAJ3R'],
  teams: ['Space Soldiers', 'fnatic'],
  why_watch: 'Türk CS tarihinden tek bir skor dönüşü.',
};

function main() {
  // ── Sözleşme ──────────────────────────────────────────────────────────────
  eq('tam öneri kabul edilir', videoIdeaSchema.safeParse(gecerli).success, true);
  eq('başlıksız öneri reddedilir', videoIdeaSchema.safeParse({ ...gecerli, title: '' }).success, false);
  eq('kaynaksız öneri reddedilir', videoIdeaSchema.safeParse({ ...gecerli, source_urls: [] }).success, false);
  eq('kaynak URL olmalı', videoIdeaSchema.safeParse({ ...gecerli, source_urls: ['hltv'] }).success, false);
  eq('bilinmeyen format reddedilir', videoIdeaSchema.safeParse({ ...gecerli, format: 'TIKTOK' }).success, false);
  eq('bozuk zaman kodu reddedilir',
    videoIdeaSchema.safeParse({ ...gecerli, footage_timecodes: [{ at: '44.30' }] }).success, false);
  eq('saatli zaman kodu kabul edilir',
    videoIdeaSchema.safeParse({ ...gecerli, footage_timecodes: [{ at: '1:02:15' }] }).success, true);
  eq('ters süre aralığı reddedilir',
    videoIdeaSchema.safeParse({ ...gecerli, est_seconds_min: 90, est_seconds_max: 45 }).success, false);
  eq('en az alanla gelen öneri kabul edilir',
    videoIdeaSchema.safeParse({ title: 'Kısa', format: 'SHORTS', source_urls: [HLTV] }).success, true);

  // ── Uyarılar ──────────────────────────────────────────────────────────────
  const az = videoIdeaSchema.parse({ title: 'Kısa', format: 'SHORTS', source_urls: [HLTV] });
  const uyari = ideaWarnings(az);
  eq('eksik öneri yine kaydedilir ama uyarır', uyari.length > 0, true);
  eq('açılış eksikliği uyarıda', uyari.some((u) => u.startsWith('hook yok')), true);
  eq('görüntü eksikliği uyarıda', uyari.some((u) => u.startsWith('footage_urls yok')), true);
  eq('tam öneride uyarı yok', ideaWarnings(videoIdeaSchema.parse(gecerli)), []);
  eq('doğrulanmamış kaynak uyarı verir',
    ideaWarnings(videoIdeaSchema.parse({ ...gecerli, verification: 'DOGRULANMADI' }))
      .some((u) => u.includes('DOĞRULANMADI')), true);

  // ── Tekillik anahtarı ─────────────────────────────────────────────────────
  eq('anahtar format taşır', dedupeKey('Aynı konu', 'REELS') !== dedupeKey('Aynı konu', 'SHORTS'), true);
  eq('noktalama ve büyük harf anahtarı değiştirmez',
    dedupeKey('Space Soldiers, 14-7!', 'REELS'), dedupeKey('space soldiers 14 7', 'REELS'));
  eq('başlıktaki format etiketi anahtara girmez',
    dedupeKey('[REELS] Space Soldiers 14-7', 'REELS'), dedupeKey('Space Soldiers 14-7', 'REELS'));
  eq('Türkçe büyük İ doğru küçülür', dedupeKey('İSTANBUL', 'REELS'), dedupeKey('istanbul', 'REELS'));

  // ── Satır alanları ────────────────────────────────────────────────────────
  const satir = rowFields(az);
  eq('gönderilmeyen alan YAZILMAZ', 'hook' in satir, false);
  eq('anahtar satıra yazılır', satir.payload_key, dedupeKey('Kısa', 'SHORTS'));
  eq('gönderilen alan yazılır', rowFields(videoIdeaSchema.parse(gecerli)).hook, gecerli.hook);

  // ── Tekrar kontrolü ───────────────────────────────────────────────────────
  const mevcut: ExistingIdea[] = [{
    id: 'eski-1',
    title: gecerli.title,
    format: 'REELS',
    body: bodyOf(gecerli),
    sourceUrls: [HLTV],
  }];
  const yeni = (over: Partial<Omit<typeof gecerli, 'format'>> & { format?: VideoFormat } = {}) => {
    const v = { ...gecerli, ...over };
    return { title: v.title, format: v.format, body: bodyOf(v), sourceUrls: v.source_urls };
  };

  eq('aynı kaynak + aynı açı kopya sayılır', duplicateOf(yeni(), mevcut)?.reason, 'ayni_kaynak_ayni_aci');
  eq('BAŞKA format kopya sayılmaz', duplicateOf(yeni({ format: 'YOUTUBE_LONG' }), mevcut), null);
  eq('aynı kaynak FARKLI açı engellenmez', duplicateOf(yeni({
    title: 'XANTARES\'in WESG kadrosundaki rolü neydi',
    summary: 'Oyuncunun o turnuvadaki bireysel istatistikleri ve pozisyonu.',
    hook: 'O kadroda XANTARES giriş açan oyuncu değildi.',
    story_flow: 'Rating, harita başına açılış düellosu ve pozisyon dağılımı.',
  }), mevcut), null);
  eq('başka olay kopya sayılmaz', duplicateOf(yeni({
    title: 'Eternal Fire IEM Katowice\'te ilk kez play-in geçti',
    summary: 'Takım Katowice elemelerinde turladı.',
    hook: 'Eternal Fire bu sabah tarihe geçti.',
    story_flow: 'Olay: Katowice play-in. Sonuç: tur atladı.',
    source_urls: ['https://www.hltv.org/news/99999/eternal-fire'],
  }), mevcut), null);
  eq('kaynak başka olsa da aynı olay yakalanır', duplicateOf(yeni({
    source_urls: ['https://www.dexerto.com/cs2/space-soldiers-wesg'],
  }), mevcut)?.reason, 'ayni_olay');
  eq('boş geçmişte kopya yok', duplicateOf(yeni(), []), null);

  // ── Süre bandları ─────────────────────────────────────────────────────────
  eq('band sınırı üstten kapalı', [bandOf(30), bandOf(31), bandOf(600), bandOf(601)],
    ['u30', 's30_60', 'd3_10', 'd10']);
  const timed = (n: number, sec: number | null, ratio: number): TimedItem => ({
    id: `i${n}`, title: `v${n}`, text: '', views: 100, kind: 'ig_reels', genre: null,
    publishedAt: '2026-10-01T00:00:00Z', url: null, durationSeconds: sec, ratio,
  });
  const bands = durationBands([
    ...[1, 2, 3, 4, 5].map((n) => timed(n, 45, n)),
    ...[6, 7].map((n) => timed(n, 120, 9)),
    timed(8, null, 50),
  ]);
  eq('yeterli örneklemli band katı verir', bands.find((b) => b.key === 's30_60')?.ratio, 3);
  eq('az örneklemli band katsız döner', bands.find((b) => b.key === 's90_180')?.ratio, null);
  eq('az örneklemli band gizlenmez, yetersiz işaretlenir', bands.find((b) => b.key === 's90_180')?.enough, false);
  eq('süresi bilinmeyen hiçbir banda girmez', bands.reduce((s, b) => s + b.count, 0), 7);

  // ── Konu doluluğu ─────────────────────────────────────────────────────────
  const item = (text: string, gun: number): TimedItem => ({
    id: text, title: text, text, views: 1, kind: 'ig_reels', genre: null,
    publishedAt: new Date(Date.parse('2026-12-30T00:00:00Z') - gun * 86_400_000).toISOString(),
    url: null, durationSeconds: 30, ratio: 1,
  });
  const simdi = Date.parse('2026-12-30T00:00:00Z');
  const kapsam = coveredTopics([item('XANTARES transfer oldu', 5), item('woxic kadroya katıldı', 50)], 30, simdi);
  eq('son 30 günde işlenen konu sayılır', kapsam.find((t) => t.topic.toLowerCase().includes('xantares'))?.count, 1);
  eq('30 günden eski içerik sayılmaz', kapsam.some((t) => t.topic.toLowerCase().includes('woxic')), false);
  eq('veri olmayan konu eksik araştırmada', thinTopics([]).length > 0, true);

  // ── Açılış ────────────────────────────────────────────────────────────────
  const acilis = [
    ...[1, 2, 3, 4, 5].map(() => ({ ratio: 3, opening: Array(14).fill('kelime').join(' ') })),
    ...[1, 2].map(() => ({ ratio: 0.5, opening: 'çok kısa' })),
  ];
  const gruplar = openingStats(acilis, OPENING_GOOD);
  eq('dengeli açılış grubu kat verir', gruplar.find((g) => g.label.startsWith('Dengeli'))?.ratio, 3);
  eq('az örneklemli açılış grubu katsız', gruplar.find((g) => g.label.startsWith('Kısa'))?.ratio, null);
  eq('açılışsız içerik hesaba girmez', openingStats([{ ratio: 5, opening: null }], OPENING_GOOD), []);

  // ── Abone getirenler ──────────────────────────────────────────────────────
  eq('abone verisi olmayan içerik listelenmez',
    subscriberDrivers([{ title: 'a', url: null, gained: null, views: 10 }], 5), []);
  eq('sıfır abone listelenmez',
    subscriberDrivers([{ title: 'a', url: null, gained: 0, views: 10 }], 5), []);
  eq('en çok abone getiren başta',
    subscriberDrivers([
      { title: 'az', url: null, gained: 2, views: 10 },
      { title: 'çok', url: null, gained: 9, views: 10 },
    ], 5).map((d) => d.title), ['çok', 'az']);

  if (failures.length) { console.error(`✗ video-ingest: ${failures.length} hata\n  - ${failures.join('\n  - ')}`); process.exit(1); }
  console.log(`✓ video-ingest: ${passed} kontrol geçti`);
}

main();
