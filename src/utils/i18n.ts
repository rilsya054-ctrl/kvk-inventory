export type Language = 'ms' | 'en';

export const translateRole = (lang: Language, role: string): string => {
  if (lang === 'ms') {
    if (role === 'PIC') return 'PIC Stor';
    return role;
  }
  switch (role) {
    case 'Ketua Bengkel':
      return 'Head of Workshop';
    case 'PIC':
    case 'PIC Stor':
      return 'Store PIC';
    case 'Pensyarah':
      return 'Lecturer';
    default:
      return role;
  }
};

export const translateStoreName = (lang: Language, storeName: string): string => {
  if (lang === 'ms' || !storeName) return storeName;
  if (storeName === 'Stor Induk (Semua Stor)') {
    return 'Main Store (All Stores)';
  }
  return storeName.replace(/^Stor Bengkel\b/i, 'Workshop Store');
};

export const formatDisplayTimestamp = (lang: Language, ts: string): string => {
  if (!ts || lang === 'ms') return ts;
  return ts
    .replace(/\bPTG\b/gi, 'PM')
    .replace(/\bPG\b/gi, 'AM');
};

export const formatTransactionNote = (lang: Language, note: string): string => {
  if (!note) return note;
  if (lang === 'en') {
    return note
      .replace(/\bCatatan Pulangan:/g, 'Return Note:')
      .replace(/\bPulangan Separa\b/g, 'Partial Return')
      .replace(/—\s*Catatan:/g, '— Note:')
      .replace(/\bCatatan:/g, 'Note:');
  }
  return note
    .replace(/\bReturn Note:/g, 'Catatan Pulangan:')
    .replace(/\bPartial Return\b/g, 'Pulangan Separa')
    .replace(/—\s*Note:/g, '— Catatan:')
    .replace(/\bNote:/g, 'Catatan:');
};

export const translateWorkshop = (lang: Language, workshop: string): string => {
  if (lang === 'ms') return workshop;
  switch (workshop) {
    case 'Perakaunan':
      return 'Accounting';
    case 'Teknologi Penyejukan dan Penyamanan Udara':
      return 'Refrigeration & Air-Conditioning Technology';
    case 'Teknologi Automotif':
      return 'Automotive Technology';
    case 'Pengurusan Perniagaan':
      return 'Business Management';
    default:
      return workshop;
  }
};

export const translateNotificationMessage = (lang: Language, message: string): string => {
  if (lang === 'ms') return message;

  let out = message
    .replace(/^\[BARANG BARU\]/, '[NEW ITEM]')
    .replace(/^\[STOK RENDAH\]/, '[LOW STOCK]')
    .replace(/^\[PINJAMAN\]/, '[BORROW]')
    .replace(/^\[PENGAMBILAN\]/, '[ISSUE]')
    .replace(/^\[DILULUSKAN\]/, '[APPROVED]')
    .replace(/^\[DIAMBIL\]/, '[ISSUED]')
    .replace(/^\[DITOLAK\]/, '[REJECTED]')
    .replace(/^\[PEMULANGAN\]/, '[RETURNED]')
    .replace(/^\[PADAM\]/, '[DELETED]')
    .replace(/^\[KEMAS KINI\]/, '[UPDATED]')
    .replace(/^\[KEMASKINI\]/, '[UPDATED]')
    .replace(/^\[PINDAH STOK\]/, '[STOCK TRANSFER]')
    .replace(/^\[PERMOHONAN PINDAH\]/, '[TRANSFER REQUEST]')
    .replace(/^\[PINDAH DILULUSKAN\]/, '[TRANSFER APPROVED]')
    .replace(/^\[PINDAH DITOLAK\]/, '[TRANSFER REJECTED]');

  out = out
    .replace('Amaran! Stok "', 'Warning! Stock for "')
    .replace('" tinggal ', '" has only ')
    .replace(' (Stok minima: ', ' left (Minimum stock: ')
    .replace(' telah diluluskan oleh Ketua Bengkel.', ' has been approved by Head of Workshop.')
    .replace(' ditolak oleh Ketua Bengkel.', ' was rejected by Head of Workshop.')
    .replace(' sedang menunggu kelulusan Ketua Bengkel.', ' is awaiting Head of Workshop approval.')
    .replace('Permohonan pinjam "', 'Borrow request for "')
    .replace('Permohonan ambil "', 'Issuance request for "')
    .replace('Permohonan "', 'Request for "')
    .replace('" oleh ', '" by ')
    .replace(' menambah ', ' added ')
    .replace(' (Kuantiti: ', ' (Quantity: ')
    .replace(' ke dalam ', ' into ')
    .replace(' memadam barang "', ' deleted item "')
    .replace(' mengemas kini barang ', ' updated item ')
    .replace(' memindahkan ', ' transferred ')
    .replace(' daripada ', ' from ')
    .replace(' dari ', ' from ')
    .replace('Peralatan "', 'Equipment "')
    .replace(' telah dipulangkan oleh ', ' was returned by ')
    .replace(' dipulangkan oleh ', ' was returned by ')
    .replace(' Catatan: ', ' Note: ')
    .replace('| Catatan:', '| Note:');

  return out;
};

