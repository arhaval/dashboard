/**
 * İçerik Stüdyosu'nun ortak sözlüğü: format, karar ve red gerekçesi adları.
 * Sunucu, arayüz ve Grok'a giden geri bildirim aynı yerden okur.
 */

import type { VideoFormat } from '@/lib/ingest/video-ideas';

export const VIDEO_FORMAT_LABELS: Record<VideoFormat, string> = {
  REELS: 'Instagram Reels',
  SHORTS: 'YouTube Shorts',
  YOUTUBE_LONG: 'YouTube uzun video',
};

/** Editör kararı; NULL ayrı bir durumdur: karar VERİLMEDİ. */
export const DECISIONS = ['shoot', 'research', 'archive', 'reject'] as const;
export type VideoDecision = (typeof DECISIONS)[number];

export const DECISION_LABELS: Record<VideoDecision, string> = {
  shoot: 'Çekelim',
  research: 'Araştırılacak',
  archive: 'Arşive al',
  reject: 'Reddet',
};

export const REJECT_REASONS = [
  'ilgi_cekici_degil',
  'daha_once_islendi',
  'goruntu_yok',
  'kaynak_yetersiz',
  'guncelligini_kaybetti',
  'kitleye_uygun_degil',
  'maliyet_yuksek',
  'diger',
] as const;
export type RejectReason = (typeof REJECT_REASONS)[number];

export const REJECT_LABELS: Record<RejectReason, string> = {
  ilgi_cekici_degil: 'İlgi çekici değil',
  daha_once_islendi: 'Daha önce işlendi',
  goruntu_yok: 'Görüntü bulunamadı',
  kaynak_yetersiz: 'Kaynak yetersiz',
  guncelligini_kaybetti: 'Güncelliğini kaybetti',
  kitleye_uygun_degil: 'Arhaval kitlesine uygun değil',
  maliyet_yuksek: 'Üretim maliyeti yüksek',
  diger: 'Diğer',
};

/** Üretim durumu. Yalnız "Çekelim" denmiş öneride anlamlıdır. */
export const STAGES = ['NEW', 'PRODUCTION', 'PUBLISHED'] as const;
export type VideoStage = (typeof STAGES)[number];

export const STAGE_LABELS: Record<VideoStage, string> = {
  NEW: 'Masada',
  PRODUCTION: 'Üretimde',
  PUBLISHED: 'Yayınlandı',
};

export const VERIFICATION_LABELS = {
  DOGRULANDI: 'Doğrulandı',
  KISMEN: 'Kısmen doğrulandı',
  DOGRULANMADI: 'Doğrulanmadı',
} as const;

export const DIFFICULTY_LABELS = {
  DUSUK: 'Düşük',
  ORTA: 'Orta',
  YUKSEK: 'Yüksek',
} as const;

export const TIMELINESS_LABELS = {
  ANLIK: 'Anlık',
  BU_HAFTA: 'Bu hafta',
  ZAMANSIZ: 'Zamansız',
} as const;
