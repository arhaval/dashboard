-- Günün notu ritüeli: her akşam üç soru.
--
-- Neden: 20261020 ile açılan Günlük'e iki ayda tek not yazıldı. Boş bir kutu
-- kimseye bir şey sormuyor. Artık panel her akşam soruyor (22:00 / 23:00
-- bildirimi) ve not üç parçalı:
--   note     → Bugün ne yaptık?
--   learned  → Ne öğrendik / ne ters gitti?
--   plan     → Yarın ne yapacağız?  [{ "text": "...", "done": false }]
-- "Yarın" maddeleri ertesi sabah ana ekranın tepesine düşer.
--
-- Tek kaynak: gün kaydı daily_reports'ta (rakamlar + not). Eski kişisel
-- Günlük (daily_notes) artık yazılmıyor; içindeki yönetici notları buraya
-- taşınır. daily_notes tablosu veri kaybolmasın diye silinmiyor.

ALTER TABLE daily_reports ADD COLUMN IF NOT EXISTS learned TEXT;
ALTER TABLE daily_reports ADD COLUMN IF NOT EXISTS plan JSONB NOT NULL DEFAULT '[]';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'daily_reports_plan_is_array') THEN
    ALTER TABLE daily_reports
      ADD CONSTRAINT daily_reports_plan_is_array CHECK (jsonb_typeof(plan) = 'array');
  END IF;
END $$;

-- Eski Günlük notlarını (yalnızca yöneticilerin) gün kaydına taşı.
-- Aynı güne not zaten yazılmışsa ona dokunma.
INSERT INTO daily_reports (report_date, note)
SELECT n.note_date, n.body
FROM daily_notes n
JOIN users u ON u.id = n.author_id AND u.role = 'ADMIN'
WHERE btrim(n.body) <> ''
ON CONFLICT (report_date) DO UPDATE
  SET note = EXCLUDED.note
  WHERE daily_reports.note IS NULL OR btrim(daily_reports.note) = '';

COMMENT ON COLUMN daily_reports.note IS 'Bugün ne yaptık? (yöneticinin akşam notu)';
COMMENT ON COLUMN daily_reports.learned IS 'Ne öğrendik / ne ters gitti?';
COMMENT ON COLUMN daily_reports.plan IS 'Yarın ne yapacağız? [{text, done}] — ertesi gün ana ekranda plan olarak görünür.';
COMMENT ON TABLE daily_notes IS 'ESKİ: 20261201 ile daily_reports''a taşındı, artık yazılmıyor.';
