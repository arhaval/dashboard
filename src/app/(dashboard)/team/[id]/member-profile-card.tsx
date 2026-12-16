/**
 * MemberProfileCard
 * Para özeti ve iletişim / ödeme bilgileri (ad ve rol sayfa başlığında)
 * for a team member. Server component.
 */

import { cn, formatCurrency } from '@/lib/utils';
import { KpiCard } from '@/components/ui/kpi-card';
import { SectionHeader } from '@/components/ui/section';
import { tr } from '@/lib/i18n';
import {
  Phone,
  CreditCard,
  MapPin,
  Mail,
  FileText,
  Building2,
} from 'lucide-react';
import type { User } from '@/types';

// =============================================================================
// InfoCard (private helper)
// =============================================================================

interface InfoCardProps {
  icon: React.ReactNode;
  label: string;
  value: string | null | undefined;
  emptyText: string;
}

function InfoCard({ icon, label, value, emptyText }: InfoCardProps) {
  return (
    <div className="flex items-start gap-3 surface-card p-4">
      <div className="text-[var(--color-text-muted)]">{icon}</div>
      <div className="min-w-0 flex-1">
        <p className="text-sm text-[var(--color-text-muted)]">{label}</p>
        <p className={cn(
          'mt-1 break-words text-sm',
          value ? 'text-[var(--color-text-primary)]' : 'text-[var(--color-text-muted)]'
        )}>
          {value || emptyText}
        </p>
      </div>
    </div>
  );
}

// =============================================================================
// Stats
// =============================================================================

interface UserStats {
  totalIncome: number;
  totalExpenses: number;
  netBalance: number;
  transactionCount: number;
}

// =============================================================================
// MemberProfileCard
// =============================================================================

export interface MemberProfileCardProps {
  member: User;
  stats: UserStats;
}

export function MemberProfileCard({ member, stats }: MemberProfileCardProps) {
  return (
    <>
      {/* Para özeti */}
      <div className="mb-6 grid grid-cols-2 gap-2 lg:grid-cols-4">
        <KpiCard label="Toplam işlem" info="Bu kişiye bağlı gelir ve gider kayıtlarının sayısı" value={String(stats.transactionCount)} hint="Tüm zamanlar" />
        <KpiCard label={tr.transaction.type.INCOME} info="Bu kişiye bağlı gelir kayıtlarının toplamı" value={formatCurrency(stats.totalIncome)} hint="Tüm zamanlar" />
        <KpiCard label={tr.transaction.type.EXPENSE} info="Bu kişiye yapılan ödemelerin toplamı" value={formatCurrency(stats.totalExpenses)} hint="Tüm zamanlar" />
        <KpiCard label="Net" info="Gelir eksi gider" value={formatCurrency(stats.netBalance)} hint="Tüm zamanlar" />
      </div>

      {/* Contact & Payment Info */}
      <div className="mb-6">
        <SectionHeader title="İletişim ve ödeme bilgileri" />
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <InfoCard
            icon={<Phone className="h-5 w-5" />}
            label={tr.team.phone}
            value={member.phone}
            emptyText={tr.team.noPhone}
          />
          <InfoCard
            icon={<Mail className="h-5 w-5" />}
            label={tr.team.email}
            value={member.email}
            emptyText="Eklenmemiş"
          />
          <InfoCard
            icon={<CreditCard className="h-5 w-5" />}
            label={tr.team.iban}
            value={member.iban}
            emptyText={tr.team.noIban}
          />
          <InfoCard
            icon={<Building2 className="h-5 w-5" />}
            label={tr.team.bankName}
            value={member.bank_name}
            emptyText="Eklenmemiş"
          />
          <InfoCard
            icon={<MapPin className="h-5 w-5" />}
            label={tr.team.address}
            value={member.address}
            emptyText={tr.team.noAddress}
          />
          <InfoCard
            icon={<FileText className="h-5 w-5" />}
            label={tr.team.notes}
            value={member.notes}
            emptyText={tr.team.noNotes}
          />
        </div>
      </div>
    </>
  );
}
