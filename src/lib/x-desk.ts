/**
 * X Masası'nın hesabı. Saf katman: veritabanı bilmez, veriyi servis verir.
 * Testi `scripts/check-x-desk.ts`.
 *
 * Ölçü "Ne tutuyor?" ile AYNI yöntem (src/lib/what-works.ts): bir tweet'in
 * görüntülenmesi, aynı türdeki tweet'lerin ortancasına bölünür → "kat".
 * Bir grubun katı, tweet'lerinin katlarının ortancasıdır. Yeni bir ölçü icat
 * edilmedi; panel iki yerde iki farklı "başarı" tanımı kullanmasın.
 *
 * Tür içinde kıyaslamanın sebebi: yanıt tweet'leri normal tweet'in onda biri
 * kadar gösterim alıyor. Hepsi tek havuzda kıyaslansa her yanıt "tutmadı",
 * her normal tweet "tuttu" çıkardı — ölçü tweet'in kendisini değil türünü
 * ölçmüş olurdu.
 */

import {
  CONTENT_TOPICS,
  TOPIC_GROUP_LABELS,
  type TopicGroup,
} from '@/constants/content-topics';
import { median, prepareForTopics, preparedMentionsTopic } from '@/lib/what-works';
import { trDayOf } from '@/lib/utils/dates';

export type XPostType = 'normal' | 'reply' | 'quote';
export type XMediaType = 'none' | 'photo' | 'video' | 'animated_gif';

export interface TweetRow {
  tweet_id: string;
  tweet_url: string;
  text: string;
  /** ISO-8601 UTC. */
  posted_at: string;
  post_type: XPostType;
  is_thread: boolean;
  has_media: boolean;
  media_type: XMediaType;
  impressions: number | null;
  likes: number | null;
  replies: number | null;
  reposts: number | null;
  quotes: number | null;
  bookmarks: number | null;
  /** Tweet'in çıktığı haber ve bağın türü (`news-match.ts`). */
  news_id?: string | null;
  news_match?: TweetNewsMatch | null;
}

export type TweetNewsMatch = 'draft' | 'story' | 'manual' | 'rejected';

/**
 * Bir tweet'in sayıları ne kadar sürede oturur. Reels'te 14 gün bekleniyor,
 * X'te gösterimlerin neredeyse tamamı ilk iki günde geliyor; 14 gün beklemek
 * son iki haftayı ölçünün tamamen dışında bırakırdı.
 */
export const SETTLE_HOURS = 48;
/** Geriye bakılan süre. */
export const WINDOW_DAYS = 180;
/** Bir grubun sonuç sayılması için gereken en az tweet. */
export const MIN_GROUP = 10;
/** Türünün ortancasının bu katı ve üstü: "tuttu". */
export const HIT_RATIO = 2;
/** Grup bu katın üstündeyse tutan, altındaysa tutmayan sayılır. */
export const WORKS_RATIO = 1.2;
export const FAILS_RATIO = 0.8;

const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

export const POST_TYPE_LABELS: Record<XPostType, string> = {
  normal: 'Normal tweet',
  reply: 'Yanıt',
  quote: 'Alıntı',
};

export const MEDIA_TYPE_LABELS: Record<XMediaType, string> = {
  none: 'Yalnız yazı',
  photo: 'Görselli',
  video: 'Videolu',
  animated_gif: 'GIF',
};

/** Tweet'in aldığı toplam etkileşim. */
export function engagementOf(t: TweetRow): number {
  return (
    (t.likes ?? 0) + (t.replies ?? 0) + (t.reposts ?? 0) + (t.quotes ?? 0) + (t.bookmarks ?? 0)
  );
}

// ── Günlük özet ─────────────────────────────────────────────────────────────

export interface DaySummary {
  /** Türkiye günü, YYYY-MM-DD. */
  day: string;
  tweets: number;
  impressions: number;
  engagements: number;
}

/**
 * Bir Türkiye gününün özeti.
 *
 * Gün sınırı Türkiye saatiyle: posted_at UTC duruyor, gece 01:00'de atılan
 * tweet UTC'de bir önceki güne düşüyor. "Bugün kaç tweet attık" sorusunun
 * cevabı kullanıcının gününe göre olmalı.
 */
export function daySummary(rows: TweetRow[], day: string): DaySummary {
  const gun = rows.filter((t) => trDayOf(t.posted_at) === day);
  return {
    day,
    tweets: gun.length,
    impressions: gun.reduce((s, t) => s + (t.impressions ?? 0), 0),
    engagements: gun.reduce((s, t) => s + engagementOf(t), 0),
  };
}

