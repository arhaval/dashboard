/**
 * Düğmeye basınca sunucuya ulaşılamadıysa ne oldu. Saf katman; testi
 * `scripts/check-action-error.ts`.
 *
 *   stale    panel yeni sürüme geçmiş, açık sayfa eski (telefonda uygulama açık kalınca)
 *   network  internet koptu
 *   other    beklenmeyen
 */

export type ActionErrorKind = 'stale' | 'network' | 'other';

const STALE = [
  /was not found on the server/i,
  /unexpected response was received/i,
  /loading (?:css )?chunk|failed to load chunk/i,
  /dynamically imported module|importing a module script failed/i,
];
/** Sırasıyla Safari, Chrome, Firefox ve Safari'de yarıda kesilen istek. */
const NETWORK = [/^load failed/i, /failed to fetch/i, /networkerror/i, /network connection was lost|internet connection appears/i];

export function kindOfError(error: unknown): ActionErrorKind {
  const { name = '', message = '' } = (error ?? {}) as { name?: string; message?: string };
  if (name === 'UnrecognizedActionError' || name === 'ChunkLoadError' || STALE.some((r) => r.test(message))) return 'stale';
  return NETWORK.some((r) => r.test(message)) ? 'network' : 'other';
}

/** Yenileme döngüye girmesin: bu süre içinde ikinci kez yenilenmez. */
export const RELOAD_GAP_MS = 30_000;

export function canReload(last: string | null, now: number): boolean {
  const at = Number(last);
  return !last || !Number.isFinite(at) || now - at > RELOAD_GAP_MS;
}
