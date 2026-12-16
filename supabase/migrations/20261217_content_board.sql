-- İçerik panosu: 7 aşama, içerik numarası, metin sürümleri, tek ücret taslağı.
--
-- EKLEMELİ: hiçbir sütun/satır silinmez. Yayındaki eski kod bu SQL'den sonra da
-- çalışır: eski kod `status` + has_* yazar, yeni kod `stage` yazar; aradaki
-- çeviriyi sync_content_stage tetikleyicisi iki yöne de yapar.
-- Tekrar çalıştırılabilir (IF NOT EXISTS / CREATE OR REPLACE).
-- Testi: scripts/check-content-board-sql.ts (yerel Postgres, canlıya dokunmaz).

BEGIN;

-- ── 1. content_queue: yeni alanlar ─────────────────────────────────────────

ALTER TABLE content_queue
  ADD COLUMN IF NOT EXISTS content_no       INTEGER,
  ADD COLUMN IF NOT EXISTS stage            TEXT,
  ADD COLUMN IF NOT EXISTS stage_changed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS category         TEXT,
  ADD COLUMN IF NOT EXISTS shoot_type       TEXT,
  ADD COLUMN IF NOT EXISTS timeliness       TEXT,
  ADD COLUMN IF NOT EXISTS priority         TEXT NOT NULL DEFAULT 'NORMAL',
  ADD COLUMN IF NOT EXISTS shoot_date       DATE,
  ADD COLUMN IF NOT EXISTS owner_id         UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS voice_status     TEXT NOT NULL DEFAULT 'BEKLENIYOR',
  ADD COLUMN IF NOT EXISTS description      TEXT,
  ADD COLUMN IF NOT EXISTS edit_notes       TEXT,
  ADD COLUMN IF NOT EXISTS media_links      JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS text_version     INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS text_updated_at  TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS text_updated_by  UUID REFERENCES users(id) ON DELETE SET NULL;

-- Yalnızca başlıkla hızlı fikir: format sonradan seçilebilir.
ALTER TABLE content_queue ALTER COLUMN content_type DROP NOT NULL;

-- ── 2. Mevcut kayıtlar ─────────────────────────────────────────────────────

UPDATE content_queue
SET stage = CASE
      WHEN status = 'YAYINLANDI' THEN 'YAYINLANDI'
      WHEN has_video THEN 'YAYINA_HAZIR'
      WHEN has_voice THEN 'KURGUDA'
      WHEN has_text  THEN 'METIN_HAZIR'
      ELSE 'METIN_HAZIRLANIYOR'
    END,
    stage_changed_at = COALESCE(stage_changed_at, updated_at, created_at, NOW()),
    voice_status = CASE WHEN has_voice THEN 'TAMAMLANDI' ELSE voice_status END,
    -- Eski akışta seslendiren, iş bitene kadar assigned_to'da duruyordu.
    voiced_by = COALESCE(voiced_by, assigned_to)
WHERE stage IS NULL;

-- İçerik numarası: oluşturulma sırasıyla 1, 2, 3… sonrası sıra sayacından.
CREATE SEQUENCE IF NOT EXISTS content_queue_no_seq OWNED BY content_queue.content_no;

WITH numbered AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY created_at, id)
           + COALESCE((SELECT MAX(content_no) FROM content_queue), 0) AS n
  FROM content_queue WHERE content_no IS NULL
)
UPDATE content_queue c SET content_no = numbered.n FROM numbered WHERE numbered.id = c.id;

SELECT setval('content_queue_no_seq',
  GREATEST((SELECT COALESCE(MAX(content_no), 0) FROM content_queue), 1),
  EXISTS (SELECT 1 FROM content_queue));

ALTER TABLE content_queue ALTER COLUMN content_no SET DEFAULT nextval('content_queue_no_seq');
ALTER TABLE content_queue ALTER COLUMN content_no SET NOT NULL;
ALTER TABLE content_queue ALTER COLUMN stage SET NOT NULL;
ALTER TABLE content_queue ALTER COLUMN stage_changed_at SET DEFAULT NOW();

-- Kartı ekleyen kişi kendi oturumuyla yazıyor; sayaç için izin gerekir.
GRANT USAGE ON SEQUENCE content_queue_no_seq TO authenticated, service_role;

CREATE UNIQUE INDEX IF NOT EXISTS uq_content_queue_no ON content_queue(content_no);
CREATE INDEX IF NOT EXISTS idx_content_queue_stage ON content_queue(stage, published_date DESC);
CREATE INDEX IF NOT EXISTS idx_content_queue_owner ON content_queue(owner_id);

