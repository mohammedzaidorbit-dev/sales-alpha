-- ============================================================================
-- AlphaStock — 002_rls_policies.sql
-- Enables Row Level Security on all tables and enforces strict tenant isolation
-- plus owner / manager / cashier role-based access control.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Helper SECURITY DEFINER functions for RLS
-- Why SECURITY DEFINER is required:
-- Querying public.profiles directly inside an RLS policy on public.profiles
-- (or tables joined back to profiles) can trigger infinite RLS recursion.
-- Wrapping these lookups in STABLE SECURITY DEFINER functions with a locked
-- search_path evaluates the caller's business_id and role safely once per
-- query without exposing cross-tenant data.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_business_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT business_id
  FROM public.profiles
  WHERE id = auth.uid()
  LIMIT 1;
$$;

COMMENT ON FUNCTION public.current_user_business_id() IS
  'Returns the authenticated user''s business_id from public.profiles without causing RLS recursion.';

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role
  FROM public.profiles
  WHERE id = auth.uid()
  LIMIT 1;
$$;

COMMENT ON FUNCTION public.current_user_role() IS
  'Returns the authenticated user''s role (owner, manager, cashier) from public.profiles without causing RLS recursion.';

REVOKE ALL ON FUNCTION public.current_user_business_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_business_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;

-- ----------------------------------------------------------------------------
-- Enable Row Level Security on every table
-- ----------------------------------------------------------------------------
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- 1. businesses policies
-- ============================================================================
DROP POLICY IF EXISTS "businesses_select_own" ON public.businesses;
CREATE POLICY "businesses_select_own"
  ON public.businesses FOR SELECT
  TO authenticated
  USING (
    id = public.current_user_business_id()
    OR owner_id = auth.uid()
  );

DROP POLICY IF EXISTS "businesses_insert_owner" ON public.businesses;
CREATE POLICY "businesses_insert_owner"
  ON public.businesses FOR INSERT
  TO authenticated
  WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS "businesses_update_owner_only" ON public.businesses;
CREATE POLICY "businesses_update_owner_only"
  ON public.businesses FOR UPDATE
  TO authenticated
  USING (
    id = public.current_user_business_id()
    AND owner_id = auth.uid()
    AND public.current_user_role() = 'owner'
  )
  WITH CHECK (
    owner_id = auth.uid()
    AND public.current_user_role() = 'owner'
  );

DROP POLICY IF EXISTS "businesses_delete_owner_only" ON public.businesses;
CREATE POLICY "businesses_delete_owner_only"
  ON public.businesses FOR DELETE
  TO authenticated
  USING (
    id = public.current_user_business_id()
    AND owner_id = auth.uid()
    AND public.current_user_role() = 'owner'
  );

