'use client';

import { useActionState } from 'react';
import { createPlayer } from '../match-actions';
import { tr } from '@/lib/i18n';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export function PlayerForm({ teamId }: { teamId: string }) {
  const [state, formAction, isPending] = useActionState(
    async (_prev: { error?: string; success?: boolean } | null, formData: FormData) => {
      const result = await createPlayer(formData);
      return { error: 'error' in result ? result.error : undefined, success: 'success' in result };
    },
    null
  );

  return (
    <form action={formAction} className="flex items-end gap-2">
      <input type="hidden" name="team_id" value={teamId} />
      <div className="flex-1">
        <Input
          name="name"
          required
          placeholder={tr.cs2.playerName}
        />
      </div>
      <div className="flex-1">
        <Input
          name="steam_id"
          required
          placeholder={tr.cs2.steamIdPlaceholder}
        />
      </div>
      <Button
        type="submit"
        disabled={isPending}
        variant="secondary" size="xs"
      >
        {isPending ? '...' : tr.cs2.addPlayer}
      </Button>
      {state?.error && (
        <span className="text-xs text-[var(--color-error)]">{state.error}</span>
      )}
    </form>
  );
}
