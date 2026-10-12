-- ====================================================================
-- DirectDish Multi-Tenant Database Schema with Row-Level Security (RLS)
-- Run this in your Supabase Project -> SQL Editor
-- This script is 100% idempotent: safe to re-run multiple times!
-- ====================================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Restaurants Table (Tenants)
CREATE TABLE IF NOT EXISTS public.restaurants (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    phone TEXT NOT NULL,
    is_active BOOLEAN DEFAULT true,
    settings JSONB DEFAULT '{"acceptingOrders":true,"autoAccept":false,"taxPercent":0,"showPricesToCustomer":true}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Profiles Table (Linked to Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    restaurant_id UUID REFERENCES public.restaurants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    phone TEXT,
    email TEXT,
    role TEXT NOT NULL DEFAULT 'OWNER' CHECK (role IN ('SUPER_ADMIN', 'OWNER', 'MANAGER', 'WAITER', 'KITCHEN')),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Categories Table
CREATE TABLE IF NOT EXISTS public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    display_order INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 5. Menu Items Table (Dishes)
CREATE TABLE IF NOT EXISTS public.menu_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
    category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    price INT NOT NULL DEFAULT 0,
    image_url TEXT,
    is_veg BOOLEAN DEFAULT true,
    is_available BOOLEAN DEFAULT true,
    display_order INT DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 6. Tables (QR Codes)
CREATE TABLE IF NOT EXISTS public.tables (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
    table_number TEXT NOT NULL,
    capacity INT DEFAULT 4,
    qr_token TEXT UNIQUE NOT NULL,
    status TEXT DEFAULT 'BLANK' CHECK (status IN ('BLANK', 'FILLED')),
    is_occupied BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- 7. Orders Table
CREATE TABLE IF NOT EXISTS public.orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    restaurant_id UUID NOT NULL REFERENCES public.restaurants(id) ON DELETE CASCADE,
    table_id UUID REFERENCES public.tables(id) ON DELETE SET NULL,
    order_no SERIAL,
    status TEXT DEFAULT 'NEW' CHECK (status IN ('NEW', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED', 'REJECTED', 'CANCELLED')),
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    total_amount INT NOT NULL DEFAULT 0,
    customer_note TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 8. Audit Logs Table (For Super Admin & Security tracking)
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    user_name TEXT,
    action TEXT NOT NULL,
    target_type TEXT,
    target_id TEXT,
    metadata JSONB,
    ip_address TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- ====================================================================
-- Helper Functions for Row-Level Security (RLS)
-- ====================================================================

-- Check if current user is Super Admin
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'SUPER_ADMIN' AND is_active = true
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Get current user's restaurant_id
CREATE OR REPLACE FUNCTION public.get_user_restaurant_id()
RETURNS UUID AS $$
DECLARE
  v_rest_id UUID;
BEGIN
  SELECT restaurant_id INTO v_rest_id
  FROM public.profiles
  WHERE id = auth.uid() AND is_active = true;
  RETURN v_rest_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ====================================================================
-- Enable Row Level Security (RLS) on all tenant tables
-- ====================================================================
ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ====================================================================
-- RLS Policies (With DROP POLICY IF EXISTS for Safe Re-execution)
-- ====================================================================

-- 1. Restaurants Policies
DROP POLICY IF EXISTS "Public can view active restaurants" ON public.restaurants;
CREATE POLICY "Public can view active restaurants"
ON public.restaurants FOR SELECT
USING (is_active = true);

DROP POLICY IF EXISTS "Super admin has full restaurant access" ON public.restaurants;
CREATE POLICY "Super admin has full restaurant access"
ON public.restaurants FOR ALL
USING (public.is_super_admin());

DROP POLICY IF EXISTS "Owner can update their restaurant" ON public.restaurants;
CREATE POLICY "Owner can update their restaurant"
ON public.restaurants FOR UPDATE
USING (id = public.get_user_restaurant_id());

-- 2. Profiles Policies
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile"
ON public.profiles FOR SELECT
USING (id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "Super admin can manage all profiles" ON public.profiles;
CREATE POLICY "Super admin can manage all profiles"
ON public.profiles FOR ALL
USING (public.is_super_admin());

DROP POLICY IF EXISTS "Owners can view and manage their restaurant staff" ON public.profiles;
CREATE POLICY "Owners can view and manage their restaurant staff"
ON public.profiles FOR ALL
USING (
  restaurant_id = public.get_user_restaurant_id()
  AND EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('OWNER', 'MANAGER'))
);

-- 3. Categories & Menu Items Policies
DROP POLICY IF EXISTS "Public can view menu categories" ON public.categories;
CREATE POLICY "Public can view menu categories"
ON public.categories FOR SELECT
USING (true);

DROP POLICY IF EXISTS "Super admin can manage categories" ON public.categories;
CREATE POLICY "Super admin can manage categories"
ON public.categories FOR ALL
USING (public.is_super_admin());

DROP POLICY IF EXISTS "Staff can manage their restaurant categories" ON public.categories;
CREATE POLICY "Staff can manage their restaurant categories"
ON public.categories FOR ALL
USING (restaurant_id = public.get_user_restaurant_id());

DROP POLICY IF EXISTS "Public can view available menu items" ON public.menu_items;
CREATE POLICY "Public can view available menu items"
ON public.menu_items FOR SELECT
USING (is_available = true OR public.is_super_admin() OR restaurant_id = public.get_user_restaurant_id());

DROP POLICY IF EXISTS "Super admin can manage all menu items" ON public.menu_items;
CREATE POLICY "Super admin can manage all menu items"
ON public.menu_items FOR ALL
USING (public.is_super_admin());

DROP POLICY IF EXISTS "Staff can manage their restaurant menu items" ON public.menu_items;
CREATE POLICY "Staff can manage their restaurant menu items"
ON public.menu_items FOR ALL
USING (restaurant_id = public.get_user_restaurant_id());

-- 4. Tables & Orders Policies
DROP POLICY IF EXISTS "Public can view active tables" ON public.tables;
CREATE POLICY "Public can view active tables"
ON public.tables FOR SELECT
USING (true);

DROP POLICY IF EXISTS "Staff and Super Admin can manage tables" ON public.tables;
CREATE POLICY "Staff and Super Admin can manage tables"
ON public.tables FOR ALL
USING (public.is_super_admin() OR restaurant_id = public.get_user_restaurant_id());

DROP POLICY IF EXISTS "Public can insert orders" ON public.orders;
CREATE POLICY "Public can insert orders"
ON public.orders FOR INSERT
WITH CHECK (true);

DROP POLICY IF EXISTS "Public can view their placed order" ON public.orders;
CREATE POLICY "Public can view their placed order"
ON public.orders FOR SELECT
USING (true);

DROP POLICY IF EXISTS "Staff and Super Admin can manage orders" ON public.orders;
CREATE POLICY "Staff and Super Admin can manage orders"
ON public.orders FOR ALL
USING (public.is_super_admin() OR restaurant_id = public.get_user_restaurant_id());

-- 5. Audit Logs Policies
DROP POLICY IF EXISTS "Super admin can view audit logs" ON public.audit_logs;
CREATE POLICY "Super admin can view audit logs"
ON public.audit_logs FOR SELECT
USING (public.is_super_admin());

DROP POLICY IF EXISTS "System can insert audit logs" ON public.audit_logs;
CREATE POLICY "System can insert audit logs"
ON public.audit_logs FOR INSERT
WITH CHECK (true);
