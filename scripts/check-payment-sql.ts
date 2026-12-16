/**
 * 20261219_payment_rpc_guard.sql'in gerçek Postgres'te doğrulaması.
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
    CREATE TABLE payments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, amount numeric, payment_date date, notes text, status text);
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
  const migration = readFileSync(join(process.cwd(), 'supabase/migrations/20261219_payment_rpc_guard.sql'), 'utf8');
  await db.exec(migration);
  await db.exec(migration);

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
  eq('aynı ödeme ikinci kez ödenemez', await fails(() => pay(second)), true);

  await as(USER);
  await db.exec('SET ROLE authenticated');
  eq('çalışan yalnız kendisine yapılan ödemeyi görür, geliri görmez', await rows('SELECT type FROM transactions'), [{ type: 'EXPENSE' }]);
  await db.exec('RESET ROLE');

  if (failures.length) { console.error(`✗ payment-sql: ${failures.length} hata\n  - ${failures.join('\n  - ')}`); process.exit(1); }
  console.log(`✓ payment-sql: ${passed} kontrol geçti`);
}

main().catch((e) => { console.error(e); process.exit(1); });
