/**
 * HAFTALIK GİRİŞ — Pazar 20:00 bildirimi buraya getirir.
 *
 * YouTube ve Instagram her sabah API'den kendiliğinden yazılır; TikTok, X ve
 * Kick'in sayıları tarayıcıda okunup burada girilir. Sayfa her bilgisayardan ve
 * telefondan açılır; Claude Code'daki "haftalık çek" aynı tabloya yazar.
 */

import Link from 'next/link';
import { redirect } from 'next/navigation';
import { buttonClass } from '@/components/ui/button';
import { Panel, PanelHeader } from '@/components/ui/panel';
import { IG_WEEKLY_VIEW_GOAL, compactTR } from '@/lib/instagram-goal';
import {
  PAUSED_PLATFORMS, WEEKLY_METRICS, WEEKLY_PLATFORMS, analyticsUrl, entryWeek, weekLabel, weekOf, type WeeklyValues,
} from '@/lib/social-weekly';
import { getPlatformLabel } from '@/lib/utils';
import { addDaysISO, weekStartOf } from '@/lib/utils/dates';
import { userService } from '@/services';
import { socialWeeklyService } from '@/services/social-weekly.service';
import { PlatformEntry } from './platform-entry';

export const dynamic = 'force-dynamic';

const HINTS: Partial<Record<string, string>> = {
  TIKTOK: 'Genel bakışta tarih aralığını haftaya eşitle (Pazartesi–Pazar). Takipçi: Takipçiler sekmesindeki toplam.',
  X: 'Tarih aralığını haftaya eşitle. Takipçi: profildeki toplam. Yeniden paylaşım = repost + alıntı.',
  KICK: 'Bağlantı haftanın yayın listesini açar. Takipçi her sabah kendiliğinden gelir.',
};

export default async function WeeklyEntryPage({ searchParams }: { searchParams: Promise<{ hafta?: string }> }) {
  const user = await userService.getCurrentUser();
  if (!user) redirect('/login');
  if (user.role !== 'ADMIN') redirect('/social');

  const { hafta } = await searchParams;
  const week = hafta && /^\d{4}-\d{2}-\d{2}$/.test(hafta) ? weekOf(weekStartOf(hafta)) : entryWeek();
  const rows = await socialWeeklyService.getWeek(week.start);
  const saved = (platform: string): WeeklyValues => rows.find((r) => r.platform === platform)?.metrics ?? {};

  const manual = WEEKLY_PLATFORMS.filter((p) => !PAUSED_PLATFORMS.has(p) && WEEKLY_METRICS[p].some((m) => m.source === 'tarayici'));
  const automatic = WEEKLY_PLATFORMS.filter((p) => !PAUSED_PLATFORMS.has(p) && !manual.includes(p));
  const igViews = saved('INSTAGRAM').views;

  return (
    <div className="space-y-2">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[17px] font-medium text-[var(--color-text-primary)]">{weekLabel(week)} haftası</h2>
          <p className="text-xs text-[var(--color-text-muted)]">Pazartesi–Pazar. Girilen sayı hedeflere ve Genel Bakış&apos;a yansır.</p>
        </div>
        <div className="flex gap-2">
          <Link href={`/social/haftalik?hafta=${addDaysISO(week.start, -7)}`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>‹ Önceki hafta</Link>
          <Link href={`/social/haftalik?hafta=${addDaysISO(week.start, 7)}`} className={buttonClass({ variant: 'secondary', size: 'sm' })}>Sonraki hafta ›</Link>
        </div>
      </div>

      <Panel>
        <PanelHeader title="Otomatik gelenler" hint="Her sabah API'den yazılır; burada bir şey girmen gerekmez." />
        <ul className="divide-y divide-[var(--color-border)]">
          {automatic.map((p) => {
            const have = saved(p);
            const missing = WEEKLY_METRICS[p].filter((m) => !m.optional && typeof have[m.key] !== 'number').length;
            return (
              <li key={p} className="flex flex-wrap items-center gap-3 px-4 py-3 text-sm">
                <span className="w-24 font-medium text-[var(--color-text-primary)]">{getPlatformLabel(p)}</span>
                <span className={missing ? 'text-[var(--color-warning)]' : 'text-[var(--color-success)]'}>
                  {missing ? `${missing} alan henüz gelmedi` : 'Tamam'}
                </span>
                {p === 'INSTAGRAM' && typeof igViews === 'number' && (
                  <span className="ml-auto tabular-nums text-[var(--color-text-secondary)]">
                    {compactTR(igViews)} görüntülenme · hedef {compactTR(IG_WEEKLY_VIEW_GOAL.min)}–{compactTR(IG_WEEKLY_VIEW_GOAL.stretch)}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </Panel>

      {manual.map((p) => (
        <PlatformEntry key={`${p}-${week.start}`} platform={p} label={getPlatformLabel(p)} weekStart={week.start}
          url={analyticsUrl(p, week)} saved={saved(p)} hint={HINTS[p]} />
      ))}
    </div>
  );
}
