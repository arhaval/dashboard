/**
 * 20261217_content_board.sql'in gerçek Postgres'te doğrulaması.
 *
 *   pnpm check:content-board-sql
 *
 * Veritabanı bellekte (PGlite) kurulur; canlıya DOKUNMAZ. Sınananlar:
 *   - mevcut kartlar doğru aşamaya ve numaraya geçiyor, hiçbiri kaybolmuyor
 *   - yayındaki ESKİ kod bu SQL'den sonra da çalışıyor
 *   - metin sürümleri gerektiğinde saklanıyor
 *   - aynı içerik için ikinci ücret taslağını veritabanı reddediyor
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

const migration = readFileSync(join(process.cwd(), 'supabase/migrations/20261217_content_board.sql'), 'utf8');

const BASE = `
  CREATE SCHEMA auth;
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS 'SELECT NULL::uuid';
  CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT 'service_role' $$;
  CREATE ROLE authenticated; CREATE ROLE service_role;
  CREATE TABLE users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), full_name text);
  CREATE TABLE content_queue (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), title text NOT NULL, content_type text NOT NULL,
    status text NOT NULL DEFAULT 'HAZIRLANIYOR' CHECK (status IN ('HAZIRLANIYOR','HAZIR','YAYINLANDI')),
    planned_date date, published_date date, notes text, created_by uuid REFERENCES users(id),
    created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now(),
    platforms text[] NOT NULL DEFAULT '{}', content_text text, voice_url text, video_url text,
    has_text boolean NOT NULL DEFAULT false, has_voice boolean NOT NULL DEFAULT false, has_video boolean NOT NULL DEFAULT false,
    assigned_to uuid REFERENCES users(id), voiced_by uuid REFERENCES users(id), edited_by uuid REFERENCES users(id));
  CREATE TABLE work_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid REFERENCES users(id), work_type text NOT NULL,
    content_name text, notes text, status text DEFAULT 'DRAFT', created_at timestamptz DEFAULT now());
  INSERT INTO users (id, full_name) VALUES
    ('00000000-0000-0000-0000-000000000001','Ses'), ('00000000-0000-0000-0000-000000000002','Kurgu');
  INSERT INTO content_queue (title, content_type, status, has_text, has_voice, has_video, assigned_to, voiced_by, content_text, created_at) VALUES
    ('Yayında','Video','YAYINLANDI',true,true,true,NULL,'00000000-0000-0000-0000-000000000001','metin','2026-07-01'),
    ('Hazır','Video','HAZIR',true,true,true,NULL,NULL,'metin','2026-07-02'),
    ('Kurguda','Video','HAZIRLANIYOR',true,true,false,NULL,NULL,'metin','2026-07-03'),
    ('Seste','Video','HAZIRLANIYOR',true,false,false,'00000000-0000-0000-0000-000000000001',NULL,'metin','2026-07-04'),
    ('Metinde','Video','HAZIRLANIYOR',false,false,false,NULL,NULL,NULL,'2026-07-05');
  INSERT INTO work_items (user_id, work_type, content_name, notes) VALUES
    ('00000000-0000-0000-0000-000000000001','VOICE','Yayında','İçerik Planı — seslendirme: Yayında'),
    ('00000000-0000-0000-0000-000000000002','EDIT','Yayında','İçerik Planı — kurgu: Yayında'),
    ('00000000-0000-0000-0000-000000000001','VOICE','Yayında','elle girilmiş iş');
`;

async function main() {
  const db = new PGlite();
  const rows = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
  const one = async (title: string) => (await rows<Record<string, unknown>>('SELECT * FROM content_queue WHERE title = $1', [title]))[0];
  const fails = async (sql: string, params: unknown[] = []) => { try { await db.query(sql, params); return false; } catch { return true; } };

  await db.exec(BASE);
  await db.exec(migration);
  await db.exec(migration); // ikinci kez çalıştırmak zararsız olmalı

  // ── Mevcut veriler ──
  eq('kartlar doğru aşama ve numarada',
    await rows('SELECT content_no AS n, stage FROM content_queue ORDER BY content_no'),
    [{ n: 1, stage: 'YAYINLANDI' }, { n: 2, stage: 'YAYINA_HAZIR' }, { n: 3, stage: 'KURGUDA' }, { n: 4, stage: 'METIN_HAZIR' }, { n: 5, stage: 'METIN_HAZIRLANIYOR' }]);
  eq('eski durum alanları aynı kaldı', [(await one('Yayında')).status, (await one('Hazır')).status, (await one('Seste')).status], ['YAYINLANDI', 'HAZIR', 'HAZIRLANIYOR']);
  eq('atanan seslendiren taşındı', (await one('Seste')).voiced_by, '00000000-0000-0000-0000-000000000001');
  eq('eski 2 taslak karta bağlandı, elle girilen bağlanmadı',
    await rows('SELECT work_type, content_queue_id IS NOT NULL AS bagli FROM work_items ORDER BY bagli, work_type'),
    [{ work_type: 'VOICE', bagli: false }, { work_type: 'EDIT', bagli: true }, { work_type: 'VOICE', bagli: true }]);

  // ── Yeni kart: yalnız başlık ──
  await db.query(`INSERT INTO content_queue (title, stage) VALUES ('Hızlı fikir', 'FIKIR')`);
  const idea = await one('Hızlı fikir');
  eq('hızlı fikir: numara sıradan devam eder', [idea.content_no, idea.stage, idea.status, idea.priority, idea.has_text], [6, 'FIKIR', 'HAZIRLANIYOR', 'NORMAL', false]);
  await db.query(`UPDATE content_queue SET content_no = 99 WHERE title = 'Hızlı fikir'`);
  eq('numara değiştirilemez', (await one('Hızlı fikir')).content_no, 6);

  // ── Yeni kod aşama yazar, eski alanlar eşlenir ──
  await db.query(`UPDATE content_queue SET stage = 'YAYINA_HAZIR' WHERE title = 'Hızlı fikir'`);
  const readyRow = await one('Hızlı fikir');
  eq('hazır → status HAZIR + video', [readyRow.status, readyRow.has_video], ['HAZIR', true]);
  eq('geçersiz aşama reddedilir', await fails(`UPDATE content_queue SET stage = 'YOK' WHERE title = 'Hızlı fikir'`), true);

  // ── Eski kod (canlıdaki) çalışmaya devam eder ──
  await db.query(`INSERT INTO content_queue (title, content_type, platforms) VALUES ('Eski kod', 'Video', '{YOUTUBE}')`);
  const walk = [(await one('Eski kod')).stage];
  for (const set of [`has_text = true`, `has_voice = true`, `has_video = true, status = 'HAZIR'`, `status = 'YAYINLANDI'`]) {
    await db.query(`UPDATE content_queue SET ${set} WHERE title = 'Eski kod'`);
    walk.push((await one('Eski kod')).stage);
  }
  eq('eski kodun adımları aşamaya çevrilir', walk, ['METIN_HAZIRLANIYOR', 'METIN_HAZIR', 'KURGUDA', 'YAYINA_HAZIR', 'YAYINLANDI']);

  // ── Aşama zamanı otomatik kayıtla sıfırlanmaz ──
  await db.query(`UPDATE content_queue SET stage_changed_at = '2026-01-01' WHERE title = 'Metinde'`);
  await db.query(`UPDATE content_queue SET content_text = 'yeni', updated_at = now() WHERE title = 'Metinde'`);
  eq('metin yazmak bekleme süresini sıfırlamaz', new Date((await one('Metinde')).stage_changed_at as string).getUTCFullYear(), 2026);
  eq('… ve ay ocakta kalır', new Date((await one('Metinde')).stage_changed_at as string).getUTCMonth(), 0);

  // ── Metin sürümleri ──
  const U1 = '00000000-0000-0000-0000-000000000001', U2 = '00000000-0000-0000-0000-000000000002';
  const long = 'Uzun bir metin. '.repeat(20);
  const write = (text: string, by: string) => db.query(`UPDATE content_queue SET content_text = $1, text_updated_by = $2 WHERE title = 'Hızlı fikir'`, [text, by]);
  const versions = () => rows<{ content_text: string; saved_by: string }>(`SELECT v.content_text, v.saved_by FROM content_text_versions v JOIN content_queue c ON c.id = v.content_queue_id WHERE c.title = 'Hızlı fikir' ORDER BY v.version`);
  await write(long, U1); await write(`${long}ek`, U1); await write(`${long}ek iki`, U1);
  eq('arka arkaya otomatik kayıt sürüm üretmez', (await versions()).length, 0);
  await write(`${long}ek iki üç`, U2);
  eq('başka biri yazınca öncekinin metni saklanır', (await versions()).map((v) => [v.content_text, v.saved_by]), [[`${long}ek iki`, U1]]);
  await write('kısa', U2);
  eq('metnin çoğu silinince öncesi saklanır', (await versions()).length, 2);
  await db.exec(`ALTER TABLE content_queue DISABLE TRIGGER track_content_text; UPDATE content_queue SET text_updated_at = now() - interval '11 minutes' WHERE title = 'Hızlı fikir'; ALTER TABLE content_queue ENABLE TRIGGER track_content_text;`);
  await write('kısa ama yeni oturum', U2);
  eq('10 dk ara sonrası öncesi saklanır', (await versions()).length, 3);
  const before = (await one('Hızlı fikir')).text_version as number;
  const stale = await db.query(`UPDATE content_queue SET content_text = 'ezme' WHERE title = 'Hızlı fikir' AND text_version = $1 RETURNING id`, [before - 1]);
  eq('eski sürüm numarasıyla yazma eşleşmez', stale.rows.length, 0);

  // ── Ücret taslağı ──
  const pub = (await one('Yayında')).id;
  eq('aynı içeriğe ikinci seslendirme taslağı reddedilir', await fails(`INSERT INTO work_items (user_id, work_type, content_queue_id) VALUES ($1, 'VOICE', $2)`, [U2, pub]), true);
  await db.query(`INSERT INTO work_items (user_id, work_type, content_queue_id) VALUES ($1, 'VOICE', $2) ON CONFLICT (content_queue_id, work_type) DO NOTHING`, [U2, pub]);
  eq('yayınlamayı tekrarlamak kayıt eklemez', (await rows(`SELECT 1 FROM work_items WHERE content_queue_id = $1`, [pub])).length, 2);
  await db.query(`INSERT INTO work_items (user_id, work_type) VALUES ($1, 'VOICE'), ($1, 'VOICE')`, [U1]);
  eq('karta bağlı olmayan işler serbest', (await rows(`SELECT 1 FROM work_items WHERE content_queue_id IS NULL`)).length, 3);
  await db.query(`DELETE FROM content_queue WHERE id = $1`, [pub]);
  eq('kart silinince ücret kaydı kalır', (await rows(`SELECT 1 FROM work_items`)).length, 5);

  // ── İçerik türü kuralı (20261218) ──
  const kindSql = readFileSync(join(process.cwd(), 'supabase/migrations/20261218_content_kind.sql'), 'utf8');
  await db.query(`UPDATE content_queue SET category = 'Gündem Özel' WHERE title = 'Hazır'`);
  eq('serbest kategori varken kural eklenmez', await db.exec(kindSql).then(() => 'eklendi', (e: Error) => e.message.slice(0, 11)), '1 içerikte ');
  eq('… ve değer olduğu gibi kalır', (await one('Hazır')).category, 'Gündem Özel');
  await db.query(`UPDATE content_queue SET category = 'HIKAYE' WHERE title = 'Hazır'`);
  await db.exec(kindSql); await db.exec(kindSql);
  eq('serbest metin reddedilir', await fails(`UPDATE content_queue SET category = 'Hikâye' WHERE title = 'Hazır'`), true);
  eq('yeni tür kodu SQL gerektirmez', await fails(`UPDATE content_queue SET category = 'ROPORTAJ' WHERE title = 'Hazır'`), false);
  eq('tür boş kalabilir', await fails(`UPDATE content_queue SET category = NULL WHERE title = 'Hazır'`), false);

  console.log(`${passed} kontrol geçti.`);
  if (failures.length) {
    console.error(`✗ ${failures.length} hata\n  - ${failures.join('\n  - ')}`);
    process.exit(1);
  }
  console.log('Tümü başarılı ✓');
}

main().catch((e) => { console.error(e); process.exit(1); });
