/**
 * Toplu onay/ödeme ve sponsor hatırlatma kurallarının doğrulaması.
 *
 *   pnpm check:payables
 *
 * Saf fonksiyonlar; veritabanına dokunmaz.
 */

import { groupPayables, planSettlement } from '../src/lib/payables';
import { reminderText, remindersDueOn } from '../src/lib/sponsor-reminders';
import type { WorkItem } from '../src/types';

let passed = 0;
const failures: string[] = [];
function eq(name: string, got: unknown, want: unknown) {
  if (JSON.stringify(got) === JSON.stringify(want)) { passed += 1; return; }
  failures.push(`${name}\n      beklenen: ${JSON.stringify(want)}\n      gelen:    ${JSON.stringify(got)}`);
}

const item = (id: string, over: Partial<WorkItem> = {}) =>
  ({ id, user_id: 'u1', status: 'DRAFT', cost: 100, work_date: '2026-12-01', user: { full_name: 'Yayıncı' }, ...over }) as WorkItem;

const none = new Set<string>();
const items = [
  item('a'), item('b', { cost: null }), item('c', { status: 'APPROVED', cost: 900.5 }), item('d', { status: 'PAID' }),
  item('e', { user_id: 'admin' }), item('f', { user_id: 'u2', cost: 5000, user: { full_name: 'Editör' } as WorkItem['user'] }),
];

// ── Liste ──
const groups = groupPayables(items, { adminId: 'admin', linkedIds: none });
eq('kişi kişi, alacağı çok olan önce; ödenen ve yöneticinin kendi işi yok',
  groups.map((g) => [g.userId, g.items.length, g.total, g.unpriced]), [['u2', 1, 5000, 0], ['u1', 3, 1000.5, 1]]);
eq('ödemeye bağlı iş listeden düşer',
  groupPayables(items, { adminId: 'admin', linkedIds: new Set(['c']) }).find((g) => g.userId === 'u1')?.items.map((i) => i.id), ['a', 'b']);

// ── Seçim ──
const opts = { adminId: 'admin', userId: 'u1', linkedIds: none };
const error = (lines: { id: string; cost: number }[], o = opts) => 'error' in planSettlement(items, lines, o);
eq('taslaklar onaylanır, onaylı yalnız ödemeye girer, toplam kuruşu kuruşuna',
  planSettlement(items, [{ id: 'a', cost: 120.1 }, { id: 'b', cost: 0.2 }, { id: 'c', cost: 900.5 }], opts),
  { plan: { approve: [{ id: 'a', cost: 120.1 }, { id: 'b', cost: 0.2 }], ids: ['a', 'b', 'c'], total: 1020.8 } });
eq('boş seçim reddedilir', error([]), true);
eq('aynı iş iki kez seçilemez', error([{ id: 'a', cost: 1 }, { id: 'a', cost: 1 }]), true);
eq('ücretsiz iş onaylanamaz', error([{ id: 'b', cost: 0 }]), true);
eq('onaylı işin ücreti buradan değiştirilemez', error([{ id: 'c', cost: 1 }]), true);
eq('ödenmiş iş reddedilir', error([{ id: 'd', cost: 100 }]), true);
eq('başkasının işi karışamaz', error([{ id: 'f', cost: 5000 }]), true);
eq('ödemeye bağlı iş reddedilir', error([{ id: 'c', cost: 900.5 }], { ...opts, linkedIds: new Set(['c']) }), true);
eq('yönetici kendi işini ödeyemez', error([{ id: 'e', cost: 100 }], { ...opts, userId: 'admin' }), true);

// ── Sponsor hatırlatması ── (2026-12-16 çarşamba)
const due = (date: string) => ({ sponsor: 'TitanSeat', label: 'Taksit', amount: 30000, due_date: date });
const count = (date: string, today: string) => remindersDueOn([due(date)], today).length;
eq('3 gün önce, vade günü ve ertesi gün çalar',
  ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-16', '2026-12-17', '2026-12-18'].map((t) => count('2026-12-16', t)), [0, 1, 0, 1, 1, 0]);
eq('geciken yalnız pazartesi çalar', ['2026-12-20', '2026-12-21', '2026-12-22'].map((t) => count('2026-11-07', t)), [0, 1, 0]);
eq('gecikenler tek bildirimde toplanır', reminderText([due('2026-11-07'), due('2026-12-07')], '2026-12-21'),
  { title: '⏰ 2 sponsor taksiti gecikti', body: '₺60.000 · TitanSeat' });
eq('yaklaşan', reminderText([due('2026-12-19')], '2026-12-16').title, '💼 1 sponsor taksiti yaklaşıyor');

if (failures.length) { console.error(`✗ payables: ${failures.length} hata\n  - ${failures.join('\n  - ')}`); process.exit(1); }
console.log(`✓ payables: ${passed} kontrol geçti`);
