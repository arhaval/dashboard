-- Haber rolü ve kişisel notlar.
--
-- Yalnız X Masası'nı ve kendi notlarını görecek bir kullanıcı isteniyor.
-- Mevcut rollerden biri kullanılamadı: her birinin sayfa kümesi başka
-- kişilerce paylaşılıyor, birini değiştirmek onları da etkilerdi.
--
-- Not sayfası neden ayrı: Günlük (daily_reports) ORTAK defter ve her günün
-- satırında gelir/gider rakamı duruyor — "yalnız admin" olması bilinçli.
-- Haber rolüne o sayfayı açmak finans verisini açmak demekti.

-- 1) Yeni rol. Enum değeri eklemek geri alınamaz; adı bu yüzden genel.
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'NEWS';

-- 2) Kişisel notlar. Her satır bir kişinin kendi notu.
CREATE TABLE IF NOT EXISTS user_notes (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body        TEXT NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Liste hep kişi + tarih sırasıyla okunuyor.
CREATE INDEX IF NOT EXISTS idx_user_notes_user ON user_notes (user_id, created_at DESC);

ALTER TABLE user_notes ENABLE ROW LEVEL SECURITY;

-- Kendi notunu gören ve yazan herkes; yönetici hepsini görür.
-- (Panel bu tabloyu admin istemcisiyle okuyor ve sahipliği sunucuda
-- doğruluyor; politikalar yine de ikinci kapı olarak duruyor.)
DROP POLICY IF EXISTS "Users manage own notes" ON user_notes;
CREATE POLICY "Users manage own notes" ON user_notes
  FOR ALL USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Admins read all notes" ON user_notes;
CREATE POLICY "Admins read all notes" ON user_notes
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM users WHERE id = auth.uid() AND role = 'ADMIN')
  );
