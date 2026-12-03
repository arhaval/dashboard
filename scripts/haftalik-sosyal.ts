/**
 * Haftalık sosyal medya çekimi — Claude Code'un aracı (.claude/skills/haftalik-sosyal).
 *
 *   pnpm haftalik durum                       geçen haftada ne var, ne eksik
 *   pnpm haftalik api                         API'den gelenleri şimdi yaz (sunucu zaten her sabah yazıyor)
 *   pnpm haftalik yaz --platform TIKTOK --degerler '{"views":12000,"likes":800}' [--not "..."]
 *
 * Hepsi --hafta YYYY-MM-DD (Pazartesi) alır; verilmezse tamamlanmış son hafta.
 * Değerler doğrulanır: platformun bilinen anahtarları, negatif olmayan tam sayılar.
 * Yazma birleştirir: verilmeyen anahtarlar korunur.
 */

import { parseArgs } from 'node:util';
import {
  WEEKLY_METRICS,
  WEEKLY_PLATFORMS,
  lastCompleteWeek,
  weekCompleteness,
  weekLabel,
  weekOf,
  type WeekRange,
  type WeeklyPlatform,
} from '../src/lib/social-weekly';
import { socialWeeklyService } from '../src/services/social-weekly.service';

const { positionals, values: args } = parseArgs({
  allowPositionals: true,
  options: {
    hafta: { type: 'string' },
    platform: { type: 'string' },
    degerler: { type: 'string' },
    not: { type: 'string' },
  },
});

function fail(msg: string): never {
  console.error(`✗ ${msg}`);
  process.exit(1);
}

function resolveWeek(): WeekRange {
  if (!args.hafta) return lastCompleteWeek();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(args.hafta)) fail('--hafta YYYY-MM-DD olmalı');
  if (new Date(`${args.hafta}T12:00:00Z`).getUTCDay() !== 1) fail(`--hafta Pazartesi olmalı (${args.hafta} değil)`);
  return weekOf(args.hafta);
}

const fmt = (n: number) => n.toLocaleString('tr-TR');

async function durum(week: WeekRange) {
  const rows = await socialWeeklyService.getWeek(week.start);
  const status = weekCompleteness(rows);
  console.log(`Hafta ${weekLabel(week)} (${week.start} → ${week.end})\n`);
  for (const platform of WEEKLY_PLATFORMS) {
    const row = rows.find((r) => r.platform === platform);
    const s = status.find((x) => x.platform === platform)!;
    const ok = s.missingApi.length + s.missingBrowser.length === 0;
    console.log(`${ok ? '✓' : '·'} ${platform}`);
    for (const m of WEEKLY_METRICS[platform]) {
      const v = row?.metrics[m.key];
      const mark = typeof v === 'number' ? fmt(v) : m.optional ? '— (isteğe bağlı)' : `EKSİK (${m.source})`;
      console.log(`    ${m.key.padEnd(16)} ${m.label.padEnd(20)} ${mark}`);
    }
    if (row?.notes) console.log(`    not: ${row.notes}`);
  }
  const browser = status.flatMap((s) => s.missingBrowser.map((k) => `${s.platform}.${k}`));
  const api = status.flatMap((s) => s.missingApi.map((k) => `${s.platform}.${k}`));
  console.log(`\nTarayıcıdan eksik: ${browser.length ? browser.join(', ') : 'yok'}`);
  console.log(`API'den eksik: ${api.length ? api.join(', ') : 'yok'}`);
}

async function api(week: WeekRange) {
  const results = await socialWeeklyService.collectApi(week);
  for (const r of results) {
    console.log(r.ok ? `✓ ${r.platform}: ${r.written?.length ? r.written.join(', ') : 'değişiklik yok'}` : `✗ ${r.platform}: ${r.error}`);
  }
  if (results.some((r) => !r.ok)) process.exitCode = 1;
}

async function yaz(week: WeekRange) {
  const platform = args.platform?.toUpperCase() as WeeklyPlatform | undefined;
  if (!platform || !WEEKLY_PLATFORMS.includes(platform)) fail(`--platform şunlardan biri: ${WEEKLY_PLATFORMS.join(', ')}`);
  if (!args.degerler) fail(`--degerler JSON gerekli. ${platform} anahtarları: ${WEEKLY_METRICS[platform].map((m) => m.key).join(', ')}`);
  let values: unknown;
  try {
    values = JSON.parse(args.degerler);
  } catch {
    fail('--degerler geçerli JSON değil');
  }
  try {
    const written = await socialWeeklyService.upsert({
      weekStart: week.start,
      platform,
      values: values as Record<string, number>,
      source: 'tarayici',
      notes: args.not,
    });
    console.log(`✓ ${platform} ${weekLabel(week)}: ${written.join(', ')}`);
  } catch (e) {
    fail(e instanceof Error ? e.message : String(e));
  }
}

const komutlar: Record<string, (w: WeekRange) => Promise<void>> = { durum, api, yaz };
const komut = komutlar[positionals[0] ?? ''];
if (!komut) fail('Komut: durum | api | yaz');
// Proje CJS derleniyor (tsx): üst düzey await yok.
komut(resolveWeek()).catch((e) => fail(e instanceof Error ? e.message : String(e)));