// ── Çekiliş ─────────────────────────────────────────────────────────────────

/** "çekilişle değil" gibi olumsuz geçişler sayılmaz. */
const GIVEAWAY = /çekiliş(i|e)|hediye (ediyoruz|edeceğiz)|hediyeler dağıt/i;
/** RT ve etiket şartı sayıları şişirir; çekiliş ne tuttuğumuzu göstermez. */
export const isGiveaway = (t: { text: string }) => GIVEAWAY.test(t.text);

export interface GiveawayNote extends DaySummary {
  /** Günün ilk çekiliş tweet'inin zamanı ve adresi. */
  at: string;
  url: string;
}

/** Günün etkileşiminin bu kadarını getirmeyen çekiliş (ör. yalnız duyuru) not düşülmez. */
const GIVEAWAY_SHARE = 0.25;

/** Çekilişin sayıları şişirdiği günler. Altına yazılan kendi yanıtlarımız da çekilişe sayılır. */
export function giveawayNotes(rows: TweetRow[], from: string, to: string): GiveawayNote[] {
  const list = inDayRange(rows, from, to).filter(isGiveaway)
    .sort((a, b) => a.posted_at.localeCompare(b.posted_at));
  return [...new Set(list.map((t) => trDayOf(t.posted_at)))].flatMap((day) => {
    const first = list.find((t) => trDayOf(t.posted_at) === day && t.post_type !== 'reply');
    const sum = daySummary(list, day);
    if (!first || sum.engagements < daySummary(rows, day).engagements * GIVEAWAY_SHARE) return [];
    return [{ ...sum, at: first.posted_at, url: first.tweet_url }];
  });
}

// ── Kat hesabı ──────────────────────────────────────────────────────────────

export interface ScoredTweet extends TweetRow {
  /** Türünün ortancasının kaç katı. Ortanca 0 ise null. */
  ratio: number | null;
  engagements: number;
}

/** Sayıları oturmuş ve pencere içindeki tweet'ler; çekilişler hariç. */
export function settledTweets(rows: TweetRow[], now: number = Date.now()): TweetRow[] {
  const enYeni = now - SETTLE_HOURS * HOUR_MS;
  const enEski = now - WINDOW_DAYS * DAY_MS;
  return rows.filter((t) => {
    const at = Date.parse(t.posted_at);
    return at <= enYeni && at >= enEski && !isGiveaway(t);
  });
}

/**
 * Her tweet'e türünün ortancasına göre katını yazar.
 * Gösterimi hiç gelmemiş (null) tweet ölçüye girmez, listede katsız durur.
 */
export function scoreTweets(rows: TweetRow[], now: number = Date.now()): ScoredTweet[] {
  const settled = settledTweets(rows, now);

  const ortancaTur = new Map<XPostType, number>();
  for (const tur of ['normal', 'reply', 'quote'] as XPostType[]) {
    const gosterimler = settled
      .filter((t) => t.post_type === tur && t.impressions != null)
      .map((t) => t.impressions as number);
    ortancaTur.set(tur, median(gosterimler));
  }

  return settled.map((t) => {
    const ortanca = ortancaTur.get(t.post_type) ?? 0;
    return {
      ...t,
      engagements: engagementOf(t),
      ratio: t.impressions == null || ortanca <= 0 ? null : t.impressions / ortanca,
    };
  });
}

/** En çok tutanlar: katı olanlar, büyükten küçüğe. */
export function topTweets(scored: ScoredTweet[], count = 10): ScoredTweet[] {
  return scored
    .filter((t) => t.ratio != null)
    .sort((a, b) => (b.ratio as number) - (a.ratio as number))
    .slice(0, count);
}

/** İki Türkiye günü arasındaki tweet'ler (iki uç da dahil). */
export function inDayRange<T extends { posted_at: string }>(
  rows: T[],
  from: string,
  to: string
): T[] {
  return rows.filter((t) => {
    const g = trDayOf(t.posted_at);
    return g >= from && g <= to;
  });
}

/**
 * Bir aralığın en çok tutan TEK tweet'i.
 *
 * Kat yoksa (ör. hafta içinde hiçbir tweet'in sayısı oturmamışsa) gösterime
 * göre seçilir: ekranda hiç tweet olmamasındansa en çok görüntülenen dursun.
 */
