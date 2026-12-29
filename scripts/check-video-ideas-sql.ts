/**
 * 20261230_video_ideas.sql'in gerçek Postgres'te doğrulaması.
 *
 *   pnpm check:video-ideas-sql
 *
 * Veritabanı bellekte (PGlite) kurulur; canlıya DOKUNMAZ.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';

let passed = 0;
const failures: string[] = [];
function eq(name: string, got: unknown, want: unknown) {
  if (JSON.stringify(got) === JSON.stringify(want)) { passed += 1; return; }
  failures.push(`${name}\n      beklenen: ${JSON.stringify(want)}\n      gelen:    ${JSON.stringify(got)}`);
}

const ADMIN = '00000000-0000-0000-0000-00000000000a';
const USER = '00000000-0000-0000-0000-00000000000b';

async function main() {
  const db = new PGlite();
  await db.exec(`
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT NULLIF(current_setting('test.uid', true), '')::uuid $$;
    CREATE ROLE anon; CREATE ROLE authenticated;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE TABLE users (id uuid PRIMARY KEY, full_name text, role text);
    INSERT INTO users VALUES ('${ADMIN}','Yönetici','ADMIN'), ('${USER}','Kurgucu','EDITOR');
  `);

  // İki kez: migration yeniden çalıştırılabilir olmalı.
  const sql = readFileSync(join(process.cwd(), 'supabase/migrations/20261230_video_ideas.sql'), 'utf8');
  await db.exec(sql);
  await db.exec(sql);
  passed += 1; // iki kez çalıştı

  const rows = async <T>(q: string, params: unknown[] = []) => (await db.query<T>(q, params)).rows;
  const fails = async (run: () => Promise<unknown>) => { try { await run(); return false; } catch { return true; } };
  const ekle = (alanlar: string, degerler: string, params: unknown[] = []) =>
    rows<{ id: string }>(`INSERT INTO video_ideas (${alanlar}) VALUES (${degerler}) RETURNING id`, params);

  // ── Alanlar ───────────────────────────────────────────────────────────────
  const kolonlar = (await rows<{ column_name: string }>(
    `SELECT column_name FROM information_schema.columns WHERE table_name = 'video_ideas' ORDER BY column_name`
  )).map((r) => r.column_name);
  const beklenen = [
    'title', 'format', 'category', 'summary', 'hook', 'story_flow', 'research_notes',
    'source_urls', 'footage_urls', 'footage_timecodes', 'verification', 'turkish_link',
    'why_watch', 'est_seconds_min', 'est_seconds_max', 'difficulty', 'timeliness',
    'players', 'teams', 'thumbnail_idea', 'decision', 'reject_reason', 'decision_note',
    'assigned_to', 'stage', 'forecast_level', 'forecast_score', 'actual_ratio', 'research_key',
  ];
  eq('istenen bütün alanlar var', beklenen.filter((k) => !kolonlar.includes(k)), []);

  // ── Zorunlu alanlar ───────────────────────────────────────────────────────
  eq('başlıksız öneri kaydedilemez', await fails(() => ekle('format', `'REELS'`)), true);
  eq('bilinmeyen format reddedilir', await fails(() => ekle('title, format', `'x', 'TIKTOK'`)), true);
  eq('bilinmeyen kategori reddedilir', await fails(() => ekle('title, format, category', `'x', 'REELS', 'VLOG'`)), true);

  // ── Varsayılanlar ─────────────────────────────────────────────────────────
  const [{ id: ilk }] = await ekle('title, format, payload_key', `'Space Soldiers 14-7', 'REELS', 'k1'`);
  const taze = (await rows<Record<string, unknown>>('SELECT * FROM video_ideas WHERE id = $1', [ilk]))[0];
  eq('karar VERİLMEMİŞ başlar (reddedilmiş sayılmaz)', taze.decision, null);
  eq('üretim durumu NEW başlar', taze.stage, 'NEW');
  eq('kaynak listeleri boş dizi başlar', [taze.source_urls, taze.footage_urls], [[], []]);
  eq('zaman kodları boş JSON dizisi başlar', taze.footage_timecodes, []);
  eq('araştırma anahtarı kendiliğinden gelir', typeof taze.research_key === 'string', true);
  eq('gerçek performans NULL (0 değil)', taze.actual_ratio, null);

  // ── Tekrar kontrolü ───────────────────────────────────────────────────────
  eq('aynı başlık+format ikinci kez yazılamaz', await fails(() => ekle('title, format, payload_key', `'Space Soldiers 14-7', 'REELS', 'k1'`)), true);
  const [{ id: uzun }] = await ekle('title, format, payload_key, research_key',
    `'Space Soldiers 14-7', 'YOUTUBE_LONG', 'k2', $1`, [taze.research_key]);
  eq('aynı konu başka formatta yazılabilir', uzun !== ilk, true);
  eq('iki format aynı araştırmaya bağlı',
    await rows('SELECT count(*)::int AS n FROM video_ideas WHERE research_key = $1', [taze.research_key]), [{ n: 2 }]);
  eq('anahtarsız öneriler birbirini engellemez',
    (await ekle('title, format', `'Anahtarsiz', 'REELS'`)).length && (await ekle('title, format', `'Anahtarsiz', 'REELS'`)).length, 1);

  // ── Karar kuralları ───────────────────────────────────────────────────────
  eq('karar verilmeden red gerekçesi yazılamaz',
    await fails(() => db.query(`UPDATE video_ideas SET reject_reason = 'goruntu_yok' WHERE id = $1`, [ilk])), true);
  await db.query(`UPDATE video_ideas SET decision = 'reject', reject_reason = 'goruntu_yok' WHERE id = $1`, [ilk]);
  eq('reddedilen öneride gerekçe durur',
    await rows('SELECT decision, reject_reason FROM video_ideas WHERE id = $1', [ilk]),
    [{ decision: 'reject', reject_reason: 'goruntu_yok' }]);
  eq('bilinmeyen red gerekçesi reddedilir',
    await fails(() => db.query(`UPDATE video_ideas SET reject_reason = 'canim_istemedi' WHERE id = $1`, [ilk])), true);

  // ── Süre aralığı ──────────────────────────────────────────────────────────
  eq('ters süre aralığı reddedilir', await fails(() => ekle('title, format, est_seconds_min, est_seconds_max', `'t', 'REELS', 90, 45`)), true);
  eq('eksi süre reddedilir', await fails(() => ekle('title, format, est_seconds_min', `'t2', 'REELS', -5`)), true);

  // ── Yayınlanan karşılık ───────────────────────────────────────────────────
  await db.query(`INSERT INTO video_idea_outputs (idea_id, platform, external_id, url) VALUES ($1, 'INSTAGRAM', 'ig_1', 'https://x')`, [uzun]);
  eq('aynı video iki öneriye bağlanamaz', await fails(() =>
    db.query(`INSERT INTO video_idea_outputs (idea_id, platform, external_id) VALUES ($1, 'INSTAGRAM', 'ig_1')`, [ilk])), true);
  eq('bağı kim kurdu varsayılanı otomatik',
    await rows(`SELECT linked_by FROM video_idea_outputs WHERE external_id = 'ig_1'`), [{ linked_by: 'auto' }]);
  await db.query('DELETE FROM video_ideas WHERE id = $1', [uzun]);
  eq('öneri silinince karşılığı da gider',
    await rows('SELECT count(*)::int AS n FROM video_idea_outputs'), [{ n: 0 }]);

  // ── Erişim ────────────────────────────────────────────────────────────────
  // Politika ifadesi `users`'ı okuyor: yetki çağıranın yetkisiyle sınanır.
  await db.exec(`GRANT USAGE ON SCHEMA public TO authenticated;
    GRANT SELECT ON users TO authenticated;
    GRANT SELECT, INSERT, UPDATE, DELETE ON video_ideas, video_idea_outputs TO authenticated`);
  await db.query(`SELECT set_config('test.uid', $1, false)`, [USER]);
  await db.exec('SET ROLE authenticated');
  eq('yönetici olmayan başkasının önerisini görmez', await rows('SELECT count(*)::int AS n FROM video_ideas'), [{ n: 0 }]);
  await db.exec('RESET ROLE');
  await db.query(`UPDATE video_ideas SET assigned_to = $1 WHERE id = $2`, [USER, ilk]);
  await db.exec('SET ROLE authenticated');
  eq('kendine atanan öneriyi görür', await rows('SELECT count(*)::int AS n FROM video_ideas'), [{ n: 1 }]);
  eq('kendine atanan öneriyi değiştiremez',
    await fails(async () => {
      const r = await db.query(`UPDATE video_ideas SET title = 'degisti' WHERE id = $1 RETURNING id`, [ilk]);
      if (r.rows.length === 0) throw new Error('satır güncellenmedi');
    }), true);
  await db.exec('RESET ROLE');
  await db.query(`SELECT set_config('test.uid', $1, false)`, [ADMIN]);
  await db.exec('SET ROLE authenticated');
  eq('yönetici hepsini görür', (await rows<{ n: number }>('SELECT count(*)::int AS n FROM video_ideas'))[0].n >= 3, true);
  await db.exec('RESET ROLE');

  if (failures.length) { console.error(`✗ video-ideas-sql: ${failures.length} hata\n  - ${failures.join('\n  - ')}`); process.exit(1); }
  console.log(`✓ video-ideas-sql: ${passed} kontrol geçti`);
}

main().catch((e) => { console.error(e); process.exit(1); });
