'use client';

/**
 * Otomatik kaydetme. Yazma durunca kaydeder; kayıtlar sıraya girer, üst üste
 * binmez (sürüm numarası bozulmasın). Alan kapanırken bekleyen değişiklik de
 * gönderilir. `stop` dönen hata (başkası değiştirmiş) kaydı durdurur: kullanıcı
 * karar verene kadar hiçbir şey ezilmez.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

export type SaveStatus = 'IDLE' | 'DIRTY' | 'SAVING' | 'SAVED' | 'ERROR';

interface AutosaveOptions {
  initial: string;
  save: (value: string) => Promise<{ error?: string; stop?: boolean }>;
  delay?: number;
}

export function useAutosave({ initial, save, delay = 1200 }: AutosaveOptions) {
  const [value, setValue] = useState(initial);
  const [status, setStatus] = useState<SaveStatus>('IDLE');
  const [error, setError] = useState<string | null>(null);

  const latest = useRef(initial);
  const stored = useRef(initial);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const running = useRef(false);
  const stopped = useRef(false);
  const saveRef = useRef(save);
  useEffect(() => { saveRef.current = save; }, [save]);

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    if (running.current || stopped.current) return;
    running.current = true;
    while (latest.current !== stored.current) {
      const sending = latest.current;
      setStatus('SAVING');
      const res = await saveRef.current(sending).catch(() => ({ error: 'Bağlantı yok, kaydedilemedi', stop: false }));
      if (res.error) {
        stopped.current = Boolean(res.stop);
        setError(res.error);
        setStatus('ERROR');
        running.current = false;
        return;
      }
      stored.current = sending;
      setError(null);
      setStatus('SAVED');
    }
    running.current = false;
  }, []);

  const change = useCallback((next: string) => {
    setValue(next);
    latest.current = next;
    if (stopped.current) return;
    setStatus('DIRTY');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), delay);
  }, [delay, flush]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (latest.current !== stored.current) { void flush(); e.preventDefault(); }
    };
    window.addEventListener('beforeunload', warn);
    return () => { window.removeEventListener('beforeunload', warn); void flush(); };
  }, [flush]);

  return { value, change, flush, status, error };
}
