/** Eski sürümde kalan sayfayı yeniler ve kullanıcıya haber verir. Yalnız tarayıcı. */

import { canReload, kindOfError } from '@/lib/action-error';

export interface AppNotice { title: string; body: string }

export const NOTICE_EVENT = 'arhaval:uyari';
const RELOADED_AT = 'panel-yenilendi';
const NOTICE_AFTER_RELOAD = 'panel-uyari';

let typed = false;
/** Sayfada bir şey yazıldı mı; yazıldıysa kendiliğinden yenilenmez. */
export const setTyped = (value: boolean) => { typed = value; };
export const hasTyped = (): boolean => typed;

export function notifyApp(notice: AppNotice) {
  window.dispatchEvent(new CustomEvent<AppNotice>(NOTICE_EVENT, { detail: notice }));
}

/** Az önce yenilendiyse yenilemez ve false döner. */
export function reloadApp(notice?: AppNotice): boolean {
  try {
    if (!canReload(sessionStorage.getItem(RELOADED_AT), Date.now())) return false;
    sessionStorage.setItem(RELOADED_AT, String(Date.now()));
    if (notice) sessionStorage.setItem(NOTICE_AFTER_RELOAD, JSON.stringify(notice));
  } catch {
    return false; // depo kapalıysa döngüyü engelleyemeyiz
  }
  window.location.reload();
  return true;
}

export function takeNoticeAfterReload(): AppNotice | null {
  try {
    const raw = sessionStorage.getItem(NOTICE_AFTER_RELOAD);
    sessionStorage.removeItem(NOTICE_AFTER_RELOAD);
    return raw ? (JSON.parse(raw) as AppNotice) : null;
  } catch {
    return null;
  }
}

export function reportActionError(error: unknown) {
  const kind = kindOfError(error);
  if (kind === 'network') return notifyApp({ title: 'Bağlantı koptu', body: 'İşlem kaydedilmemiş olabilir, tekrar dene.' });
  if (kind === 'stale') {
    if (!typed && reloadApp({ title: 'Panel güncellendi', body: 'Son işlemini bir kez daha yap.' })) return;
    return notifyApp({ title: 'Panel güncellendi', body: 'Yazdığını kopyala, sayfayı yenile.' });
  }
  console.error(error);
  notifyApp({ title: 'İşlem yapılamadı', body: 'Tekrar dene; sürerse haber ver.' });
}