export function bestTweet(scored: ScoredTweet[], from: string, to: string): ScoredTweet | null {
  const aralik = inDayRange(scored, from, to);
  if (aralik.length === 0) return null;
  const katli = aralik.filter((t) => t.ratio != null);
  const havuz = katli.length > 0 ? katli : aralik;
  return [...havuz].sort(
    (a, b) => (b.ratio ?? 0) - (a.ratio ?? 0) || (b.impressions ?? 0) - (a.impressions ?? 0)
  )[0];
}

/**
 * Bir aralığın en çok GÖRÜNTÜLENEN tweet'i.
 *
 * bestTweet "en çok sıçrayan"ı veriyor (kendi türünün kaç katı) ve bu çoğu
 * hafta bir yanıt çıkıyor: yanıtların ortancası düşük olduğu için 7 bin
 * gösterim alan bir yanıt 21 kat yapabiliyor. İkisi farklı soru — biri
 * "hangisi beklenenin üstüne çıktı", diğeri "hangisi en çok kişiye ulaştı".
 */
export function mostViewedTweet(
  scored: ScoredTweet[],
  from: string,
  to: string
): ScoredTweet | null {
  const aralik = inDayRange(scored, from, to).filter((t) => t.impressions != null);
  if (aralik.length === 0) return null;
  return [...aralik].sort((a, b) => (b.impressions ?? 0) - (a.impressions ?? 0))[0];
}

/**
 * Bugünün gidişatı: son günlerin ortancasına göre.
 *
 * Düne kıyaslamak yanıltıyor — dün tek viral tweet varsa bugün hep "kötü"
 * görünür. Ortanca gün, "normal bir günümüz" demek.
 */
export type DayVerdict = 'good' | 'normal' | 'low' | 'pending';

/** Günün bu kadarı geçmeden hüküm verilmez. */
export const MIN_DAY_ELAPSED = 0.25;

export function dayVerdict(
  today: DaySummary,
  recent: DaySummary[],
  /** Türkiye gününün geçen kısmı, 0–1. */
  elapsed = 1
): { verdict: DayVerdict; ratio: number | null } {
  // Gün başındayken hüküm vermek yanlış: sabah 03:00'te her gün "düşük"
  // görünür, çünkü gün henüz yaşanmadı.
  if (elapsed < MIN_DAY_ELAPSED) return { verdict: 'pending', ratio: null };

  const gecmis = recent.filter((d) => d.day !== today.day).map((d) => d.impressions);
  const ortanca = median(gecmis);
  if (ortanca <= 0) return { verdict: 'normal', ratio: null };

  // Yarım günü tam günlerle kıyaslamamak için beklenen değer günün geçen
  // kısmıyla ölçeklenir. Kaba bir yaklaşım — gösterim gün içine düzgün
  // dağılmıyor — ama yarım günü tam güne bölmekten çok daha doğru.
  const beklenen = ortanca * elapsed;
  const ratio = today.impressions / beklenen;
  if (ratio >= WORKS_RATIO) return { verdict: 'good', ratio };
  if (ratio <= FAILS_RATIO) return { verdict: 'low', ratio };
  return { verdict: 'normal', ratio };
}

/** Gece yarısını biraz geçen yükleme hâlâ biten günü ölçer. */
const NIGHT_GRACE_HOURS = 6;

/**
 * Son yüklemenin ölçtüğü gün. Tweet'ler günde bir kez, gece yazılıyor; o
 * yüklemeden sonraki gün için "0 görüntülenme" demek ölçüm değil, veri yokluğu.
 */
export function measuredDay(updatedAt: string): string {
  return trDayOf(new Date(Date.parse(updatedAt) - NIGHT_GRACE_HOURS * HOUR_MS).toISOString());
}

/** Türkiye gününün geçen kısmı, 0–1. */
export function dayElapsed(now: Date = new Date()): number {
  const trSaat = Number(
    new Intl.DateTimeFormat('tr-TR', {
      timeZone: 'Europe/Istanbul', hour: '2-digit', hour12: false,
    }).format(now)
  );
  const trDakika = Number(
    new Intl.DateTimeFormat('tr-TR', {
      timeZone: 'Europe/Istanbul', minute: '2-digit',
    }).format(now)
  );
  return (trSaat * 60 + trDakika) / 1440;
}

// ── Gruplar: ne tarz tweet tutuyor ──────────────────────────────────────────

export type XGroupKind = 'Biçim' | 'Medya' | 'Konu';