ALTER TABLE content_queue DROP CONSTRAINT IF EXISTS content_queue_stage_check;
ALTER TABLE content_queue ADD CONSTRAINT content_queue_stage_check CHECK (stage IN
  ('FIKIR','METIN_HAZIRLANIYOR','METIN_HAZIR','CEKIM_PLANLANDI','KURGUDA','YAYINA_HAZIR','YAYINLANDI'));
ALTER TABLE content_queue DROP CONSTRAINT IF EXISTS content_queue_shoot_type_check;
ALTER TABLE content_queue ADD CONSTRAINT content_queue_shoot_type_check CHECK (shoot_type IN ('STOK','STUDYO','HIBRIT'));
ALTER TABLE content_queue DROP CONSTRAINT IF EXISTS content_queue_timeliness_check;
ALTER TABLE content_queue ADD CONSTRAINT content_queue_timeliness_check CHECK (timeliness IN ('GUNDEM','ZAMANSIZ'));
ALTER TABLE content_queue DROP CONSTRAINT IF EXISTS content_queue_priority_check;
ALTER TABLE content_queue ADD CONSTRAINT content_queue_priority_check CHECK (priority IN ('ACIL','NORMAL','DUSUK'));
ALTER TABLE content_queue DROP CONSTRAINT IF EXISTS content_queue_voice_status_check;
ALTER TABLE content_queue ADD CONSTRAINT content_queue_voice_status_check CHECK (voice_status IN ('GEREKLI_DEGIL','BEKLENIYOR','TAMAMLANDI'));

-- ── 3. Aşama ↔ eski durum alanları ─────────────────────────────────────────
-- Tek gerçek kaynak `stage`. status/has_* eski kod ve bağlı modüller (ölçüm
-- hatırlatması, günlük rapor) için eşlenir.

CREATE OR REPLACE FUNCTION public.sync_content_stage()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  legacy_changed BOOLEAN := FALSE;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    NEW.content_no := OLD.content_no;   -- numara asla değişmez
    legacy_changed := NEW.status    IS DISTINCT FROM OLD.status
                   OR NEW.has_text  IS DISTINCT FROM OLD.has_text
                   OR NEW.has_voice IS DISTINCT FROM OLD.has_voice
                   OR NEW.has_video IS DISTINCT FROM OLD.has_video;
  END IF;

  -- Eski kod yazdı (aşamayı bilmiyor) → aşamayı eski alanlardan türet.
  IF (TG_OP = 'INSERT' AND NEW.stage IS NULL)
     OR (TG_OP = 'UPDATE' AND NEW.stage IS NOT DISTINCT FROM OLD.stage AND legacy_changed) THEN
    NEW.stage := CASE
      WHEN NEW.status = 'YAYINLANDI' THEN 'YAYINLANDI'
      WHEN NEW.has_video THEN 'YAYINA_HAZIR'
      WHEN NEW.has_voice THEN 'KURGUDA'
      WHEN NEW.has_text  THEN 'METIN_HAZIR'
      ELSE 'METIN_HAZIRLANIYOR'
    END;
    IF NEW.has_voice THEN NEW.voice_status := 'TAMAMLANDI'; END IF;
  END IF;

  -- Aşama → eski alanlar.
  NEW.status := CASE NEW.stage
    WHEN 'YAYINLANDI'   THEN 'YAYINLANDI'
    WHEN 'YAYINA_HAZIR' THEN 'HAZIR'
    ELSE 'HAZIRLANIYOR'
  END;
  NEW.has_text  := NEW.stage NOT IN ('FIKIR', 'METIN_HAZIRLANIYOR');
  NEW.has_voice := NEW.voice_status = 'TAMAMLANDI' OR NEW.stage IN ('KURGUDA', 'YAYINA_HAZIR', 'YAYINLANDI');
  NEW.has_video := NEW.stage IN ('YAYINA_HAZIR', 'YAYINLANDI');

  IF TG_OP = 'INSERT' THEN
    NEW.stage_changed_at := COALESCE(NEW.stage_changed_at, NOW());
  ELSIF NEW.stage IS DISTINCT FROM OLD.stage THEN
    NEW.stage_changed_at := NOW();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sync_content_stage ON content_queue;
CREATE TRIGGER sync_content_stage
  BEFORE INSERT OR UPDATE ON content_queue
  FOR EACH ROW EXECUTE FUNCTION public.sync_content_stage();

