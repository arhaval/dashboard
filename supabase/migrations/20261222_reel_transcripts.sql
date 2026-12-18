-- Reels seslendirmesinin yazıya dökümü: gerçek açılış cümlesi ile geçme oranı
-- (skip_rate) yan yana gelsin, İçerik Motoru tutan açılışlardan öğrensin.
-- Yazan: /api/cron/content-insights. Yalnız sütun ekler; tekrar çalıştırmak zararsızdır.
-- transcribed_at dolu, transcript boşsa: video alınamadı ya da konuşma yok.

ALTER TABLE public.instagram_media
  ADD COLUMN IF NOT EXISTS transcript TEXT,
  ADD COLUMN IF NOT EXISTS transcribed_at TIMESTAMPTZ;
