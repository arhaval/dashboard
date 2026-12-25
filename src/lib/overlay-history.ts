/**
 * Açık pencere ↔ telefonun geri hareketi.
 *
 * Pencere açılınca geçmişe aynı adresle bir kayıt eklenir; geri yapınca o kayıt
 * düşer ve yalnız pencere kapanır, sayfadan çıkılmaz. Pencere başka yoldan
 * kapanırsa (çarpı, kaydet) kayıt geri alınır.
 *
 * Bu kayıtlar arasındaki geçiş Next'e gösterilmez: gösterilirse o sırada süren
 * sayfa tazelemesini iptal ediyor ve liste eski kalıyordu.
 * Bileşenler bunu doğrudan değil `useBackClose` ile kullanır.
 */

const KEY = '__pencere';

/** `useId` her yüklemede aynı kimliği verir; eski yüklemenin kaydı yeni pencereninkiyle karışmasın. */
export const LOAD_ID = Date.now().toString(36);

interface Layer { id: string; close: () => void; path: string; length: number }

let layers: Layer[] = [];
/** Bizim başlattığımız geri gidişler; kullanıcınınkiyle karışmasın. `href`: pencere kapanırken yazılı adres. */
const leaving: { id: string | null; href: string | null }[] = [];
let skipNext = false;
let waiting: (() => void)[] = [];
let listening = false;
/** Pencerenin içindeki bir bağlantıyla başka sayfaya gidiliyor. */
let following = false;
/** Tıklamadan pencerenin kapanmasına kadar geçen süreye yeter. */
const FOLLOW_MS = 300;

const markOf = (state: unknown): string | null =>
  (state as Record<string, unknown> | null)?.[KEY] as string | undefined ?? null;

function leave(id: string | null, href: string | null) {
  leaving.push({ id, href });
  window.history.back();
}

/** Durulan kayıt kapanmış bir pencereninse onu da geç; değilse bekleyenleri çalıştır. */
function settle(href: string | null = null) {
  const mark = markOf(window.history.state);
  if (mark && !layers.some((l) => l.id === mark)) return leave(null, href);
  const ready = waiting;
  waiting = [];
  ready.forEach((run) => run());
}

/**
 * Menüde bağlantıya basınca menü kapanır ve sayfa değişir. O an geçmişi geri
 * almak yeni sayfayı da geri alıyordu; kayıt bırakılır, dönünce `settle` geçer.
 */
function onLinkClick(e: MouseEvent) {
  if (layers.length === 0 || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
  const link = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
  if (!link || (link.target && link.target !== '_self') || link.origin !== window.location.origin) return;
  if (link.pathname + link.search === window.location.pathname + window.location.search) return;
  following = true;
  window.setTimeout(() => { following = false; }, FOLLOW_MS);
}

function onPopState(e: PopStateEvent) {
  if (skipNext) {
    skipNext = false;
    return e.stopImmediatePropagation();
  }
  const mark = markOf(e.state);
  const left = leaving.shift();
  if (left) {
    e.stopImmediatePropagation();
    // Araya yeni sayfa girmiş, onu kapatmışız: geri koy.
    if (left.id && mark === left.id) {
      skipNext = true;
      window.history.forward();
      return;
    }
    // Pencere adresi değiştirdiyse (ör. `?kart=` silindi) son yazılan geçerlidir.
    if (left.href && left.href !== window.location.href) window.history.replaceState(window.history.state, '', left.href);
    return settle(left.href);
  }
  const top = layers.at(-1);
  if (top) {
    if (window.location.pathname !== top.path) { layers = []; return; }
    e.stopImmediatePropagation();
    if (mark === top.id) return;
    layers.pop();
    top.close();
    return;
  }
  // Kapanmış pencerenin kaydına dönüldü (ör. pencereden başka sayfaya geçilmişti).
  if (mark) window.setTimeout(() => settle(), 0);
}

/**
 * `instrumentation-client.ts` sayfa canlanmadan önce çağırır. Tarayıcı popstate'i
 * dinleyicilere ekleniş sırasıyla veriyor (`capture` yetmiyor); sonra eklenirse
 * Next geri gidişi önce görüp kapanan pencereyi yeniden açıyordu.
 */
export function startOverlayHistory() {
  if (listening) return;
  listening = true;
  window.addEventListener('popstate', onPopState, { capture: true });
  document.addEventListener('click', onLinkClick, { capture: true });
}

export function openLayer(id: string, close: () => void) {
  startOverlayHistory();
  if (layers.some((l) => l.id === id)) return;
  window.history.pushState({ ...window.history.state, [KEY]: id }, '');
  layers.push({ id, close, path: window.location.pathname, length: window.history.length });
}

export function closeLayer(id: string) {
  const layer = layers.find((l) => l.id === id);
  if (!layer) return;
  const isTop = layers.at(-1) === layer;
  layers = layers.filter((l) => l !== layer);
  if (!isTop || following) return;
  // Next adresi yazarken işareti silebiliyor; o zaman uzunluk ve yol aynıysa kayıt yine bizimdir.
  const ours = markOf(window.history.state) === id
    || (window.history.length === layer.length && window.location.pathname === layer.path);
  if (ours) leave(id, window.location.href);
}

/** Pencereyi kapatıp adres değiştirecek kod (`router.push` / `replace`) bunu bekler; bağlantılar kendiliğinden çözülür. */
export function afterLayersClose(run: () => void) {
  if (layers.length === 0 && leaving.length === 0) run();
  else waiting.push(run);
}

export const hasOpenLayer = (): boolean => layers.length > 0;
