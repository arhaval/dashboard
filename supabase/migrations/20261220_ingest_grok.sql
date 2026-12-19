-- Disaridan veri kabulu (Grok): haber akisi icin ideas tablosuna uc alan.
--
-- Grok her gece X istatistiklerini ve haberleri panele yaziyor. Istatistikler
-- mevcut social_weekly_metrics / social_monthly_metrics tablolarina gidiyor
-- (ikisinde de gerekli UNIQUE kisit zaten var, yeni tablo gerekmedi).
-- Haber ise Fikir Havuzu'na dusuyor: oradan degerlendirme ve uretim hatti
-- zaten kurulu, Gorsel Studyosu'nda haber postu sablonu hazir.

ALTER TABLE ideas ADD COLUMN IF NOT EXISTS source_url TEXT;
ALTER TABLE ideas ADD COLUMN IF NOT EXISTS draft_text TEXT;

-- Fikrin nereden geldigi. Yazar alani (author_id) disaridan gelen kayitlarda
-- bos kaliyor; "bunu kim yazdi" sorusunun cevabi olmadan dis bir yapay zekanin
-- yazdigi fikir ekip uyesinin yazdigindan ayirt edilemezdi.
-- Bos = ekip (panel uzerinden girilmis).
ALTER TABLE ideas ADD COLUMN IF NOT EXISTS source TEXT;

-- Ayni haber iki kez dusmesin: Grok her gece calisiyor ve ayni baglantiyi
-- tekrar gonderebilir. Kismi indeks, elle girilen (source_url'u olmayan)
-- fikirleri etkilemez.
CREATE UNIQUE INDEX IF NOT EXISTS uq_ideas_source_url
  ON ideas (source_url)
  WHERE source_url IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ideas_source ON ideas (source) WHERE source IS NOT NULL;
