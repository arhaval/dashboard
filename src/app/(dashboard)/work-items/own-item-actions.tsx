'use client';

/**
 * Çalışanın kendi TASLAK işi için Düzenle / Sil. Onaylanan iş kilitlidir;
 * bu bileşen yalnızca DRAFT satırlarda basılır, sunucu da ayrıca doğrular.
 */

import Link from 'next/link';
import { Pencil } from 'lucide-react';
import { DeleteButton } from '@/components/ui/delete-button';
import { deleteOwnWorkItem } from './new/actions';
import { buttonClass } from '@/components/ui/button';

export function OwnItemActions({ workItemId }: { workItemId: string }) {
  return (
    <div className="flex items-center gap-1">
      <Link
        href={`/work-items/${workItemId}/duzenle`}
        title="Düzenle"
        aria-label="Düzenle"
        className={buttonClass({ variant: 'ghost', size: 'icon-sm' })}
      >
        <Pencil className="h-4 w-4" />
      </Link>
      <DeleteButton
        onDelete={() => deleteOwnWorkItem(workItemId)}
        description="Bu iş kaydı silinecek. Planlı yayından girdiysen plan yeniden açılır."
      />
    </div>
  );
}
