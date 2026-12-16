'use client';

import { useState, useActionState } from 'react';
import { createMatch } from './match-actions';
import { tr } from '@/lib/i18n';
import type { CS2Team } from '@/types';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export function NewMatchForm({ teams }: { teams: CS2Team[] }) {
  const [isOpen, setIsOpen] = useState(false);

  const [state, formAction, isPending] = useActionState(
    async (_prev: { error?: string; success?: boolean } | null, formData: FormData) => {
      const result = await createMatch(formData);
      if ('success' in result && result.success) setIsOpen(false);
      return { error: 'error' in result ? result.error : undefined, success: 'success' in result };
    },
    null
  );

  if (!isOpen) {
    return (
      <Button
        onClick={() => setIsOpen(true)}
        variant="secondary" size="md" type="button"
      >
        + {tr.cs2.addMatch}
      </Button>
    );
  }

  return (
    <form
      action={formAction}
      className="surface-control p-4"
    >
      <h3 className="mb-3 text-sm font-medium text-[var(--color-text-primary)]">
        {tr.cs2.addMatch}
      </h3>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs text-[var(--color-text-muted)]">Takım 1</label>
          <Select
            name="team1_id"
            required
          >
            <option value="">{tr.cs2.selectTeam}</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                [{t.tag}] {t.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-[var(--color-text-muted)]">Takım 2</label>
          <Select
            name="team2_id"
            required
          >
            <option value="">{tr.cs2.selectTeam}</option>
            {teams.map((t) => (
              <option key={t.id} value={t.id}>
                [{t.tag}] {t.name}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <label className="mb-1 block text-xs text-[var(--color-text-muted)]">{tr.cs2.matchDate}</label>
          <Input
            name="match_date"
            type="datetime-local"
          />
        </div>
      </div>
      <div className="mt-3 flex items-center gap-3">
        <Button
          type="submit"
          disabled={isPending}
          variant="default" size="sm"
        >
          {isPending ? tr.team.saving : tr.cs2.addMatch}
        </Button>
        <Button
          type="button"
          onClick={() => setIsOpen(false)}
          variant="ghost" size="sm"
        >
          {tr.actions.cancel}
        </Button>
        {state?.error && (
          <span className="text-xs text-[var(--color-error)]">{state.error}</span>
        )}
      </div>
    </form>
  );
}
