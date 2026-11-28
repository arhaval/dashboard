-- Günlük çalışma sistemi: görevler + gün özetleri
--
-- 1) tasks
--    Admin ekibe iş atar (ne, kime, son tarih). Kişi kendi görevini görür ve
--    "Tamam" der. Sistem önerisinden açılan görevde source_key önerinin
--    anahtarını tutar: aynı öneri için ikinci kez görev açılmasın diye.
--
-- 2) daily_reports
--    Her günün özeti (Türkiye günü). Gün sonu cron'u o günün rakamlarını
--    (girilen işler, yayınlanan içerik, biten görevler, para, takipçi) metrics
--    alanına dondurur. note: yöneticinin o gün için yazdığı not.
--
-- Tekrar çalıştırmak zararsız.

-- ── 1. Görevler ─────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS tasks (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title       TEXT NOT NULL CHECK (length(trim(title)) > 0),
  notes       TEXT,
  assignee_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_by  UUID REFERENCES users(id) ON DELETE SET NULL,
  due_date    DATE NOT NULL,
  status      TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'DONE', 'CANCELLED')),
  done_at     TIMESTAMPTZ,
  -- Görevin yapılacağı panel sayfası (ör. /gorsel-studyosu, /icerik-plani)
  link_href   TEXT CHECK (link_href IS NULL OR link_href LIKE '/%'),
  -- Sistem önerisinden açıldıysa önerinin anahtarı
  source_key  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_tasks_assignee_status ON tasks(assignee_id, status);
CREATE INDEX IF NOT EXISTS idx_tasks_status_due ON tasks(status, due_date);
CREATE INDEX IF NOT EXISTS idx_tasks_done_at ON tasks(done_at);

ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage tasks" ON tasks;
CREATE POLICY "Admins manage tasks" ON tasks
  FOR ALL
  USING (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'ADMIN'))
  WITH CHECK (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'ADMIN'));

-- Kişi yalnızca kendisine atanan görevi görür …
DROP POLICY IF EXISTS "Assignee views own tasks" ON tasks;
CREATE POLICY "Assignee views own tasks" ON tasks
  FOR SELECT USING (assignee_id = auth.uid());

-- … ve yalnızca kendi görevini günceller (sunucu yalnızca durum alanını yazar).
DROP POLICY IF EXISTS "Assignee updates own tasks" ON tasks;
CREATE POLICY "Assignee updates own tasks" ON tasks
  FOR UPDATE USING (assignee_id = auth.uid()) WITH CHECK (assignee_id = auth.uid());

-- ── 2. Gün özetleri ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS daily_reports (
  report_date DATE PRIMARY KEY,
  metrics     JSONB NOT NULL DEFAULT '{}',
  note        TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE daily_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage daily reports" ON daily_reports;
CREATE POLICY "Admins manage daily reports" ON daily_reports
  FOR ALL
  USING (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'ADMIN'))
  WITH CHECK (EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'ADMIN'));

COMMENT ON TABLE tasks IS 'Admin''in ekibe atadığı görevler. Kişi kendi görevini görür ve tamamlar.';
COMMENT ON TABLE daily_reports IS 'Gün özeti (Türkiye günü): gün sonu rakamları + yöneticinin notu.';
