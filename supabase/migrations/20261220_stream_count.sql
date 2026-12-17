-- Aylık yayın sayısı (Twitch / Kick).
-- Haftalık sayı social_weekly_metrics.metrics içinde tutulur, sütun gerekmez.
-- Yalnız sütun ekler; ikinci kez çalıştırmak zararsızdır.

ALTER TABLE public.social_monthly_metrics
  ADD COLUMN IF NOT EXISTS stream_count INTEGER;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'social_monthly_metrics_stream_count_check'
  ) THEN
    ALTER TABLE public.social_monthly_metrics
      ADD CONSTRAINT social_monthly_metrics_stream_count_check CHECK (stream_count IS NULL OR stream_count >= 0);
  END IF;
END $$;

COMMENT ON COLUMN public.social_monthly_metrics.stream_count IS
  'Ayda açılan yayın sayısı; 5 dakikadan kısa denemeler sayılmaz.';
