-- İçerik ölçülerinin tamamlanması (Instagram + YouTube).
-- Yalnız sütun ekler; tekrar çalıştırmak zararsızdır. Boş = henüz çekilmedi / API vermiyor.

ALTER TABLE public.instagram_media
  ADD COLUMN IF NOT EXISTS duration_seconds NUMERIC,
  ADD COLUMN IF NOT EXISTS total_watch_seconds NUMERIC,
  ADD COLUMN IF NOT EXISTS follows INTEGER,
  ADD COLUMN IF NOT EXISTS profile_visits INTEGER;

ALTER TABLE public.video_performance
  ADD COLUMN IF NOT EXISTS subscribers_gained INTEGER,
  ADD COLUMN IF NOT EXISTS retention JSONB,
  ADD COLUMN IF NOT EXISTS retention_synced_at TIMESTAMPTZ;

COMMENT ON COLUMN public.instagram_media.duration_seconds IS 'Reels süresi; video dosyasından okunur (API vermiyor).';
COMMENT ON COLUMN public.instagram_media.follows IS 'İçerikten gelen takipçi (yalnız gönderi ve karusel; Reels için API vermiyor).';
COMMENT ON COLUMN public.video_performance.retention IS 'İzlenme eğrisi: [{at, watch, relative}] — videonun at kesrinde izleyicinin watch oranı.';
