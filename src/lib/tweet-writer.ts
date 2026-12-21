/**
 * Haberden tweet yazdırma. Saf katman; testi `scripts/check-tweet-writer.ts`.
 *
 * Grok her haberin sonuna hazır bir tweet koyuyor ama ikisi de bozuk:
 *   - 45 haberin 28'inde tweet hiç yok (2026-12-21 ölçümü).
 *   - Gelenlerin hepsi aynı şablon: başlık + olgu paragrafı + "Sizce …?".
 *
 * İkincisi Grok'un kendi bulgusunu yanlış uygulamasından: "soru içeren
 * tweetler 3.885 medyan" doğru, ama bu "her tweet soru olsun" demek değil.
 * Arhaval'ın 640 normal tweet'inin YALNIZ 3'Ü soru işaretiyle bitiyor ve en
 * çok görüntülenen altısının hiçbiri bitmiyor.
 *
 * Bu yüzden üslubu kuraldan değil ÖRNEKTEN veriyoruz: en çok tutan gerçek
 * tweetler modele örnek olarak gidiyor.
 */

export interface TweetExample {
  text: string;
  impressions: number;
  hasMedia: boolean;
}

export interface TweetSource {
  text: string;
  impressions: number | null;
  post_type: 'normal' | 'reply' | 'quote';
  has_media: boolean;
  posted_at: string;
}

/** Modele gidecek örnek sayısı. */
export const EXAMPLE_COUNT = 10;
/** Üretilecek seçenek sayısı. */
export const VARIANT_COUNT = 3;
/** Seçenekleri ayıran satır. */
export const SEPARATOR = '---';

/** Örnekte bağlantı istemiyoruz: t.co kısaltmaları üslubu taşımıyor. */
function clean(text: string): string {
  return text.replace(/https?:\/\/\S+/g, '').replace(/[ \t]+\n/g, '\n').trim();
}

/**
 * Üslup örnekleri: en çok görüntülenen normal tweet'ler.
 *
 * Yalnız normal tweet: yanıt ve alıntı başka bir iş yapıyor ve onların dili
 * tweet yazarken yanıltır. Çok kısa olanlar da elenir — "aynen" gibi tek
 * kelimelik paylaşımlar üslup örneği değil.
 */
export function pickExamples(rows: TweetSource[], count = EXAMPLE_COUNT): TweetExample[] {
  return rows
    .filter((t) => t.post_type === 'normal' && t.impressions != null)
    .map((t) => ({ text: clean(t.text), impressions: t.impressions as number, hasMedia: t.has_media }))
    .filter((t) => t.text.length >= 40)
    .sort((a, b) => b.impressions - a.impressions)
    .slice(0, count);
}

export interface TweetPromptInput {
  title: string;
  /** Haberin olguları: özet ve Grok'un notları. */
  facts: string;
  examples: TweetExample[];
}

/**
 * Modelin göreceği metin.
 *
 * Kurallar iki yerden geliyor: Motor'un "taslakta olmayan olgu eklenmez"
 * kuralı (uydurma haber paylaşmak en pahalı hata) ve tweet verisinin
 * kendisi (soruyla bitirme zorunluluğu yok).
 */
export function buildTweetPrompt({ title, facts, examples }: TweetPromptInput): string {
  const ornekler = examples
    .map((e, i) => `${i + 1}. (${e.impressions.toLocaleString('tr-TR')} görüntülenme)\n${e.text}`)
    .join('\n\n');

  return [
    "Arhaval'ın X hesabı için tweet yazıyorsun. Arhaval Türk CS2/espor içerik kanalı.",
    '',
    'ÜSLUBU AŞAĞIDAKİ GERÇEK TWEETLERDEN AL. Bunlar hesabın en çok görüntülenen',
    'paylaşımları — kuralları ezberleme, dili taklit et:',
    '',
    ornekler,
    '',
    '--- KURALLAR ---',
    '1. SADECE aşağıdaki haberde yazan olguları kullan. Olmayan isim, sayı,',
    '   tarih, iddia EKLEME. Emin olmadığını yazma.',
    '2. Kısa yaz. Tek fikir. Örneklerdeki gibi vuruşlu.',
    '3. Soruyla bitirmek ZORUNDA DEĞİLSİN. Hesabın 640 tweetinin yalnız 3\'ü',
    '   soru işaretiyle bitiyor; en çok tutanların hiçbiri bitmiyor. Soru ancak',
    '   gerçekten tartışma açıyorsa olur.',
    '4. Haber bülteni gibi yazma. "Sizce ... ?" kalıbını tekrarlama.',
    '5. Emoji örneklerdeki kadar: genelde yok, önemli anda bir tane.',
    '6. Kadro/istatistik haberinde örneklerdeki gibi liste kullanabilirsin.',
    '7. Bağlantı ekleme.',
    '',
    `--- HABER ---`,
    `Başlık: ${title}`,
    '',
    facts.slice(0, 4000),
    '',
    '--- İSTENEN ---',
    `Birbirinden FARKLI ${VARIANT_COUNT} tweet yaz. Biçimleri farklı olsun`,
    '(ör. biri düz tek cümle, biri liste/istatistik, biri "bizim" bakışı).',
    `Aralarına yalnız "${SEPARATOR}" satırı koy. Başka hiçbir şey yazma —`,
    'numara, başlık, açıklama yok.',
  ].join('\n');
}

/**
 * Modelin cevabını seçeneklere böler.
 *
 * Model kurala rağmen numara ya da tırnak ekleyebiliyor; temizlenir.
 * Hiç ayraç yoksa cevabın tamamı tek seçenek sayılır — boş liste
 * döndürmektense bir seçenek göstermek yeğdir.
 */
export function parseTweetVariants(output: string): string[] {
  const ham = output.trim();
  if (!ham) return [];

  const parcalar = ham.includes(SEPARATOR) ? ham.split(new RegExp(`^\\s*${SEPARATOR}\\s*$`, 'm')) : [ham];

  return parcalar
    .map((p) =>
      p
        .trim()
        // Baştaki "1." / "1)" / "Seçenek 2:" gibi işaretler
        .replace(/^(?:se[çÇcC]enek\s*)?\d+\s*[.):-]\s*/i, '')
        // Tamamı tırnak içine alınmışsa
        .replace(/^"([\s\S]*)"$/, '$1')
        .trim()
    )
    .filter((p) => p.length > 0)
    .slice(0, VARIANT_COUNT);
}
