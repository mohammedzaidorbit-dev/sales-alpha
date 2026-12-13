-- ============================================================================
-- AlphaStock — 003_atomic_rpcs_and_triggers.sql
-- Safe atomic RPC functions for onboarding, sales, purchases, cancellations,
-- plus automatic stock movement auditing and auth user profile initialization.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Safety trigger: ensure ANY direct update to products.current_stock logs
--    a row in stock_movements (skipped when an atomic RPC already logged it).
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.log_direct_product_stock_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_skip TEXT;
  v_diff NUMERIC(12, 2);
BEGIN
  IF NEW.current_stock < 0 THEN
    RAISE EXCEPTION 'Stock cannot be negative for product % (attempted %)', NEW.name, NEW.current_stock;
  END IF;

  v_skip := current_setting('alphastock.skip_stock_trigger', TRUE);
  IF v_skip = 'true' THEN
    RETURN NEW;
  END IF;

  IF OLD.current_stock IS DISTINCT FROM NEW.current_stock THEN
    v_diff := NEW.current_stock - OLD.current_stock;
    INSERT INTO public.stock_movements (
      business_id,
      product_id,
      movement_type,
      quantity_change,
      reference_type,
      note,
      user_id
    )
    VALUES (
      NEW.business_id,
      NEW.id,
      'adjustment',
      v_diff,
      'manual_update',
      'Direct stock update on product record',
      auth.uid()
    );
  END IF;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.log_direct_product_stock_change() IS
  'Prevents negative stock and guarantees every direct stock update creates an audit entry in stock_movements.';

DROP TRIGGER IF EXISTS trg_products_stock_audit ON public.products;
CREATE TRIGGER trg_products_stock_audit
  AFTER UPDATE OF current_stock ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.log_direct_product_stock_change();

-- ----------------------------------------------------------------------------
-- 2. Auth trigger: automatically create a base profile (and business if
--    signup metadata includes business_name) when a new auth.users row is created.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_business_name TEXT;
  v_full_name TEXT;
  v_phone TEXT;
  v_business_id UUID;
