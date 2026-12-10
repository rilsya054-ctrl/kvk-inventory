export type Language = 'ms' | 'en';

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
    auth_name_label: 'Nama Pengguna / Pensyarah',
    auth_name_placeholder: 'Taip nama anda untuk carian pantas...',
    auth_pin_label: 'PIN Keselamatan (4-Digit)',
    auth_login_btn: 'Log Masuk',
    auth_register_btn: 'Daftar Akaun',
    auth_submitting: 'Memproses...',
    auth_passcode_label: 'Kunci Pengesahan Bengkel',
    auth_passcode_placeholder: 'Masukkan kunci pengesahan bengkel',
    auth_passcode_help: 'Diperlukan untuk mendaftar peranan pengurusan stor.',

    // Store Select
    store_select_title: 'Pilih Stor Inventori',
    store_select_welcome: 'Hai {name} ({role}). Sila pilih stor aktif untuk menguruskan atau meminjam barangan.',
    store_change_btn: 'Tukar Stor',
    store_logout_btn: 'Keluar Sistem',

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
    inv_status_out: 'Kehabisan Stok',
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

    // Table Headers
    th_no: 'BIL',
    th_item_name: 'NAMA ALATAN',
    th_category: 'KATEGORI',
    th_location: 'KEDUDUKAN',
    th_stock: 'BAKI STOK',
    th_status: 'STATUS',
    th_actions: 'TINDAKAN',

    // Modals & Common Buttons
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

    // Notifications & Delete Modal
    notif_title: 'Semua Notifikasi Stor',
    notif_empty_title: 'Tiada Notifikasi',
    notif_empty_desc: 'Aktiviti stor anda adalah bersih dan tiada pemberitahuan baru.',
    delete_modal_title: 'Sahkan Pemadaman Barang',
    delete_reason_label: 'Sebab Pemadaman (Pilihan)',
    delete_reason_placeholder: 'Contoh: Rosak teruk, dilupuskan, atau rekod pendua',
    return_modal_title: 'Pengesahan Pemulangan Barang',

    // Transfer & Excel Import Modals
    transfer_title: 'Pindahan Stok Antara Stor',
    transfer_submit_pic: 'Hantar Permohonan Pindahan',
    transfer_submit_admin: 'Sahkan & Laksana Pindahan',
    import_title: 'Import Barang Pukal daripada Excel',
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
    auth_google_verified: 'Google Account Verified',
    auth_name_label: 'User / Lecturer Name',
    auth_name_placeholder: 'Type your name for quick search...',
    auth_pin_label: 'Security PIN (4-Digit)',
    auth_login_btn: 'Log In',
    auth_register_btn: 'Register Account',
    auth_submitting: 'Processing...',
    auth_passcode_label: 'Workshop Verification Key',
    auth_passcode_placeholder: 'Enter workshop verification key',
    auth_passcode_help: 'Required to register a store management role.',

    // Store Select
    store_select_title: 'Select Inventory Store',
    store_select_welcome: 'Hi {name} ({role}). Please select an active store to manage or borrow items.',
    store_change_btn: 'Switch Store',
    store_logout_btn: 'Log Out',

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

    // Inventory Filters & Actions
    inv_search_placeholder: 'Search equipment or item name...',
    inv_all_types: 'All Types',
    inv_type_equipment: 'Equipment',
    inv_type_consumable: 'Consumables',
    inv_all_categories: 'All Categories',
    inv_all_locations: 'All Locations',
    inv_all_status: 'All Statuses',
    inv_status_available: 'Available',
    inv_status_low: 'Low Stock',
    inv_status_out: 'Out of Stock',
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

    // Table Headers
    th_no: 'NO.',
    th_item_name: 'ITEM NAME',
    th_category: 'CATEGORY',
    th_location: 'LOCATION',
    th_stock: 'STOCK',
    th_status: 'STATUS',
    th_actions: 'ACTIONS',

    // Modals & Common Buttons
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

    // Notifications & Delete Modal
    notif_title: 'All Store Notifications',
    notif_empty_title: 'No Notifications',
    notif_empty_desc: 'Your store activity is clean with no new notifications.',
    delete_modal_title: 'Confirm Item Deletion',
    delete_reason_label: 'Deletion Reason (Optional)',
    delete_reason_placeholder: 'e.g. Damaged beyond repair, disposed, or duplicate record',
    return_modal_title: 'Confirm Item Return',

    // Transfer & Excel Import Modals
    transfer_title: 'Inter-Store Stock Transfer',
    transfer_submit_pic: 'Submit Transfer Request',
    transfer_submit_admin: 'Confirm & Execute Transfer',
    import_title: 'Bulk Import Items from Excel',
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
