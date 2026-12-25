/** İşlem hatasının türü ve yenileme sınırı. `npm run check:action-error` */

import { RELOAD_GAP_MS, canReload, kindOfError } from '../src/lib/action-error';

const failures: string[] = [];
let passed = 0;
function eq(name: string, actual: unknown, expected: unknown) {
  if (actual === expected) passed += 1;
  else failures.push(`${name}: ${String(actual)} ≠ ${String(expected)}`);
}
const err = (message: string, name = 'Error') => Object.assign(new Error(message), { name });

eq('eski sürüm: işlem yok', kindOfError(err('Server Action "60ab" was not found on the server.', 'UnrecognizedActionError')), 'stale');
eq('eski sürüm: dosya yok', kindOfError(err('Loading chunk 12 failed.', 'ChunkLoadError')), 'stale');
eq('eski sürüm: Turbopack', kindOfError(err('Failed to load chunk /_next/static/chunks/a.js')), 'stale');
eq('eski sürüm: Safari modül', kindOfError(err('Importing a module script failed.', 'TypeError')), 'stale');
eq('oturum düştü', kindOfError(err('An unexpected response was received from the server.')), 'stale');
eq('internet: Safari', kindOfError(err('Load failed', 'TypeError')), 'network');
eq('internet: Chrome', kindOfError(err('Failed to fetch', 'TypeError')), 'network');
eq('internet: Firefox', kindOfError(err('NetworkError when attempting to fetch resource.', 'TypeError')), 'network');
eq('diğer', kindOfError(err('x is undefined', 'TypeError')), 'other');
eq('boş', kindOfError(null), 'other');
eq('ilk yenileme', canReload(null, 1000), true);
eq('hemen ikinci yenileme yok', canReload('1000', 1000 + RELOAD_GAP_MS), false);
eq('sonra olur', canReload('1000', 1001 + RELOAD_GAP_MS), true);
eq('bozuk kayıt', canReload('abc', 1000), true);

console.log(`${passed} kontrol geçti.`);
if (failures.length > 0) {
  failures.forEach((f) => console.error(`  ✗ ${f}`));
  process.exit(1);
}
