-- ============================================================================
-- 003_seed_initial_data.sql
-- Idempotent seed for initial workshop accounts (hashed PIN '1234'),
-- initial inventory items, and default organization settings.
-- Safe to run multiple times: ON CONFLICT DO NOTHING preserves all existing rows.
-- ============================================================================

INSERT INTO public.kv_organization_settings (id, kv_name, workshop_name, address, phone, email, logo_url)
VALUES (
  'default',
  'Kolej Vokasional Shah Alam',
  'Teknologi Penyejukan dan Penyamanan Udara',
  'Jalan Batu Tiga, Seksyen 19, 40300 Shah Alam, Selangor Darul Ehsan',
  '03-5519 1234',
  'bengkel.kv@moe.gov.my',
  ''
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.kv_user_accounts (id, name, role, workshop, pin_hash, registered_at)
VALUES
  ('usr-auto-1', 'Ts. Khairul Nizam', 'Ketua Bengkel', 'Teknologi Automotif', extensions.crypt('1234', extensions.gen_salt('bf')), '12/01/2026'),
  ('usr-auto-2', 'Encik Razak Abdullah', 'PIC', 'Teknologi Automotif', extensions.crypt('1234', extensions.gen_salt('bf')), '15/01/2026'),
  ('usr-auto-3', 'Encik Hafiz Rahman', 'Pensyarah', 'Teknologi Automotif', extensions.crypt('1234', extensions.gen_salt('bf')), '20/01/2026'),
  ('usr-auto-4', 'Encik Shahril Azman', 'Pensyarah', 'Teknologi Automotif', extensions.crypt('1234', extensions.gen_salt('bf')), '25/01/2026'),

  ('usr-ppu-1', 'Encik Kamarul Ariffin', 'Ketua Bengkel', 'Teknologi Penyejukan dan Penyamanan Udara', extensions.crypt('1234', extensions.gen_salt('bf')), '10/01/2026'),
  ('usr-ppu-2', 'Encik Azman Ismail', 'PIC', 'Teknologi Penyejukan dan Penyamanan Udara', extensions.crypt('1234', extensions.gen_salt('bf')), '14/01/2026'),
  ('usr-ppu-3', 'Encik Mohd Firdaus', 'Pensyarah', 'Teknologi Penyejukan dan Penyamanan Udara', extensions.crypt('1234', extensions.gen_salt('bf')), '18/01/2026'),
  ('usr-ppu-4', 'Puan Rohaya Bakar', 'Pensyarah', 'Teknologi Penyejukan dan Penyamanan Udara', extensions.crypt('1234', extensions.gen_salt('bf')), '22/01/2026'),

  ('usr-pa-1', 'Cikgu Nurul Huda', 'Ketua Bengkel', 'Perakaunan', extensions.crypt('1234', extensions.gen_salt('bf')), '05/01/2026'),
  ('usr-pa-2', 'Puan Siti Fatimah', 'PIC', 'Perakaunan', extensions.crypt('1234', extensions.gen_salt('bf')), '08/01/2026'),
  ('usr-pa-3', 'Encik Ahmad Zaki', 'Pensyarah', 'Perakaunan', extensions.crypt('1234', extensions.gen_salt('bf')), '12/01/2026'),
  ('usr-pa-4', 'Puan Noraini Hashim', 'Pensyarah', 'Perakaunan', extensions.crypt('1234', extensions.gen_salt('bf')), '19/01/2026'),

  ('usr-pp-1', 'Dr. Zaidah binti Mansor', 'Ketua Bengkel', 'Pengurusan Perniagaan', extensions.crypt('1234', extensions.gen_salt('bf')), '03/01/2026'),
  ('usr-pp-2', 'Puan Salmah Idris', 'PIC', 'Pengurusan Perniagaan', extensions.crypt('1234', extensions.gen_salt('bf')), '07/01/2026'),
  ('usr-pp-3', 'Encik Yusof Ghazali', 'Pensyarah', 'Pengurusan Perniagaan', extensions.crypt('1234', extensions.gen_salt('bf')), '15/01/2026')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.kv_inventory_items (id, name, brand, sku, quantity, total_quantity, store, workshop, location, kategori, unit, stok_minima)
VALUES
  ('pa-1', 'Fail Akruan Hasil 2025', 'Abba', 'AB-FA-01', 15, 15, 'Stor Makmal Perakaunan 1', 'Perakaunan', 'Rak A-1', 'peralatan', 'unit', 5),
  ('pa-2', 'Fail Pemiutang Tempatan', 'Lion', 'LN-FP-02', 20, 20, 'Stor Makmal Perakaunan 1', 'Perakaunan', 'Rak A-2', 'peralatan', 'unit', 5),
  ('pa-3', 'Laptop Dell Latitude 3420', 'Dell', 'DELL-LAT-3420', 8, 8, 'Stor Makmal Perakaunan 2', 'Perakaunan', 'Rak B-1', 'peralatan', 'unit', 2),
  ('pa-4', 'Kalkulator Saintifik 570MS', 'Casio', 'CAS-570MS', 30, 30, 'Stor Makmal Perakaunan 2', 'Perakaunan', 'Kabinet C', 'peralatan', 'unit', 5),
  ('pa-5', 'Kertas A4 Double A 80gsm', 'Double A', 'DBP-PA-T4', 50, 50, 'Stor Makmal Perakaunan 2', 'Perakaunan', 'Rak D-1', 'habis_pakai', 'kotak', 10),

  ('ppu-1', 'Leak Detector Refrigerant Gas', 'Inficon', 'INF-LD-01', 4, 4, 'Stor Bengkel PPU 1', 'Teknologi Penyejukan dan Penyamanan Udara', 'Rak Logam 1', 'peralatan', 'unit', 2),
  ('ppu-2', 'Kompresor 1.5 HP R32', 'Panasonic', 'PAN-COMP-1.5', 6, 6, 'Stor Bengkel PPU 2', 'Teknologi Penyejukan dan Penyamanan Udara', 'Rak Logam 2', 'peralatan', 'unit', 2),
  ('ppu-3', 'Tiub Kuprum 1/4" (30m Roll)', 'Kembla', 'KEM-TUBE-14', 10, 10, 'Stor Bengkel PPU 3', 'Teknologi Penyejukan dan Penyamanan Udara', 'Rak Gantung', 'habis_pakai', 'roll', 3),
  ('ppu-4', 'Tong Gas R32 (9.5kg)', 'Daikin', 'DAI-GAS-R32', 3, 3, 'Stor Bengkel PPU 4', 'Teknologi Penyejukan dan Penyamanan Udara', 'Kawasan Bahan Kimia', 'habis_pakai', 'tong', 1),

  ('auto-1', 'Enjin Toyota 1NZ-FE (Cut Section)', 'Toyota', 'TOY-1NZ-CUT', 2, 2, 'Stor Bengkel Automotif 1', 'Teknologi Automotif', 'Tengah Bengkel', 'peralatan', 'unit', 1),
  ('auto-2', 'Tayar Michelin Primacy 4 205/55R16', 'Michelin', 'MICH-P4-205', 12, 12, 'Stor Bengkel SLDN 2', 'Teknologi Automotif', 'Rak Tayar A', 'habis_pakai', 'biji', 4),
  ('auto-3', 'Set Soket & Sepana 120-pcs', 'SATA', 'SATA-SET-120', 5, 5, 'Stor Bengkel Automotif 3', 'Teknologi Automotif', 'Troli Alatan 1', 'peralatan', 'set', 2),
  ('auto-4', 'Air Impact Wrench 1/2"', 'Ingersoll Rand', 'IR-IW-12', 4, 4, 'Stor Bengkel Automotif 4', 'Teknologi Automotif', 'Troli Alatan 2', 'peralatan', 'unit', 2),

  ('pp-1', 'Kertas A4 Double A 80gsm', 'Double A', 'DA-A4-80', 45, 45, 'Stor PPN Aras 1', 'Pengurusan Perniagaan', 'Almari Alat Tulis', 'habis_pakai', 'kotak', 10),
  ('pp-2', 'Projektor EPSON EB-X06', 'Epson', 'EPS-EBX06', 6, 6, 'Stor PPN Aras 2', 'Pengurusan Perniagaan', 'Almari Projektor', 'peralatan', 'unit', 2),
  ('pp-3', 'Fail Putih Tebal 3 Inci', 'Lion', 'LN-FB-3', 100, 100, 'Stor PPN Aras 3', 'Pengurusan Perniagaan', 'Rak Fail Besar', 'habis_pakai', 'keping', 20)
ON CONFLICT (id) DO NOTHING;
