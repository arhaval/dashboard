'use client';

import { useActionState } from 'react';
import { deleteTeam, deletePlayer } from '../match-actions';
import { Button } from '@/components/ui/button';

export function DeleteTeamButton({ teamId, teamName }: { teamId: string; teamName: string }) {
  const [, formAction, isPending] = useActionState(
    async () => {
      if (!confirm(`"${teamName}" takımını silmek istediğinize emin misiniz? Tüm oyuncuları da silinecek.`)) {
        return null;
      }
      return await deleteTeam(teamId);
    },
    null
  );

  return (
    <form action={formAction}>
      <Button
        type="submit"
        disabled={isPending}
        variant="danger" size="xs"
      >
        {isPending ? '...' : 'Sil'}
      </Button>
    </form>
  );
}

export function DeletePlayerButton({ playerId, playerName }: { playerId: string; playerName: string }) {
  const [, formAction, isPending] = useActionState(
    async () => {
      if (!confirm(`"${playerName}" oyuncusunu silmek istediğinize emin misiniz?`)) {
        return null;
      }
      return await deletePlayer(playerId);
    },
    null
  );

  return (
    <form action={formAction}>
      <Button
        type="submit"
        disabled={isPending}
        variant="danger" size="xs"
      >
        ×
      </Button>
    </form>
  );
}
