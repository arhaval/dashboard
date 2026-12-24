/**
 * X Masası "Özel içerik": yalnız bizde çıkan tweet fikirleri. Saf katman;
 * testi `scripts/check-x-series.ts`.
 *
 *   Karne   Türk oyuncu ve takımların dönem sayıları (arhaval.com maç kayıtları).
 *           Yıl sonunda (15 Aralık – 10 Ocak) bütün yıl, diğer zaman son 30 gün.
 *   Sen kur Takipçiye soru (`src/constants/x-questions.ts`).
 *
 * Kullanılan ya da geçilen fikir bir daha önerilmez: anahtarı `ideas.source_url`
 * alanında durur (tekil). Sayılar elle yazılmaz ve tahmin edilmez; eksik
 * istatistikli maç ortalamaya girmez, bu da fikrin altında yazar.
 */

import { z } from 'zod';
import { X_QUESTIONS, type QuestionGroup } from '@/constants/x-questions';
import type { KarneVeri } from '@/lib/validations/gorsel';
import { todayTR, trDayOf, weekStartOf } from '@/lib/utils/dates';

/** `ideas.source` değeri; haberlerinki 'grok'. */
export const SERIES_SOURCE = 'ozel';
export const SERIES_KEY = /^ozel:(karne|soru):[a-z0-9:@._-]{1,120}$/;
/** Her seri için bir haftada gösterilen fikir. */
export const IDEAS_PER_SERIES = 3;

export type SeriesKind = 'karne' | 'soru';

export interface SeriesIdea {
  key: string;
  kind: SeriesKind;
  title: string;
  tweet: string;
  /** Paylaşmadan önce bilinmesi gereken: sayılar nereden, ne eksik. */
  notes: string[];
  /** Görsel şablonunun verisi; soruda yok. */
  card: KarneVeri | null;
}

// ── arhaval.com verisi ──────────────────────────────────────────────────────

/** Uç: tahmin reposu, src/app/api/gorsel/oyuncu-maclari. */
export const seriesMatchSchema = z.object({
  id: z.string(),
  baslangic: z.string().nullable(),
  takim: z.string(),
  slug: z.string().nullable(),
  rakip: z.string(),
  turnuva: z.string().nullable(),
  kazandi: z.boolean(),
  raunt: z.number(),
  /** false: istatistik eksik; oyuncular boş gelir. */
  tam: z.boolean(),
  oyuncular: z.array(z.object({
    nick: z.string(), ulke: z.string().nullable(), k: z.number(), d: z.number(), adr: z.number(), rating: z.number(),
  })),
});
export const seriesMatchListSchema = z.object({ maclar: z.array(seriesMatchSchema) });
export type SeriesMatch = z.infer<typeof seriesMatchSchema>;

// ── Dönem ───────────────────────────────────────────────────────────────────

export interface SeriesPeriod {
  /** Anahtardaki dönem: "2026" ya da "2027-03". */
  id: string;
  year: number | null;
  /** arhaval.com'dan kaç günlük maç istenir. */
  days: number;
  /** Karnesi çıkacak oyuncu ve takımın en az maçı. */
  minMatches: number;
}

export function periodOf(now: Date): SeriesPeriod {
  const today = todayTR(now);
  const year = Number(today.slice(0, 4));
  const md = today.slice(5);
  const target = md >= '12-15' ? year : md <= '01-10' ? year - 1 : null;
  if (target) return { id: String(target), year: target, days: 366, minMatches: 25 };
  return { id: today.slice(0, 7), year: null, days: 30, minMatches: 5 };
}

const inPeriod = (m: SeriesMatch, p: SeriesPeriod) =>
  m.baslangic != null && (p.year == null || trDayOf(m.baslangic).startsWith(`${p.year}-`));

// ── Hesap ───────────────────────────────────────────────────────────────────

const keyPart = (s: string) => s.toLowerCase().replace(/ı/g, 'i').normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** HLTV'de iyi maç sayılan rating. */
export const GOOD_RATING = 1.2;

export interface PlayerSeason {
  nick: string;
  team: string;
  matches: number;
  wins: number;
  /** Rating'i 1.20 ve üstü olan maç sayısı. */
  good: number;
  best: { rating: number; opponent: string };
}

