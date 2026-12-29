-- Ödeme defteri: kategori adları ve tarih + ELDEN ödeme kaydı.
--
-- 1) `rpc_mark_payment_paid` deftere İngilizce kategori yazıyordu
--    ('Team Payments', 'Partner Billing'). 29 Kas 2026'da eski kayıtlar
--    Türkçeye çevrildi ama işlev çevrilmedi: bundan sonraki her ödeme
--    kırılımda AYRI bir kategori olarak görünecekti. Tutarlar bölünürdü.
-- 2) Defter satırının tarihi CURRENT_DATE'ti: geçmişe dönük kapatılan bir
--    ödeme bu ayın giderine yazılıyordu. Artık ödemenin kendi tarihi.
-- 3) İşe bağlı olmayan ödeme (prim, elden kapama, eski borç) kaydedilemiyordu;
--    tek yol deftere elle gider yazmaktı, o da kişinin ödeme geçmişine girmiyordu.
--    `rpc_create_direct_payment` hem ödeme kaydını hem defter satırını açar.
--
-- Tabloya dokunmaz; ikinci kez çalıştırmak zararsızdır.

CREATE OR REPLACE FUNCTION public.rpc_mark_payment_paid(
  p_admin_user_id UUID,
  p_payment_id UUID
)
RETURNS VOID AS $$
DECLARE
  v_admin_role TEXT;
  v_payment RECORD;
  v_work_item_ids UUID[];
  v_partner_income DECIMAL(10,2);
BEGIN
  -- 1. Çağıran gerçekten bu yönetici mi (oturumdan; parametreye güvenilmez)
  IF auth.uid() IS NULL OR auth.uid() IS DISTINCT FROM p_admin_user_id THEN
    RAISE EXCEPTION 'Unauthorized: caller mismatch' USING ERRCODE = '42501';
  END IF;

  -- 1b. Verify admin role
  SELECT role INTO v_admin_role
  FROM public.users
  WHERE id = p_admin_user_id;

  IF v_admin_role IS NULL OR v_admin_role != 'ADMIN' THEN
    RAISE EXCEPTION 'Unauthorized: Admin access required';
  END IF;

  -- 2. Lock and fetch payment
  SELECT p.id, p.user_id, p.amount, p.status, p.payment_date, u.full_name
  INTO v_payment
  FROM payments p
  JOIN users u ON u.id = p.user_id
  WHERE p.id = p_payment_id
  FOR UPDATE;

  IF v_payment.id IS NULL THEN
    RAISE EXCEPTION 'Payment not found';
  END IF;

  -- 3. Verify payment is PENDING
  IF v_payment.status != 'PENDING' THEN
    RAISE EXCEPTION 'Payment is %, cannot mark as paid', v_payment.status;
  END IF;

  -- 4. Prevent admin from paying themselves
  IF v_payment.user_id = p_admin_user_id THEN
    RAISE EXCEPTION 'Cannot mark your own payment as paid';
  END IF;

  -- 5. Get linked work item IDs
  SELECT array_agg(pi.work_item_id) INTO v_work_item_ids
  FROM payment_items pi
  WHERE pi.payment_id = p_payment_id;

  -- 6. Update payment status to PAID
  UPDATE payments
  SET status = 'PAID'
  WHERE id = p_payment_id;

  -- 7. Update all linked work items to PAID status
  IF v_work_item_ids IS NOT NULL AND array_length(v_work_item_ids, 1) > 0 THEN
    UPDATE work_items
    SET status = 'PAID'
    WHERE id = ANY(v_work_item_ids);
  END IF;

  -- 8. Create transaction record (EXPENSE) — çalışana ödenen
  INSERT INTO transactions (
    type,
    category,
    amount,
    description,
    transaction_date,
    payment_id,
    user_id
  )
  VALUES (
    'EXPENSE',
    'Ekip Ödemeleri',
    v_payment.amount,
    v_payment.full_name || ' ödemesi',
    v_payment.payment_date,
    p_payment_id,
    v_payment.user_id
  );

  -- 9. Dış ortak geliri (INCOME) — bu ödemedeki dış ortak işlerinde müşterinin
  -- ödediği tutar toplamı. Sadece is_internal=false müşteriler ve bill_amount
  -- dolu işler sayılır. 0 ise gelir kaydı oluşturmayız.
  IF v_work_item_ids IS NOT NULL AND array_length(v_work_item_ids, 1) > 0 THEN
    SELECT COALESCE(SUM(wi.bill_amount), 0) INTO v_partner_income
    FROM work_items wi
    JOIN clients c ON c.id = wi.client_id
    WHERE wi.id = ANY(v_work_item_ids)
      AND c.is_internal = false
      AND wi.bill_amount IS NOT NULL;

    IF v_partner_income > 0 THEN
      INSERT INTO transactions (
        type,
        category,
        amount,
        description,
        transaction_date,
        payment_id,
        user_id
      )
      VALUES (
        'INCOME',
        'Ekstra İşler',
        v_partner_income,
        'Dış ortak geliri — ' || v_payment.full_name,
        v_payment.payment_date,
        p_payment_id,
        v_payment.user_id
      );
    END IF;
  END IF;

END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ── İşe bağlı olmayan ödeme ────────────────────────────────────────────────
-- Ödeme YAPILMIŞ olarak kaydedilir: panel zaten olmuş bir ödemeyi yazıyor.
-- İş kalemi bağlanmaz; `payment_items` boş kalır, iş durumları değişmez.
CREATE OR REPLACE FUNCTION public.rpc_create_direct_payment(
  p_admin_user_id UUID,
  p_target_user_id UUID,
  p_amount DECIMAL(10,2),
  p_payment_date DATE,
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_admin_role TEXT;
  v_name TEXT;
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

  -- Kendine ödeme yok: diğer ödeme işlevlerindeki kuralın aynısı.
  IF p_admin_user_id = p_target_user_id THEN
    RAISE EXCEPTION 'Cannot create payment for yourself';
  END IF;

  SELECT full_name INTO v_name FROM public.users WHERE id = p_target_user_id;
  IF v_name IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  IF p_amount IS NULL OR p_amount <= 0 OR p_amount > 1000000 THEN
    RAISE EXCEPTION 'Invalid amount';
  END IF;

  -- Gelecek tarihli ödeme kaydı olmaz; planlanan gider Finans'ta bekler.
  IF p_payment_date IS NULL OR p_payment_date > CURRENT_DATE THEN
    RAISE EXCEPTION 'Invalid payment date';
  END IF;

  INSERT INTO payments (user_id, amount, payment_date, notes, status)
  VALUES (p_target_user_id, p_amount, p_payment_date, NULLIF(p_notes, ''), 'PAID')
  RETURNING id INTO v_payment_id;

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

REVOKE ALL ON FUNCTION public.rpc_create_direct_payment(UUID, UUID, DECIMAL, DATE, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rpc_create_direct_payment(UUID, UUID, DECIMAL, DATE, TEXT) TO authenticated;
