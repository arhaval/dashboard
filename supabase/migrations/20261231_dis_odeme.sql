-- Ekipte olmayan kişiye ödeme.
--
-- `payments.user_id` ZORUNLUYDU: ekip dışından birine (bir kerelik çekim,
-- dışarıdan kurgu, muhabir) ödeme yazmak için panelde ona kullanıcı hesabı
-- açmak gerekiyordu. Hesap açmak o kişiye panele giriş de veriyor; tek bir
-- ödeme için yapılacak şey değil.
--
-- Artık ödeme ya bir ekip üyesine (user_id) ya da bir isme (payee_name)
-- yazılır; ikisi birden olamaz, hiçbiri olmadan da olmaz.
--
-- İş kalemine bağlı ödemeler DEĞİŞMEDİ: onlar hep bir ekip üyesine yazılır
-- (`rpc_create_payment_from_work_items` ve `rpc_mark_payment_paid` aynen
-- duruyor). Ekip dışı ödeme ÖDENDİ olarak açılır, iş kalemi bağlanmaz.
--
-- Additive: bir kolon + bir kısıt gevşetmesi. İkinci kez çalıştırmak zararsız.

ALTER TABLE payments ADD COLUMN IF NOT EXISTS payee_name TEXT;
ALTER TABLE payments ALTER COLUMN user_id DROP NOT NULL;

-- Ya kişi ya isim; biri mutlaka. Boş bir ödeme kimin olduğu belirsiz kalırdı.
ALTER TABLE payments DROP CONSTRAINT IF EXISTS payments_kime_odendi;
ALTER TABLE payments ADD CONSTRAINT payments_kime_odendi CHECK (
  (user_id IS NOT NULL AND payee_name IS NULL)
  OR (user_id IS NULL AND payee_name IS NOT NULL AND length(btrim(payee_name)) >= 2)
);

-- Eski imza (5 parametre) kalkıyor: aşırı yükleme bırakılırsa PostgREST
-- hangisini çağıracağını bilemez.
DROP FUNCTION IF EXISTS public.rpc_create_direct_payment(UUID, UUID, DECIMAL, DATE, TEXT);

-- İşe bağlı olmayan ödeme: ekip üyesine ya da ekip dışından bir isme.
CREATE OR REPLACE FUNCTION public.rpc_create_direct_payment(
  p_admin_user_id UUID,
  p_target_user_id UUID,
  p_amount DECIMAL(10,2),
  p_payment_date DATE,
  p_notes TEXT DEFAULT NULL,
  p_payee_name TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_admin_role TEXT;
  v_name TEXT;
  v_payee TEXT;
  v_payment_id UUID;
BEGIN
  -- Çağıran gerçekten bu yönetici mi (oturumdan; parametreye güvenilmez)
  IF auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM p_admin_user_id THEN
    RAISE EXCEPTION 'Unauthorized: caller mismatch' USING ERRCODE = '42501';
  END IF;

  SELECT role INTO v_admin_role FROM public.users WHERE id = p_admin_user_id;
  IF v_admin_role IS NULL OR v_admin_role <> 'ADMIN' THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  v_payee := NULLIF(btrim(COALESCE(p_payee_name, '')), '');

  -- Ya kişi ya isim: ikisi birden gelirse hangisine yazıldığı belirsiz olurdu.
  IF (p_target_user_id IS NULL) = (v_payee IS NULL) THEN
    RAISE EXCEPTION 'Either a team member or a payee name is required, not both';
  END IF;

  IF p_target_user_id IS NOT NULL THEN
    -- Kendine ödeme yok: diğer ödeme işlevlerindeki kuralın aynısı.
    IF p_admin_user_id = p_target_user_id THEN
      RAISE EXCEPTION 'Cannot create payment for yourself';
    END IF;

    SELECT full_name INTO v_name FROM public.users WHERE id = p_target_user_id;
    IF v_name IS NULL THEN
      RAISE EXCEPTION 'User not found';
    END IF;
  ELSE
    IF length(v_payee) < 2 OR length(v_payee) > 120 THEN
      RAISE EXCEPTION 'Invalid payee name';
    END IF;
    v_name := v_payee;
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 1000000 THEN
    RAISE EXCEPTION 'Invalid amount';
  END IF;

  -- Gelecek tarihli ödeme kaydı olmaz; planlanan gider Finans'ta bekler.
  IF p_payment_date IS NULL OR p_payment_date > CURRENT_DATE THEN
    RAISE EXCEPTION 'Invalid payment date';
  END IF;

  INSERT INTO payments (user_id, payee_name, amount, payment_date, notes, status)
  VALUES (p_target_user_id, v_payee, p_amount, p_payment_date, NULLIF(p_notes, ''), 'PAID')
  RETURNING id INTO v_payment_id;

  -- Defter satırı: ekip dışı ödemede kişi bağı YOKTUR (user_id boş), kim
  -- olduğu açıklamada yazar. Çalışanın kendi defter satırlarını okuması
  -- user_id'ye bağlı; boş bırakmak doğru olan.
  INSERT INTO transactions (
    type, category, amount, description, transaction_date, payment_id, user_id
  )
  VALUES (
    'EXPENSE',
    'Ekip Ödemeleri',
    p_amount,
    COALESCE(NULLIF(p_notes, ''), v_name || ' ödemesi'),
    p_payment_date,
    v_payment_id,
    p_target_user_id
  );

  RETURN v_payment_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.rpc_create_direct_payment(UUID, UUID, DECIMAL, DATE, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rpc_create_direct_payment(UUID, UUID, DECIMAL, DATE, TEXT, TEXT) TO authenticated;
