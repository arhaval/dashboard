-- İçerik türü: content_queue.category artık sabit kod taşır (HIKAYE, HABER…).
--
-- Yeni sütun/tablo yok, hiçbir satır değişmez. Geçerli kodların listesi
-- src/lib/content-board.ts KIND_OPTIONS'ta; panel yalnız onları yazar. Buradaki
-- kural serbest metni ("Gündem Özel") engeller ama yeni tür eklemek için SQL
-- gerektirmez. Serbest metin varsa eklenmez ve kaç kayıt olduğunu söyler:
-- hiçbir değer silinmez, tahminle çevrilmez.
-- Yeni panel kodu yayınlandıktan SONRA çalıştırılır. Tekrar çalıştırılabilir.

DO $$
DECLARE
  free_text INTEGER;
BEGIN
  SELECT count(*) INTO free_text FROM content_queue WHERE category !~ '^[A-Z][A-Z_]*$';
  IF free_text > 0 THEN
    RAISE EXCEPTION '% içerikte serbest yazılmış kategori var. Önce panelden içerik türünü seç, sonra yeniden çalıştır.', free_text;
  END IF;
END;
$$;

ALTER TABLE content_queue DROP CONSTRAINT IF EXISTS content_queue_category_check;
ALTER TABLE content_queue ADD CONSTRAINT content_queue_category_check CHECK (category ~ '^[A-Z][A-Z_]*$');

COMMENT ON COLUMN content_queue.category IS 'İçerik türü kodu (HIKAYE, HABER, ANALIZ…). Liste: src/lib/content-board.ts KIND_OPTIONS.';