-- ── 4. Metin sürümleri ─────────────────────────────────────────────────────
-- Otomatik kayıt birkaç saniyede bir yazar; her kayıt sürüm olsaydı liste işe
-- yaramazdı. ÖNCEKİ metin şu hallerde saklanır: 10 dk ara verilmiş, başka biri
-- yazıyor, metnin üçte birinden çoğu silinmiş, ya da son sürüm 30 dk'dan eski.

CREATE TABLE IF NOT EXISTS content_text_versions (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  content_queue_id UUID NOT NULL REFERENCES content_queue(id) ON DELETE CASCADE,
  version          INTEGER NOT NULL,
  content_text     TEXT NOT NULL,
  saved_by         UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (content_queue_id, version)
);

ALTER TABLE content_text_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Authenticated read content_text_versions" ON content_text_versions;
CREATE POLICY "Authenticated read content_text_versions" ON content_text_versions
  FOR SELECT USING (auth.role() = 'authenticated');
-- Yazma ilkesi yok: sürümleri yalnızca tetikleyici ekler, kimse değiştiremez.

CREATE OR REPLACE FUNCTION public.track_content_text()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  last_saved TIMESTAMPTZ;
BEGIN
  IF NEW.content_text IS NOT DISTINCT FROM OLD.content_text THEN
    NEW.text_version := OLD.text_version;
    RETURN NEW;
  END IF;

  IF COALESCE(BTRIM(OLD.content_text), '') <> '' THEN
    SELECT MAX(created_at) INTO last_saved FROM content_text_versions WHERE content_queue_id = OLD.id;
    IF COALESCE(OLD.text_updated_at, OLD.updated_at, OLD.created_at) < NOW() - INTERVAL '10 minutes'
       OR NEW.text_updated_by IS DISTINCT FROM OLD.text_updated_by
       OR LENGTH(COALESCE(NEW.content_text, '')) * 3 < LENGTH(OLD.content_text) * 2
       OR last_saved < NOW() - INTERVAL '30 minutes' THEN
      INSERT INTO content_text_versions (content_queue_id, version, content_text, saved_by, created_at)
      VALUES (OLD.id, OLD.text_version, OLD.content_text, OLD.text_updated_by,
              COALESCE(OLD.text_updated_at, OLD.updated_at, NOW()))
      ON CONFLICT (content_queue_id, version) DO NOTHING;
    END IF;
  END IF;

  NEW.text_version    := OLD.text_version + 1;
  NEW.text_updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS track_content_text ON content_queue;
CREATE TRIGGER track_content_text
  BEFORE UPDATE ON content_queue
  FOR EACH ROW EXECUTE FUNCTION public.track_content_text();

-- ── 5. Ücret taslağı: içerik + iş türü başına TEK kayıt ────────────────────

ALTER TABLE work_items
  ADD COLUMN IF NOT EXISTS content_queue_id UUID REFERENCES content_queue(id) ON DELETE SET NULL;

-- Panelin açtığı eski taslaklar karta bağlanır (not öneki + başlık eşleşmesi).
WITH matched AS (
  SELECT DISTINCT ON (c.id, w.work_type) w.id AS work_id, c.id AS card_id
  FROM work_items w
  JOIN content_queue c ON c.title = w.content_name
  WHERE w.content_queue_id IS NULL
    AND w.work_type IN ('VOICE', 'EDIT')
    AND w.notes LIKE 'İçerik Planı — %'
    AND NOT EXISTS (SELECT 1 FROM work_items x WHERE x.content_queue_id = c.id AND x.work_type = w.work_type)
  ORDER BY c.id, w.work_type, w.created_at
)
UPDATE work_items w SET content_queue_id = matched.card_id FROM matched WHERE matched.work_id = w.id;

-- NULL'lar birbirinden farklı sayılır: karta bağlı olmayan işler etkilenmez.
CREATE UNIQUE INDEX IF NOT EXISTS uq_work_items_content_job ON work_items(content_queue_id, work_type);

COMMENT ON COLUMN content_queue.content_no IS 'Otomatik, değişmez içerik numarası. Panelde #0001 biçiminde.';
COMMENT ON COLUMN content_queue.stage IS 'Panonun aşaması — tek gerçek kaynak. status/has_* tetikleyiciyle eşlenir.';
COMMENT ON INDEX uq_work_items_content_job IS 'Bir içerik için bir seslendirme + bir kurgu taslağı. Mükerrer ücreti veritabanı engeller.';

COMMIT;
