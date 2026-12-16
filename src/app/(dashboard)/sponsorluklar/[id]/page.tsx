import { redirect, notFound } from 'next/navigation';
import { PageShell } from '@/components/layout';
import { KpiCard } from '@/components/ui/kpi-card';
import { SectionHeader } from '@/components/ui/section';
import { formatCurrency } from '@/lib/utils';
import { Building2 } from 'lucide-react';
import { userService } from '@/services';
import { sponsorService } from '@/services/sponsor.service';
import { STATUS_META, type SponsorStatus } from '../sponsor.constants';
import { FileManager } from '../file-manager';
import { PaymentSchedule } from '../payment-schedule';

export const dynamic = 'force-dynamic';

function formatDate(d: string | null): string {
  if (!d) return '—';
  const [y, m, day] = d.split('-');
  const months = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
  return `${parseInt(day)} ${months[parseInt(m) - 1]} ${y}`;
}

const STATUS_TONE: Record<SponsorStatus, 'success' | 'warning' | 'error'> = { ACTIVE: 'success', NEGOTIATING: 'warning', ENDED: 'error' };

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function SponsorDetailPage({ params }: PageProps) {
  const { id } = await params;
  const user = await userService.getCurrentUser();
  if (!user) redirect('/login');
  if (user.role !== 'ADMIN') redirect('/');

  const sponsor = await sponsorService.getById(id);
  if (!sponsor) notFound();

  const [logoUrl, files, payments] = await Promise.all([
    sponsorService.signedUrl(sponsor.logo_path),
    sponsorService.getFiles(id),
    sponsorService.getPayments(id),
  ]);
  // File download URLs are fetched fresh on click (with attachment disposition),
  // so no per-file signed URL is generated here.
  const filesWithUrls = files.map((f) => ({ ...f, url: null }));

  const meta = STATUS_META[sponsor.status];
  const paid = payments.filter((x) => x.is_paid);
  const paidCount = paid.length;
  const collected = paid.reduce((sum, x) => sum + x.amount, 0);
  const planned = payments.reduce((sum, x) => sum + x.amount, 0);

  return (
    <PageShell
      back={{ href: '/sponsorluklar' }}
      title={sponsor.name}
      description={`${formatDate(sponsor.start_date)} – ${formatDate(sponsor.end_date)}`}
      status={{ label: meta.label, tone: STATUS_TONE[sponsor.status] }}
    >
      {/* Logo + anlaşmanın rakamları */}
      <div className="mb-6 grid grid-cols-2 gap-2 lg:grid-cols-4">
        <div className="surface-card flex min-h-[124px] items-center justify-center p-4">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt={sponsor.name} className="max-h-20 max-w-full object-contain" />
          ) : (
            <Building2 className="h-10 w-10 text-[var(--color-text-muted)]" />
          )}
        </div>
        <KpiCard label="Anlaşma tutarı" info="Sponsorla anlaşılan toplam bedel" value={sponsor.deal_value != null ? formatCurrency(sponsor.deal_value) : '—'} hint={payments.length > 1 ? `${payments.length} taksit` : 'Tek seferlik'} />
        <KpiCard label="Tahsil edilen" info="Ödeme planında ödendi işaretli taksitler" value={formatCurrency(collected)} hint={`${paidCount}/${payments.length} taksit`} />
        <KpiCard label="Kalan" info="Ödeme planında henüz ödenmemiş taksitler" value={formatCurrency(planned - collected)} hint={sponsor.contact ? `İlgili: ${sponsor.contact}` : 'Plana göre'} />
      </div>

      {/* Terms */}
      {sponsor.terms && (
        <div className="surface-card mb-6 p-5">
          <h3 className="mb-2 text-sm font-medium text-[var(--color-text-primary)]">Şartlar / Anlaşma Detayları</h3>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--color-text-secondary)]">{sponsor.terms}</p>
        </div>
      )}
      {sponsor.notes && (
        <div className="surface-card mb-6 p-4">
          <p className="text-xs font-medium text-[var(--color-text-muted)]">Not</p>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{sponsor.notes}</p>
        </div>
      )}

      {/* Payment schedule */}
      <PaymentSchedule sponsor={sponsor} payments={payments} />

      {/* Files */}
      <SectionHeader title="Dosyalar" className="mt-6" />
      <FileManager sponsorId={id} files={filesWithUrls} />
    </PageShell>
  );
}
