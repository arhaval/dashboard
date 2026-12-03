'use client';

/**
 * Yaklaşan maçlar → "maç günü postu" önerisi.
 * Maç listesi arhaval.com'dan TARAYICIDAN okunur (sunucu isteği Vercel
 * Firewall'a takılıyor; bkz. services/gorsel-mac.service.ts). Bu yüzden
 * öneri sunucu listesine değil, burada eklenir.
 */

import { useYaklasanMaclar } from '@/hooks/use-yaklasan-maclar';
import { gunEtiketi } from '@/lib/gorsel/arhaval-mac';
import type { OpsItem } from '@/lib/daily-ops';
import type { AssignableUser } from '@/components/tasks/task-form';
import { OpsRow } from './ops-list';
import { CompactOpsRow } from './ops-compact';

/** Listede en fazla kaç maç önerilir. */
const MAX_MATCHES = 3;

export function MatchSuggestions({
  users,
  today,
  openTasks,
  compact = false,
}: {
  users: AssignableUser[];
  today: string;
  /** source_key → açık görev (aynı maç için ikinci görev açılmasın). */
  openTasks: Record<string, { assigneeName: string; dueDate: string }>;
  /** Telefon özeti: ikonlu tek satır (CompactOpsRow). */
  compact?: boolean;
}) {
  const { maclar, yukleniyor, hata } = useYaklasanMaclar();

  if (yukleniyor) {
    return <li className="px-4 py-3 text-xs text-[var(--color-text-muted)]">Yaklaşan maçlar okunuyor…</li>;
  }
  if (hata) {
    return <li className="px-4 py-3 text-xs text-[var(--color-text-muted)]">Maç listesi okunamadı: {hata}</li>;
  }

  // Kadro fotoğrafı eksik maçın postu çizilemez; öneri listesini kirletmesin
  // (Görsel Stüdyosu'nda nedeniyle birlikte yine görünür).
  const hazir = maclar.filter((m) => m.engeller.length === 0).slice(0, MAX_MATCHES);

  return (
    <>
      {hazir.map((m) => {
        const sourceKey = `match:${m.id}:post`;
        const when = m.baslangic ? `${gunEtiketi(m.baslangic)}${m.saat ? ` ${m.saat}` : ''}` : 'Saat belli değil';
        const item: OpsItem = {
          key: `MATCH_${m.id}`,
          title: `Maç günü postu: ${m.takimAd} – ${m.rakipAd}`,
          detail: `${when}${m.turnuvaSatiri ? ` · ${m.turnuvaSatiri}` : ''}`,
          href: '/gorsel-studyosu',
          tone: 'OK',
          assign: {
            title: `Maç günü postu: ${m.takimAd} – ${m.rakipAd}`,
            href: '/gorsel-studyosu',
            suggestedAssigneeId: null,
            sourceKey,
          },
          taskOpen: openTasks[sourceKey],
        };
        const short = { ...item, short: 'Maç günü postu', title: `${m.takimAd} – ${m.rakipAd} · ${when}` };
        return compact
          ? <CompactOpsRow key={item.key} item={short} />
          : <OpsRow key={item.key} item={item} users={users} today={today} />;
      })}
    </>
  );
}
