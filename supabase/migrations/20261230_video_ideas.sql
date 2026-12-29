-- İçerik Stüdyosu: video önerileri ve yayınlanan karşılıkları.
--
-- Neden ayrı tablo: `ideas` insan fikir havuzu + Grok haberi için. Video
-- önerisinin 25 ayrı alanı var (açılış, zaman kodu, teyit durumu, üretim
-- zorluğu, thumbnail fikri, red gerekçesi) ve X Masası'nın haber listesiyle
-- aynı yerde durursa ikisi birbirine karışır. Öneriler buraya düşer, X
-- Masası'na, öğrenme verisine ve haber bildirimlerine girmez.
--
-- Additive: iki yeni tablo. Mevcut hiçbir tabloya, cron'a ya da ücret
-- hattına (work_items / content_queue) dokunmaz. İkinci kez çalıştırmak
-- zararsızdır.

CREATE TABLE IF NOT EXISTS video_ideas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Aynı ARAŞTIRMANIN iki formatı aynı anahtarı paylaşır: bir konu hem Reels
  -- hem uzun video olabilsin, ikisi birbirini bilsin diye.
  research_key UUID NOT NULL DEFAULT gen_random_uuid(),

  title    TEXT NOT NULL,
  format   TEXT NOT NULL CHECK (format IN ('REELS', 'SHORTS', 'YOUTUBE_LONG')),
  -- İçerik kategorisi; panelin KIND_OPTIONS kodlarıyla aynı.
  category TEXT CHECK (category IN
    ('HIKAYE', 'HABER', 'ANALIZ', 'BELGESEL', 'BILGI', 'YORUM_TARTISMA', 'EGLENCE', 'DIGER')),

  summary        TEXT,  -- konu özeti
  hook           TEXT,  -- ilk 3 saniyelik açılış
  story_flow     TEXT,  -- hikâye akışı (olay / gelişme / sonuç)
  research_notes TEXT,  -- araştırma notları

  source_urls       TEXT[] NOT NULL DEFAULT '{}',  -- kaynak bağlantıları
  footage_urls      TEXT[] NOT NULL DEFAULT '{}',  -- görüntü bağlantıları
  -- [{ "url": "...", "at": "44:30", "note": "14-7 tabelası" }]
  footage_timecodes JSONB  NOT NULL DEFAULT '[]',

  verification TEXT CHECK (verification IN ('DOGRULANDI', 'KISMEN', 'DOGRULANMADI')),
  turkish_link TEXT,  -- Türk CS bağlantısı
  why_watch    TEXT,  -- neden izlenebilir

  -- Tahmini süre aralık olarak gelir ("45-75 sn").
  est_seconds_min INTEGER,
  est_seconds_max INTEGER,
  difficulty      TEXT CHECK (difficulty IN ('DUSUK', 'ORTA', 'YUKSEK')),
  timeliness      TEXT CHECK (timeliness IN ('ANLIK', 'BU_HAFTA', 'ZAMANSIZ')),
  -- Güncelliğini ne zaman yitirir; zamansız içerikte boş.
  expires_on      DATE,

  players        TEXT[] NOT NULL DEFAULT '{}',
  teams          TEXT[] NOT NULL DEFAULT '{}',
  thumbnail_idea TEXT,

  -- ── Editör kararı ────────────────────────────────────────────────────────
  -- NULL = karar VERİLMEDİ. Reddedilmiş sayılmaz; listeler ikisini ayırır.
  decision      TEXT CHECK (decision IN ('shoot', 'research', 'archive', 'reject')),
  reject_reason TEXT CHECK (reject_reason IN
    ('ilgi_cekici_degil', 'daha_once_islendi', 'goruntu_yok', 'kaynak_yetersiz',
     'guncelligini_kaybetti', 'kitleye_uygun_degil', 'maliyet_yuksek', 'diger')),
  decision_note TEXT,
  decided_at    TIMESTAMPTZ,
  decided_by    UUID REFERENCES users(id) ON DELETE SET NULL,

  -- ── Üretim ───────────────────────────────────────────────────────────────
  stage            TEXT NOT NULL DEFAULT 'NEW' CHECK (stage IN ('NEW', 'PRODUCTION', 'PUBLISHED')),
  stage_changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  assigned_to      UUID REFERENCES users(id) ON DELETE SET NULL,

  -- ── İlk tahmin ───────────────────────────────────────────────────────────
  -- Öneri GELDİĞİNDE yazılır ve bir daha değişmez: sonradan güncellenirse
  -- "tahmin tuttu mu" sorusu anlamını yitirir.
  forecast_level   TEXT CHECK (forecast_level IN ('strong', 'medium', 'weak')),
  forecast_score   NUMERIC(10,4),
  forecast_reasons JSONB,
  forecast_at      TIMESTAMPTZ,

  -- ── Gerçek performans ────────────────────────────────────────────────────
  -- Kendi formatının ortancasının kaç katı; gece hesaplanır. Yeterli veri
  -- yoksa NULL kalır (0 DEĞİL).
  actual_ratio      NUMERIC(10,4),
  actual_checked_at TIMESTAMPTZ,

  -- 'grok' dış akış, 'panel' elle girilen.
  source TEXT,
  -- Aynı başlık + format ikinci kez gelirse veritabanı reddetsin (idempotency).
  payload_key TEXT,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Red gerekçesi yalnız reddedilen öneride olur; karar verilmemiş kayda
