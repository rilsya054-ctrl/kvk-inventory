import { supabase, isSupabaseConfigured } from './supabase';
import type {
  UserAccount,
  InventoryItem,
  Transaction,
  Notification,
  AuditLog,
  PendingTransfer,
  OrganizationSettings,
} from '../types';

// ── Row Mappers (DB snake_case <-> App camelCase) ─────────────────────────

export const mapUserAccountFromDb = (row: Record<string, unknown>): UserAccount => ({
  id: String(row.id),
  name: String(row.name),
  role: row.role as UserAccount['role'],
  workshop: row.workshop as UserAccount['workshop'],
  registeredAt: row.registered_at ? String(row.registered_at) : '',
  avatarUrl: row.avatar_url ? String(row.avatar_url) : undefined,
});

export const mapItemFromDb = (row: Record<string, unknown>): InventoryItem => ({
  id: String(row.id),
  name: String(row.name),
  brand: String(row.brand ?? ''),
  sku: String(row.sku ?? ''),
  quantity: Number(row.quantity ?? 0),
  totalQuantity: Number(row.total_quantity ?? 0),
  store: String(row.store),
  workshop: row.workshop as InventoryItem['workshop'],
  location: String(row.location ?? ''),
  kategori: row.kategori as InventoryItem['kategori'],
  unit: String(row.unit ?? 'unit'),
  stokMinima: Number(row.stok_minima ?? 0),
});

export const mapItemToDb = (item: InventoryItem) => ({
  id: item.id,
  name: item.name,
  brand: item.brand,
  sku: item.sku,
  quantity: item.quantity,
  total_quantity: item.totalQuantity,
  store: item.store,
  workshop: item.workshop,
  location: item.location,
  kategori: item.kategori,
  unit: item.unit,
  stok_minima: item.stokMinima,
});

export const mapTransactionFromDb = (row: Record<string, unknown>): Transaction => ({
  id: String(row.id),
  itemId: String(row.item_id),
  itemName: String(row.item_name),
  store: String(row.store),
  workshop: row.workshop as Transaction['workshop'],
  borrowerName: String(row.borrower_name),
  borrowerRole: row.borrower_role as Transaction['borrowerRole'],
  quantity: Number(row.quantity ?? 0),
  purpose: String(row.purpose ?? ''),
  dateBorrowed: String(row.date_borrowed),
  dateReturned: row.date_returned ? String(row.date_returned) : undefined,
  tarikhJangkaPulang: row.tarikh_jangka_pulang ? String(row.tarikh_jangka_pulang) : undefined,
  tarikhMahuPinjam: row.tarikh_mahu_pinjam ? String(row.tarikh_mahu_pinjam) : undefined,
  status: row.status as Transaction['status'],
  kategori: row.kategori as Transaction['kategori'],
});

export const mapTransactionToDb = (t: Transaction) => ({
  id: t.id,
  item_id: t.itemId,
  item_name: t.itemName,
  store: t.store,
  workshop: t.workshop,
  borrower_name: t.borrowerName,
  borrower_role: t.borrowerRole,
  quantity: t.quantity,
  purpose: t.purpose,
  date_borrowed: t.dateBorrowed,
  date_returned: t.dateReturned ?? null,
  tarikh_jangka_pulang: t.tarikhJangkaPulang ?? null,
  tarikh_mahu_pinjam: t.tarikhMahuPinjam ?? null,
  status: t.status,
  kategori: t.kategori,
});

export const mapNotificationFromDb = (row: Record<string, unknown>): Notification => ({
  id: String(row.id),
  message: String(row.message),
  timestamp: String(row.timestamp),
  type: row.type as Notification['type'],
  store: String(row.store),
  workshop: row.workshop as Notification['workshop'],
  dismissedBy: Array.isArray(row.dismissed_by) ? row.dismissed_by.map(String) : undefined,
  readBy: Array.isArray(row.read_by) ? row.read_by.map(String) : undefined,
});

export const mapNotificationToDb = (n: Notification) => ({
  id: n.id,
  message: n.message,
  timestamp: n.timestamp,
  type: n.type,
  store: n.store,
  workshop: n.workshop,
});