/**
 * Türk oyuncuların takım takım dönemi, en iyi maçı yüksek olan önce.
 *
 * Rating ORTALAMASI bilerek yok: HLTV'nin yıllık rating'i harita ve raunt
 * ağırlıklı, bizdeki maç ortalaması ondan 0,01–0,04 sapıyor. Hesap 24 Aralık
 * 2026'da HLTV sayılarını paylaştı; bizimki onunla çelişirdi. Tek maçın rating'i
 * HLTV'nin yazdığı sayının kendisidir.
 */
export function playerSeasons(matches: SeriesMatch[]): PlayerSeason[] {
  const groups = new Map<string, { m: SeriesMatch; p: SeriesMatch['oyuncular'][number] }[]>();
  for (const m of matches) {
    for (const p of m.oyuncular) {
      if (p.ulke !== 'tr') continue;
      const key = `${p.nick}@${m.takim}`;
      groups.set(key, [...(groups.get(key) ?? []), { m, p }]);
    }
  }
  return [...groups.values()].map((rows) => {
    const best = rows.reduce((a, b) => (b.p.rating > a.p.rating ? b : a));
    return {
      nick: rows[0].p.nick,
      team: rows[0].m.takim,
      matches: rows.length,
      wins: rows.filter((r) => r.m.kazandi).length,
      good: rows.filter((r) => r.p.rating >= GOOD_RATING).length,
      best: { rating: best.p.rating, opponent: best.m.rakip },
    };
  }).sort((a, b) => b.best.rating - a.best.rating || a.nick.localeCompare(b.nick));
}

export interface TeamSeason {
  team: string;
  matches: number;
  complete: number;
  wins: number;
  losses: number;
  longestStreak: number;
}

export function teamSeasons(matches: SeriesMatch[]): TeamSeason[] {
  const groups = new Map<string, SeriesMatch[]>();
  for (const m of matches) groups.set(m.takim, [...(groups.get(m.takim) ?? []), m]);
  return [...groups].map(([team, list]) => {
    let streak = 0;
    let longestStreak = 0;
    for (const m of [...list].sort((a, b) => (a.baslangic ?? '').localeCompare(b.baslangic ?? ''))) {
      streak = m.kazandi ? streak + 1 : 0;
      longestStreak = Math.max(longestStreak, streak);
    }
    const wins = list.filter((m) => m.kazandi).length;
    return { team, matches: list.length, complete: list.filter((m) => m.tam).length, wins, losses: list.length - wins, longestStreak };
  }).sort((a, b) => b.wins / b.matches - a.wins / a.matches);
}

// ── Fikirler ────────────────────────────────────────────────────────────────

/** Tweet'lerimizde konu katları ("wicadia" → 2,2). İlgi görenin karnesi önce gelir. */
export type Interest = Record<string, number>;

function interestIn(name: string, interest: Interest): number {
  const lower = name.toLowerCase();
  const hit = Object.entries(interest).find(([label]) => lower === label || lower.startsWith(`${label} `));
  return hit?.[1] ?? 1;
}

const SOURCE_NOTE = 'Sayılar arhaval.com maç kayıtlarından. Orada olmayan maç sayılmaz.';

const heading = (p: SeriesPeriod) => (p.year ? `${p.year} karnesi` : 'Son 30 gün');
const cardHeading = (p: SeriesPeriod) => (p.year ? `${p.year} KARNESİ` : 'SON 30 GÜN');
const upper = (s: string) => s.toLocaleUpperCase('en-US');