-- gerekçe yazılması listeyi bozardı.
--
-- IS NOT DISTINCT FROM: `decision = 'reject'` karar NULL'ken NULL döner,
-- Postgres de NULL dönen CHECK'i GEÇER. Karar verilmemiş kayda gerekçe
-- yazılabiliyordu (PGlite sınaması yakaladı).
ALTER TABLE video_ideas DROP CONSTRAINT IF EXISTS video_ideas_red_gerekcesi;
ALTER TABLE video_ideas ADD CONSTRAINT video_ideas_red_gerekcesi CHECK (
  reject_reason IS NULL OR decision IS NOT DISTINCT FROM 'reject'
);

-- Süre aralığı tutarlı olsun; bozuk gönderim sessizce kaydedilmesin.
ALTER TABLE video_ideas DROP CONSTRAINT IF EXISTS video_ideas_sure_araligi;
ALTER TABLE video_ideas ADD CONSTRAINT video_ideas_sure_araligi CHECK (
  (est_seconds_min IS NULL OR est_seconds_min > 0)
  AND (est_seconds_max IS NULL OR est_seconds_max > 0)
  AND (est_seconds_min IS NULL OR est_seconds_max IS NULL OR est_seconds_min <= est_seconds_max)
);

-- Aynı öneri iki kez yazılmasın. Kaynak aynı olsa da BAŞKA bir açıyla
-- gelebilir; o yüzden tekillik kaynakta değil, başlık + formatta.
CREATE UNIQUE INDEX IF NOT EXISTS idx_video_ideas_payload ON video_ideas (payload_key)
  WHERE payload_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_video_ideas_created  ON video_ideas (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_video_ideas_stage    ON video_ideas (stage, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_video_ideas_decision ON video_ideas (decision, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_video_ideas_research ON video_ideas (research_key);

ALTER TABLE video_ideas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins full access to video_ideas" ON video_ideas;
CREATE POLICY "Admins full access to video_ideas" ON video_ideas
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'ADMIN')
  );

-- Sorumlu ekip üyesi kendi önerisini görebilsin (yalnız okur).
DROP POLICY IF EXISTS "Assignee reads own video_ideas" ON video_ideas;
CREATE POLICY "Assignee reads own video_ideas" ON video_ideas
  FOR SELECT USING (assigned_to = auth.uid());


-- ── Yayınlanan karşılıklar ──────────────────────────────────────────────────
-- Bir öneriden çıkan gerçek yayın. Ölçüm buradan bağlanır; bir video en çok
-- BİR öneriye bağlanır (yoksa aynı izlenme iki öneriye yazılırdı).
CREATE TABLE IF NOT EXISTS video_idea_outputs (
  id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idea_id  UUID NOT NULL REFERENCES video_ideas(id) ON DELETE CASCADE,
  platform TEXT NOT NULL CHECK (platform IN ('INSTAGRAM', 'YOUTUBE')),
  -- instagram_media.media_id ya da video_performance.video_id
  external_id  TEXT NOT NULL,
  url          TEXT,
  published_at TIMESTAMPTZ,
  -- Otomatik eşleşme elle düzeltilebilsin: elle kurulan bağın üstüne yazılmaz.
  linked_by    TEXT NOT NULL DEFAULT 'auto' CHECK (linked_by IN ('auto', 'manual')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (platform, external_id)
);

CREATE INDEX IF NOT EXISTS idx_video_idea_outputs_idea ON video_idea_outputs (idea_id);

ALTER TABLE video_idea_outputs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins full access to video_idea_outputs" ON video_idea_outputs;
CREATE POLICY "Admins full access to video_idea_outputs" ON video_idea_outputs
  FOR ALL USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'ADMIN')
  );
