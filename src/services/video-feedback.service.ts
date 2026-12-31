/**
 * Grok'a geri bildirim: yayınlanmış videolarımızın sonucundan çıkan dersler.
 * Grok ertesi gün öneri üretmeden önce `/api/ingest/video-ogrenilenler`den okur.
 *
 * Ne GİRMEZ: ekip, ücret, karar sahibi, finans, kişisel bilgi. Yalnız
 * platformlarda zaten herkese açık olan sayılar ve masanın kendi kararları
 * (başlık + gerekçe) çıkar.
 *
 * Yapay zekâ çağrısı YOK: her şey mevcut tablolardan, yerel hesapla.
 */

import { createAdminClient } from '@/lib/supabase/admin';
import { videoPerformanceService } from '@/services/video-performance.service';
import { instagramPerformanceService } from '@/services/instagram-performance.service';
import { toPerfItems } from '@/app/(dashboard)/icerik-performansi/what-works.adapter';
import { MIN_AGE_DAYS, WINDOW_DAYS, median, whatWorks } from '@/lib/what-works';
import { OPENING_GOOD, firstSentence } from '@/lib/content-forecast';
import {
  coveredTopics,
  durationBands,
  openingStats,
  subscriberDrivers,
  thinTopics,
  type TimedItem,
} from '@/lib/video-lessons';
import { REJECT_LABELS, VIDEO_FORMAT_LABELS } from '@/lib/video-desk';

/** Örnek olarak gösterilecek en iyi / en kötü içerik sayısı. */
const EXAMPLES = 8;
/** Masanın kararlarından gösterilecek en fazla kayıt. */
const DECISIONS = 40;

const round = (n: number) => Math.round(n * 100) / 100;

/** Grok'un öneri üretirken uyacağı kurallar; dersler kural değil eğilimdir. */
const RULES = [
  'Bunlar eğilimdir, kural değil: konu gerçekten güçlüyse zayıf listede olsa da getir.',
  'islenen_konular bir yasak listesi değil, doluluk raporudur: aynı olayı yeniden getirme, ama aynı KONUDA yeni bir olay getirebilirsin.',
  'eksik_arastirma hakkında veri olmayan konulardır; oraya içerik üretmek öğrenme boşluğunu kapatır.',
  'reddedilenler listesindeki gerekçeye bak: "görüntü bulunamadı" diyen bir konuyu görüntü kaynağı göstermeden yeniden getirme.',
  'Tutan anlatımı taklit etmek için söz, sayı ya da iddia uydurma; yalnız kaynakta geçeni yaz.',
  'olcemediklerimiz listesindeki metrikleri öneride gerekçe olarak kullanma: o sayılar bizde yok.',
  'X Masası\'ndaki başarı video başarısı değildir; X yalnız yardımcı sinyaldir.',
];

/**
 * Ölçemediğimiz metrikler. Grok bunları gerekçe diye kullanmasın; panel de
 * "veri yok" ile "sıfır"ı karıştırmasın diye açıkça yazılır.
 */
const MISSING = [
  'Instagram Reels takipçi kazanımı: Meta Reels için `follows` vermiyor (144 Reels\'in hepsinde boş).',
  'Instagram Reels izleyici tutma eğrisi: API\'de yok. Elimizdeki tek vekil ilk 3 saniyede geçenlerin oranı.',
  'YouTube gösterim ve tıklanma oranı: Analytics API bu ikisini vermiyor (yalnız Studio / Reporting API).',
  'YouTube seslendirme dökümü: içeriklerin çok azında var, bu yüzden açılış dersi pratikte Reels\'ten çıkıyor.',
];