-- ============================================================================
-- 2. profiles policies
-- Users can read and update ONLY their own profile.
-- Prevents self-escalation of role or switching into another user's business.
-- ============================================================================
DROP POLICY IF EXISTS "profiles_select_self" ON public.profiles;
CREATE POLICY "profiles_select_self"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS "profiles_insert_self" ON public.profiles;
CREATE POLICY "profiles_insert_self"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    id = auth.uid()
    AND (
      business_id IS NULL
      OR EXISTS (
        SELECT 1
        FROM public.businesses b
        WHERE b.id = business_id AND b.owner_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "profiles_update_self" ON public.profiles;
CREATE POLICY "profiles_update_self"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role = public.current_user_role()
    AND business_id IS NOT DISTINCT FROM public.current_user_business_id()
  );

-- ============================================================================
-- 3. categories policies (Owner & Manager manage; Cashier read-only)
-- ============================================================================
DROP POLICY IF EXISTS "categories_select_business" ON public.categories;
CREATE POLICY "categories_select_business"
  ON public.categories FOR SELECT
  TO authenticated
  USING (business_id = public.current_user_business_id());

DROP POLICY IF EXISTS "categories_insert_owner_manager" ON public.categories;
CREATE POLICY "categories_insert_owner_manager"
  ON public.categories FOR INSERT
  TO authenticated
  WITH CHECK (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

DROP POLICY IF EXISTS "categories_update_owner_manager" ON public.categories;
CREATE POLICY "categories_update_owner_manager"
  ON public.categories FOR UPDATE
  TO authenticated
  USING (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  )
  WITH CHECK (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

DROP POLICY IF EXISTS "categories_delete_owner_manager" ON public.categories;
CREATE POLICY "categories_delete_owner_manager"
  ON public.categories FOR DELETE
  TO authenticated
  USING (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

-- ============================================================================
-- 4. suppliers policies (Owner & Manager only; Cashier cannot manage/delete)
-- ============================================================================
DROP POLICY IF EXISTS "suppliers_select_owner_manager" ON public.suppliers;
CREATE POLICY "suppliers_select_owner_manager"
  ON public.suppliers FOR SELECT
  TO authenticated
  USING (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

DROP POLICY IF EXISTS "suppliers_insert_owner_manager" ON public.suppliers;
CREATE POLICY "suppliers_insert_owner_manager"
  ON public.suppliers FOR INSERT
  TO authenticated
  WITH CHECK (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

DROP POLICY IF EXISTS "suppliers_update_owner_manager" ON public.suppliers;
CREATE POLICY "suppliers_update_owner_manager"
  ON public.suppliers FOR UPDATE
  TO authenticated
  USING (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  )
  WITH CHECK (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

DROP POLICY IF EXISTS "suppliers_delete_owner_manager" ON public.suppliers;
CREATE POLICY "suppliers_delete_owner_manager"
  ON public.suppliers FOR DELETE
  TO authenticated
  USING (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

-- ============================================================================
-- 5. products policies (All roles can view; Owner & Manager can write/delete)
-- ============================================================================
DROP POLICY IF EXISTS "products_select_business" ON public.products;
CREATE POLICY "products_select_business"
  ON public.products FOR SELECT
  TO authenticated
  USING (business_id = public.current_user_business_id());

DROP POLICY IF EXISTS "products_insert_owner_manager" ON public.products;
CREATE POLICY "products_insert_owner_manager"
  ON public.products FOR INSERT
  TO authenticated
  WITH CHECK (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

DROP POLICY IF EXISTS "products_update_owner_manager" ON public.products;
CREATE POLICY "products_update_owner_manager"
  ON public.products FOR UPDATE
  TO authenticated
  USING (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  )
  WITH CHECK (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

DROP POLICY IF EXISTS "products_delete_owner_manager" ON public.products;
CREATE POLICY "products_delete_owner_manager"
  ON public.products FOR DELETE
  TO authenticated
  USING (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

-- ============================================================================
-- 6. customers policies (All roles can view; Owner & Manager can manage)
-- ============================================================================
DROP POLICY IF EXISTS "customers_select_business" ON public.customers;
CREATE POLICY "customers_select_business"
  ON public.customers FOR SELECT
  TO authenticated
  USING (business_id = public.current_user_business_id());

DROP POLICY IF EXISTS "customers_insert_owner_manager" ON public.customers;
CREATE POLICY "customers_insert_owner_manager"
  ON public.customers FOR INSERT
  TO authenticated
  WITH CHECK (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

DROP POLICY IF EXISTS "customers_update_owner_manager" ON public.customers;
CREATE POLICY "customers_update_owner_manager"
  ON public.customers FOR UPDATE
  TO authenticated
  USING (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  )
  WITH CHECK (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

DROP POLICY IF EXISTS "customers_delete_owner_manager" ON public.customers;
CREATE POLICY "customers_delete_owner_manager"
  ON public.customers FOR DELETE
  TO authenticated
  USING (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

-- ============================================================================
-- 7. purchases & purchase_items policies (Owner & Manager only)
-- ============================================================================
DROP POLICY IF EXISTS "purchases_select_owner_manager" ON public.purchases;
CREATE POLICY "purchases_select_owner_manager"
  ON public.purchases FOR SELECT
  TO authenticated
  USING (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

DROP POLICY IF EXISTS "purchases_insert_owner_manager" ON public.purchases;
CREATE POLICY "purchases_insert_owner_manager"
  ON public.purchases FOR INSERT
  TO authenticated
  WITH CHECK (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

DROP POLICY IF EXISTS "purchases_update_owner_manager" ON public.purchases;
CREATE POLICY "purchases_update_owner_manager"
  ON public.purchases FOR UPDATE
  TO authenticated
  USING (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  )
  WITH CHECK (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

DROP POLICY IF EXISTS "purchases_delete_owner_only" ON public.purchases;
CREATE POLICY "purchases_delete_owner_only"
  ON public.purchases FOR DELETE
  TO authenticated
  USING (
    business_id = public.current_user_business_id()
    AND public.current_user_role() = 'owner'
  );

DROP POLICY IF EXISTS "purchase_items_select_owner_manager" ON public.purchase_items;
CREATE POLICY "purchase_items_select_owner_manager"
  ON public.purchase_items FOR SELECT
  TO authenticated
  USING (
    public.current_user_role() IN ('owner', 'manager')
    AND EXISTS (
      SELECT 1
      FROM public.purchases p
      WHERE p.id = purchase_items.purchase_id
        AND p.business_id = public.current_user_business_id()
    )
  );

DROP POLICY IF EXISTS "purchase_items_insert_owner_manager" ON public.purchase_items;
CREATE POLICY "purchase_items_insert_owner_manager"
  ON public.purchase_items FOR INSERT
  TO authenticated
  WITH CHECK (
    public.current_user_role() IN ('owner', 'manager')
    AND EXISTS (
      SELECT 1
      FROM public.purchases p
      WHERE p.id = purchase_items.purchase_id
        AND p.business_id = public.current_user_business_id()
    )
  );

DROP POLICY IF EXISTS "purchase_items_delete_owner_only" ON public.purchase_items;
CREATE POLICY "purchase_items_delete_owner_only"
  ON public.purchase_items FOR DELETE
  TO authenticated
  USING (
    public.current_user_role() = 'owner'
    AND EXISTS (
      SELECT 1
      FROM public.purchases p
      WHERE p.id = purchase_items.purchase_id
        AND p.business_id = public.current_user_business_id()
    )
  );

-- ============================================================================
-- 8. sales & sale_items policies
-- Owner/Manager: view all business sales; Cashier: view/create ONLY own sales.
-- ============================================================================
DROP POLICY IF EXISTS "sales_select_role_scoped" ON public.sales;
CREATE POLICY "sales_select_role_scoped"
  ON public.sales FOR SELECT
  TO authenticated
  USING (
    business_id = public.current_user_business_id()
    AND (
      public.current_user_role() IN ('owner', 'manager')
      OR (public.current_user_role() = 'cashier' AND user_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "sales_insert_role_scoped" ON public.sales;
CREATE POLICY "sales_insert_role_scoped"
  ON public.sales FOR INSERT
  TO authenticated
  WITH CHECK (
    business_id = public.current_user_business_id()
    AND user_id = auth.uid()
    AND public.current_user_role() IN ('owner', 'manager', 'cashier')
  );

DROP POLICY IF EXISTS "sales_update_owner_manager" ON public.sales;
CREATE POLICY "sales_update_owner_manager"
  ON public.sales FOR UPDATE
  TO authenticated
  USING (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  )
  WITH CHECK (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

DROP POLICY IF EXISTS "sales_delete_owner_only" ON public.sales;
CREATE POLICY "sales_delete_owner_only"
  ON public.sales FOR DELETE
  TO authenticated
  USING (
    business_id = public.current_user_business_id()
    AND public.current_user_role() = 'owner'
  );

DROP POLICY IF EXISTS "sale_items_select_role_scoped" ON public.sale_items;
CREATE POLICY "sale_items_select_role_scoped"
  ON public.sale_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.sales s
      WHERE s.id = sale_items.sale_id
        AND s.business_id = public.current_user_business_id()
        AND (
          public.current_user_role() IN ('owner', 'manager')
          OR (public.current_user_role() = 'cashier' AND s.user_id = auth.uid())
        )
    )
  );

DROP POLICY IF EXISTS "sale_items_insert_role_scoped" ON public.sale_items;
CREATE POLICY "sale_items_insert_role_scoped"
  ON public.sale_items FOR INSERT
  TO authenticated
  WITH CHECK (
    public.current_user_role() IN ('owner', 'manager', 'cashier')
    AND EXISTS (
      SELECT 1
      FROM public.sales s
      WHERE s.id = sale_items.sale_id
        AND s.business_id = public.current_user_business_id()
        AND (
          public.current_user_role() IN ('owner', 'manager')
          OR s.user_id = auth.uid()
        )
    )
  );

DROP POLICY IF EXISTS "sale_items_delete_owner_only" ON public.sale_items;
CREATE POLICY "sale_items_delete_owner_only"
  ON public.sale_items FOR DELETE
  TO authenticated
  USING (
    public.current_user_role() = 'owner'
    AND EXISTS (
      SELECT 1
      FROM public.sales s
      WHERE s.id = sale_items.sale_id
        AND s.business_id = public.current_user_business_id()
    )
  );

-- ============================================================================
-- 9. stock_movements policies (Owner & Manager read/insert; no delete)
-- ============================================================================
DROP POLICY IF EXISTS "stock_movements_select_owner_manager" ON public.stock_movements;
CREATE POLICY "stock_movements_select_owner_manager"
  ON public.stock_movements FOR SELECT
  TO authenticated
  USING (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

DROP POLICY IF EXISTS "stock_movements_insert_owner_manager" ON public.stock_movements;
CREATE POLICY "stock_movements_insert_owner_manager"
  ON public.stock_movements FOR INSERT
  TO authenticated
  WITH CHECK (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

-- ============================================================================
-- 10. notifications policies (Business scoped; users can mark read)
-- ============================================================================
DROP POLICY IF EXISTS "notifications_select_business" ON public.notifications;
CREATE POLICY "notifications_select_business"
  ON public.notifications FOR SELECT
  TO authenticated
  USING (
    business_id = public.current_user_business_id()
    AND (user_id IS NULL OR user_id = auth.uid())
  );

DROP POLICY IF EXISTS "notifications_insert_owner_manager" ON public.notifications;
CREATE POLICY "notifications_insert_owner_manager"
  ON public.notifications FOR INSERT
  TO authenticated
  WITH CHECK (
    business_id = public.current_user_business_id()
    AND public.current_user_role() IN ('owner', 'manager')
  );

DROP POLICY IF EXISTS "notifications_update_business" ON public.notifications;
CREATE POLICY "notifications_update_business"
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (
    business_id = public.current_user_business_id()
    AND (user_id IS NULL OR user_id = auth.uid())
  )
  WITH CHECK (
    business_id = public.current_user_business_id()
    AND (user_id IS NULL OR user_id = auth.uid())
  );

DROP POLICY IF EXISTS "notifications_delete_owner_only" ON public.notifications;
CREATE POLICY "notifications_delete_owner_only"
  ON public.notifications FOR DELETE
  TO authenticated
  USING (
    business_id = public.current_user_business_id()
    AND public.current_user_role() = 'owner'
  );