function playerIdea(p: PlayerSeason, period: SeriesPeriod, team: TeamSeason | undefined): SeriesIdea {
  const missing = team ? team.matches - team.complete : 0;
  return {
    key: `ozel:karne:oyuncu:${keyPart(p.nick)}@${keyPart(p.team)}:${period.id}`,
    kind: 'karne',
    title: `${p.nick} · ${heading(period)}`,
    tweet: [
      `🇹🇷 ${p.nick} · ${heading(period)}`,
      `${p.team} formasıyla:\n\n• ${p.matches} maç, ${p.wins} galibiyet${p.good > 0 ? `\n• ${p.good} maçta 1.20 ve üstü rating` : ''}\n• En iyi maçı: ${p.best.rating.toFixed(2)}, ${p.best.opponent} karşısında`,
      period.year ? 'Bu yıla 10 üzerinden kaç verirsin?' : 'Bu döneme 10 üzerinden kaç verirsin?',
    ].join('\n\n'),
    notes: [SOURCE_NOTE, ...(missing > 0 ? [`${p.team} takımının ${missing} maçında istatistik eksik; o maçlar sayılmadı.`] : [])],
    card: {
      tur: 'oyuncu',
      ust: cardHeading(period),
      baslik: p.nick,
      alt: upper(p.team),
      one: { deger: p.best.rating.toFixed(2), etiket: `En iyi maçının rating'i · ${p.best.opponent}` },
      kutular: [
        { etiket: 'Maç', deger: String(p.matches) },
        { etiket: 'Galibiyet', deger: String(p.wins) },
        { etiket: '1.20+ rating\'li maç', deger: String(p.good) },
      ],
      satirlar: [],
    },
  };
}

function teamIdea(t: TeamSeason, period: SeriesPeriod, players: PlayerSeason[]): SeriesIdea {
  const pct = Math.round((t.wins / t.matches) * 100);
  // Liste en iyi maça göre sıralı; takımın ilk oyuncusu yılın performansını yapandır.
  const lead = players.find((p) => p.team === t.team);
  const leadLine = lead ? `\n• Bir Türk oyuncunun en iyi maçı: ${lead.nick}, ${lead.best.rating.toFixed(2)} rating` : '';
  return {
    key: `ozel:karne:takim:${keyPart(t.team)}:${period.id}`,
    kind: 'karne',
    title: `${t.team} · ${heading(period)}`,
    tweet: [
      `📊 ${t.team} · ${heading(period)}`,
      `• ${t.matches} maç: ${t.wins} galibiyet, ${t.losses} mağlubiyet\n• Kazanma oranı: %${pct}\n• En uzun galibiyet serisi: ${t.longestStreak} maç${leadLine}`,
      period.year ? 'Sizce başarılı bir yıl mıydı?' : 'Sizce gidişat nasıl?',
    ].join('\n\n'),
    notes: [SOURCE_NOTE, ...(lead && t.matches > t.complete ? [`${t.matches - t.complete} maçın oyuncu istatistiği eksik; "en iyi maç" kalanlardan.`] : [])],
    card: {
      tur: 'takim',
      ust: cardHeading(period),
      baslik: upper(t.team),
      alt: `${t.matches} MAÇ`,
      one: { deger: `${t.wins}-${t.losses}`, etiket: 'Galibiyet – mağlubiyet' },
      kutular: [
        { etiket: 'Kazanma oranı', deger: `%${pct}` },
        { etiket: 'En uzun seri', deger: `${t.longestStreak} maç` },
        ...(lead ? [{ etiket: `En iyi: ${lead.nick}`, deger: lead.best.rating.toFixed(2) }] : []),
      ],
      satirlar: [],
    },
  };
}

const RANK_COUNT = 5;

/** Dönemin en yüksek rating'li maçları, oyuncu başına bir tane. */
function rankingIdea(players: PlayerSeason[], period: SeriesPeriod): SeriesIdea | null {
  const top = players.filter((p, i) => players.findIndex((x) => x.nick === p.nick) === i).slice(0, RANK_COUNT);
  if (top.length < RANK_COUNT) return null;
  const when = period.year ? String(period.year) : 'Son 30 gün';
  return {
    key: `ozel:karne:siralama:${period.id}`,
    kind: 'karne',
    title: `En iyi 5 Türk performansı · ${when}`,
    tweet: [
      `📊 ${when} · Türk takımlarında bir maçta en yüksek rating alan Türk oyuncular:`,
      top.map((p, i) => `${i + 1}. ${p.nick} ${p.best.rating.toFixed(2)} (${p.best.opponent})`).join('\n'),
      'Hangisini canlı izledin?',
    ].join('\n\n'),
    notes: [SOURCE_NOTE, 'Alt kademe turnuvalar da var; yabancı takımda oynayan Türk oyuncular yok.', 'İstatistiği eksik maçlar listeye giremez; paylaşmadan önce akla gelen bir maç eksik mi bak.'],
    card: {
      tur: 'liste',
      ust: cardHeading(period),
      baslik: 'TÜRK PERFORMANSLARI',
      alt: 'BİR MAÇTA EN YÜKSEK RATING',
      kutular: [],
      satirlar: top.map((p) => ({ ad: p.nick, alt: `${upper(p.team)} – ${upper(p.best.opponent)}`, deger: p.best.rating.toFixed(2) })),
    },
  };
}

