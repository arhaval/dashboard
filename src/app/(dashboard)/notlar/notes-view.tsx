'use client';

import * as React from 'react';
import { useActionTransition } from '@/hooks/use-action-transition';
import { useRouter } from 'next/navigation';
import { NotebookPen, Pencil, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { EmptyState } from '@/components/ui/empty-state';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Badge } from '@/components/ui/badge';
import { addNote, deleteNote, editNote } from './actions';
import type { UserNote } from '@/services/user-note.service';

function tarih(iso: string) {
  return new Date(iso).toLocaleString('tr-TR', {
    timeZone: 'Europe/Istanbul',
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

export function NotesView({ notes, isAdmin }: { notes: UserNote[]; isAdmin: boolean }) {
  const router = useRouter();
  const [pending, start] = useActionTransition();
  const [taslak, setTaslak] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [duzenlenen, setDuzenlenen] = React.useState<string | null>(null);
  const [duzenMetni, setDuzenMetni] = React.useState('');

  function yaz() {
    if (!taslak.trim()) return;
    setError(null);
    start(async () => {
      const fd = new FormData();
      fd.set('body', taslak);
      const r = await addNote(fd);
      if (r.error) setError(r.error);
      else {
        setTaslak('');
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="surface-card p-4">
        <label className="text-xs font-medium text-[var(--color-text-muted)]" htmlFor="yeni-not">
          Yeni not
        </label>
        <Textarea
          id="yeni-not"
          rows={4}
          value={taslak}
          onChange={(e) => setTaslak(e.target.value)}
          placeholder="Aklında ne varsa yaz…"
          className="mt-1.5"
        />
        {error && <p className="mt-1.5 text-xs text-[var(--color-error)]">{error}</p>}
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-xs text-[var(--color-text-muted)]">{taslak.length} karakter</span>
          <Button type="button" onClick={yaz} disabled={pending || !taslak.trim()}>
            {pending ? 'Kaydediliyor…' : 'Kaydet'}
          </Button>
        </div>
      </section>

      {notes.length === 0 ? (
        <EmptyState
          icon={NotebookPen}
          title="Henüz not yok"
          text="Yukarıya yazıp kaydet; notların burada tarih sırasıyla birikir."
        />
      ) : (
        <ul className="flex flex-col gap-2">
          {notes.map((n) => {
            // Yönetici listesinde yazar adı dolu gelir; başkasının notunu
            // düzenleyemez, sunucu da buna izin vermez.
            const benim = !isAdmin || n.authorName === null;
            return (
              <li key={n.id} className="surface-card p-4">
                <div className="mb-1.5 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-[var(--color-text-muted)]">{tarih(n.createdAt)}</span>
                  {n.updatedAt !== n.createdAt && (
                    <span className="text-xs text-[var(--color-text-muted)]">· düzenlendi</span>
                  )}
                  {n.authorName && <Badge tone="neutral" size="sm">{n.authorName}</Badge>}
                </div>

                {duzenlenen === n.id ? (
                  <>
                    <Textarea
                      rows={4}
                      value={duzenMetni}
                      onChange={(e) => setDuzenMetni(e.target.value)}
                    />
                    <div className="mt-2 flex items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        disabled={pending}
                        onClick={() => {
                          setError(null);
                          start(async () => {
                            const r = await editNote(n.id, duzenMetni);
                            if (r.error) setError(r.error);
                            else {
                              setDuzenlenen(null);
                              router.refresh();
                            }
                          });
                        }}
                      >
                        Kaydet
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setDuzenlenen(null)}
                      >
                        <X className="h-3.5 w-3.5" aria-hidden />
                        Vazgeç
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className="text-[14px] leading-relaxed whitespace-pre-wrap break-words text-[var(--color-text-secondary)]">
                      {n.body}
                    </p>
                    {benim && (
                      <div className="mt-2 flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setDuzenlenen(n.id);
                            setDuzenMetni(n.body);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden />
                          Düzenle
                        </Button>
                        <ConfirmDialog
                          title="Not silinsin mi?"
                          description="Bu not kalıcı olarak silinir, geri alınamaz."
                          confirmText="Sil"
                          onConfirm={async () => {
                            const r = await deleteNote(n.id);
                            return r.error ? { success: false, error: r.error } : { success: true };
                          }}
                          onSuccess={() => router.refresh()}
                          trigger={
                            <span className="inline-flex items-center gap-1 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-error)]">
                              <Trash2 className="h-3.5 w-3.5" aria-hidden />
                              Sil
                            </span>
                          }
                        />
                      </div>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

    </div>
  );
}
