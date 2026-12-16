'use client';

import { useActionState } from 'react';
import { createTeam } from '../match-actions';
import { tr } from '@/lib/i18n';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export function TeamForm() {
  const [state, formAction, isPending] = useActionState(
    async (_prev: { error?: string; success?: boolean } | null, formData: FormData) => {
      const result = await createTeam(formData);
      return { error: 'error' in result ? result.error : undefined, success: 'success' in result };
    },
    null
  );

  return (
    <form
      action={formAction}
      className="surface-control p-4"
    >
      <h3 className="mb-3 text-sm font-medium text-[var(--color-text-primary)]">
        {tr.cs2.addTeam}
      </h3>
      <div className="flex items-end gap-3">
        <div className="flex-1">
          <label className="mb-1 block text-xs text-[var(--color-text-muted)]">
            {tr.cs2.teamName}
          </label>
          <Input
            name="name"
            required
            placeholder="örn: Faze Clan"
          />
        </div>
        <div className="w-32">
          <label className="mb-1 block text-xs text-[var(--color-text-muted)]">
            {tr.cs2.teamTag}
          </label>
          <Input
            name="tag"
            required
            maxLength={5}
            placeholder={tr.cs2.teamTagPlaceholder}
          />
        </div>
        <Button
          type="submit"
          disabled={isPending}
          variant="default" size="sm"
        >
          {isPending ? tr.team.saving : tr.actions.add}
        </Button>
      </div>
      {state?.error && (
        <p className="mt-2 text-xs text-[var(--color-error)]">{state.error}</p>
      )}
    </form>
  );
}