export const translations = {
  ms: {
    // App & Auth
    app_title: 'KV Inventori',
    app_subtitle: 'Sistem Pengurusan Stor, Alatan & Bahan Habis Pakai',
    auth_tab_login: 'Log Masuk',
    auth_tab_register: 'Daftar Akaun Baharu',
    auth_or: 'atau',
    auth_google_continue: 'Teruskan dengan Google',
    auth_google_verified: 'Akaun Google Disahkan',
    auth_google_signout: 'Log Keluar',
    auth_google_tab_new: 'Daftar Profil Baharu',
    auth_google_tab_link: 'Pautkan Akaun PIN',
    auth_google_select_account: 'Pilih Akaun Sedia Ada *',
    auth_google_select_placeholder: '-- Pilih nama anda --',
    auth_google_link_pin_label: 'Masukkan PIN 4-Digit Akaun Sedia Ada *',
    auth_google_link_btn: 'Pautkan & Masuk Sistem ➔',
    auth_google_pin_optional: 'PIN 4-Digit (Pilihan — untuk log masuk PIN)',
    auth_google_pin_placeholder: 'Kosongkan jika guna Google sahaja',
    auth_google_save_btn: 'Simpan Profil & Masuk Sistem ➔',
    auth_name_label: 'Nama Pengguna / Pensyarah',
    auth_name_placeholder: 'Taip nama anda untuk carian pantas...',
    auth_selected_badge: '✓ Dipilih',
    auth_google_search_placeholder: 'Taip nama akaun sedia ada...',
    auth_no_name_found: 'Tiada nama ditemui untuk "{query}". Sila daftar di tab sebelah.',
    auth_pin_label: 'Masukkan PIN 4-Digit',
    auth_login_btn: 'Masuk Sistem',
    auth_reg_name_label: 'Nama Penuh *',
    auth_reg_name_placeholder: 'Contoh: Encik Ahmad Zaki',
    auth_reg_role_label: 'Peranan (Role) *',
    auth_role_lecturer_opt: 'Pensyarah (Peminjam sahaja)',
    auth_role_pic_opt: 'PIC Stor (Urus stor sendiri)',
    auth_role_admin_opt: 'Ketua Bengkel (Urus & Lulus Pinjaman)',
    auth_reg_workshop_label: 'Bengkel *',
    auth_reg_pin_label: 'Cipta PIN 4-Digit Peribadi *',
    auth_reg_pin_placeholder: 'Contoh: 5678',
    auth_reg_pin_help: 'PIN ini akan digunakan semasa anda log masuk ke sistem.',
    auth_register_btn: 'Daftar & Terus Masuk',
    auth_submitting: 'Memproses...',
    auth_passcode_label: '🔒 Kunci Pengesahan Bengkel (Master Passcode) *',
    auth_passcode_placeholder: 'Masukkan kunci pengesahan bengkel',
    auth_passcode_help: 'Diperlukan untuk mendaftar peranan pengurusan stor.',

    // Store Select
    store_select_title: 'Pilih Stor Inventori',
    store_select_welcome: 'Hai {name} ({role}). Sila pilih stor aktif untuk menguruskan atau meminjam barangan.',
    store_change_btn: 'Tukar Stor',
    store_logout_btn: 'Keluar Sistem',
    store_open_btn: 'Pilih Stor',
    store_back_btn: '← Tukar Nama / Bengkel',

    // Sidebar & Navigation
    nav_dashboard: 'Dashboard',
    nav_inventory: 'Inventori',
    nav_borrow: 'Pinjam & Ambil',
    nav_history: 'Sejarah Transaksi',
    nav_notifications: 'Notifikasi',
    nav_members: 'Ahli Bengkel',
    nav_settings: 'Tetapan',
    nav_logout: 'Keluar Sistem',
    nav_new_badge: 'Baharu',

    // Header Titles
    header_dashboard: 'Ringkasan Stor',
    header_inventory: 'Inventori',
    header_borrow: 'Pinjaman & Pengambilan',
    header_history: 'Sejarah Transaksi',
    header_notifications: 'Notifikasi',
    header_members: 'Pengurusan Ahli Bengkel',
    header_settings: 'Tetapan Sistem & Profil',

    // Quick Actions
    qa_title: 'Tindakan Pantas',
    qa_subtitle: 'Akses segera ke fungsi utama operasi stor',
    qa_quick_borrow: 'Pinjam / Ambil Pantas',
    qa_add_stock: 'Tambah Stok Baru',

    // Stat Cards
    stat_item_types: 'Jenis Alatan / Barang',
    stat_item_subtext: '{count} unit baki stok',
    stat_inventory_link: 'Inventori →',
    stat_active_borrowed: 'Barang Dipinjam Aktif',
    stat_active_borrowed_sub: 'Peralatan di luar stor',
    stat_records_link: 'Rekod →',
    stat_pending_requests: 'Permohonan Baru',
    stat_pending_sub: 'Menunggu kelulusan',
    stat_approval_link: 'Kelulusan →',
    stat_low_stock: 'Stok Rendah (≤ Had Minima)',
    stat_low_stock_sub: 'Perlu penambahan segera',
    stat_filter_link: 'Tapis →',

    // Dashboard Widgets
    dash_low_stock_title: 'Stok Perlu Ditambah',
    dash_low_stock_attention: '{count} item perlukan perhatian',
    dash_low_stock_ok: 'Semua stok mencukupi',
    dash_low_stock_ok_title: 'Semua Stok Mencukupi',
    dash_low_stock_ok_desc: 'Tiada alatan atau barang luak di bawah paras had stok minimum.',
    dash_col_item: 'Barang',
    dash_col_balance_min: 'Baki / Had Min',
    dash_col_status: 'Status',
    dash_col_action: 'Tindakan',
    dash_min_limit: 'Had Min: {min}',
    dash_add_stock_btn: '➕ Tambah Stok',
    dash_view_btn: '🔍 Lihat',
    dash_view_all_low: 'Lihat semua {count} barang stok rendah →',
    dash_active_loans_title: 'Pinjaman Aktif & Lewat',
    dash_active_loans_count: '{count} pinjaman aktif',
    dash_overdue_badge: '{count} LEWAT PULANG',
    dash_no_active_loans: 'Tiada Pinjaman Aktif',
    dash_no_active_loans_desc: 'Semua peralatan selamat berada di dalam stor ketika ini.',
    dash_col_borrower: 'Peminjam',
    dash_col_equipment: 'Peralatan',
    dash_col_due: 'Target Pulang',
    dash_qty_prefix: 'Kuantiti:',
    dash_view_all_loans: 'Lihat semua {count} rekod pinjaman →',
    dash_handover_counter: 'Serah di kaunter stor',

    // Inventory Filters & Actions
    inv_search_placeholder: 'Cari nama alatan atau barang...',
    inv_all_types: 'Semua Jenis',
    inv_type_equipment: 'Peralatan',
    inv_type_consumable: 'Barang Luak',
    inv_all_categories: 'Semua Kategori',
    inv_all_locations: 'Semua Lokasi',
    inv_all_status: 'Semua Status',
    inv_status_available: 'Tersedia',
    inv_status_low: 'Stok Rendah',
    inv_status_out: 'Habis Stok',
    inv_status_out_full: 'Kehabisan Stok',
    inv_all_letters: 'Semua Abjad',
    inv_reset: 'Reset',
    inv_import_excel: 'Import Excel',
    inv_export_excel: 'Eksport Excel',
    inv_export_pdf: 'Eksport PDF',
    inv_add_item: 'Tambah Barang Baru',
    inv_transfer_requests: 'Permohonan Pindahan',
    inv_empty_title: 'Tiada hasil dijumpai',
    inv_empty_desc: 'Cuba kata kunci carian yang lain atau daftarkan barang baru.',
    inv_mobile_hint: 'Tatal ke kanan untuk melihat semua lajur',
    inv_duplicate_badge: '⚠️ Bertindih',
    inv_borrow_btn: '🔀 Pinjam',
    inv_take_btn: '🧪 Ambil',

    // Table Headers
    th_no: 'BIL',
    th_item_name: 'NAMA ALATAN',
    th_type: 'JENIS',
    th_category: 'KATEGORI',
    th_location: 'KEDUDUKAN',
    th_stock: 'BAKI STOK',
    th_min_stock: 'HAD STOK MIN',
    th_unit: 'UNIT',
    th_status: 'STATUS',
    th_actions: 'TINDAKAN',

    // Borrow & Request Tab
    borrow_tab_active: 'Rekod Pinjaman Aktif (Peralatan)',
    borrow_tab_pending: 'Permohonan Menunggu Kelulusan',
    borrow_active_total: 'Jumlah pinjaman aktif: {count} rekod',
    borrow_active_empty: 'Tiada peralatan yang sedang dipinjam ketika ini.',
    borrow_approval_title: 'Pengesahan & Kelulusan Stor',
    borrow_pending_action_count: 'Menunggu tindakan: {count} permohonan',
    borrow_pending_empty: 'Tiada Permohonan Menunggu Kelulusan',
    borrow_pending_empty_desc: 'Semua permohonan telah diproses sepenuhnya.',
    borrow_your_pending: 'Permohonan Anda Menunggu Kelulusan',
    borrow_card_borrower: 'Peminjam:',
    lect_catalog_title: 'Permohonan Alatan & Barang Luak',
    lect_catalog_empty: 'Tiada barang didaftarkan dalam stor ini untuk dipinjam/diambil.',
    lect_available_stock: 'Baki Stok:',
    lect_fill_borrow: 'Isi Borang Pinjam',
    lect_fill_consumable: 'Borang Pengambilan',
    lect_req_borrow_tag: '🔧 Pinjaman Peralatan',
    lect_req_consumable_tag: '🧪 Pengambilan Barang Luak',
    lect_requested_qty: 'Kuantiti dipinta:',
    lect_borrow_date: 'Tarikh Mahu Pinjam:',
    lect_usage_date: 'Tarikh Mahu Pakai:',
    lect_expected_return: 'Target Pulang:',
    lect_purpose: 'Tujuan:',
    borrow_col_borrower: 'Peminjam',
    borrow_col_equipment: 'Nama Peralatan',
    borrow_col_qty: 'Kuantiti',
    borrow_col_date: 'Tarikh Pinjam',
    borrow_col_target: 'Target Pulang',
    borrow_col_status: 'Status',
    borrow_col_action: 'Tindakan',

    // Transaction History & Audit Log Tab
    hist_tab_loans: 'Sejarah Pinjaman & Pemulangan',
    hist_tab_audit: 'Audit Log Inventori Stor',
    hist_loans_desc: 'Menunjukkan rekod transaksi pinjaman alatan dan pengambilan barang luak di stor semasa.',
    hist_found_count: '{count} transaksi dijumpai',
    hist_search_placeholder: 'Cari peminjam / barang...',
    hist_all_categories: 'Semua Jenis',
    hist_all_statuses: 'Semua Status',
    hist_all_dates: 'Semua Tarikh',
    hist_last_30: '30 Hari Terakhir',
    hist_last_60: '60 Hari Terakhir',
    hist_last_90: '90 Hari Terakhir',
    hist_sort_latest: '⏰ Terkini',
    hist_sort_oldest: '⏰ Terlama',
    hist_sort_az: '🔤 Nama A-Z',
    hist_empty_title: 'Tiada Rekod Transaksi',
    hist_empty_desc: 'Tiada rekod pinjaman atau pengambilan yang sepadan dengan penapis semasa.',
    hist_th_borrower: '1. PEMINJAM / PENGAMBIL',
    hist_th_item: '2. BARANG',
    hist_th_category: '3. JENIS',
    hist_th_qty: '4. KUANTITI',
    hist_th_borrow_date: '5. TARIKH PINJAM / AMBIL',
    hist_th_return_date: '6. TARIKH PULANG',
    hist_th_status: '7. STATUS',
    hist_note_prefix: 'Catatan:',
    hist_requested_date: 'Mahu Pinjam/Pakai:',
    hist_na_consumable: 'N/A (Barang Luak)',
    hist_not_returned: 'Belum Pulang',
    hist_status_borrowed: 'DIPINJAM',
    hist_status_returned: 'PULANG',
    hist_status_overdue: 'LAMBAT PULANG',
    hist_status_consumed: 'DIAMBIL (HABIS)',
    hist_status_pending: 'MENUNGGU KELULUSAN',
    hist_status_approved: 'DILULUSKAN',
    hist_status_rejected: 'DITOLAK',
    audit_all: 'Semua',
    audit_total_records: '{count} rekod keseluruhan',
    audit_filtered_records: '{filtered} rekod ({filter}) · {total} rekod keseluruhan',
    audit_badge_add: 'TAMBAH',
    audit_badge_update: 'KEMASKINI',
    audit_badge_delete: 'PADAM',
    audit_badge_transfer: 'PINDAH',
    audit_empty_title: 'Tiada Log Audit',
    audit_empty_desc: 'Setiap tindakan Tambah, Edit, Padam dan Pindah akan direkodkan di sini secara automatik.',
    audit_th_time: 'Masa',
    audit_th_type: 'Jenis',
    audit_th_item: 'Nama Barang',
    audit_th_sku: 'SKU',
    audit_th_qty: 'Kuantiti',
    audit_th_store: 'Stor',
    audit_th_by: 'Oleh',
    audit_th_note: 'Catatan',

    // Workshop Members & Settings Tabs
    members_title: 'Pengurusan Ahli Bengkel',
    members_desc: 'Senarai pensyarah dan staf berdaftar di bawah bengkel ini berserta kawalan keselamatan PIN 4-digit.',
    members_add_btn: 'Tambah Ahli Baru',
    members_search_placeholder: 'Cari nama atau peranan ahli...',
    members_showing_of: 'Memaparkan {shown} daripada {total} ahli berdaftar',
    members_empty_title: 'Tiada Ahli Dijumpai',
    members_empty_search: 'Tiada rekod ahli yang sepadan dengan carian anda.',
    members_empty_none: 'Belum ada ahli berdaftar untuk bengkel ini.',
    members_col_name: 'Nama Penuh Pensyarah / Staf',
    members_col_role: 'Peranan',
    members_col_date: 'Tarikh Daftar',
    members_col_action: 'Tindakan',
    members_your_account: 'Akaun Anda',
    members_access_pin: 'PIN Akses: ••••',
    members_change_pin: 'Tukar PIN',
    members_delete: 'Padam',
    members_view_only: 'Paparan Sahaja',
    settings_title: 'Tetapan Sistem & Profil',
    settings_desc: 'Urus maklumat organisasi kolej, bengkel, serta profil peribadi dan keselamatan PIN 4-digit akaun anda.',
    settings_tab_org: 'Maklumat Organisasi & Bengkel',
    settings_tab_personal: 'Maklumat Peribadi',
    settings_save_org: 'Simpan Tetapan Organisasi',
    settings_org_logo_title: 'Logo Rasmi Kolej Vokasional (KV)',
    settings_org_logo_desc: 'Logo ini akan digunakan secara automatik pada Header Sistem dan Cetakan Laporan PDF (Format: PNG, JPG, WEBP • Maksimum: 3MB).',
    settings_org_logo_upload: 'Muat Naik Logo Baharu',
    settings_org_logo_delete: 'Padam Logo',
    settings_org_details_title: 'Butiran Kolej Vokasional & Bengkel',
    settings_org_kv_name: 'Nama Kolej Vokasional',
    settings_org_workshop_name: 'Nama Bengkel / Jabatan',
    settings_org_phone: 'No. Telefon Pejabat / Bengkel',
    settings_org_email: 'E-mel Rasmi Bengkel / Stor',
    settings_org_address: 'Alamat Penuh Bengkel / Kolej',
    settings_profile_title: 'Profil Pengguna',
    settings_profile_avatar_desc: 'Pilih gambar profil peribadi anda (Format: PNG, JPG, WEBP • Maksimum: 2MB).',
    settings_profile_avatar_upload: 'Muat Naik Gambar Profil',
    settings_profile_avatar_delete: 'Padam Gambar',
    settings_profile_name: 'Nama Penuh',
    settings_profile_role_ro: 'Peranan / Role (Read-only)',
    settings_profile_workshop_ro: 'Bengkel Berdaftar (Read-only)',
    settings_security_title: 'Keselamatan & Kemaskini PIN 4-Digit',
    settings_security_desc: 'Untuk menukar PIN akses 4-digit anda, sila isi semua medan di bawah. Biarkan kosong jika tidak mahu mengubah PIN semasa.',
    settings_pin_current: 'PIN 4-Digit Semasa',
    settings_pin_new: 'PIN 4-Digit Baharu',
    settings_pin_confirm: 'Pengesahan PIN Baharu',
    settings_profile_save: 'Kemaskini Profil & PIN',

    // Modals & Common Buttons
    modal_add_title: 'Tambah Barang Baru',
    modal_edit_title: 'Kemaskini Barangan',
    modal_borrow_title: 'Borang Pinjaman Peralatan',
    modal_consumable_title: 'Borang Pengambilan Barang Luak',
    modal_type_label: '1 · Jenis Barang *',
    modal_type_eq_sub: 'Boleh Pinjam',
    modal_type_con_sub: 'Habis Guna',
    modal_cat_label: '2 · Kategori *',
    modal_manage_cat: '➕ Urus Kategori',
    modal_name_label: '3 · Nama Barang *',
    modal_rack_label: '4 · Kedudukan Rak *',
    modal_new_rack_option: '➕ Kedudukan Baru...',
    modal_qty_start_label: '5 · Kuantiti Mula *',
    modal_qty_current_label: '5 · Kuantiti Baki *',
    modal_unit_label: '6 · Unit *',
    modal_min_stock_label: '7 · Stok Minima *',
    modal_original_label: 'Asal:',
    modal_balance_label: 'Baki:',
    modal_borrow_switch: 'Pilih / Tukar Barang:',
    modal_selected_item: 'Item Dipilih:',
    modal_available_stock: 'Baki Stok Sedia Ada:',
    modal_balance_short: 'Baki:',
    modal_out_of_stock_tag: '(Habis)',
    modal_cat_equipment_desc: '🔧 Peralatan (Perlu Pulang)',
    modal_cat_consumable_desc: '🧪 Barang Luak (Tidak Perlu Pulang)',
    modal_qty_requested: 'Kuantiti yang Diminta',
    modal_borrow_date: 'Tarikh Mahu Pinjam *',
    modal_use_date: 'Tarikh Mahu Pakai *',
    modal_return_date: 'Tarikh Jangka Pulang *',
    modal_purpose_label: 'Tujuan & Kelas/Destinasi *',
    modal_purpose_eq_placeholder: 'Contoh: Amali pendawaian di Makmal A oleh kelas DVM TPPU.',
    modal_purpose_con_placeholder: 'Contoh: Untuk kegunaan cetakan kertas amali peperiksaan perniagaan kelas 2 SVM.',
    btn_save: 'Simpan Barang',
    btn_save_changes: 'Simpan Perubahan',
    btn_cancel: 'Batal',
    btn_delete: 'Padam Barang',
    btn_approve: 'Luluskan',
    btn_reject: 'Tolak',
    btn_return: 'Pulang',
    btn_confirm_return: 'Sahkan Pemulangan',
    btn_borrow_submit: 'Hantar Permohonan Pinjam',
    btn_consumable_submit: 'Minta Barang Luak',
    btn_processing: 'Memproses...',
    btn_clear_notifications: 'Padam Semua Notifikasi',
    btn_close: 'Tutup',

    // Notifications & Delete/Return Modals
    notif_title: 'Semua Notifikasi Stor',
    notif_empty_title: 'Tiada Notifikasi',
    notif_empty_desc: 'Aktiviti stor anda adalah bersih dan tiada pemberitahuan baru.',
    notif_type_tambah: '📦 Kemas Kini Barang',
    notif_type_pinjam: '⏳ Permohonan Baru',
    notif_type_lulus: '✓ Kelulusan Diberi',
    notif_type_pulang: '↩ Pemulangan Selesai',
    notif_type_stok_rendah: '⚠️ Amaran Stok Rendah',
    delete_modal_title: 'Sahkan Pemadaman Barang',
    delete_confirm_question: 'Adakah anda pasti mahu memadam {name} daripada {store}?',
    delete_confirm_subtext: 'Baki semasa: {qty} {unit} · Tindakan ini direkodkan dalam log audit.',
    delete_reason_label: 'Sebab Pemadaman *',
    delete_reason_select_placeholder: '— Pilih sebab pemadaman —',
    delete_reason_damaged: 'Rosak',
    delete_reason_disposed: 'Lupus',
    delete_reason_lost: 'Hilang',
    delete_reason_other: 'Lain-lain (Sila nyatakan)',
    delete_reason_other_label: 'Nyatakan Sebab Pemadaman *',
    delete_reason_placeholder: 'Taip sebab pemadaman secara terperinci...',
    return_modal_title: 'Pengesahan Pemulangan Barang',
    return_modal_unreturned: 'Kuantiti Belum Pulang:',
    return_modal_qty_now: 'Kuantiti Dipulangkan Sekarang',
    return_modal_partial_info: 'Pulangan separa: baki belum pulang akan kekal sebanyak {remaining} {unit}.',
    return_modal_notes_label: 'Catatan Keadaan Barang (Pilihan)',
    return_modal_notes_placeholder: 'Contoh: Baik, Rosak 1 unit',

    // Transfer & Excel Import Modals
    transfer_title: 'Pindah Stok Inter-Stor',
    transfer_tab_form: '📋 Borang Pindahan',
    transfer_tab_list: '📑 Senarai Permohonan',
    transfer_pic_note: 'Permohonan akan dihantar kepada Ketua Bengkel untuk kelulusan',
    transfer_admin_note: 'Pindahan akan dilaksanakan serta-merta',
    transfer_item_heading: 'BARANG DIPINDAH',
    transfer_balance_label: 'Baki:',
    transfer_source_store_label: 'Stor Asal:',
    transfer_target_label: '1 · STOR SASARAN (PENERIMA) *',
    transfer_target_placeholder: '— Pilih stor penerima —',
    transfer_no_other_stores: '⚠️ Tiada stor lain dalam bengkel ini.',
    transfer_qty_label: '2 · KUANTITI DIPINDAH *',
    transfer_qty_exceeds: '⚠️ Kuantiti melebihi baki semasa ({qty} {unit})',
    transfer_remaining_label: 'Baki selepas pindah:',
    transfer_notes_label: '3 · CATATAN / SEBAB PINDAHAN',
    transfer_notes_placeholder: 'Nyatakan sebab pindahan (pilihan)...',
    transfer_empty_list: 'Tiada permohonan pindahan dalam bengkel ini.',
    transfer_submit_pic: 'Hantar Permohonan Pindahan',
    transfer_submit_admin: 'Sahkan & Laksana Pindahan',
    import_title: 'Import Inventori dari Excel',
    import_subtitle: 'Muat naik fail Excel, semak pralihat, dan simpan barang yang dipilih ke inventori.',
    import_download_template: 'Muat Turun Template',

    // Toast Messages
    toast_item_deleted: 'Barang "{name}" telah dipadam.',
    toast_no_export_data: 'Tiada data inventori untuk dieksport berdasarkan penapis semasa.',
    toast_org_saved: 'Tetapan Organisasi Berjaya Disimpan!',
    toast_profile_saved: 'Profil Berjaya Dikemaskini!',
  },
  en: {
    // App & Auth
    app_title: 'KV Inventory',
    app_subtitle: 'Store, Equipment & Consumables Management System',
    auth_tab_login: 'Log In',
    auth_tab_register: 'Register Account',
    auth_or: 'or',
    auth_google_continue: 'Continue with Google',
    auth_google_verified: 'Verified Google Account',
    auth_google_signout: 'Sign Out',
    auth_google_tab_new: 'Register New Profile',
    auth_google_tab_link: 'Link PIN Account',
    auth_google_select_account: 'Select Existing Account *',
    auth_google_select_placeholder: '-- Select your name --',
    auth_google_link_pin_label: 'Enter Existing Account 4-Digit PIN *',
    auth_google_link_btn: 'Link & Sign In ➔',
    auth_google_pin_optional: '4-Digit PIN (Optional — for PIN login)',
    auth_google_pin_placeholder: 'Leave blank if using Google only',
    auth_google_save_btn: 'Save Profile & Sign In ➔',
    auth_name_label: 'User / Lecturer Name',
    auth_name_placeholder: 'Type your name for quick search...',
    auth_selected_badge: '✓ Selected',
    auth_google_search_placeholder: 'Search your existing name...',
    auth_no_name_found: 'No name found for "{query}". Please register in the next tab.',
    auth_pin_label: 'Enter 4-Digit PIN',
    auth_login_btn: 'Sign In',
    auth_reg_name_label: 'Full Name *',
    auth_reg_name_placeholder: 'e.g. Ahmad Zaki',
    auth_reg_role_label: 'Role *',
    auth_role_lecturer_opt: 'Lecturer (Borrower only)',
    auth_role_pic_opt: 'Store PIC (Manage own store)',
    auth_role_admin_opt: 'Head of Workshop (Manage & Approve Loans)',
    auth_reg_workshop_label: 'Workshop *',
    auth_reg_pin_label: 'Create Personal 4-Digit PIN *',
    auth_reg_pin_placeholder: 'e.g. 5678',
    auth_reg_pin_help: 'This PIN will be used when you log into the system.',
    auth_register_btn: 'Register & Sign In',
    auth_submitting: 'Processing...',
    auth_passcode_label: '🔒 Workshop Verification Key (Master Passcode) *',
    auth_passcode_placeholder: 'Enter workshop verification key',
    auth_passcode_help: 'Required to register a store management role.',

    // Store Select
    store_select_title: 'Select Inventory Store',
    store_select_welcome: 'Hi {name} ({role}). Please select an active store to manage or borrow items.',
    store_change_btn: 'Switch Store',
    store_logout_btn: 'Log Out',
    store_open_btn: 'Select Store',
    store_back_btn: '← Switch Name / Workshop',

    // Sidebar & Navigation
    nav_dashboard: 'Dashboard',
    nav_inventory: 'Inventory',
    nav_borrow: 'Borrow & Request',
    nav_history: 'Transaction History',
    nav_notifications: 'Notifications',
    nav_members: 'Workshop Members',
    nav_settings: 'Settings',
    nav_logout: 'Log Out',
    nav_new_badge: 'New',

    // Header Titles
    header_dashboard: 'Store Overview',
    header_inventory: 'Inventory',
    header_borrow: 'Borrow & Request',
    header_history: 'Transaction History',
    header_notifications: 'Notifications',
    header_members: 'Workshop Members',
    header_settings: 'System & Profile Settings',

    // Quick Actions
    qa_title: 'Quick Actions',
    qa_subtitle: 'Instant access to core store operations',
    qa_quick_borrow: 'Quick Borrow / Issue',
    qa_add_stock: 'Add New Stock',

    // Stat Cards
    stat_item_types: 'Item / Equipment Types',
    stat_item_subtext: '{count} units in stock',
    stat_inventory_link: 'Inventory →',
    stat_active_borrowed: 'Active Borrowed Items',
    stat_active_borrowed_sub: 'Equipment currently out',
    stat_records_link: 'Records →',
    stat_pending_requests: 'Pending Requests',
    stat_pending_sub: 'Awaiting approval',
    stat_approval_link: 'Approvals →',
    stat_low_stock: 'Low Stock (≤ Minimum)',
    stat_low_stock_sub: 'Needs restocking soon',
    stat_filter_link: 'Filter →',

    // Dashboard Widgets
    dash_low_stock_title: 'Low Stock Items',
    dash_low_stock_attention: '{count} items need attention',
    dash_low_stock_ok: 'All stock levels sufficient',
    dash_low_stock_ok_title: 'All Stock Levels Sufficient',
    dash_low_stock_ok_desc: 'No equipment or consumables are below the minimum stock threshold.',
    dash_col_item: 'Item',
    dash_col_balance_min: 'Balance / Min',
    dash_col_status: 'Status',
    dash_col_action: 'Action',
    dash_min_limit: 'Min Limit: {min}',
    dash_add_stock_btn: '➕ Restock',
    dash_view_btn: '🔍 View',
    dash_view_all_low: 'View all {count} low stock items →',
    dash_active_loans_title: 'Active & Overdue Loans',
    dash_active_loans_count: '{count} active loans',
    dash_overdue_badge: '{count} OVERDUE',
    dash_no_active_loans: 'No Active Loans',
    dash_no_active_loans_desc: 'All equipment is currently safely inside the store.',
    dash_col_borrower: 'Borrower',
    dash_col_equipment: 'Equipment',
    dash_col_due: 'Due Date',
    dash_qty_prefix: 'Quantity:',
    dash_view_all_loans: 'View all {count} loan records →',
    dash_handover_counter: 'Return at store counter',

    // Inventory Filters & Actions
    inv_search_placeholder: 'Search item name...',
    inv_all_types: 'All Types',
    inv_type_equipment: 'Equipment',
    inv_type_consumable: 'Consumable Item',
    inv_all_categories: 'All Categories',
    inv_all_locations: 'All Locations',
    inv_all_status: 'All Statuses',
    inv_status_available: 'Available',
    inv_status_low: 'Low Stock',
    inv_status_out: 'Out of Stock',
    inv_status_out_full: 'Out of Stock',
    inv_all_letters: 'All Letters',
    inv_reset: 'Reset',
    inv_import_excel: 'Import Excel',
    inv_export_excel: 'Export Excel',
    inv_export_pdf: 'Export PDF',
    inv_add_item: 'Add New Stock',
    inv_transfer_requests: 'Transfer Requests',
    inv_empty_title: 'No results found',
    inv_empty_desc: 'Try a different search keyword or register a new item.',
    inv_mobile_hint: 'Scroll right to view all columns',
    inv_duplicate_badge: '⚠️ Duplicate',
    inv_borrow_btn: '🔀 Borrow',
    inv_take_btn: '🧪 Request',

    // Table Headers
    th_no: 'NO.',
    th_item_name: 'ITEM NAME',
    th_type: 'TYPE',
    th_category: 'CATEGORY',
    th_location: 'LOCATION',
    th_stock: 'STOCK',
    th_min_stock: 'MIN STOCK',
    th_unit: 'UNIT',
    th_status: 'STATUS',
    th_actions: 'ACTIONS',

    // Borrow & Request Tab
    borrow_tab_active: 'Active Equipment Loans',
    borrow_tab_pending: 'Pending Approval Requests',
    borrow_active_total: 'Total active loans: {count} records',
    borrow_active_empty: 'No equipment is currently borrowed.',
    borrow_approval_title: 'Store Verification & Approval',
    borrow_pending_action_count: 'Pending action: {count} requests',
    borrow_pending_empty: 'No Requests Pending Approval',
    borrow_pending_empty_desc: 'All requests have been fully processed.',
    borrow_your_pending: 'Your Requests Pending Approval',
    borrow_card_borrower: 'Borrower:',
    lect_catalog_title: 'Equipment & Consumable Requests',
    lect_catalog_empty: 'No items registered in this store to borrow or request.',
    lect_available_stock: 'Available Stock:',
    lect_fill_borrow: 'Fill Borrow Form',
    lect_fill_consumable: 'Request Consumable',
    lect_req_borrow_tag: '🔧 EQUIPMENT BORROWING',
    lect_req_consumable_tag: '🧪 CONSUMABLE REQUEST',
    lect_requested_qty: 'Requested quantity:',
    lect_borrow_date: 'Borrow Date:',
    lect_usage_date: 'Usage Date:',
    lect_expected_return: 'Expected Return:',
    lect_purpose: 'Purpose:',
    borrow_col_borrower: 'Borrower',
    borrow_col_equipment: 'Equipment Name',
    borrow_col_qty: 'Quantity',
    borrow_col_date: 'Borrow Date',
    borrow_col_target: 'Due Date',
    borrow_col_status: 'Status',
    borrow_col_action: 'Action',

    // Transaction History & Audit Log Tab
    hist_tab_loans: 'Borrowing & Issuance History',
    hist_tab_audit: 'Store Inventory Audit Log',
    hist_loans_desc: 'Shows equipment borrowing and consumable issuance transactions for the active store.',
    hist_found_count: '{count} transactions found',
    hist_search_placeholder: 'Search borrower / item...',
    hist_all_categories: 'All Categories',
    hist_all_statuses: 'All Statuses',
    hist_all_dates: 'All Dates',
    hist_last_30: 'Last 30 Days',
    hist_last_60: 'Last 60 Days',
    hist_last_90: 'Last 90 Days',
    hist_sort_latest: '⏰ Latest',
    hist_sort_oldest: '⏰ Oldest',
    hist_sort_az: '🔤 Name A-Z',
    hist_empty_title: 'No Transaction Records',
    hist_empty_desc: 'No borrowing or issuance records match the current filters.',
    hist_th_borrower: '1. BORROWER / RECIPIENT',
    hist_th_item: '2. ITEM',
    hist_th_category: '3. CATEGORY',
    hist_th_qty: '4. QUANTITY',
    hist_th_borrow_date: '5. BORROW / ISSUE DATE',
    hist_th_return_date: '6. RETURN DATE',
    hist_th_status: '7. STATUS',
    hist_note_prefix: 'Note:',
    hist_requested_date: 'Requested Date:',
    hist_na_consumable: 'N/A (Consumable Item)',
    hist_not_returned: 'Not Returned',
    hist_status_borrowed: 'BORROWED',
    hist_status_returned: 'RETURNED',
    hist_status_overdue: 'OVERDUE',
    hist_status_consumed: 'ISSUED (CONSUMED)',
    hist_status_pending: 'PENDING APPROVAL',
    hist_status_approved: 'APPROVED',
    hist_status_rejected: 'REJECTED',
    audit_all: 'All',
    audit_total_records: '{count} total records',
    audit_filtered_records: '{filtered} records ({filter}) · {total} total records',
    audit_badge_add: 'ADD',
    audit_badge_update: 'UPDATE',
    audit_badge_delete: 'DELETE',
    audit_badge_transfer: 'TRANSFER',
    audit_empty_title: 'No Audit Logs',
    audit_empty_desc: 'Every Add, Edit, Delete, and Transfer action is automatically recorded here.',
    audit_th_time: 'Time',
    audit_th_type: 'Type',
    audit_th_item: 'Item Name',
    audit_th_sku: 'SKU',
    audit_th_qty: 'Quantity',
    audit_th_store: 'Store',
    audit_th_by: 'By',
    audit_th_note: 'Note',

    // Workshop Members & Settings Tabs
    members_title: 'Workshop Members',
    members_desc: 'List of registered lecturers and staff in this workshop with 4-digit PIN security.',
    members_add_btn: 'Add New Member',
    members_search_placeholder: 'Search member name or role...',
    members_showing_of: 'Showing {shown} of {total} registered members',
    members_empty_title: 'No Members Found',
    members_empty_search: 'No member records match your search.',
    members_empty_none: 'No registered members in this workshop yet.',
    members_col_name: 'Full Name of Lecturer / Staff',
    members_col_role: 'Role',
    members_col_date: 'Registration Date',
    members_col_action: 'Actions',
    members_your_account: 'Your Account',
    members_access_pin: 'Access PIN: ••••',
    members_change_pin: 'Change PIN',
    members_delete: 'Delete',
    members_view_only: 'View Only',
    settings_title: 'System & Profile Settings',
    settings_desc: 'Manage college and workshop organization details, personal profile, and 4-digit PIN security.',
    settings_tab_org: 'Organization & Workshop Info',
    settings_tab_personal: 'Personal Profile',
    settings_save_org: 'Save Organization Info',
    settings_org_logo_title: 'Official Vocational College (KV) Logo',
    settings_org_logo_desc: 'This logo will be automatically used on the System Header and PDF Report Printouts (Format: PNG, JPG, WEBP • Max: 3MB).',
    settings_org_logo_upload: 'Upload New Logo',
    settings_org_logo_delete: 'Remove Logo',
    settings_org_details_title: 'Vocational College & Workshop Details',
    settings_org_kv_name: 'Vocational College Name',
    settings_org_workshop_name: 'Workshop / Department Name',
    settings_org_phone: 'Office / Workshop Phone No.',
    settings_org_email: 'Official Workshop / Store Email',
    settings_org_address: 'Full Workshop / College Address',
    settings_profile_title: 'User Profile',
    settings_profile_avatar_desc: 'Choose your personal profile picture (Format: PNG, JPG, WEBP • Max: 2MB).',
    settings_profile_avatar_upload: 'Upload Profile Picture',
    settings_profile_avatar_delete: 'Remove Picture',
    settings_profile_name: 'Full Name',
    settings_profile_role_ro: 'Role (Read-only)',
    settings_profile_workshop_ro: 'Registered Workshop (Read-only)',
    settings_security_title: 'Security & Update 4-Digit PIN',
    settings_security_desc: 'To change your 4-digit access PIN, please fill in all fields below. Leave blank if you do not wish to change your current PIN.',
    settings_pin_current: 'Current 4-Digit PIN',
    settings_pin_new: 'New 4-Digit PIN',
    settings_pin_confirm: 'Confirm New PIN',
    settings_profile_save: 'Update Profile & PIN',

    // Modals & Common Buttons
    modal_add_title: 'Add New Stock',
    modal_edit_title: 'Update Item',
    modal_borrow_title: 'Equipment Borrow Form',
    modal_consumable_title: 'Consumable Request Form',
    modal_type_label: '1 · ITEM TYPE *',
    modal_type_eq_sub: 'Borrowable',
    modal_type_con_sub: 'Single-Use',
    modal_cat_label: '2 · CATEGORY *',
    modal_manage_cat: '➕ Manage Categories',
    modal_name_label: '3 · ITEM NAME *',
    modal_rack_label: '4 · RACK LOCATION *',
    modal_new_rack_option: '➕ New Location...',
    modal_qty_start_label: '5 · INITIAL QUANTITY *',
    modal_qty_current_label: '5 · CURRENT QUANTITY *',
    modal_unit_label: '6 · UNIT *',
    modal_min_stock_label: '7 · MINIMUM STOCK *',
    modal_original_label: 'Original:',
    modal_balance_label: 'Balance:',
    modal_borrow_switch: 'Select / Switch Item:',
    modal_selected_item: 'Selected Item:',
    modal_available_stock: 'Current Available Stock:',
    modal_balance_short: 'Balance:',
    modal_out_of_stock_tag: '(Out of Stock)',
    modal_cat_equipment_desc: '🔧 Equipment (Must Return)',
    modal_cat_consumable_desc: '🧪 Consumable Item (No Return Required)',
    modal_qty_requested: 'Requested Quantity',
    modal_borrow_date: 'Borrow Date *',
    modal_use_date: 'Usage Date *',
    modal_return_date: 'Expected Return Date *',
    modal_purpose_label: 'Purpose & Class/Destination *',
    modal_purpose_eq_placeholder: 'e.g. Wiring practical in Lab A by DVM TPPU class.',
    modal_purpose_con_placeholder: 'e.g. For printing practical exam papers for 2 SVM business class.',
    btn_save: 'Save Item',
    btn_save_changes: 'Save Changes',
    btn_cancel: 'Cancel',
    btn_delete: 'Delete Item',
    btn_approve: 'Approve',
    btn_reject: 'Reject',
    btn_return: 'Return',
    btn_confirm_return: 'Confirm Return',
    btn_borrow_submit: 'Submit Borrow Request',
    btn_consumable_submit: 'Request Consumable',
    btn_processing: 'Processing...',
    btn_clear_notifications: 'Clear All Notifications',
    btn_close: 'Close',

    // Notifications & Delete/Return Modals
    notif_title: 'All Store Notifications',
    notif_empty_title: 'No Notifications',
    notif_empty_desc: 'Your store activity is clean with no new notifications.',
    notif_type_tambah: '📦 Item Updated',
    notif_type_pinjam: '⏳ New Request',
    notif_type_lulus: '✓ Approved',
    notif_type_pulang: '↩ Return Completed',
    notif_type_stok_rendah: '⚠️ Low Stock Warning',
    delete_modal_title: 'Confirm Item Deletion',
    delete_confirm_question: 'Are you sure you want to delete {name} from {store}?',
    delete_confirm_subtext: 'Current balance: {qty} {unit} · This action is recorded in the audit log.',
    delete_reason_label: 'Deletion Reason *',
    delete_reason_select_placeholder: '— Select deletion reason —',
    delete_reason_damaged: 'Damaged',
    delete_reason_disposed: 'Disposed',
    delete_reason_lost: 'Lost',
    delete_reason_other: 'Other (Please specify)',
    delete_reason_other_label: 'Specify Deletion Reason *',
    delete_reason_placeholder: 'Type specific deletion reason...',
    return_modal_title: 'Confirm Item Return',
    return_modal_unreturned: 'Unreturned Quantity:',
    return_modal_qty_now: 'Quantity Returned Now',
    return_modal_partial_info: 'Partial return: remaining unreturned balance will stay at {remaining} {unit}.',
    return_modal_notes_label: 'Item Condition Notes (Optional)',
    return_modal_notes_placeholder: 'e.g. Good condition, 1 unit damaged',

    // Transfer & Excel Import Modals
    transfer_title: 'Inter-Store Stock Transfer',
    transfer_tab_form: '📋 Transfer Form',
    transfer_tab_list: '📑 Request List',
    transfer_pic_note: 'Request will be sent to the Head of Workshop for approval',
    transfer_admin_note: 'Transfer will be executed immediately',
    transfer_item_heading: 'ITEM TO TRANSFER',
    transfer_balance_label: 'Balance:',
    transfer_source_store_label: 'Source Store:',
    transfer_target_label: '1 · TARGET STORE (RECIPIENT) *',
    transfer_target_placeholder: '— Select recipient store —',
    transfer_no_other_stores: '⚠️ No other stores in this workshop.',
    transfer_qty_label: '2 · QUANTITY TO TRANSFER *',
    transfer_qty_exceeds: '⚠️ Quantity exceeds current balance ({qty} {unit})',
    transfer_remaining_label: 'Remaining balance after transfer:',
    transfer_notes_label: '3 · NOTES / TRANSFER REASON',
    transfer_notes_placeholder: 'Specify transfer reason (optional)...',
    transfer_empty_list: 'No transfer requests in this workshop.',
    transfer_submit_pic: 'Submit Transfer Request',
    transfer_submit_admin: 'Confirm & Execute Transfer',
    import_title: 'Bulk Import Items from Excel',
    import_subtitle: 'Upload an Excel file, review the preview, and save selected items to inventory.',
    import_download_template: 'Download Template',

    // Toast Messages
    toast_item_deleted: 'Item "{name}" has been deleted.',
    toast_no_export_data: 'No inventory data to export for the current filters.',
    toast_org_saved: 'Organization Settings Saved!',
    toast_profile_saved: 'Profile Updated Successfully!',
  },
} as const;

export type TranslationKey = keyof typeof translations.ms;

export const translate = (
  lang: Language,
  key: TranslationKey,
  vars?: Record<string, string | number>
): string => {
  let text: string = translations[lang][key] ?? translations.ms[key] ?? key;
  if (vars) {
    for (const [k, v] of Object.entries(vars)) {
      text = text.replace(`{${k}}`, String(v));
    }
  }
  return text;
};
