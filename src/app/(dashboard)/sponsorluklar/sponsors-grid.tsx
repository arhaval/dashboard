'use client';

import { EmptyState } from '@/components/ui/empty-state';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useState } from 'react';
import Link from 'next/link';
import { Plus, Pencil, Trash2, Building2, CalendarDays } from 'lucide-react';
import { Button, buttonClass } from '@/components/ui/button';
import { SponsorFormModal } from './sponsor-form-modal';
import { deleteSponsor } from './actions';
import { STATUS_META, type Sponsor } from './sponsor.constants';
import { PageAction } from '@/components/layout/page-action';

type SponsorWithLogo = Sponsor & { logoUrl: string | null };

function formatDate(d: string | null): string {
  if (!d) return '';
  const [y, m, day] = d.split('-');
  const months = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  return `${parseInt(day)} ${months[parseInt(m) - 1]} ${y}`;
}

function SponsorCard({ s, onEdit }: { s: SponsorWithLogo; onEdit: () => void }) {
  const meta = STATUS_META[s.status];
  return (
    <div
      className="surface-card flex flex-col overflow-hidden"
    >
      <Link href={`/sponsorluklar/${s.id}`} className="block">
        <div className="flex h-32 items-center justify-center p-4 bg-[var(--color-bg-tertiary)]">
          {s.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={s.logoUrl} alt={s.name} className="max-h-full max-w-full object-contain" />
          ) : (
            <Building2 className="h-10 w-10 text-[var(--color-text-muted)]" />
          )}
        </div>
      </Link>

      <div className="flex flex-1 flex-col p-3">
        <div className="mb-1 flex items-center justify-between gap-2">
          <Link href={`/sponsorluklar/${s.id}`} className="truncate text-sm font-semibold hover:underline text-[var(--color-text-primary)]">
            {s.name}
          </Link>
          <span className="flex-shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold" style={{ backgroundColor: meta.bg, color: meta.color }}>
            {meta.label}
          </span>
        </div>

        {(s.start_date || s.end_date) && (
          <p className="flex items-center gap-1 text-[11px] text-[var(--color-text-muted)]">
            <CalendarDays className="h-3 w-3" />
            {formatDate(s.start_date)}{s.end_date ? ` – ${formatDate(s.end_date)}` : ''}
          </p>
        )}

        <div className="mt-3 flex items-center gap-1.5 border-t pt-2.5 border-[var(--color-border)]">
          <Link href={`/sponsorluklar/${s.id}`} className={buttonClass({ variant: 'secondary', size: 'xs', className: 'flex-1' })}>
            Detay & Dosyalar
          </Link>
          <Button onClick={onEdit} variant="ghost" size="icon-sm" type="button" title="Düzenle">
            <Pencil className="h-3.5 w-3.5" />
          </Button>
          <ConfirmDialog
            title="Sponsoru sil"
            description={`${s.name} ve bütün dosyaları silinecek. Bu işlem geri alınamaz.`}
            onConfirm={async () => { const res = await deleteSponsor(s.id); return { success: !res.error, error: res.error }; }}
            trigger={(
              <Button variant="danger" size="icon-sm" type="button" title="Sil">
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            )}
          />
        </div>
      </div>
    </div>
  );
}

export function SponsorsGrid({ sponsors }: { sponsors: SponsorWithLogo[] }) {
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Sponsor | null>(null);

  function openAdd() { setEditing(null); setFormOpen(true); }
  function openEdit(s: Sponsor) { setEditing(s); setFormOpen(true); }
  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-xs text-[var(--color-text-muted)]">{sponsors.length} sponsor</p>
        <PageAction><Button onClick={openAdd}><Plus className="h-4 w-4" /> Yeni Sponsor</Button></PageAction>
      </div>

      {sponsors.length === 0 ? (
        <div className="surface-card">
          <EmptyState icon={Building2} title="Henüz sponsor yok" text="Yeni Sponsor ile ilk anlaşmayı ekle." />
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {sponsors.map((s) => (
            <SponsorCard key={s.id} s={s} onEdit={() => openEdit(s)} />
          ))}
        </div>
      )}

      <SponsorFormModal open={formOpen} onClose={() => { setFormOpen(false); setEditing(null); }} sponsor={editing} />
    </div>
  );
}
