/**
 * Grok'un haber taslağını parçalarına ayırır. Saf katman; testi
 * `scripts/check-news-draft.ts`.
 *
 * Taslak düz metin gibi görünüyor ama YAPILI geliyor:
 *
 *   - Kaynak: <adres(ler)>
 *   - Güven: RESMİ | DOĞRULANDI | SÖYLENTİ
 *   - Türk ilgisi: <metin>
 *   - Öneri: AT | BEKLE — <gerekçe>
 *   - Geçmiş bağlantısı: <metin>
 *
 *   <özet paragrafı>
 *
 *   ```
 *   <atmaya hazır tweet>
 *   ```
 *
 * Hepsi tek blokta aynı tonda basılıyordu: en değerli parça (hazır tweet)
 * ve en hızlı okunan parça (Güven, Öneri) metnin içinde kayboluyordu.
 */

/** Taslakta tanınan etiketler. Sıra ekrandaki sırayı belirler. */
export const DRAFT_LABELS = [
  'Kaynak',
  'Güven',
  'Türk ilgisi',
  'Öneri',
  'Geçmiş bağlantısı',
] as const;

export type DraftLabel = (typeof DRAFT_LABELS)[number];

/**
 * Ekranda görünen adlar. Grok'un etiketleri not alırken yazılmış gibi;
 * panelde okunan şey "Türk ilgisi" değil, o haberin bizi niye ilgilendirdiği.
 *
 * Kaynak burada yok: bağlantı pencerenin en üstünde zaten duruyor, aynı
 * adresi iki kez göstermek yer kaplıyordu.
 */
export const DISPLAY_LABELS: Partial<Record<DraftLabel, string>> = {
  'Türk ilgisi': 'Bizim için önemi',
  'Öneri': 'Gerekçe',
  'Geçmiş bağlantısı': 'Önceki haberlerle bağı',
};

/** Notlarda gösterilen alanlar; gerisi başka yerde çiziliyor. */
export const NOTE_LABELS: DraftLabel[] = ['Türk ilgisi', 'Öneri', 'Geçmiş bağlantısı'];

export interface DraftField {
  label: DraftLabel;
  value: string;
}

/** "Bu haberi at mı, bekle mi" — Öneri satırının ilk kelimesi. */
export type DraftAdvice = 'AT' | 'BEKLE';

export interface ParsedDraft {
  /** Kaynak ve Güven dışındaki etiketli satırlar, ekrandaki sırayla. */
  fields: DraftField[];
  /** RESMİ / DOĞRULANDI / SÖYLENTİ gibi; tanınmayan değer olduğu gibi döner. */
  confidence: string | null;
  advice: DraftAdvice | null;
  /** Etiketlerden sonraki serbest paragraflar. */
  summary: string;
  /** Atmaya hazır tweet: ``` içinde ya da "X Taslağı:" altında. */
  tweet: string | null;
  /** Hiç ayrıştırılamadıysa ham metin; ekran ona düşer. */
  raw: string;
}

const LABEL_RE = new RegExp(`^\\s*[-•*]?\\s*(${DRAFT_LABELS.join('|')})\\s*:\\s*(.*)$`, 'i');

/** Üç ters tırnak arasındaki blok; dil etiketi olabilir. */
const FENCE_RE = /```[a-zA-Z]*\n([\s\S]*?)```/;

/** Baştaki tür damgası: "🔥 VİRAL KLİP — ", "💡 ŞAŞIRTICI OLGU". Haberin parçası değil. */
const STAMP_RE = /^\s*\p{Extended_Pictographic}[\p{Extended_Pictographic}\uFE0F\u200D\p{Lu}\s&/+]*(?:[—–-]\s*|$)/u;

/** Tırnaksız gelen tweet'in başlığı: "X Taslağı:", "Hazır X taslağı:", "X Taslağı (devam):". */
const TWEET_HEADING_RE = /^(?:Hazır )?X Taslağı[^:]*:\s*/i;
const SUMMARY_HEADING_RE = /^Özet:\s*/;
/** Başlıkta zaten yazan işaret; özetin parçası değil. */
const RIVAL_RE = /^RAKİP ÖNDE$/;
/** Başlıksız metinde bundan kısa ilk paragraf tweet'in girişidir, uzunu özettir (gelenler: 57–90 / 126–391). */
const HOOK_MAX_CHARS = 110;

/** Serbest paragrafları özet ve tweet'e ayırır; ilk günlerin haberlerinde tweet tırnaksızdı. */
function splitFree(paragraphs: string[], fenced: string | null): { summary: string; tweet: string | null } {
  const summaryOf = (list: string[]) => list.join('\n').replace(SUMMARY_HEADING_RE, '').trim();
  if (fenced) return { summary: summaryOf(paragraphs), tweet: fenced };
  const heading = paragraphs.findIndex((p) => TWEET_HEADING_RE.test(p));
  const start = heading >= 0 ? heading : paragraphs[0]?.length > HOOK_MAX_CHARS ? 1 : 0;
  // Tek paragraf haberin kendisidir; tweet sayılmaz.
  if (heading < 0 && paragraphs.length < 2) return { summary: summaryOf(paragraphs), tweet: null };
  const tweet = paragraphs.slice(start).join('\n\n').replace(TWEET_HEADING_RE, '').trim();
  return { summary: summaryOf(paragraphs.slice(0, start)), tweet: tweet || null };
}

