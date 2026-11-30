-- ============================================================================
-- 001_init_kv_inventori.sql (Corrected Safe Baseline)
-- Non-destructive schema creation. No DROP TABLE, TRUNCATE, or DELETE.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 1. User accounts (server-generated IDs, hashed PINs, Google OAuth link)
CREATE TABLE IF NOT EXISTS public.kv_user_accounts (
  id text PRIMARY KEY DEFAULT ('usr-' || encode(extensions.gen_random_bytes(8), 'hex')),
  name text NOT NULL CHECK (length(trim(name)) BETWEEN 2 AND 100),
  role text NOT NULL CHECK (role IN ('Ketua Bengkel', 'PIC', 'Pensyarah')),
  workshop text NOT NULL CHECK (workshop IN (
    'Perakaunan',
    'Teknologi Penyejukan dan Penyamanan Udara',
    'Teknologi Automotif',
    'Pengurusan Perniagaan'
  )),
  pin_hash text,
  auth_user_id uuid UNIQUE REFERENCES auth.users(id) ON DELETE SET NULL,
  email text UNIQUE,
  registered_at text NOT NULL,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS kv_user_accounts_name_lower_uidx
  ON public.kv_user_accounts (lower(trim(name)));

-- 2. Organization settings
CREATE TABLE IF NOT EXISTS public.kv_organization_settings (
  id text PRIMARY KEY DEFAULT 'default',
  kv_name text NOT NULL,
  workshop_name text NOT NULL,
  address text NOT NULL,
  phone text NOT NULL,
  email text NOT NULL,
  logo_url text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Inventory items
CREATE TABLE IF NOT EXISTS public.kv_inventory_items (
  id text PRIMARY KEY,
  name text NOT NULL,
  brand text NOT NULL DEFAULT '',
  sku text NOT NULL DEFAULT '',
  quantity integer NOT NULL DEFAULT 0,
  total_quantity integer NOT NULL DEFAULT 0,
  store text NOT NULL,
  workshop text NOT NULL,
  location text NOT NULL DEFAULT '',
  kategori text NOT NULL,
  unit text NOT NULL DEFAULT 'unit',
  stok_minima integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS kv_inventory_items_workshop_idx
  ON public.kv_inventory_items (workshop);

-- 4. Transactions
CREATE TABLE IF NOT EXISTS public.kv_transactions (
  id text PRIMARY KEY,
  item_id text NOT NULL,
  item_name text NOT NULL,
  store text NOT NULL,
  workshop text NOT NULL,
  borrower_name text NOT NULL,
  borrower_role text NOT NULL,
  quantity integer NOT NULL,
  purpose text NOT NULL DEFAULT '',
  date_borrowed text NOT NULL,
  date_returned text,
  tarikh_jangka_pulang text,
  tarikh_mahu_pinjam text,
  status text NOT NULL,
  kategori text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS kv_transactions_workshop_idx
  ON public.kv_transactions (workshop);

-- 5. Notifications
CREATE TABLE IF NOT EXISTS public.kv_notifications (
  id text PRIMARY KEY,
  message text NOT NULL,
  timestamp text NOT NULL,
  type text NOT NULL,
  store text NOT NULL,
  workshop text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS kv_notifications_workshop_idx
  ON public.kv_notifications (workshop);

-- 6. Audit logs
CREATE TABLE IF NOT EXISTS public.kv_audit_logs (
  id text PRIMARY KEY,
  timestamp text NOT NULL,
  created_at_ms bigint,
  type text NOT NULL,
  item_name text NOT NULL,
  sku text NOT NULL DEFAULT '',
  store text NOT NULL,
  target_store text,
  workshop text NOT NULL,
  quantity integer NOT NULL DEFAULT 0,
  unit text NOT NULL DEFAULT 'unit',
  old_quantity integer,
  performed_by text NOT NULL,
  performed_by_role text NOT NULL,
  catatan text,
  pending_status text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS kv_audit_logs_workshop_idx
  ON public.kv_audit_logs (workshop);

-- 7. Pending transfers
CREATE TABLE IF NOT EXISTS public.kv_pending_transfers (
  id text PRIMARY KEY,
  timestamp text NOT NULL,
  source_item_id text NOT NULL,
  source_item_name text NOT NULL,
  source_sku text NOT NULL DEFAULT '',
  source_store text NOT NULL,
  target_store text NOT NULL,
  workshop text NOT NULL,
  quantity integer NOT NULL,
  unit text NOT NULL DEFAULT 'unit',
  requested_by text NOT NULL,
  requested_by_role text NOT NULL,
  catatan text,
  status text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS kv_pending_transfers_workshop_idx
  ON public.kv_pending_transfers (workshop);

-- Enable RLS on all 7 tables (policies & grants defined in 002)
ALTER TABLE public.kv_user_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kv_organization_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kv_inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kv_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kv_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kv_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kv_pending_transfers ENABLE ROW LEVEL SECURITY;
