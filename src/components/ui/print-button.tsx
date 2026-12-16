'use client';

import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** Sayfayı yazdırma / PDF penceresini açar; çıktıda kendisi görünmez. */
export function PrintButton({ label }: { label: string }) {
  return (
    <Button variant="secondary" size="sm" className="gap-1.5 print:hidden" onClick={() => window.print()}>
      <Printer className="h-3.5 w-3.5" /> {label}
    </Button>
  );
}
