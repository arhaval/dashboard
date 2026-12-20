/**
 * Grok'un gerekçede verdiği sayıları kendi verimizle karşılaştırır.
 * Saf katman; testi `scripts/check-x-benchmarks.ts`.
 *
 * Grok "soru ile biten gönderiler 3.915 medyan görüntülenmeye ulaşıyor" gibi
 * iddialarla öneri veriyor. Bu sayıların doğru olup olmadığı panelde
 * görünmüyordu; 1.076 tweet elimizde olduğu hâlde Grok'a inanmak zorundaydık.
 *
 * KURAL: eşleştiremediğimiz sayıya "yanlış" DENMEZ. Grok'un tanımı bizimkinden
 * farklı olabilir (hangi dönem, yanıtlar dahil mi, "soru içeren" mi "soru ile
 * biten" mi). Yalnız tutan sayı işaretlenir; tutmayan sessizce geçilir.
 */

export interface Benchmark {
  key: string;
  label: string;
  median: number;
  count: number;
}

export interface BenchmarkInput {
  text: string;
  impressions: number | null;
  has_media: boolean;
  post_type: 'normal' | 'reply' | 'quote';
}

/** Bir sayının ölçütle aynı sayılması için izin verilen sapma. */
export const TOLERANCE = 0.1;
/** Ölçüt sayılmak için gereken en az tweet. */
export const MIN_SAMPLE = 10;

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

const hasQuestion = (t: BenchmarkInput) => t.text.includes('?');

/**
 * Ölçütler yalnız normal tweet'lerden: Grok "gönderi" derken bunu kastediyor,
 * ve yanıtlar normal tweet'in onda biri kadar gösterim aldığı için havuza
 * karıştırılırsa bütün medyanlar aşağı çekiliyor.
 */
export function buildBenchmarks(tweets: BenchmarkInput[]): Benchmark[] {
  const normal = tweets.filter((t) => t.post_type === 'normal' && t.impressions != null);
  const med = (list: BenchmarkInput[]) => median(list.map((t) => t.impressions as number));

  const gruplar: { key: string; label: string; list: BenchmarkInput[] }[] = [
    { key: 'all', label: 'Tüm tweetler', list: normal },
    { key: 'question', label: 'Soru içeren', list: normal.filter(hasQuestion) },
    { key: 'no-question', label: 'Soru içermeyen', list: normal.filter((t) => !hasQuestion(t)) },
    { key: 'media', label: 'Medyalı', list: normal.filter((t) => t.has_media) },
    { key: 'no-media', label: 'Medyasız', list: normal.filter((t) => !t.has_media) },
  ];

  return gruplar
    .filter((g) => g.list.length >= MIN_SAMPLE)
    .map((g) => ({ key: g.key, label: g.label, median: med(g.list), count: g.list.length }));
}

/**
 * Metindeki sayıları ölçütlerle eşleştirir.
 *
 * YALNIZ binlik ayracıyla yazılmış sayılar okunur ("3.915"), çünkü ayraçsız
 * sayılar yıl oluyor: "2026" ölçütlerden birine %10 içinde denk gelip sahte
 * doğrulama üretiyordu.
 */
const COUNT_RE = /\b\d{1,3}(?:\.\d{3})+\b/g;

export interface ClaimMatch {
  /** Metinde yazıldığı hâli: "3.915". */
  text: string;
  value: number;
  benchmark: Benchmark;
  /** Ölçütten sapma oranı. */
  drift: number;
}

export function verifyClaims(text: string, benchmarks: Benchmark[]): ClaimMatch[] {
  const out: ClaimMatch[] = [];
  const gorulen = new Set<string>();

  for (const m of text.matchAll(COUNT_RE)) {
    const yazili = m[0];
    if (gorulen.has(yazili)) continue;
    const value = Number(yazili.replace(/\./g, ''));
    if (!Number.isFinite(value) || value <= 0) continue;

    let enYakin: ClaimMatch | null = null;
    for (const b of benchmarks) {
      if (b.median <= 0) continue;
      const drift = Math.abs(value - b.median) / b.median;
      if (drift > TOLERANCE) continue;
      if (!enYakin || drift < enYakin.drift) {
        enYakin = { text: yazili, value, benchmark: b, drift };
      }
    }
    if (enYakin) {
      out.push(enYakin);
      gorulen.add(yazili);
    }
  }
  return out;
}