export const videoFeedbackService = {
  async getLessons(now: Date = new Date()) {
    const db = createAdminClient();
    // Süre, döküm ve abone alanları skorlu servislerin seçiminde YOK; onları
    // genişletmek İçerik Performansı sayfasını da yavaşlatırdı. Burada ayrıca
    // ve yalnız gereken üç kolon çekiliyor.
    const [videos, media, igEk, ytEk, kararlar] = await Promise.all([
      // Admin istemcisi ŞART: bu uç oturumsuz çağrılıyor, RLS altında
      // oturumsuz okuma sessizce boş döner.
      videoPerformanceService.getAllScored(db),
      instagramPerformanceService.getAllScored(db),
      db.from('instagram_media').select('media_id, duration_seconds, transcript'),
      db.from('video_performance').select('video_id, duration_seconds, subscribers_gained'),
      db
        .from('video_ideas')
        .select('id, title, format, decision, reject_reason, decision_note, stage, created_at, decided_at')
        .order('created_at', { ascending: false })
        .limit(DECISIONS * 3),
    ]);

    const items = toPerfItems(videos, media);
    const works = whatWorks(items, now.getTime());

    // Kat hesabı "Ne tutuyor?"la AYNI: içerik kendi formatının ortancasına
    // bölünür. Burada yeniden hesaplanıyor çünkü süre ve açılış kırılımı
    // içerik başına katı istiyor, whatWorks yalnız grup katını döndürüyor.
    const olgun = items.filter((i) => {
      const age = (now.getTime() - Date.parse(i.publishedAt)) / 86_400_000;
      return age >= MIN_AGE_DAYS && age <= WINDOW_DAYS;
    });
    const ortanca = new Map<string, number>();
    for (const kind of new Set(olgun.map((i) => i.kind))) {
      ortanca.set(kind, median(olgun.filter((i) => i.kind === kind).map((i) => i.views)));
    }
    const katli = olgun
      .filter((i) => (ortanca.get(i.kind) ?? 0) > 0)
      .map((i) => ({ ...i, ratio: i.views / (ortanca.get(i.kind) as number) }));

    // Süre: iki tablodan da gelir.
    const igSatir = (igEk.data ?? []) as { media_id: string; duration_seconds: number | null; transcript: string | null }[];
    const ytSatir = (ytEk.data ?? []) as { video_id: string; duration_seconds: number | null; subscribers_gained: number | null }[];
    const sureOf = new Map<string, number | null>([
      ...ytSatir.map((v) => [`yt:${v.video_id}`, v.duration_seconds] as const),
      ...igSatir.map((m) => [`ig:${m.media_id}`, m.duration_seconds] as const),
    ]);
    const timed: TimedItem[] = katli.map((i) => ({ ...i, durationSeconds: sureOf.get(i.id) ?? null }));

    // Açılış: yalnız dökümü olan içerik.
    const dokum = new Map<string, string | null>(igSatir.map((m) => [`ig:${m.media_id}`, m.transcript ?? null]));
    const acilis = katli
      .filter((i) => dokum.get(i.id))
      .map((i) => ({ ratio: i.ratio, opening: firstSentence(dokum.get(i.id) as string) }));

    const ornek = (list: typeof katli) =>
      list.map((i) => ({
        baslik: i.title.slice(0, 120),
        format: i.kind,
        kat: round(i.ratio),
        izlenme: i.views,
        url: i.url,
      }));
    const sirali = [...katli].sort((a, b) => b.ratio - a.ratio);
    const aboneOf = new Map(ytSatir.map((v) => [v.video_id, v.subscribers_gained]));

    const kararSatirlari = (kararlar.data ?? []) as {
      title: string; format: string; decision: string | null;
      reject_reason: string | null; decision_note: string | null; stage: string; decided_at: string | null;
    }[];

    return {
      guncellenme: now.toISOString(),
      kapsam: {
        olculen_icerik: katli.length,
        pencere_gun: WINDOW_DAYS,
        olgunluk_gun: MIN_AGE_DAYS,
        not: 'Canlı yayın hesaba girmez. Kat, içeriğin KENDİ formatının ortancasına göredir.',
      },
      tutan_konular: works.works.map((g) => ({ konu: g.label, grup: g.group, kat: round(g.ratio), ornek: g.count })),
      zayif_konular: works.fails.map((g) => ({ konu: g.label, grup: g.group, kat: round(g.ratio), ornek: g.count })),
      formatlar: works.formats.map((f) => ({
        format: f.label,
        ornek: f.count,
        ortanca_izlenme: f.medianViews,
        tutma_orani: round(f.hitRate),
        cakilma_orani: round(f.flopRate),
      })),
      sure_bandlari: durationBands(timed).map((b) => ({
        band: b.label, ornek: b.count, kat: b.ratio == null ? null : round(b.ratio), yeterli: b.enough,
      })),
      acilislar: {
        kapsam: 'Yalnız seslendirmesi yazıya dökülmüş Instagram Reels.',
        olculen: acilis.length,
        gruplar: openingStats(acilis, OPENING_GOOD).map((g) => ({
          acilis: g.label, ornek: g.count, kat: g.ratio == null ? null : round(g.ratio), yeterli: g.enough,
        })),
      },
      en_iyi: ornek(sirali.slice(0, EXAMPLES)),
      en_kotu: ornek(sirali.slice(-EXAMPLES).reverse()),
      abone_getirenler: {
        kapsam: 'Yalnız YouTube; Instagram Reels için veri yok.',
        liste: subscriberDrivers(
          videos
            .filter((v) => v.content_type !== 'live')
            .map((v) => ({
              title: v.title,
              url: `https://www.youtube.com/watch?v=${v.video_id}`,
              gained: aboneOf.get(v.video_id) ?? null,
              views: v.view_count,
            })),
          EXAMPLES
        ),
      },
      islenen_konular: {
        son_30_gun: coveredTopics(items, 30, now.getTime()),
        son_90_gun: coveredTopics(items, 90, now.getTime()),
      },
      eksik_arastirma: thinTopics(items),
      reddedilenler: kararSatirlari
        .filter((r) => r.decision === 'reject')
        .slice(0, DECISIONS)
        .map((r) => ({
          baslik: r.title,
          format: VIDEO_FORMAT_LABELS[r.format as keyof typeof VIDEO_FORMAT_LABELS] ?? r.format,
          gerekce: r.reject_reason ? REJECT_LABELS[r.reject_reason as keyof typeof REJECT_LABELS] ?? r.reject_reason : null,
          not: r.decision_note,
          tarih: r.decided_at,
        })),
      uretimdekiler: kararSatirlari
        .filter((r) => r.stage === 'PRODUCTION')
        .slice(0, DECISIONS)
        .map((r) => ({
          baslik: r.title,
          format: VIDEO_FORMAT_LABELS[r.format as keyof typeof VIDEO_FORMAT_LABELS] ?? r.format,
        })),
      olcemediklerimiz: MISSING,
      kurallar: RULES,
    };
  },
};