export interface XGroupStat {
  key: string;
  label: string;
  kind: XGroupKind;
  count: number;
  /** Grubun katı: tweet'lerinin katlarının ortancası. */
  ratio: number;
  /** Türünün iki katını geçen tweet oranı. */
  hitRate: number;
  /** Grubun topladığı gösterim. Kat "hangi konu tutuyor"u, bu "hangi konu
   *  bize en çok görüntülenme getirdi"yi söyler; ikisi aynı şey değil —
   *  nadir ama çok tutan bir konu katta önde, toplamda geride olur. */
  impressions: number;
  /** Yalnız konularda: 'oyuncu' | 'takim' | 'turnuva' | 'tema'. */
  topicGroup?: TopicGroup;
}

function statOf(
  key: string,
  label: string,
  kind: XGroupKind,
  tweets: ScoredTweet[],
  topicGroup?: TopicGroup
): XGroupStat | null {
  const katlar = tweets.map((t) => t.ratio).filter((r): r is number => r != null);
  if (katlar.length < MIN_GROUP) return null;
  return {
    key,
    label,
    kind,
    count: katlar.length,
    ratio: median(katlar),
    hitRate: katlar.filter((r) => r >= HIT_RATIO).length / katlar.length,
    impressions: tweets.reduce((s, t) => s + (t.impressions ?? 0), 0),
    ...(topicGroup ? { topicGroup } : {}),
  };
}

/** Yalnız konular, topladıkları gösterime göre: "en çok görüntülenme alan konular". */
export function topTopicsByViews(scored: ScoredTweet[], count?: number): XGroupStat[] {
  const hepsi = xGroups(scored)
    .filter((g) => g.kind === 'Konu')
    .sort((a, b) => b.impressions - a.impressions);
  return count == null ? hepsi : hepsi.slice(0, count);
}

export interface TopicSection {
  group: TopicGroup;
  label: string;
  topics: XGroupStat[];
}

/**
 * Konular türüne ayrılmış hâlde: oyuncu / takım / turnuva / tema.
 *
 * Tek listede oyuncu ile turnuva yan yana duruyordu; "hangi oyuncu tutuyor"
 * sorusu "hangi turnuva tutuyor"dan ayrı bir soru. Boş bölüm gösterilmez.
 */
export function topicSections(scored: ScoredTweet[]): TopicSection[] {
  const hepsi = topTopicsByViews(scored);
  const sira: TopicGroup[] = ['oyuncu', 'takim', 'turnuva', 'tema'];
  return sira
    .map((g) => ({
      group: g,
      label: TOPIC_GROUP_LABELS[g],
      topics: hepsi.filter((t) => t.topicGroup === g),
    }))
    .filter((s) => s.topics.length > 0);
}

/**
 * Hangi tarz tweet çalışıyor: biçim (normal/yanıt/alıntı, thread), medya türü
 * ve konu. Konu sözlüğü İçerik Performansı ile ortak (`content-topics.ts`) —
 * yeni konu oraya bir satır, iki yerde birden işler.
 */
export function xGroups(scored: ScoredTweet[]): XGroupStat[] {
  const out: (XGroupStat | null)[] = [];

  for (const tur of ['normal', 'reply', 'quote'] as XPostType[]) {
    out.push(statOf(`type:${tur}`, POST_TYPE_LABELS[tur], 'Biçim', scored.filter((t) => t.post_type === tur)));
  }
  out.push(statOf('thread', 'Thread', 'Biçim', scored.filter((t) => t.is_thread)));

  for (const m of ['none', 'photo', 'video', 'animated_gif'] as XMediaType[]) {
    out.push(statOf(`media:${m}`, MEDIA_TYPE_LABELS[m], 'Medya', scored.filter((t) => t.media_type === m)));
  }

  // Her tweet'in metni BİR KEZ hazırlanır, sonra 25 konuya karşı sınanır.
  // Konu başına yeniden normalleştirmek 1.065 tweet'te 173 ms ediyordu.
  const hazir = scored.map((t) => prepareForTopics(t.text));
  for (const konu of CONTENT_TOPICS) {
    const esleyen = scored.filter((_, i) => preparedMentionsTopic(hazir[i], konu));
    out.push(statOf(`topic:${konu.key}`, konu.label, 'Konu', esleyen, konu.group));
  }

  return out
    .filter((s): s is XGroupStat => s !== null)
    .sort((a, b) => b.ratio - a.ratio);
}

/** Tutan / tutmayan ayrımı; "Ne tutuyor?" ile aynı eşikler. */
export function groupVerdict(ratio: number): 'works' | 'fails' | 'even' {
  if (ratio >= WORKS_RATIO) return 'works';
  if (ratio <= FAILS_RATIO) return 'fails';
  return 'even';
}
