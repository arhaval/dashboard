'use client';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Button } from '@/components/ui/button';
import { deleteTeam, deletePlayer } from '../match-actions';

type ActionResult = Awaited<ReturnType<typeof deleteTeam>> | Awaited<ReturnType<typeof deletePlayer>>;

function toResult(res: ActionResult): { success: boolean; error?: string } {
  const error = res && 'error' in res ? res.error : undefined;
  return error ? { success: false, error: String(error) } : { success: true };
}

export function DeleteTeamButton({ teamId, teamName }: { teamId: string; teamName: string }) {
  return (
    <ConfirmDialog
      title="Takımı sil"
      description={`"${teamName}" ve bütün oyuncuları silinecek. Bu işlem geri alınamaz.`}
      onConfirm={async () => toResult(await deleteTeam(teamId))}
      trigger={<Button type="button" variant="danger" size="xs">Sil</Button>}
    />
  );
}

export function DeletePlayerButton({ playerId, playerName }: { playerId: string; playerName: string }) {
  return (
    <ConfirmDialog
      title="Oyuncuyu sil"
      description={`"${playerName}" silinecek. Bu işlem geri alınamaz.`}
      onConfirm={async () => toResult(await deletePlayer(playerId))}
      trigger={<Button type="button" variant="danger" size="xs" title="Oyuncuyu sil" aria-label={`${playerName}: sil`}>×</Button>}
    />
  );
}
