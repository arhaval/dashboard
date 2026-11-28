-- Hassas sütunları veritabanı seviyesinde kilitle.
--
-- Neden: users ve work_items'taki "kendi satırını güncelle / ekle" RLS
-- kuralları SÜTUN sınırlamıyor (001_initial_schema "limited fields handled at
-- app level"). Uygulama bu sütunları korusa da, giriş yapmış herkes
-- tarayıcıdan anon anahtar + kendi oturumuyla Supabase'e doğrudan yazabilir:
--   • VOICE/PUBLISHER kendini ADMIN yapabilir (users.role)
--   • kendi işini APPROVED + istediği ücretle ekleyebilir / ücretini değiştirebilir
--
-- Çözüm: BEFORE tetikleyici. Admin ve servis anahtarı (auth.uid() boş — panelin
-- sunucu tarafı fiyatı çözüp bu yolla yazar) serbest; diğer herkes için
-- hassas sütunlar değiştirilemez. Ekibin iş girişi/düzenlemesi zaten servis
-- anahtarıyla yapıldığı için hiçbir akış bozulmaz.

-- ── users: rol ve aktiflik yalnızca admin ──────────────────────────────────
CREATE OR REPLACE FUNCTION public.guard_users_sensitive()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;
  IF NEW.role IS DISTINCT FROM OLD.role
     OR NEW.is_active IS DISTINCT FROM OLD.is_active
     OR NEW.id IS DISTINCT FROM OLD.id
     OR NEW.email IS DISTINCT FROM OLD.email THEN
    RAISE EXCEPTION 'Rol, aktiflik ve e-posta yalnızca yönetici tarafından değiştirilebilir'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_users_sensitive ON users;
CREATE TRIGGER guard_users_sensitive
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION public.guard_users_sensitive();

-- ── work_items: durum, ücret, müşteri tutarı, sahip yalnızca admin ─────────
CREATE OR REPLACE FUNCTION public.guard_work_items_sensitive()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status IS DISTINCT FROM 'DRAFT' OR NEW.cost IS NOT NULL OR NEW.bill_amount IS NOT NULL THEN
      RAISE EXCEPTION 'İş yalnızca taslak ve ücretsiz eklenebilir; ücreti panel belirler'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.cost IS DISTINCT FROM OLD.cost
     OR NEW.bill_amount IS DISTINCT FROM OLD.bill_amount
     OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Durum, ücret ve sahip yalnızca yönetici tarafından değiştirilebilir'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_work_items_sensitive ON work_items;
CREATE TRIGGER guard_work_items_sensitive
  BEFORE INSERT OR UPDATE ON work_items
  FOR EACH ROW EXECUTE FUNCTION public.guard_work_items_sensitive();

COMMENT ON FUNCTION public.guard_users_sensitive() IS 'Admin olmayan kullanıcı rol/aktiflik/e-posta değiştiremez (RLS sütun sınırlamıyor).';
COMMENT ON FUNCTION public.guard_work_items_sensitive() IS 'Admin olmayan kullanıcı iş durumunu/ücretini/müşteri tutarını/sahibini değiştiremez.';

-- Kontrol (çalıştırdıktan sonra iki satır görmelisin):
SELECT tgname, tgrelid::regclass AS tablo
FROM pg_trigger
WHERE tgname IN ('guard_users_sensitive', 'guard_work_items_sensitive');