/**
 * Sıradaki karneler: bir oyuncu, bir sıralama, bir takım; kullanılan türün yerini
 * sıradaki oyuncu ve takımlar alır. İlgi gören isim önce, sonra en iyi maçı yüksek olan.
 */
export function karneIdeas(all: SeriesMatch[], now: Date, used: ReadonlySet<string>, interest: Interest): SeriesIdea[] {
  const period = periodOf(now);
  const matches = all.filter((m) => inPeriod(m, period));
  const teams = teamSeasons(matches);
  const byInterest = <T>(list: T[], name: (x: T) => string) =>
    [...list].sort((a, b) => interestIn(name(b), interest) - interestIn(name(a), interest));

  const inTeam = playerSeasons(matches);
  const players = byInterest(inTeam.filter((p) => p.matches >= period.minMatches), (p) => p.nick)
    .map((p) => playerIdea(p, period, teams.find((t) => t.team === p.team)));
  const teamIdeas = byInterest(teams.filter((t) => t.matches >= period.minMatches), (t) => t.team)
    .map((t) => teamIdea(t, period, inTeam));
  const ranking = rankingIdea(inTeam, period);

  const open = (list: SeriesIdea[]) => list.filter((i) => !used.has(i.key));
  const [p, t, r] = [open(players), open(teamIdeas), open(ranking ? [ranking] : [])];
  return [...p.slice(0, 1), ...r, ...t.slice(0, 1), ...p.slice(1), ...t.slice(1)].slice(0, IDEAS_PER_SERIES);
}

const DAY_MS = 86_400_000;
const GROUPS: QuestionGroup[] = ['kur', 'sec', 'anlat'];

/** Her gruptan bir soru; hafta değişince sıradaki gelir. Yıl sonunda önce yıl soruları. */
export function questionIdeas(now: Date, used: ReadonlySet<string>): SeriesIdea[] {
  const week = Math.floor(Date.parse(weekStartOf(todayTR(now))) / DAY_MS / 7);
  const yearEnd = periodOf(now).year != null;
  return GROUPS.flatMap((group) => {
    const open = X_QUESTIONS.filter((q) => q.group === group && (yearEnd || !q.yearEnd) && !used.has(`ozel:soru:${q.id}`));
    const pool = yearEnd && open.some((q) => q.yearEnd) ? open.filter((q) => q.yearEnd) : open;
    if (pool.length === 0) return [];
    const q = pool[week % pool.length];
    return [{ key: `ozel:soru:${q.id}`, kind: 'soru' as const, title: q.title, tweet: q.text, notes: [`Görsel: ${q.visual}.`], card: null }];
  });
}

// ── Seçilenler ──────────────────────────────────────────────────────────────

/** Karar verilmiş fikir (`ideas`, source = 'ozel'). */
export interface SeriesRow {
  id: string;
  key: string;
  title: string;
  tweet: string;
  decision: 'take' | 'skip';
  decidedAt: string;
}

export const seriesKindOf = (key: string): SeriesKind => (key.startsWith('ozel:karne:') ? 'karne' : 'soru');

/** Bu hafta (Pazartesiden beri) o seriden seçilen fikir. */
export function pickedThisWeek<T extends SeriesRow>(rows: T[], kind: SeriesKind, now: Date): T | null {
  const monday = weekStartOf(todayTR(now));
  return rows.find((r) => r.decision === 'take' && seriesKindOf(r.key) === kind && trDayOf(r.decidedAt) >= monday) ?? null;
}
