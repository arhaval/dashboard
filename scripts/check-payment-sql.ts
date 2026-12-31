/**
 * Ödeme işlevlerinin gerçek Postgres'te doğrulaması:
 * 20261219_payment_rpc_guard.sql + 20261230_odeme_defteri.sql
 * + 20261231_dis_odeme.sql.
 *
 *   pnpm check:payment-sql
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
const work = (n: number) => `00000000-0000-0000-0001-00000000000${n}`;

async function main() {
  const db = new PGlite();
  await db.exec(`
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT NULLIF(current_setting('test.uid', true), '')::uuid $$;
    CREATE ROLE anon; CREATE ROLE authenticated;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE TABLE users (id uuid PRIMARY KEY, full_name text, role text);
    CREATE TABLE clients (id uuid PRIMARY KEY, is_internal boolean);
    CREATE TABLE work_items (id uuid PRIMARY KEY, user_id uuid, status text, cost numeric, bill_amount numeric, client_id uuid);
    CREATE TABLE payments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL, amount numeric, payment_date date, notes text, status text);
    CREATE TABLE payment_items (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), payment_id uuid, work_item_id uuid UNIQUE);
    CREATE TABLE transactions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), type text, category text, amount numeric, description text,
      transaction_date date, payment_id uuid, user_id uuid);
    ALTER TABLE transactions ENABLE ROW LEVEL SECURITY; GRANT SELECT ON transactions TO authenticated;
    CREATE POLICY "Users can view own transactions" ON transactions FOR SELECT USING (auth.uid() = user_id);
    INSERT INTO users VALUES ('${ADMIN}','Yönetici','ADMIN'), ('${USER}','Yayıncı','PUBLISHER');
    INSERT INTO clients VALUES ('${work(9)}', false);
    INSERT INTO work_items VALUES ('${work(1)}','${USER}','APPROVED',100,NULL,NULL), ('${work(2)}','${USER}','APPROVED',250,400,'${work(9)}'),
      ('${work(3)}','${USER}','APPROVED',50,NULL,NULL);
  `);
  // İkisi de iki kez çalıştırılır: migration'lar yeniden çalıştırılabilir olmalı.
  for (const dosya of ['20261219_payment_rpc_guard.sql', '20261230_odeme_defteri.sql', '20261231_dis_odeme.sql']) {
    const migration = readFileSync(join(process.cwd(), 'supabase/migrations', dosya), 'utf8');
    await db.exec(migration);
    await db.exec(migration);
  }

  const as = (id: string) => db.query(`SELECT set_config('test.uid', $1, false)`, [id]);
  const rows = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
  const fails = async (run: () => Promise<unknown>) => { try { await run(); return false; } catch { return true; } };
  const create = async (...ids: string[]) =>
    (await rows<{ id: string }>('SELECT rpc_create_payment_from_work_items($1, $2, $3) AS id', [ADMIN, USER, ids]))[0].id;
  const pay = (id: string) => db.query('SELECT rpc_mark_payment_paid($1, $2)', [ADMIN, id]);
  const cancel = (id: string) => db.query('SELECT rpc_cancel_payment($1, $2)', [ADMIN, id]);

  await as(USER);
  eq('yönetici kimliğini yazan çalışan ödeme oluşturamaz', await fails(() => create(work(1))), true);
  await as('');
  eq('oturumsuz çağrı reddedilir', await fails(() => create(work(1))), true);

  await as(ADMIN);
  const first = await create(work(1), work(2));
  eq('aynı liste ikinci kez aynı ödemeyi döndürür', await create(work(1), work(2)), first);
  eq('listenin bir kısmı bağlıysa sessizce geçmez', await fails(() => create(work(1), work(2), work(3))), true);

  await as(USER);
  eq('çalışan ödendi işaretleyemez', await fails(() => pay(first)), true);
  eq('çalışan iptal edemez', await fails(() => cancel(first)), true);

  await as(ADMIN);
  await cancel(first);
  const second = await create(work(1), work(2));
  eq('iptal edilen ödemenin işleri yeniden ödenebilir', second !== first, true);
  await pay(second);
  eq('ödenen işler PAID olur, diğeri kalır', await rows('SELECT status FROM work_items ORDER BY id'), [{ status: 'PAID' }, { status: 'PAID' }, { status: 'APPROVED' }]);
  eq('deftere gider ve dış ortak geliri düşer', await rows('SELECT type, amount::int AS amount FROM transactions ORDER BY type'),
    [{ type: 'EXPENSE', amount: 350 }, { type: 'INCOME', amount: 400 }]);
  eq('kategoriler Türkçe (kırılımda ayrı satır olmasın)',
    await rows('SELECT category FROM transactions WHERE payment_id = $1 ORDER BY type', [second]),
    [{ category: 'Ekip Ödemeleri' }, { category: 'Ekstra İşler' }]);
  eq('defter satırı ödemenin tarihini alır', await rows(
    'SELECT (count(*) FILTER (WHERE t.transaction_date = p.payment_date))::int AS n FROM transactions t JOIN payments p ON p.id = t.payment_id WHERE p.id = $1', [second]), [{ n: 2 }]);
  eq('aynı ödeme ikinci kez ödenemez', await fails(() => pay(second)), true);

  await as(USER);
  await db.exec('SET ROLE authenticated');
  eq('çalışan yalnız kendisine yapılan ödemeyi görür, geliri görmez', await rows('SELECT type FROM transactions'), [{ type: 'EXPENSE' }]);
  await db.exec('RESET ROLE');

  // ── İşe bağlı olmayan ödeme ──────────────────────────────────────────────
  const direct = (admin: string, target: string, amount: number, date: string, notes: string | null = null) =>
    rows<{ id: string }>('SELECT rpc_create_direct_payment($1, $2, $3, $4, $5) AS id', [admin, target, amount, date, notes]);

  await as(USER);
  eq('çalışan elden ödeme açamaz', await fails(() => direct(ADMIN, USER, 500, '2026-02-02')), true);

  await as(ADMIN);
  eq('yönetici kendine ödeme yazamaz', await fails(() => direct(ADMIN, ADMIN, 500, '2026-02-02')), true);
  eq('sıfır ya da eksi tutar reddedilir', await fails(() => direct(ADMIN, USER, 0, '2026-02-02')), true);
  eq('gelecek tarih reddedilir', await fails(() => direct(ADMIN, USER, 500, '2099-01-01')), true);

  const elden = (await direct(ADMIN, USER, 2500, '2026-06-24', 'Haziran kapanışı'))[0].id;
  eq('ödeme ÖDENDİ olarak açılır', await rows('SELECT amount::int AS amount, status, payment_date::text AS d FROM payments WHERE id = $1', [elden]),
    [{ amount: 2500, status: 'PAID', d: '2026-06-24' }]);
  eq('iş kalemi bağlanmaz', await rows('SELECT count(*)::int AS n FROM payment_items WHERE payment_id = $1', [elden]), [{ n: 0 }]);
  eq('defter satırı ödemenin tarihiyle ve Türkçe kategoriyle yazılır',
    await rows('SELECT type, category, amount::int AS amount, description, transaction_date::text AS d FROM transactions WHERE payment_id = $1', [elden]),
    [{ type: 'EXPENSE', category: 'Ekip Ödemeleri', amount: 2500, description: 'Haziran kapanışı', d: '2026-06-24' }]);
  eq('iş durumları değişmez', await rows("SELECT count(*)::int AS n FROM work_items WHERE status = 'APPROVED'"), [{ n: 1 }]);

  // ── Ekipte olmayan kişiye ödeme ──────────────────────────────────────────
  const disa = (amount: number, date: string, isim: string | null, kisi: string | null = null, notlar: string | null = null) =>
    rows<{ id: string }>('SELECT rpc_create_direct_payment($1, $2, $3, $4, $5, $6) AS id', [ADMIN, kisi, amount, date, notlar, isim]);

  await as(ADMIN);
  eq('ne kişi ne isim verilirse reddedilir', await fails(() => disa(100, '2026-12-01', null)), true);
  eq('hem kişi hem isim verilirse reddedilir', await fails(() => disa(100, '2026-12-01', 'Ahmet', USER)), true);
  eq('tek harflik isim reddedilir', await fails(() => disa(100, '2026-12-01', 'A')), true);
  eq('yalnız boşluktan ibaret isim reddedilir', await fails(() => disa(100, '2026-12-01', '   ')), true);

  const dis = (await disa(1500, '2026-12-01', '  Serbest Kurgucu  ', null, 'Tek seferlik kurgu'))[0].id;
  eq('isim baştaki sondaki boşluksuz yazılır',
    await rows('SELECT user_id, payee_name, amount::int AS amount, status FROM payments WHERE id = $1', [dis]),
    [{ user_id: null, payee_name: 'Serbest Kurgucu', amount: 1500, status: 'PAID' }]);
  eq('defter satırı kişiye bağlanmaz ama açıklamada ad geçer',
    await rows('SELECT user_id, category, description FROM transactions WHERE payment_id = $1', [dis]),
    [{ user_id: null, category: 'Ekip Ödemeleri', description: 'Tek seferlik kurgu' }]);
  eq('not yoksa açıklamaya ismin kendisi yazılır',
    await rows('SELECT description FROM transactions WHERE payment_id = $1',
      [(await disa(300, '2026-12-02', 'Dışarıdan Biri'))[0].id]), [{ description: 'Dışarıdan Biri ödemesi' }]);
  eq('ekip üyesine ödeme hâlâ isimsiz ve kişiye bağlı',
    await rows('SELECT user_id = $1 AS kisi, payee_name FROM payments WHERE id = $2',
      [USER, (await disa(400, '2026-12-03', null, USER))[0].id]), [{ kisi: true, payee_name: null }]);
  eq('ekip dışı ödeme iş kalemine bağlanmaz',
    await rows('SELECT count(*)::int AS n FROM payment_items WHERE payment_id = $1', [dis]), [{ n: 0 }]);
  eq('ödendi sayılan ödeme ikinci kez ödendi işaretlenemez', await fails(() => pay(dis)), true);

  await as(USER);
  eq('çalışan ekip dışı ödeme açamaz', await fails(() => disa(100, '2026-12-01', 'Ahmet')), true);
  await db.exec('SET ROLE authenticated');
  eq('çalışan ekip dışı ödemenin defter satırını görmez',
    await rows('SELECT count(*)::int AS n FROM transactions WHERE payment_id = $1', [dis]), [{ n: 0 }]);
  await db.exec('RESET ROLE');
  await as(ADMIN);

  if (failures.length) { console.error(`✗ payment-sql: ${failures.length} hata\n  - ${failures.join('\n  - ')}`); process.exit(1); }
  console.log(`✓ payment-sql: ${passed} kontrol geçti`);
}

main().catch((e) => { console.error(e); process.exit(1); });
