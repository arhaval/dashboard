-- İçerik başına izlenme kalitesi: giriş (skip rate / devam eden izlenme) ve
-- kurgu (ortalama izlenme süresi / yüzdesi). "Ne tutuyor?" ve İçerik Motoru
-- bunlardan kazanan kalıpları çıkarır. Yazan: /api/cron/content-insights.
-- Yalnız sütun ekler; ikinci kez çalıştırmak zararsızdır. Boş değer "henüz
-- çekilmedi ya da API vermiyor" demektir, 0 değildir.

ALTER TABLE public.video_performance
  ADD COLUMN IF NOT EXISTS avg_view_seconds NUMERIC,
  ADD COLUMN IF NOT EXISTS avg_view_pct NUMERIC,
  ADD COLUMN IF NOT EXISTS engaged_views INTEGER,
  ADD COLUMN IF NOT EXISTS shares INTEGER,
  ADD COLUMN IF NOT EXISTS insights_synced_at TIMESTAMPTZ;

ALTER TABLE public.instagram_media
  ADD COLUMN IF NOT EXISTS reach INTEGER,
  ADD COLUMN IF NOT EXISTS saves INTEGER,
  ADD COLUMN IF NOT EXISTS shares INTEGER,
  ADD COLUMN IF NOT EXISTS avg_watch_seconds NUMERIC,
  ADD COLUMN IF NOT EXISTS skip_rate NUMERIC,
  ADD COLUMN IF NOT EXISTS insights_synced_at TIMESTAMPTZ;

COMMENT ON COLUMN public.video_performance.avg_view_pct IS 'YouTube averageViewPercentage: videonun ortalama yüzde kaçı izlendi.';
COMMENT ON COLUMN public.video_performance.engaged_views IS 'YouTube engagedViews: ilk saniyeleri geçip izlemeye devam eden izlenme.';
COMMENT ON COLUMN public.instagram_media.skip_rate IS 'Instagram reels_skip_rate: ilk 3 saniyede geçenlerin yüzdesi (yalnız Reels).';
COMMENT ON COLUMN public.instagram_media.avg_watch_seconds IS 'Instagram ig_reels_avg_watch_time / 1000 (yalnız Reels).';
