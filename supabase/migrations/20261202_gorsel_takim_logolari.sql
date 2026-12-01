-- Görsel Stüdyosu: takıma kalıcı kaydedilen logolar (maç sonucu carousel'ı).
--
-- Neden: arhaval.com'un logo aynasında birçok takımın HD için yeterli kopyası yok (HLTV raster
-- tavanı 500 px). Ekip panelde bir kez daha iyi bir logo yükler; aynı takımın sonraki maçlarında
-- logo kendiliğinden gelir. Öncelik (panel): o posta elle yüklenen > bu tablo > depodaki
-- logoRenk (gorsel/takimlar) > arhaval.com.
--
-- arhaval.com'a yazılmaz: oradaki logo koyu site için seçiliyor (beyaza çevirme ayarı var),
-- carousel beyaz kutuda renkli logo ister; panel sunucusunun arhaval.com isteği de 429 ile kesiliyor.
--
-- Erişim yalnız sunucudan, servis anahtarıyla (src/services/gorsel-takim-logo.service.ts) ve
-- Görsel Stüdyosu yetkisiyle (/api/gorsel/takim-logo). RLS açık, politika yok: tarayıcı doğrudan
-- okuyamaz ve yazamaz.

CREATE TABLE IF NOT EXISTS gorsel_takim_logolari (
  -- Takım adının harf-rakam hâli, küçük harf ("Team Liquid" → "teamliquid"; lib/gorsel/arhaval-mac).
  anahtar      TEXT PRIMARY KEY CHECK (anahtar ~ '^[a-z0-9]{1,40}$'),
  ad           TEXT NOT NULL CHECK (char_length(ad) BETWEEN 1 AND 40),
  dosya_yolu   TEXT NOT NULL,
  bicim        TEXT NOT NULL CHECK (bicim IN ('png', 'svg', 'webp')),
  genislik     INTEGER,
  yukseklik    INTEGER,
  yukleyen     UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE gorsel_takim_logolari ENABLE ROW LEVEL SECURITY;

-- Depolama kutusu (özel): gorsel-logolar/<anahtar>.<bicim>
INSERT INTO storage.buckets (id, name, public)
VALUES ('gorsel-logolar', 'gorsel-logolar', false)
ON CONFLICT (id) DO NOTHING;