BEGIN
  v_business_name := NULLIF(TRIM(NEW.raw_user_meta_data ->> 'business_name'), '');
  v_full_name := COALESCE(
    NULLIF(TRIM(NEW.raw_user_meta_data ->> 'full_name'), ''),
    SPLIT_PART(COALESCE(NEW.email, 'Owner'), '@', 1)
  );
  v_phone := NULLIF(TRIM(NEW.raw_user_meta_data ->> 'phone'), '');

  IF v_business_name IS NOT NULL THEN
    INSERT INTO public.businesses (
      owner_id,
      name,
      owner_name,
      phone,
      email
    )
    VALUES (
      NEW.id,
      v_business_name,
      v_full_name,
      v_phone,
      NEW.email
    )
    RETURNING id INTO v_business_id;

    INSERT INTO public.profiles (
      id,
      business_id,
      full_name,
      phone,
      role
    )
    VALUES (
      NEW.id,
      v_business_id,
      v_full_name,
      v_phone,
      'owner'
    )
    ON CONFLICT (id) DO NOTHING;
  ELSE
    INSERT INTO public.profiles (
      id,
      business_id,
      full_name,
      phone,
      role
    )
    VALUES (
      NEW.id,
      NULL,
      v_full_name,
      v_phone,
      'owner'
    )
    ON CONFLICT (id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.handle_new_auth_user() IS
  'Initializes public.profiles (and public.businesses when business_name is provided) upon Supabase Auth signup.';

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- ----------------------------------------------------------------------------
-- 3. Atomic RPC: complete_business_onboarding
--    Used when an authenticated user without a business creates their workspace.
--    Why SECURITY DEFINER: atomically creates businesses row and binds
--    profiles.business_id + role = 'owner' without exposing profile escalation.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.complete_business_onboarding(
  p_business_name TEXT,
  p_owner_name TEXT,
  p_phone TEXT DEFAULT NULL,
  p_email TEXT DEFAULT NULL,
  p_currency TEXT DEFAULT 'INR'
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID;
  v_existing_business_id UUID;
  v_new_business_id UUID;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF TRIM(COALESCE(p_business_name, '')) = '' THEN
    RAISE EXCEPTION 'Business name is required';
  END IF;

  IF TRIM(COALESCE(p_owner_name, '')) = '' THEN
    RAISE EXCEPTION 'Owner name is required';
  END IF;

  SELECT business_id
  INTO v_existing_business_id
  FROM public.profiles
  WHERE id = v_uid;

  IF v_existing_business_id IS NOT NULL THEN
    RETURN v_existing_business_id;
  END IF;

  INSERT INTO public.businesses (
    owner_id,
    name,
    owner_name,
    phone,
    email,
    currency
  )
  VALUES (
    v_uid,
    TRIM(p_business_name),
    TRIM(p_owner_name),
    NULLIF(TRIM(COALESCE(p_phone, '')), ''),
    NULLIF(TRIM(COALESCE(p_email, '')), ''),
    COALESCE(NULLIF(TRIM(p_currency), ''), 'INR')
  )
  RETURNING id INTO v_new_business_id;

  INSERT INTO public.profiles (
    id,
    business_id,
    full_name,
    phone,
    role
  )
  VALUES (
    v_uid,
    v_new_business_id,
    TRIM(p_owner_name),
    NULLIF(TRIM(COALESCE(p_phone, '')), ''),
    'owner'
  )
  ON CONFLICT (id) DO UPDATE
  SET
    business_id = v_new_business_id,
    full_name = EXCLUDED.full_name,
    phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
    role = 'owner';

  RETURN v_new_business_id;
END;
$$;

COMMENT ON FUNCTION public.complete_business_onboarding(TEXT, TEXT, TEXT, TEXT, TEXT) IS
  'Atomically creates a business and links the authenticated user as its owner.';

REVOKE ALL ON FUNCTION public.complete_business_onboarding(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_business_onboarding(TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- ----------------------------------------------------------------------------
-- 4. Atomic RPC: create_sale_atomic
--    Validates caller role & business, locks product rows, prevents negative
--    stock, inserts sales + sale_items, updates stock, logs stock_movements,
--    and triggers low_stock notifications if stock drops <= reorder_level.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_sale_atomic(
  p_customer_id UUID,
  p_invoice_number TEXT,
  p_items JSONB,
  p_discount_amount NUMERIC DEFAULT 0,
  p_payment_method TEXT DEFAULT 'cash',
  p_payment_status TEXT DEFAULT 'paid',
  p_amount_paid NUMERIC DEFAULT 0,
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID;
  v_business_id UUID;
  v_role TEXT;
  v_sale_id UUID;
  v_item JSONB;
  v_product RECORD;
  v_qty NUMERIC(12, 2);
  v_unit_price NUMERIC(12, 2);
  v_item_discount NUMERIC(12, 2);
  v_tax_rate NUMERIC(5, 2);
  v_line_subtotal NUMERIC(12, 2);
  v_line_tax NUMERIC(12, 2);
  v_line_total NUMERIC(12, 2);
  v_subtotal NUMERIC(12, 2) := 0;
  v_tax_total NUMERIC(12, 2) := 0;
  v_grand_total NUMERIC(12, 2) := 0;
  v_due_amount NUMERIC(12, 2) := 0;
  v_new_stock NUMERIC(12, 2);
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT business_id, role
  INTO v_business_id, v_role
  FROM public.profiles
  WHERE id = v_uid;

  IF v_business_id IS NULL OR v_role NOT IN ('owner', 'manager', 'cashier') THEN
    RAISE EXCEPTION 'Unauthorized: valid business membership required';
  END IF;

  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Sale must include at least one item';
  END IF;

  IF p_customer_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.customers c
    WHERE c.id = p_customer_id AND c.business_id = v_business_id
  ) THEN
    RAISE EXCEPTION 'Customer does not belong to this business';
  END IF;

  PERFORM set_config('alphastock.skip_stock_trigger', 'true', TRUE);

  INSERT INTO public.sales (
    business_id,
    customer_id,
    user_id,
    invoice_number,
    payment_method,
    payment_status,
    discount_amount,
    notes
  )
  VALUES (
    v_business_id,
    p_customer_id,
    v_uid,
    TRIM(p_invoice_number),
    p_payment_method,
    p_payment_status,
    GREATEST(COALESCE(p_discount_amount, 0), 0),
    p_notes
  )
  RETURNING id INTO v_sale_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item ->> 'quantity')::NUMERIC(12, 2);
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Item quantity must be greater than zero';
    END IF;

    SELECT id, name, selling_price, tax_rate, current_stock, reorder_level
    INTO v_product
    FROM public.products
    WHERE id = (v_item ->> 'product_id')::UUID
      AND business_id = v_business_id
      AND is_active = TRUE
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product % not found or inactive in this business', (v_item ->> 'product_id');
    END IF;

    IF v_product.current_stock < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for % (available: %, requested: %)',
        v_product.name, v_product.current_stock, v_qty;
    END IF;

    v_unit_price := COALESCE((v_item ->> 'unit_price')::NUMERIC(12, 2), v_product.selling_price);
    v_item_discount := GREATEST(COALESCE((v_item ->> 'discount_amount')::NUMERIC(12, 2), 0), 0);
    v_tax_rate := COALESCE((v_item ->> 'tax_rate')::NUMERIC(5, 2), v_product.tax_rate);

    v_line_subtotal := GREATEST((v_qty * v_unit_price) - v_item_discount, 0);
    v_line_tax := ROUND(v_line_subtotal * (v_tax_rate / 100.0), 2);
    v_line_total := v_line_subtotal + v_line_tax;

    v_subtotal := v_subtotal + v_line_subtotal;
    v_tax_total := v_tax_total + v_line_tax;

    INSERT INTO public.sale_items (
      sale_id,
      product_id,
      product_name,
      quantity,
      unit_price,
      discount_amount,
      tax_rate,
      line_total
    )
    VALUES (
      v_sale_id,
      v_product.id,
      v_product.name,
      v_qty,
      v_unit_price,
      v_item_discount,
      v_tax_rate,
      v_line_total
    );

    v_new_stock := v_product.current_stock - v_qty;

    UPDATE public.products
    SET current_stock = v_new_stock
    WHERE id = v_product.id;

    INSERT INTO public.stock_movements (
      business_id,
      product_id,
      movement_type,
      quantity_change,
      reference_id,
      reference_type,
      note,
      user_id
    )
    VALUES (
      v_business_id,
      v_product.id,
      'sale',
      -v_qty,
      v_sale_id,
      'sale',
      'POS Sale ' || TRIM(p_invoice_number),
      v_uid
    );

    IF v_new_stock <= v_product.reorder_level THEN
      INSERT INTO public.notifications (
        business_id,
        title,
        message,
        type
      )
      VALUES (
        v_business_id,
        'Low stock alert: ' || v_product.name,
        format('%s now has %s remaining (reorder level: %s).', v_product.name, v_new_stock, v_product.reorder_level),
        'low_stock'
      );
    END IF;
  END LOOP;

  v_grand_total := GREATEST((v_subtotal + v_tax_total) - GREATEST(COALESCE(p_discount_amount, 0), 0), 0);
  v_due_amount := GREATEST(v_grand_total - GREATEST(COALESCE(p_amount_paid, 0), 0), 0);

  UPDATE public.sales
  SET
    subtotal = v_subtotal,
    tax_amount = v_tax_total,
    total_amount = v_grand_total,
    amount_paid = GREATEST(COALESCE(p_amount_paid, 0), 0),
    due_amount = v_due_amount
  WHERE id = v_sale_id;

  RETURN v_sale_id;
END;
$$;

COMMENT ON FUNCTION public.create_sale_atomic(UUID, TEXT, JSONB, NUMERIC, TEXT, TEXT, NUMERIC, TEXT) IS
  'Atomically creates a POS sale, locks products, prevents negative stock, decrements stock, and inserts stock_movements.';

REVOKE ALL ON FUNCTION public.create_sale_atomic(UUID, TEXT, JSONB, NUMERIC, TEXT, TEXT, NUMERIC, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_sale_atomic(UUID, TEXT, JSONB, NUMERIC, TEXT, TEXT, NUMERIC, TEXT) TO authenticated;

-- ----------------------------------------------------------------------------
-- 5. Atomic RPC: create_purchase_atomic
--    Restricted to owner & manager. Atomically inserts purchase + items,
--    increments stock, and inserts stock_movements.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_purchase_atomic(
  p_supplier_id UUID,
  p_invoice_number TEXT,
  p_purchase_date DATE DEFAULT CURRENT_DATE,
  p_items JSONB DEFAULT '[]'::JSONB,
  p_notes TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID;
  v_business_id UUID;
  v_role TEXT;
  v_purchase_id UUID;
  v_item JSONB;
  v_product RECORD;
  v_qty NUMERIC(12, 2);
  v_cost NUMERIC(12, 2);
  v_tax_rate NUMERIC(5, 2);
  v_line_subtotal NUMERIC(12, 2);
  v_line_tax NUMERIC(12, 2);
  v_line_total NUMERIC(12, 2);
  v_subtotal NUMERIC(12, 2) := 0;
  v_tax_total NUMERIC(12, 2) := 0;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT business_id, role
  INTO v_business_id, v_role
  FROM public.profiles
  WHERE id = v_uid;

  IF v_business_id IS NULL OR v_role NOT IN ('owner', 'manager') THEN
    RAISE EXCEPTION 'Forbidden: only owner or manager can record purchases';
  END IF;

  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Purchase must include at least one item';
  END IF;

  IF p_supplier_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.suppliers s
    WHERE s.id = p_supplier_id AND s.business_id = v_business_id
  ) THEN
    RAISE EXCEPTION 'Supplier does not belong to this business';
  END IF;

  PERFORM set_config('alphastock.skip_stock_trigger', 'true', TRUE);

  INSERT INTO public.purchases (
    business_id,
    supplier_id,
    user_id,
    invoice_number,
    purchase_date,
    notes
  )
  VALUES (
    v_business_id,
    p_supplier_id,
    v_uid,
    TRIM(p_invoice_number),
    COALESCE(p_purchase_date, CURRENT_DATE),
    p_notes
  )
  RETURNING id INTO v_purchase_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item ->> 'quantity')::NUMERIC(12, 2);
    v_cost := (v_item ->> 'purchase_price')::NUMERIC(12, 2);
    v_tax_rate := COALESCE((v_item ->> 'tax_rate')::NUMERIC(5, 2), 0);

    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Purchase item quantity must be greater than zero';
    END IF;

    IF v_cost IS NULL OR v_cost < 0 THEN
      RAISE EXCEPTION 'Purchase price cannot be negative';
    END IF;

    SELECT id, name, current_stock
    INTO v_product
    FROM public.products
    WHERE id = (v_item ->> 'product_id')::UUID
      AND business_id = v_business_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product % not found in this business', (v_item ->> 'product_id');
    END IF;

    v_line_subtotal := ROUND(v_qty * v_cost, 2);
    v_line_tax := ROUND(v_line_subtotal * (v_tax_rate / 100.0), 2);
    v_line_total := v_line_subtotal + v_line_tax;

    v_subtotal := v_subtotal + v_line_subtotal;
    v_tax_total := v_tax_total + v_line_tax;

    INSERT INTO public.purchase_items (
      purchase_id,
      product_id,
      quantity,
      purchase_price,
      tax_rate,
      line_total
    )
    VALUES (
      v_purchase_id,
      v_product.id,
      v_qty,
      v_cost,
      v_tax_rate,
      v_line_total
    );

    UPDATE public.products
    SET
      current_stock = v_product.current_stock + v_qty,
      purchase_price = v_cost
    WHERE id = v_product.id;

    INSERT INTO public.stock_movements (
      business_id,
      product_id,
      movement_type,
      quantity_change,
      reference_id,
      reference_type,
      note,
      user_id
    )
    VALUES (
      v_business_id,
      v_product.id,
      'purchase',
      v_qty,
      v_purchase_id,
      'purchase',
      'Purchase Invoice ' || TRIM(p_invoice_number),
      v_uid
    );
  END LOOP;

  UPDATE public.purchases
  SET
    subtotal = v_subtotal,
    tax_amount = v_tax_total,
    total_amount = v_subtotal + v_tax_total
  WHERE id = v_purchase_id;

  RETURN v_purchase_id;
END;
$$;

COMMENT ON FUNCTION public.create_purchase_atomic(UUID, TEXT, DATE, JSONB, TEXT) IS
  'Atomically creates a supplier purchase order, increments product stock, and logs stock_movements.';

REVOKE ALL ON FUNCTION public.create_purchase_atomic(UUID, TEXT, DATE, JSONB, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_purchase_atomic(UUID, TEXT, DATE, JSONB, TEXT) TO authenticated;

-- ----------------------------------------------------------------------------
-- 6. Atomic RPC: cancel_sale_atomic
--    Restricted to owner & manager. Prevents double cancellation, restores stock,
--    and inserts 'return' rows into stock_movements.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cancel_sale_atomic(
  p_sale_id UUID,
  p_reason TEXT DEFAULT 'Cancelled by staff'
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID;
  v_business_id UUID;
  v_role TEXT;
  v_sale RECORD;
  v_item RECORD;
BEGIN
  v_uid := auth.uid();
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT business_id, role
  INTO v_business_id, v_role
  FROM public.profiles
  WHERE id = v_uid;

  IF v_business_id IS NULL OR v_role NOT IN ('owner', 'manager') THEN
    RAISE EXCEPTION 'Forbidden: only owner or manager can cancel a sale';
  END IF;

  SELECT id, invoice_number, is_cancelled
  INTO v_sale
  FROM public.sales
  WHERE id = p_sale_id
    AND business_id = v_business_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sale not found in this business';
  END IF;

  IF v_sale.is_cancelled THEN
    RAISE EXCEPTION 'Sale % is already cancelled', v_sale.invoice_number;
  END IF;

  PERFORM set_config('alphastock.skip_stock_trigger', 'true', TRUE);

  FOR v_item IN
    SELECT product_id, quantity
    FROM public.sale_items
    WHERE sale_id = p_sale_id
  LOOP
    UPDATE public.products
    SET current_stock = current_stock + v_item.quantity
    WHERE id = v_item.product_id
      AND business_id = v_business_id;

    INSERT INTO public.stock_movements (
      business_id,
      product_id,
      movement_type,
      quantity_change,
      reference_id,
      reference_type,
      note,
      user_id
    )
    VALUES (
      v_business_id,
      v_item.product_id,
      'return',
      v_item.quantity,
      p_sale_id,
      'sale_cancellation',
      COALESCE(p_reason, 'Sale cancelled: ' || v_sale.invoice_number),
      v_uid
    );
  END LOOP;

  UPDATE public.sales
  SET
    is_cancelled = TRUE,
    cancelled_at = NOW(),
    cancellation_reason = p_reason
  WHERE id = p_sale_id;
END;
$$;

COMMENT ON FUNCTION public.cancel_sale_atomic(UUID, TEXT) IS
  'Atomically cancels a sale, restores product stock, and logs return entries in stock_movements.';

REVOKE ALL ON FUNCTION public.cancel_sale_atomic(UUID, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_sale_atomic(UUID, TEXT) TO authenticated;