function normalizeLabel(found: string): DraftLabel | null {
  const lower = found.toLocaleLowerCase('tr');
  return DRAFT_LABELS.find((l) => l.toLocaleLowerCase('tr') === lower) ?? null;
}

export function parseNewsDraft(text: string | null | undefined): ParsedDraft {
  const raw = (text ?? '').trim();
  const bos: ParsedDraft = {
    fields: [], confidence: null, advice: null, summary: '', tweet: null, raw,
  };
  if (!raw) return bos;

  // Önce hazır tweet'i ayır: içinde ":" geçen satırlar etiket sanılmasın.
  const fence = raw.match(FENCE_RE);
  const kalan = fence ? raw.replace(FENCE_RE, '').trim() : raw;

  const fields: DraftField[] = [];
  let confidence: string | null = null;
  const serbest: string[] = [];
  let yeniParagraf = true;
  // Etiketli satır birden fazla satıra taşabiliyor; devamı aynı alana eklenir.
  let acik: DraftField | null = null;

  for (const satir of kalan.split('\n')) {
    const esles = satir.match(LABEL_RE);
    if (esles) {
      const label = normalizeLabel(esles[1]);
      if (label) {
        acik = { label, value: esles[2].trim() };
        if (label === 'Güven') confidence = acik.value;
        else fields.push(acik);
        continue;
      }
    }
    if (satir.trim() === '') {
      acik = null;
      yeniParagraf = true;
      continue;
    }
    if (acik) acik.value = `${acik.value} ${satir.trim()}`.trim();
    else if (!RIVAL_RE.test(satir.trim())) {
      const metin = serbest.length === 0 ? satir.replace(STAMP_RE, '') : satir;
      if (yeniParagraf || serbest.length === 0) serbest.push(metin);
      else serbest[serbest.length - 1] += `\n${metin}`;
      yeniParagraf = false;
    }
  }

  const oneri = fields.find((f) => f.label === 'Öneri');
  const advice = adviceOf(oneri?.value ?? null);

  return {
    fields: DRAFT_LABELS.map((l) => fields.find((f) => f.label === l)).filter(
      (f): f is DraftField => f !== undefined
    ),
    confidence,
    advice,
    ...splitFree(serbest.filter((s) => s.trim() !== ''), fence ? fence[1].trim() : null),
    raw,
  };
}

/** Öneri "AT — ..." ya da "BEKLE — ..." diye başlıyor. */
export function adviceOf(value: string | null): DraftAdvice | null {
  if (!value) return null;
  const ilk = value.trimStart().slice(0, 6).toLocaleUpperCase('tr');
  if (ilk.startsWith('AT')) return 'AT';
  if (ilk.startsWith('BEKLE')) return 'BEKLE';
  return null;
}

/**
 * Öneri metninden baştaki "AT — " / "BEKLE (görselle) —" kısmını atar.
 *
 * O karar zaten rozet olarak gösteriliyor; metinde tekrar edince cümle
 * büyük harfle başlayan bir koda dönüşüyor ve gerekçe geç okunuyor.
 */
export function stripAdvice(value: string): string {
  const kesik = value.replace(/^\s*(AT|BEKLE)\b[^—–-]*[—–-]*\s*/i, '');
  return (kesik.trim() || value.trim());
}

/** Güvenin rengi: doğrulanmış yeşil, söylenti sarı, bilinmeyen nötr. */
export function confidenceTone(value: string | null): 'success' | 'warning' | 'neutral' {
  if (!value) return 'neutral';
  const v = value.toLocaleUpperCase('tr');
  if (v.startsWith('RESMİ') || v.startsWith('RESMI') || v.startsWith('DOĞRULANDI') || v.startsWith('DOGRULANDI')) {
    return 'success';
  }
  if (v.startsWith('SÖYLENTİ') || v.startsWith('SOYLENTI') || v.startsWith('DOĞRULANMADI')) {
    return 'warning';
  }
  return 'neutral';
}

export interface TextPart {
  text: string;
  href?: string;
}

const URL_RE = /(https?:\/\/[^\s)<>"']+)/g;

/**
 * Metni bağlantılı ve düz parçalara böler.
 *
 * Taslaklarda adresler metnin içine gömülü geliyor; düz yazı olarak
 * basılınca tıklanamıyor ve kaynağa gitmek için elle kopyalamak
 * gerekiyordu.
 */
export function linkify(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let son = 0;
  for (const m of text.matchAll(URL_RE)) {
    const i = m.index ?? 0;
    if (i > son) parts.push({ text: text.slice(son, i) });
    // Cümle sonundaki nokta ya da virgül adrese dahil edilmesin.
    let adres = m[0];
    const kirp = adres.match(/[.,;:!?]+$/);
    if (kirp) adres = adres.slice(0, -kirp[0].length);
    parts.push({ text: adres, href: adres });
    son = i + adres.length;
  }
  if (son < text.length) parts.push({ text: text.slice(son) });
  return parts;
}