export const mapAuditLogFromDb = (row: Record<string, unknown>): AuditLog => ({
  id: String(row.id),
  timestamp: String(row.timestamp),
  createdAt: row.created_at_ms !== null && row.created_at_ms !== undefined ? Number(row.created_at_ms) : undefined,
  type: row.type as AuditLog['type'],
  itemName: String(row.item_name),
  sku: String(row.sku ?? ''),
  store: String(row.store),
  targetStore: row.target_store ? String(row.target_store) : undefined,
  workshop: row.workshop as AuditLog['workshop'],
  quantity: Number(row.quantity ?? 0),
  unit: String(row.unit ?? 'unit'),
  oldQuantity: row.old_quantity !== null && row.old_quantity !== undefined ? Number(row.old_quantity) : undefined,
  performedBy: String(row.performed_by),
  performedByRole: row.performed_by_role as AuditLog['performedByRole'],
  catatan: row.catatan ? String(row.catatan) : undefined,
  pendingStatus: row.pending_status ? (row.pending_status as AuditLog['pendingStatus']) : undefined,
});

export const mapAuditLogToDb = (log: AuditLog) => ({
  id: log.id,
  timestamp: log.timestamp,
  created_at_ms: log.createdAt ?? null,
  type: log.type,
  item_name: log.itemName,
  sku: log.sku,
  store: log.store,
  target_store: log.targetStore ?? null,
  workshop: log.workshop,
  quantity: log.quantity,
  unit: log.unit,
  old_quantity: log.oldQuantity ?? null,
  performed_by: log.performedBy,
  performed_by_role: log.performedByRole,
  catatan: log.catatan ?? null,
  pending_status: log.pendingStatus ?? null,
});

export const mapPendingTransferFromDb = (row: Record<string, unknown>): PendingTransfer => ({
  id: String(row.id),
  timestamp: String(row.timestamp),
  sourceItemId: String(row.source_item_id),
  sourceItemName: String(row.source_item_name),
  sourceSku: String(row.source_sku ?? ''),
  sourceStore: String(row.source_store),
  targetStore: String(row.target_store),
  workshop: row.workshop as PendingTransfer['workshop'],
  quantity: Number(row.quantity ?? 0),
  unit: String(row.unit ?? 'unit'),
  requestedBy: String(row.requested_by),
  requestedByRole: row.requested_by_role as PendingTransfer['requestedByRole'],
  catatan: row.catatan ? String(row.catatan) : undefined,
  status: row.status as PendingTransfer['status'],
});

export const mapPendingTransferToDb = (pt: PendingTransfer) => ({
  id: pt.id,
  timestamp: pt.timestamp,
  source_item_id: pt.sourceItemId,
  source_item_name: pt.sourceItemName,
  source_sku: pt.sourceSku,
  source_store: pt.sourceStore,
  target_store: pt.targetStore,
  workshop: pt.workshop,
  quantity: pt.quantity,
  unit: pt.unit,
  requested_by: pt.requestedBy,
  requested_by_role: pt.requestedByRole,
  catatan: pt.catatan ?? null,
  status: pt.status,
});

export const mapOrgSettingsFromDb = (row: Record<string, unknown>): OrganizationSettings => ({
  kvName: String(row.kv_name),
  workshopName: String(row.workshop_name),
  address: String(row.address),
  phone: String(row.phone),
  email: String(row.email),
  logoUrl: row.logo_url ? String(row.logo_url) : '',
});

export const mapOrgSettingsToDb = (s: OrganizationSettings) => ({
  id: 'default',
  kv_name: s.kvName,
  workshop_name: s.workshopName,
  address: s.address,
  phone: s.phone,
  email: s.email,
  logo_url: s.logoUrl ?? '',
});

export async function ensureSupabaseSession(): Promise<{ ok: boolean; error: string | null }> {
  if (!isSupabaseConfigured) {
    return { ok: false, error: 'Konfigurasi Supabase tiada.' };
  }
  const { data: sessionData, error: sessionErr } = await supabase.auth.getSession();
  if (sessionErr) {
    return { ok: false, error: sessionErr.message };
  }
  if (sessionData.session) {
    return { ok: true, error: null };
  }
  const { error: anonErr } = await supabase.auth.signInAnonymously();
  if (anonErr) {
    return { ok: false, error: anonErr.message };
  }
  return { ok: true, error: null };
}

export async function fetchLoginProfilesFromSupabase(): Promise<{
  data: UserAccount[] | null;
  error: string | null;
}> {
  if (!isSupabaseConfigured) {
    return { data: null, error: 'Konfigurasi Supabase tiada.' };
  }
  const { data, error } = await supabase.rpc('get_login_profiles');

  if (error) {
    return { data: null, error: error.message };
  }
  return {
    data: ((data as Record<string, unknown>[] | null) ?? []).map(mapUserAccountFromDb),
    error: null,
  };
}
