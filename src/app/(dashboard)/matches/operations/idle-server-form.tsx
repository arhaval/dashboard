'use client';

import { useState, useTransition } from 'react';
import { quickStartMatch } from '../match-actions';
import { CS2_MAPS } from '@/constants';
import { Button } from '@/components/ui/button';
import type { CS2Team } from '@/types';
import { Select } from '@/components/ui/select';

interface IdleServerFormProps {
  serverId: string;
  teams: CS2Team[];
}

export function IdleServerForm({ serverId, teams }: IdleServerFormProps) {
  const [error, setError] = useState('');
  const [pending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError('');
    formData.set('server_id', serverId);
    startTransition(async () => {
      const result = await quickStartMatch(formData);
      if (result && 'error' in result && result.error) {
        setError(result.error);
      }
    });
  }

  return (
    <form action={handleSubmit} className="space-y-3">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <Select
          name="team1_id"
          required
        >
          <option value="">Takim 1</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>{t.tag} - {t.name}</option>
          ))}
        </Select>
        <span className="text-[var(--color-text-muted)] text-xs">vs</span>
        <Select
          name="team2_id"
          required
        >
          <option value="">Takim 2</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>{t.tag} - {t.name}</option>
          ))}
        </Select>
      </div>

      <div className="flex items-center gap-2">
        <Select
          name="map"
          required
          className="flex-1"
        >
          <option value="">Harita</option>
          {CS2_MAPS.map((m) => (
            <option key={m} value={m}>{m.replace('de_', '')}</option>
          ))}
        </Select>
        <Button type="submit" disabled={pending} size="sm">
          {pending ? 'Baslatiliyor...' : 'Baslat'}
        </Button>
      </div>

      {error && <p className="text-xs text-[var(--color-error)]">{error}</p>}
    </form>
  );
}
