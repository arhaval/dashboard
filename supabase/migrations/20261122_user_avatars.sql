-- Kullanıcı avatarları: depolama kovası.
--
-- public.users.avatar_url sütunu zaten vardı ama hiçbir yerden yazılmıyordu —
-- yalnızca header'da okunuyor, her zaman null olduğu için hep baş harfler
-- görünüyordu. Bu migration yazma tarafını mümkün kılar.
--
-- Kova PUBLIC: avatar ekip tablosunda, içerik kartlarında, header'da, atama
-- listelerinde görünüyor. Her satır için imzalı URL üretmek hem yavaş hem
-- gereksiz; avatar gizli bir veri değil.
--
-- YAZMA yetkisi yok: hiçbir politika tanımlanmadığı için RLS altında kimse
-- doğrudan yazamaz. Tüm yüklemeler yalnızca admin'in çağırabildiği sunucu
-- aksiyonunun ürettiği imzalı URL üzerinden gider (service role RLS'i atlar).

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'avatars',
  'avatars',
  true,
  2097152, -- 2 MB; istemci zaten 256px'e küçültüp yüklüyor
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
  SET public = EXCLUDED.public,
      file_size_limit = EXCLUDED.file_size_limit,
      allowed_mime_types = EXCLUDED.allowed_mime_types;
