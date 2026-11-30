import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { User, InventoryItem, Transaction, Notification, UserRole, WorkshopType, AuditLog, AuditLogType, PendingTransfer, UserAccount, OrganizationSettings } from '../types';
import { WORKSHOP_STORES, STOR_INDUK, defaultOrgSettings } from '../types';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import {
  ensureSupabaseSession,
  fetchLoginProfilesFromSupabase,
  mapUserAccountFromDb,
  mapItemFromDb,
  mapItemToDb,
  mapTransactionFromDb,
  mapTransactionToDb,
  mapNotificationFromDb,
  mapNotificationToDb,
  mapAuditLogFromDb,
  mapAuditLogToDb,
  mapPendingTransferFromDb,
  mapPendingTransferToDb,
  mapOrgSettingsFromDb,
  mapOrgSettingsToDb,
} from '../lib/supabaseSync';

export interface PendingGoogleUser {
  authUserId: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
}

interface InventoryContextType {
  user: User | null;
  pendingGoogleUser: PendingGoogleUser | null;
  userAccounts: UserAccount[];
  orgSettings: OrganizationSettings;
  items: InventoryItem[];
  transactions: Transaction[];
  notifications: Notification[];
  auditLogs: AuditLog[];
  pendingTransfers: PendingTransfer[];
  isSyncing: boolean;
  registerUser: (name: string, role: UserRole, workshop: WorkshopType) => void;
  loginWithPin: (name: string, pin: string) => Promise<{ success: boolean; message?: string }>;
  loginWithGoogle: () => Promise<{ success: boolean; message?: string }>;
  linkGoogleAccount: (name: string, pin: string) => Promise<{ success: boolean; message?: string }>;
  createGoogleProfile: (name: string, role: UserRole, workshop: WorkshopType, pin?: string, masterPasscode?: string) => Promise<{ success: boolean; message?: string }>;
  registerNewAccount: (name: string, role: UserRole, workshop: WorkshopType, pin: string, masterPasscode?: string) => Promise<{ success: boolean; message?: string }>;
  addUserAccount: (account: Omit<UserAccount, 'id' | 'registeredAt'> & { pin: string }) => Promise<{ success: boolean; message?: string }>;
  updateUserPin: (id: string, newPin: string) => Promise<void>;
  deleteUserAccount: (id: string) => Promise<void>;
  updateOrgSettings: (settings: Partial<OrganizationSettings>) => void;
  updateUserProfile: (newName: string, newPin?: string, avatarUrl?: string, currentPin?: string) => Promise<{ success: boolean; message?: string }>;
  selectStore: (storeName: string) => void;
  logout: () => void;
  addItem: (item: Omit<InventoryItem, 'id' | 'store' | 'workshop' | 'totalQuantity'> & { totalQuantity?: number }) => void;
  updateItem: (item: InventoryItem, oldQuantity?: number) => void;
  deleteItem: (id: string, catatan?: string) => void;
  requestBorrow: (itemId: string, quantity: number, purpose: string, tarikhJangkaPulang?: string, tarikhMahuPinjam?: string) => void;
  approveTransaction: (id: string) => void;
  rejectTransaction: (id: string) => void;
  returnItems: (id: string) => void;
  clearNotifications: () => void;
  transferStock: (sourceItemId: string, targetStore: string, quantity: number, catatan?: string) => void;
  requestTransfer: (sourceItemId: string, targetStore: string, quantity: number, catatan?: string) => void;
  approveTransfer: (transferId: string) => void;
  rejectTransfer: (transferId: string) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
}

const InventoryContext = createContext<InventoryContextType | undefined>(undefined);

// Helper to generate IDs
const generateId = () => Math.random().toString(36).substr(2, 9);

// Mock initial data
const initialMockItems: InventoryItem[] = [
  // Perakaunan
  { id: 'pa-1', name: 'Fail Akruan Hasil 2025', brand: 'Abba', sku: 'AB-FA-01', quantity: 15, totalQuantity: 15, store: 'Stor Makmal Perakaunan 1', workshop: 'Perakaunan', location: 'Rak A-1', kategori: 'peralatan', unit: 'unit', stokMinima: 5 },
  { id: 'pa-2', name: 'Fail Pemiutang Tempatan', brand: 'Lion', sku: 'LN-FP-02', quantity: 20, totalQuantity: 20, store: 'Stor Makmal Perakaunan 1', workshop: 'Perakaunan', location: 'Rak A-2', kategori: 'peralatan', unit: 'unit', stokMinima: 5 },
  { id: 'pa-3', name: 'Laptop Dell Latitude 3420', brand: 'Dell', sku: 'DELL-LAT-3420', quantity: 8, totalQuantity: 8, store: 'Stor Makmal Perakaunan 2', workshop: 'Perakaunan', location: 'Rak B-1', kategori: 'peralatan', unit: 'unit', stokMinima: 2 },
  { id: 'pa-4', name: 'Kalkulator Saintifik 570MS', brand: 'Casio', sku: 'CAS-570MS', quantity: 30, totalQuantity: 30, store: 'Stor Makmal Perakaunan 2', workshop: 'Perakaunan', location: 'Kabinet C', kategori: 'peralatan', unit: 'unit', stokMinima: 5 },
  { id: 'pa-5', name: 'Kertas A4 Double A 80gsm', brand: 'Double A', sku: 'DBP-PA-T4', quantity: 50, totalQuantity: 50, store: 'Stor Makmal Perakaunan 2', workshop: 'Perakaunan', location: 'Rak D-1', kategori: 'habis_pakai', unit: 'kotak', stokMinima: 10 },

  // PPU
  { id: 'ppu-1', name: 'Leak Detector Refrigerant Gas', brand: 'Inficon', sku: 'INF-LD-01', quantity: 4, totalQuantity: 4, store: 'Stor Bengkel PPU 1', workshop: 'Teknologi Penyejukan dan Penyamanan Udara', location: 'Rak Logam 1', kategori: 'peralatan', unit: 'unit', stokMinima: 2 },
  { id: 'ppu-2', name: 'Kompresor 1.5 HP R32', brand: 'Panasonic', sku: 'PAN-COMP-1.5', quantity: 6, totalQuantity: 6, store: 'Stor Bengkel PPU 2', workshop: 'Teknologi Penyejukan dan Penyamanan Udara', location: 'Rak Logam 2', kategori: 'peralatan', unit: 'unit', stokMinima: 2 },
  { id: 'ppu-3', name: 'Tiub Kuprum 1/4" (30m Roll)', brand: 'Kembla', sku: 'KEM-TUBE-14', quantity: 10, totalQuantity: 10, store: 'Stor Bengkel PPU 3', workshop: 'Teknologi Penyejukan dan Penyamanan Udara', location: 'Rak Gantung', kategori: 'habis_pakai', unit: 'roll', stokMinima: 3 },
  { id: 'ppu-4', name: 'Tong Gas R32 (9.5kg)', brand: 'Daikin', sku: 'DAI-GAS-R32', quantity: 3, totalQuantity: 3, store: 'Stor Bengkel PPU 4', workshop: 'Teknologi Penyejukan dan Penyamanan Udara', location: 'Kawasan Bahan Kimia', kategori: 'habis_pakai', unit: 'tong', stokMinima: 1 },

  // Automotif
  { id: 'auto-1', name: 'Enjin Toyota 1NZ-FE (Cut Section)', brand: 'Toyota', sku: 'TOY-1NZ-CUT', quantity: 2, totalQuantity: 2, store: 'Stor Bengkel Automotif 1', workshop: 'Teknologi Automotif', location: 'Tengah Bengkel', kategori: 'peralatan', unit: 'unit', stokMinima: 1 },
  { id: 'auto-2', name: 'Tayar Michelin Primacy 4 205/55R16', brand: 'Michelin', sku: 'MICH-P4-205', quantity: 12, totalQuantity: 12, store: 'Stor Bengkel SLDN 2', workshop: 'Teknologi Automotif', location: 'Rak Tayar A', kategori: 'habis_pakai', unit: 'biji', stokMinima: 4 },
  { id: 'auto-3', name: 'Set Soket & Sepana 120-pcs', brand: 'SATA', sku: 'SATA-SET-120', quantity: 5, totalQuantity: 5, store: 'Stor Bengkel Automotif 3', workshop: 'Teknologi Automotif', location: 'Troli Alatan 1', kategori: 'peralatan', unit: 'set', stokMinima: 2 },
  { id: 'auto-4', name: 'Air Impact Wrench 1/2"', brand: 'Ingersoll Rand', sku: 'IR-IW-12', quantity: 4, totalQuantity: 4, store: 'Stor Bengkel Automotif 4', workshop: 'Teknologi Automotif', location: 'Troli Alatan 2', kategori: 'peralatan', unit: 'unit', stokMinima: 2 },

  // Pengurusan Perniagaan
  { id: 'pp-1', name: 'Kertas A4 Double A 80gsm', brand: 'Double A', sku: 'DA-A4-80', quantity: 45, totalQuantity: 45, store: 'Stor PPN Aras 1', workshop: 'Pengurusan Perniagaan', location: 'Almari Alat Tulis', kategori: 'habis_pakai', unit: 'kotak', stokMinima: 10 },
  { id: 'pp-2', name: 'Projektor EPSON EB-X06', brand: 'Epson', sku: 'EPS-EBX06', quantity: 6, totalQuantity: 6, store: 'Stor PPN Aras 2', workshop: 'Pengurusan Perniagaan', location: 'Almari Projektor', kategori: 'peralatan', unit: 'unit', stokMinima: 2 },
  { id: 'pp-3', name: 'Fail Putih Tebal 3 Inci', brand: 'Lion', sku: 'LN-FB-3', quantity: 100, totalQuantity: 100, store: 'Stor PPN Aras 3', workshop: 'Pengurusan Perniagaan', location: 'Rak Fail Besar', kategori: 'habis_pakai', unit: 'keping', stokMinima: 20 }
];

// Initial mock registered accounts with 4-digit PINs (default "1234")
const initialMockUsers: UserAccount[] = [
  // Teknologi Automotif
  { id: 'usr-auto-1', name: 'Ts. Khairul Nizam', role: 'Ketua Bengkel', workshop: 'Teknologi Automotif', pin: '1234', registeredAt: '12/01/2026' },
  { id: 'usr-auto-2', name: 'Encik Razak Abdullah', role: 'PIC', workshop: 'Teknologi Automotif', pin: '1234', registeredAt: '15/01/2026' },
  { id: 'usr-auto-3', name: 'Encik Hafiz Rahman', role: 'Pensyarah', workshop: 'Teknologi Automotif', pin: '1234', registeredAt: '20/01/2026' },
  { id: 'usr-auto-4', name: 'Encik Shahril Azman', role: 'Pensyarah', workshop: 'Teknologi Automotif', pin: '1234', registeredAt: '25/01/2026' },

  // Teknologi Penyejukan dan Penyamanan Udara (TPPU)
  { id: 'usr-ppu-1', name: 'Encik Kamarul Ariffin', role: 'Ketua Bengkel', workshop: 'Teknologi Penyejukan dan Penyamanan Udara', pin: '1234', registeredAt: '10/01/2026' },
  { id: 'usr-ppu-2', name: 'Encik Azman Ismail', role: 'PIC', workshop: 'Teknologi Penyejukan dan Penyamanan Udara', pin: '1234', registeredAt: '14/01/2026' },
  { id: 'usr-ppu-3', name: 'Encik Mohd Firdaus', role: 'Pensyarah', workshop: 'Teknologi Penyejukan dan Penyamanan Udara', pin: '1234', registeredAt: '18/01/2026' },
  { id: 'usr-ppu-4', name: 'Puan Rohaya Bakar', role: 'Pensyarah', workshop: 'Teknologi Penyejukan dan Penyamanan Udara', pin: '1234', registeredAt: '22/01/2026' },

  // Perakaunan
  { id: 'usr-pa-1', name: 'Cikgu Nurul Huda', role: 'Ketua Bengkel', workshop: 'Perakaunan', pin: '1234', registeredAt: '05/01/2026' },
  { id: 'usr-pa-2', name: 'Puan Siti Fatimah', role: 'PIC', workshop: 'Perakaunan', pin: '1234', registeredAt: '08/01/2026' },
  { id: 'usr-pa-3', name: 'Encik Ahmad Zaki', role: 'Pensyarah', workshop: 'Perakaunan', pin: '1234', registeredAt: '12/01/2026' },
  { id: 'usr-pa-4', name: 'Puan Noraini Hashim', role: 'Pensyarah', workshop: 'Perakaunan', pin: '1234', registeredAt: '19/01/2026' },

  // Pengurusan Perniagaan
  { id: 'usr-pp-1', name: 'Dr. Zaidah binti Mansor', role: 'Ketua Bengkel', workshop: 'Pengurusan Perniagaan', pin: '1234', registeredAt: '03/01/2026' },
  { id: 'usr-pp-2', name: 'Puan Salmah Idris', role: 'PIC', workshop: 'Pengurusan Perniagaan', pin: '1234', registeredAt: '07/01/2026' },
  { id: 'usr-pp-3', name: 'Encik Yusof Ghazali', role: 'Pensyarah', workshop: 'Pengurusan Perniagaan', pin: '1234', registeredAt: '15/01/2026' },
];

export const InventoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const saved = localStorage.getItem('kv_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [userAccounts, setUserAccounts] = useState<UserAccount[]>(() => {
    return isSupabaseConfigured ? [] : initialMockUsers;
  });

  const [items, setItems] = useState<InventoryItem[]>(() => {
    try {
      const saved = localStorage.getItem('kv_inventory_items');
      return saved ? JSON.parse(saved) : (isSupabaseConfigured ? [] : initialMockItems);
    } catch {
      return isSupabaseConfigured ? [] : initialMockItems;
    }
  });

  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    try {
      const saved = localStorage.getItem('kv_transactions');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [notifications, setNotifications] = useState<Notification[]>(() => {
    try {
      const saved = localStorage.getItem('kv_notifications');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => {
    try {
      const saved = localStorage.getItem('kv_audit_logs');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [pendingTransfers, setPendingTransfers] = useState<PendingTransfer[]>(() => {
    try {
      const saved = localStorage.getItem('kv_pending_transfers');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [orgSettings, setOrgSettings] = useState<OrganizationSettings>(() => {
    try {
      const saved = localStorage.getItem('kv_organization_settings');
      if (saved) {
        return { ...defaultOrgSettings, ...JSON.parse(saved) };
      }
    } catch {
      // fallback
    }
    return defaultOrgSettings;
  });

  const [isSyncing, setIsSyncing] = useState<boolean>(isSupabaseConfigured);
  const [pendingGoogleUser, setPendingGoogleUser] = useState<PendingGoogleUser | null>(null);

  // Theme state: 'dark' (Mod Malam) | 'light' (Mod Pagi)
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem('kv_theme');
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'dark'; // Default: Mod Malam
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem('kv_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
  };

  // Fetch & synchronize all cloud data from Supabase
  const syncAllFromSupabase = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    setIsSyncing(true);
    try {
      // Always fetch safe login profiles via RPC (never queries kv_user_accounts directly before login)
      const profilesRes = await fetchLoginProfilesFromSupabase();
      if (profilesRes.data) {
        setUserAccounts(profilesRes.data);
      } else if (profilesRes.error) {
        console.error('[Supabase] Failed loading login profiles:', profilesRes.error);
      }

      // Only query workshop-scoped tables when an authenticated Supabase session is active
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        return;
      }

      const [
        workshopUsersRes,
        itemsRes,
        txRes,
        notifRes,
        auditRes,
        transferRes,
        settingsRes,
      ] = await Promise.all([
        supabase
          .from('kv_user_accounts')
          .select('id, name, role, workshop, registered_at, avatar_url')
          .order('created_at', { ascending: false }),
        supabase.from('kv_inventory_items').select('*').order('created_at', { ascending: true }),
        supabase.from('kv_transactions').select('*').order('created_at', { ascending: false }),
        supabase.from('kv_notifications').select('*').order('created_at', { ascending: false }),
        supabase.from('kv_audit_logs').select('*').order('created_at', { ascending: false }),
        supabase.from('kv_pending_transfers').select('*').order('created_at', { ascending: false }),
        supabase.from('kv_organization_settings').select('*').eq('id', 'default').maybeSingle(),
      ]);

      // Merge registeredAt from same-workshop non-secret query if available
      if (!workshopUsersRes.error && workshopUsersRes.data && workshopUsersRes.data.length > 0) {
        const byId = new Map(
          workshopUsersRes.data.map(r => {
            const mapped = mapUserAccountFromDb(r as Record<string, unknown>);
            return [mapped.id, mapped];
          })
        );
        setUserAccounts(prev =>
          prev.map(acc => (byId.has(acc.id) ? { ...acc, ...byId.get(acc.id)! } : acc))
        );
      }

      if (!itemsRes.error && itemsRes.data) {
        setItems(itemsRes.data.map(r => mapItemFromDb(r as Record<string, unknown>)));
      }

      if (!txRes.error && txRes.data) {
        setTransactions(txRes.data.map(r => mapTransactionFromDb(r as Record<string, unknown>)));
      }

      if (!notifRes.error && notifRes.data) {
        setNotifications(notifRes.data.map(r => mapNotificationFromDb(r as Record<string, unknown>)));
      }

      if (!auditRes.error && auditRes.data) {
        setAuditLogs(auditRes.data.map(r => mapAuditLogFromDb(r as Record<string, unknown>)));
      }

      if (!transferRes.error && transferRes.data) {
        setPendingTransfers(transferRes.data.map(r => mapPendingTransferFromDb(r as Record<string, unknown>)));
      }

      if (!settingsRes.error && settingsRes.data) {
        setOrgSettings(mapOrgSettingsFromDb(settingsRes.data as Record<string, unknown>));
      }
    } catch (err) {
      console.error('[Supabase] Sync error:', err);
    } finally {
      setIsSyncing(false);
    }
  }, []);

  const resolveGoogleSession = useCallback(async (session: { user?: { id: string; email?: string; is_anonymous?: boolean; user_metadata?: Record<string, unknown> } } | null) => {
    if (!isSupabaseConfigured) return;
    if (!session?.user || session.user.is_anonymous) {
      setPendingGoogleUser(null);
      return;
    }

    const authUser = session.user;
    const { data, error } = await supabase
      .from('kv_user_accounts')
      .select('id, name, role, workshop, registered_at, avatar_url')
      .eq('auth_user_id', authUser.id)
      .maybeSingle();

    if (error) {
      console.error('[Supabase] Google profile lookup error:', error.message);
      return;
    }

    if (data) {
      const workshop = data.workshop as WorkshopType;
      const role = data.role as UserRole;
      const stores = WORKSHOP_STORES[workshop] || [];
      const defaultStore = role === 'Ketua Bengkel' ? STOR_INDUK : (stores[0] || '');
      const googleAvatar =
        (authUser.user_metadata?.avatar_url as string | undefined) ||
        (authUser.user_metadata?.picture as string | undefined);

      setPendingGoogleUser(null);
      setUser({
        id: String(data.id),
        name: String(data.name),
        role,
        workshop,
        selectedStore: defaultStore,
        registeredAt: data.registered_at ? String(data.registered_at) : undefined,
        avatarUrl: data.avatar_url ? String(data.avatar_url) : googleAvatar,
      });
      await syncAllFromSupabase();
    } else {
      // Google user is authenticated but has not linked or created a KV profile yet
      setUser(null);
      setPendingGoogleUser({
        authUserId: authUser.id,
        email: authUser.email || '',
        fullName:
          (authUser.user_metadata?.full_name as string | undefined) ||
          (authUser.user_metadata?.name as string | undefined) ||
          '',
        avatarUrl:
          (authUser.user_metadata?.avatar_url as string | undefined) ||
          (authUser.user_metadata?.picture as string | undefined),
      });
    }
  }, [syncAllFromSupabase]);

  useEffect(() => {
    if (!isSupabaseConfigured) return;

    // Clean up any legacy plaintext PIN cache in localStorage
    try {
      localStorage.removeItem('kv_user_accounts');
    } catch {
      // ignore
    }

    supabase.auth.getSession().then(({ data }) => {
      resolveGoogleSession(data.session);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        setPendingGoogleUser(null);
        return;
      }
      if (session?.user && !session.user.is_anonymous) {
        resolveGoogleSession(session);
      }
    });

    syncAllFromSupabase();

    // Realtime cross-device synchronization
    const channel = supabase
      .channel('kv-inventori-cloud-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kv_user_accounts' }, () => {
        fetchLoginProfilesFromSupabase().then(res => {
          if (res.data) setUserAccounts(res.data);
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kv_inventory_items' }, () => {
        supabase.from('kv_inventory_items').select('*').order('created_at', { ascending: true }).then(({ data }) => {
          if (data) setItems(data.map(r => mapItemFromDb(r as Record<string, unknown>)));
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kv_transactions' }, () => {
        supabase.from('kv_transactions').select('*').order('created_at', { ascending: false }).then(({ data }) => {
          if (data) setTransactions(data.map(r => mapTransactionFromDb(r as Record<string, unknown>)));
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kv_notifications' }, () => {
        supabase.from('kv_notifications').select('*').order('created_at', { ascending: false }).then(({ data }) => {
          if (data) setNotifications(data.map(r => mapNotificationFromDb(r as Record<string, unknown>)));
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kv_audit_logs' }, () => {
        supabase.from('kv_audit_logs').select('*').order('created_at', { ascending: false }).then(({ data }) => {
          if (data) setAuditLogs(data.map(r => mapAuditLogFromDb(r as Record<string, unknown>)));
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kv_pending_transfers' }, () => {
        supabase.from('kv_pending_transfers').select('*').order('created_at', { ascending: false }).then(({ data }) => {
          if (data) setPendingTransfers(data.map(r => mapPendingTransferFromDb(r as Record<string, unknown>)));
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kv_organization_settings' }, () => {
        supabase.from('kv_organization_settings').select('*').eq('id', 'default').maybeSingle().then(({ data }) => {
          if (data) setOrgSettings(mapOrgSettingsFromDb(data as Record<string, unknown>));
        });
      })
      .subscribe();

    const handleFocus = () => {
      syncAllFromSupabase();
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('focus', handleFocus);
      authListener.subscription.unsubscribe();
      supabase.removeChannel(channel);
    };
  }, [syncAllFromSupabase, resolveGoogleSession]);

  useEffect(() => {
    localStorage.setItem('kv_organization_settings', JSON.stringify(orgSettings));
  }, [orgSettings]);

  // Save active profile session (no PINs) to localStorage
  useEffect(() => {
    if (user) {
      localStorage.setItem('kv_user', JSON.stringify(user));
    } else {
      localStorage.removeItem('kv_user');
    }
  }, [user]);

  useEffect(() => {
    localStorage.setItem('kv_inventory_items', JSON.stringify(items));
  }, [items]);

  useEffect(() => {
    localStorage.setItem('kv_transactions', JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    localStorage.setItem('kv_notifications', JSON.stringify(notifications));
  }, [notifications]);

  useEffect(() => {
    localStorage.setItem('kv_audit_logs', JSON.stringify(auditLogs));
  }, [auditLogs]);

  useEffect(() => {
    localStorage.setItem('kv_pending_transfers', JSON.stringify(pendingTransfers));
  }, [pendingTransfers]);

  // Keep user and userAccounts avatar synchronized
  useEffect(() => {
    if (user && user.avatarUrl) {
      setUserAccounts(prev => {
        const account = prev.find(
          acc => (user.id && acc.id === user.id) ||
                 (acc.name.toLowerCase().trim() === user.name.toLowerCase().trim() && acc.workshop === user.workshop)
        );
        if (account && account.avatarUrl !== user.avatarUrl) {
          const updated = prev.map(acc => {
            if ((user.id && acc.id === user.id) ||
                (acc.name.toLowerCase().trim() === user.name.toLowerCase().trim() && acc.workshop === user.workshop)) {
              return { ...acc, avatarUrl: user.avatarUrl };
            }
            return acc;
          });
          return updated;
        }
        return prev;
      });
    } else if (user && !user.avatarUrl) {
      const account = userAccounts.find(
        acc => (user.id && acc.id === user.id) ||
               (acc.name.toLowerCase().trim() === user.name.toLowerCase().trim() && acc.workshop === user.workshop)
      );
      if (account?.avatarUrl) {
        setUser(prev => prev ? { ...prev, avatarUrl: account.avatarUrl } : null);
      }
    }
  }, [user, userAccounts]);

  // ── Central Audit Log Utility ─────────────────────────────────────────────
  const addAuditLog = (
    type: AuditLogType,
    item: Pick<InventoryItem, 'name' | 'sku' | 'store' | 'workshop' | 'unit'>,
    details: {
      quantity: number;
      oldQuantity?: number;
      targetStore?: string;
      catatan?: string;
    }
  ) => {
    if (!user) return;
    const now = new Date();
    const timestamp =
      now.toLocaleDateString('ms-MY', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
      ' ' +
      now.toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit' });
    const log: AuditLog = {
      id: generateId(),
      timestamp,
      createdAt: now.getTime(),
      type,
      itemName: item.name,
      sku: item.sku,
      store: item.store,
      targetStore: details.targetStore,
      workshop: item.workshop,
      quantity: details.quantity,
      unit: item.unit,
      oldQuantity: details.oldQuantity,
      performedBy: user.name,
      performedByRole: user.role,
      catatan: details.catatan,
    };
    setAuditLogs(prev => [log, ...prev]);
    if (isSupabaseConfigured) {
      supabase.from('kv_audit_logs').insert(mapAuditLogToDb(log)).then(({ error }) => {
        if (error) console.error('[Supabase] Audit log insert error:', error.message);
      });
    }
  };

  // Auth actions
  const registerUser = (name: string, role: UserRole, workshop: WorkshopType) => {
    const existing = userAccounts.find(
      u => u.name.toLowerCase().trim() === name.toLowerCase().trim() && u.workshop === workshop
    );
    setUser({
      id: existing?.id,
      name,
      role,
      workshop,
      selectedStore: '',
      avatarUrl: existing?.avatarUrl,
    });
  };

  const selectStore = (storeName: string) => {
    if (user) {
      setUser({ ...user, selectedStore: storeName });
    }
  };

  const logout = () => {
    setPendingGoogleUser(null);
    setUser(null);
    try {
      localStorage.removeItem('kv_user');
    } catch {
      // ignore
    }
    if (isSupabaseConfigured) {
      supabase.auth.signOut().catch(err => {
        console.error('[Supabase] Sign out error:', err);
      });
    }
  };

  const loginWithGoogle = async (): Promise<{ success: boolean; message?: string }> => {
    if (!isSupabaseConfigured) {
      return { success: false, message: 'Konfigurasi pangkalan data Supabase tidak ditemui.' };
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) {
      return { success: false, message: `Log masuk Google gagal: ${error.message}` };
    }
    return { success: true };
  };

  const linkGoogleAccount = async (name: string, pin: string): Promise<{ success: boolean; message?: string }> => {
    if (!isSupabaseConfigured) {
      return { success: false, message: 'Konfigurasi pangkalan data Supabase tidak ditemui.' };
    }
    const trimmed = name.trim();
    if (!trimmed) {
      return { success: false, message: 'Sila pilih atau taip nama akaun sedia ada.' };
    }
    if (!/^\d{4}$/.test(pin)) {
      return { success: false, message: 'PIN mestilah tepat 4-digit nombor.' };
    }

    const { data, error } = await supabase.rpc('link_google_to_existing_account', {
      p_name: trimmed,
      p_pin: pin,
    });

    if (error) {
      return { success: false, message: `Gagal memautkan akaun: ${error.message}` };
    }

    const result = data as {
      success?: boolean;
      message?: string;
      account?: {
        id: string;
        name: string;
        role: UserRole;
        workshop: WorkshopType;
        registeredAt?: string;
        avatarUrl?: string;
      };
    } | null;

    if (!result?.success || !result.account) {
      return { success: false, message: result?.message || 'Gagal memautkan akaun Google.' };
    }

    const acc = result.account;
    const stores = WORKSHOP_STORES[acc.workshop] || [];
    const defaultStore = acc.role === 'Ketua Bengkel' ? STOR_INDUK : (stores[0] || '');

    setPendingGoogleUser(null);
    setUser({
      id: acc.id,
      name: acc.name,
      role: acc.role,
      workshop: acc.workshop,
      selectedStore: defaultStore,
      registeredAt: acc.registeredAt,
      avatarUrl: acc.avatarUrl || pendingGoogleUser?.avatarUrl,
    });

    await syncAllFromSupabase();
    return { success: true };
  };

  const createGoogleProfile = async (
    name: string,
    role: UserRole,
    workshop: WorkshopType,
    pin?: string,
    masterPasscode?: string
  ): Promise<{ success: boolean; message?: string }> => {
    if (!isSupabaseConfigured) {
      return { success: false, message: 'Konfigurasi pangkalan data Supabase tidak ditemui.' };
    }
    const trimmed = name.trim();
    if (!trimmed) {
      return { success: false, message: 'Sila masukkan nama penuh anda.' };
    }
    if (pin && pin.trim() !== '' && !/^\d{4}$/.test(pin.trim())) {
      return { success: false, message: 'PIN mestilah tepat 4-digit nombor.' };
    }

    const { data, error } = await supabase.rpc('create_google_profile', {
      p_name: trimmed,
      p_role: role,
      p_workshop: workshop,
      p_pin: pin?.trim() || null,
      p_master_passcode: masterPasscode?.trim() || null,
      p_avatar_url: pendingGoogleUser?.avatarUrl ?? null,
    });

    if (error) {
      return { success: false, message: `Pendaftaran profil Google gagal: ${error.message}` };
    }

    const result = data as {
      success?: boolean;
      message?: string;
      account?: {
        id: string;
        name: string;
        role: UserRole;
        workshop: WorkshopType;
        registeredAt?: string;
        avatarUrl?: string;
      };
    } | null;

    if (!result?.success || !result.account) {
      return { success: false, message: result?.message || 'Gagal mencipta profil Google.' };
    }

    const acc = result.account;
    const newAcc: UserAccount = {
      id: acc.id,
      name: acc.name,
      role: acc.role,
      workshop: acc.workshop,
      registeredAt: acc.registeredAt ?? '',
      avatarUrl: acc.avatarUrl,
    };
    setUserAccounts(prev => [newAcc, ...prev.filter(u => u.id !== newAcc.id)]);

    const stores = WORKSHOP_STORES[acc.workshop] || [];
    const defaultStore = acc.role === 'Ketua Bengkel' ? STOR_INDUK : (stores[0] || '');

    setPendingGoogleUser(null);
    setUser({
      id: acc.id,
      name: acc.name,
      role: acc.role,
      workshop: acc.workshop,
      selectedStore: defaultStore,
      registeredAt: acc.registeredAt,
      avatarUrl: acc.avatarUrl,
    });

    await syncAllFromSupabase();
    return { success: true };
  };

  const loginWithPin = async (name: string, pin: string): Promise<{ success: boolean; message?: string }> => {
    if (!isSupabaseConfigured) {
      return { success: false, message: 'Konfigurasi pangkalan data Supabase tidak ditemui.' };
    }

    const trimmedName = name.trim();
    if (!trimmedName) {
      return { success: false, message: 'Sila pilih atau taip nama anda.' };
    }
    if (!/^\d{4}$/.test(pin)) {
      return { success: false, message: 'PIN 4-Digit tidak tepat. Sila cuba lagi.' };
    }

    // 1. Ensure an active Supabase Anonymous session exists
    const sessionRes = await ensureSupabaseSession();
    if (!sessionRes.ok) {
      return { success: false, message: `Gagal memulakan sesi Supabase: ${sessionRes.error}` };
    }

    // 2. Verify PIN server-side via Postgres RPC (pgcrypto + rate limiting)
    const { data, error } = await supabase.rpc('verify_pin_login', {
      p_name: trimmedName,
      p_pin: pin,
    });

    if (error) {
      return { success: false, message: `Gagal menyambung ke pangkalan data: ${error.message}` };
    }

    const result = data as {
      success?: boolean;
      message?: string;
      account?: {
        id: string;
        name: string;
        role: UserRole;
        workshop: WorkshopType;
        registeredAt?: string;
        avatarUrl?: string;
      };
    } | null;

    if (!result?.success || !result.account) {
      return { success: false, message: result?.message || 'Nama pengguna atau PIN tidak sah.' };
    }

    const acc = result.account;
    const stores = WORKSHOP_STORES[acc.workshop] || [];
    const defaultStore = acc.role === 'Ketua Bengkel' ? STOR_INDUK : (stores[0] || '');

    // Store profile ONLY (never store PIN)
    setUser({
      id: acc.id,
      name: acc.name,
      role: acc.role,
      workshop: acc.workshop,
      selectedStore: defaultStore,
      registeredAt: acc.registeredAt,
      avatarUrl: acc.avatarUrl,
    });

    // Load authorized workshop data immediately
    await syncAllFromSupabase();

    return { success: true };
  };

  const registerNewAccount = async (
    name: string,
    role: UserRole,
    workshop: WorkshopType,
    pin: string,
    masterPasscode?: string
  ): Promise<{ success: boolean; message?: string }> => {
    const trimmed = name.trim();
    if (!trimmed) return { success: false, message: 'Sila masukkan nama penuh anda.' };
    if (!/^\d{4}$/.test(pin)) return { success: false, message: 'PIN mestilah 4 digit nombor.' };

    if (!isSupabaseConfigured) {
      return { success: false, message: 'Konfigurasi pangkalan data Supabase tidak ditemui.' };
    }

    // 1. Ensure an active Supabase Anonymous session exists
    const sessionRes = await ensureSupabaseSession();
    if (!sessionRes.ok) {
      return { success: false, message: `Gagal memulakan sesi Supabase: ${sessionRes.error}` };
    }

    // 2. Register via server-side RPC (validates inputs & Master Passcode on server)
    const { data, error } = await supabase.rpc('register_kv_account', {
      p_name: trimmed,
      p_role: role,
      p_workshop: workshop,
      p_pin: pin,
      p_master_passcode: masterPasscode ?? null,
    });

    if (error) {
      return { success: false, message: `Pendaftaran gagal: ${error.message}` };
    }

    const result = data as {
      success?: boolean;
      message?: string;
      account?: {
        id: string;
        name: string;
        role: UserRole;
        workshop: WorkshopType;
        registeredAt?: string;
      };
    } | null;

    if (!result?.success || !result.account) {
      return { success: false, message: result?.message || 'Pendaftaran gagal.' };
    }

    const acc = result.account;
    const newAcc: UserAccount = {
      id: acc.id,
      name: acc.name,
      role: acc.role,
      workshop: acc.workshop,
      registeredAt: acc.registeredAt ?? '',
    };
    setUserAccounts(prev => [newAcc, ...prev.filter(u => u.id !== newAcc.id)]);

    const stores = WORKSHOP_STORES[acc.workshop] || [];
    const defaultStore = acc.role === 'Ketua Bengkel' ? STOR_INDUK : (stores[0] || '');
    const newUser: User = {
      id: acc.id,
      name: acc.name,
      role: acc.role,
      workshop: acc.workshop,
      selectedStore: defaultStore,
      registeredAt: acc.registeredAt,
    };
    setUser(newUser);
    localStorage.setItem('kv_user', JSON.stringify(newUser));

    await syncAllFromSupabase();

    return { success: true };
  };

  const addUserAccount = async (
    accountData: Omit<UserAccount, 'id' | 'registeredAt'> & { pin: string }
  ): Promise<{ success: boolean; message?: string }> => {
    const trimmed = accountData.name.trim();
    if (!trimmed) return { success: false, message: 'Sila masukkan nama penuh ahli.' };
    if (!/^\d{4}$/.test(accountData.pin)) return { success: false, message: 'PIN mestilah 4 digit nombor.' };

    if (!isSupabaseConfigured) {
      return { success: false, message: 'Konfigurasi pangkalan data Supabase tidak ditemui.' };
    }

    const { data, error } = await supabase.rpc('add_kv_member', {
      p_name: trimmed,
      p_role: accountData.role,
      p_pin: accountData.pin,
    });

    if (error) {
      return { success: false, message: `Gagal mendaftarkan ahli ke awan: ${error.message}` };
    }

    const result = data as {
      success?: boolean;
      message?: string;
      account?: {
        id: string;
        name: string;
        role: UserRole;
        workshop: WorkshopType;
        registeredAt?: string;
      };
    } | null;

    if (!result?.success || !result.account) {
      return { success: false, message: result?.message || 'Gagal mendaftarkan ahli.' };
    }

    const newAcc: UserAccount = {
      id: result.account.id,
      name: result.account.name,
      role: result.account.role,
      workshop: result.account.workshop,
      registeredAt: result.account.registeredAt ?? '',
      avatarUrl: accountData.avatarUrl,
    };
    setUserAccounts(prev => [newAcc, ...prev.filter(u => u.id !== newAcc.id)]);
    return { success: true };
  };

  const updateUserPin = async (id: string, newPin: string) => {
    if (!isSupabaseConfigured) return;
    const { data, error } = await supabase.rpc('update_kv_member_pin', {
      p_target_id: id,
      p_new_pin: newPin,
    });
    if (error) {
      console.error('[Supabase] Update PIN error:', error.message);
      return;
    }
    const result = data as { success?: boolean; message?: string } | null;
    if (!result?.success) {
      console.error('[Supabase] Update PIN rejected:', result?.message);
    }
  };

  const deleteUserAccount = async (id: string) => {
    if (isSupabaseConfigured) {
      const { error } = await supabase
        .from('kv_user_accounts')
        .delete()
        .eq('id', id);
      if (error) {
        console.error('[Supabase] Delete user error:', error.message);
        return;
      }
    }
    setUserAccounts(prev => prev.filter(u => u.id !== id));
  };

  const updateOrgSettings = (newSettings: Partial<OrganizationSettings>) => {
    setOrgSettings(prev => {
      const next = { ...prev, ...newSettings };
      if (isSupabaseConfigured) {
        supabase
          .from('kv_organization_settings')
          .upsert(mapOrgSettingsToDb(next), { onConflict: 'id' })
          .then(({ error }) => {
            if (error) console.error('[Supabase] Update org settings error:', error.message);
          });
      }
      return next;
    });
  };

  const updateUserProfile = async (
    newName: string,
    newPin?: string,
    avatarUrl?: string,
    currentPin?: string
  ): Promise<{ success: boolean; message?: string }> => {
    if (!user) return { success: false, message: 'Tiada pengguna aktif log masuk.' };
    const trimmed = newName.trim();
    if (!trimmed) return { success: false, message: 'Sila masukkan nama penuh.' };

    const oldName = user.name;
    const resolvedAvatar = avatarUrl !== undefined ? avatarUrl : user.avatarUrl;

    if (isSupabaseConfigured) {
      // If user is changing PIN, verify current PIN server-side first
      if (newPin) {
        if (!currentPin || !/^\d{4}$/.test(currentPin)) {
          return { success: false, message: 'Sila masukkan PIN 4-digit semasa yang sah.' };
        }
        const { data: verifyData, error: verifyErr } = await supabase.rpc('verify_pin_login', {
          p_name: user.name,
          p_pin: currentPin,
        });
        if (verifyErr || !(verifyData as { success?: boolean } | null)?.success) {
          return { success: false, message: 'PIN 4-digit semasa tidak tepat!' };
        }
      }

      const { data, error } = await supabase.rpc('update_kv_own_profile', {
        p_new_name: trimmed,
        p_new_pin: newPin ?? null,
        p_avatar_url: resolvedAvatar ?? null,
      });

      if (error) {
        return { success: false, message: `Gagal mengemaskini profil di awan: ${error.message}` };
      }
      const result = data as { success?: boolean; message?: string } | null;
      if (!result?.success) {
        return { success: false, message: result?.message || 'Gagal mengemaskini profil.' };
      }
    }

    const updatedUser: User = {
      ...user,
      name: trimmed,
      avatarUrl: resolvedAvatar,
    };
    setUser(updatedUser);
    localStorage.setItem('kv_user', JSON.stringify(updatedUser));

    setUserAccounts(prev =>
      prev.map(acc => {
        const isMatch =
          (user.id && acc.id === user.id) ||
          (acc.name.toLowerCase().trim() === oldName.toLowerCase().trim() && acc.workshop === user.workshop);
        if (isMatch) {
          return {
            ...acc,
            name: trimmed,
            avatarUrl: resolvedAvatar,
          };
        }
        return acc;
      })
    );

    return { success: true };
  };

  // Helper to add notification
  const addNotification = (message: string, type: Notification['type'], store: string, workshop: WorkshopType) => {
    const newNotif: Notification = {
      id: generateId(),
      message,
      timestamp: new Date().toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' ' + new Date().toLocaleDateString('ms-MY'),
      type,
      store,
      workshop
    };
    setNotifications(prev => [newNotif, ...prev]);
    if (isSupabaseConfigured) {
      supabase.from('kv_notifications').insert(mapNotificationToDb(newNotif)).then(({ error }) => {
        if (error) console.error('[Supabase] Notification insert error:', error.message);
      });
    }
  };

  // Inventory CRUD
  const addItem = (newItemData: Omit<InventoryItem, 'id' | 'store' | 'workshop' | 'totalQuantity'> & { totalQuantity?: number }) => {
    if (!user || !user.selectedStore) return;
    const newItem: InventoryItem = {
      ...newItemData,
      id: generateId(),
      store: user.selectedStore,
      workshop: user.workshop,
      totalQuantity: newItemData.totalQuantity !== undefined ? newItemData.totalQuantity : newItemData.quantity
    };
    setItems(prev => [...prev, newItem]);
    if (isSupabaseConfigured) {
      supabase.from('kv_inventory_items').insert(mapItemToDb(newItem)).then(({ error }) => {
        if (error) console.error('[Supabase] Item insert error:', error.message);
      });
    }
    addNotification(
      `[BARANG BARU] ${user.name} (${user.role}) menambah ${newItem.name} (Kuantiti: ${newItem.quantity} ${newItem.unit}) ke dalam ${user.selectedStore}.`,
      'tambah',
      user.selectedStore,
      user.workshop
    );
    addAuditLog('TAMBAH', newItem, { quantity: newItem.quantity });
  };

  const updateItem = (updatedItem: InventoryItem, oldQuantity?: number) => {
    setItems(prev => prev.map(item => (item.id === updatedItem.id ? updatedItem : item)));
    if (isSupabaseConfigured) {
      supabase.from('kv_inventory_items').upsert(mapItemToDb(updatedItem), { onConflict: 'id' }).then(({ error }) => {
        if (error) console.error('[Supabase] Item update error:', error.message);
      });
    }

    // Check for low stock notification
    if (updatedItem.quantity <= updatedItem.stokMinima) {
      addNotification(
        `[STOK RENDAH] Barang "${updatedItem.name}" hanya tinggal ${updatedItem.quantity} ${updatedItem.unit} di ${updatedItem.store}! (Had Minima: ${updatedItem.stokMinima})`,
        'stok_rendah',
        updatedItem.store,
        updatedItem.workshop
      );
    } else {
      addNotification(
        `[KEMAS KINI] ${user?.name || 'Sistem'} mengemas kini barang "${updatedItem.name}".`,
        'tambah',
        updatedItem.store,
        updatedItem.workshop
      );
    }
    addAuditLog('KEMASKINI', updatedItem, { quantity: updatedItem.quantity, oldQuantity });
  };

  const deleteItem = (id: string, catatan?: string) => {
    const itemToDelete = items.find(i => i.id === id);
    if (!itemToDelete) return;
    setItems(prev => prev.filter(item => item.id !== id));
    if (isSupabaseConfigured) {
      supabase.from('kv_inventory_items').delete().eq('id', id).then(({ error }) => {
        if (error) console.error('[Supabase] Item delete error:', error.message);
      });
    }
    addNotification(
      `[PADAM] ${user?.name || 'Sistem'} memadam barang "${itemToDelete.name}" daripada ${itemToDelete.store}.`,
      'stok_rendah',
      itemToDelete.store,
      itemToDelete.workshop
    );
    addAuditLog('PADAM', itemToDelete, { quantity: itemToDelete.quantity, catatan });
  };

  // Borrowing / usage workflow
  const requestBorrow = (itemId: string, quantity: number, purpose: string, tarikhJangkaPulang?: string, tarikhMahuPinjam?: string) => {
    if (!user || !user.selectedStore) return;
    const item = items.find(i => i.id === itemId);
    if (!item) return;

    const isBarangLuak = item.kategori === 'habis_pakai';
    const newTransaction: Transaction = {
      id: generateId(),
      itemId,
      itemName: item.name,
      store: user.selectedStore,
      workshop: user.workshop,
      borrowerName: user.name,
      borrowerRole: user.role,
      quantity,
      purpose,
      dateBorrowed: new Date().toLocaleDateString('ms-MY') + ' ' + new Date().toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit' }),
      tarikhJangkaPulang: isBarangLuak ? undefined : tarikhJangkaPulang,
      tarikhMahuPinjam,
      status: 'Menunggu Kelulusan',
      kategori: item.kategori
    };

    setTransactions(prev => [newTransaction, ...prev]);
    if (isSupabaseConfigured) {
      supabase.from('kv_transactions').insert(mapTransactionToDb(newTransaction)).then(({ error }) => {
        if (error) console.error('[Supabase] Transaction insert error:', error.message);
      });
    }

    addNotification(
      `[${isBarangLuak ? 'PENGAMBILAN' : 'PINJAMAN'}] Permohonan ${isBarangLuak ? 'ambil' : 'pinjam'} "${item.name}" (${quantity} ${item.unit}) oleh ${user.role} ${user.name} sedang menunggu kelulusan Ketua Bengkel.`,
      'pinjam',
      user.selectedStore,
      user.workshop
    );
  };

  const approveTransaction = (id: string) => {
    const transaction = transactions.find(t => t.id === id);
    if (!transaction) return;

    // Check inventory quantity
    const item = items.find(i => i.id === transaction.itemId);
    if (!item) {
      alert('Ralat: Barang tidak dijumpai dalam stor.');
      return;
    }

    if (item.quantity < transaction.quantity) {
      alert('Ralat: Kuantiti barang dalam stor tidak mencukupi untuk kelulusan.');
      return;
    }

    const isBarangLuak = item.kategori === 'habis_pakai' || transaction.kategori === 'habis_pakai';

    // Deduct stock quantity (stok_semasa)
    const updatedItem: InventoryItem = {
      ...item,
      quantity: item.quantity - transaction.quantity
    };

    const nextStatus = isBarangLuak ? 'Telah Diambil' : 'Diluluskan';
    setItems(prev => prev.map(i => (i.id === item.id ? updatedItem : i)));
    setTransactions(prev =>
      prev.map(t =>
        t.id === id
          ? {
              ...t,
              status: nextStatus,
              dateReturned: isBarangLuak ? undefined : t.dateReturned
            }
          : t
      )
    );
    if (isSupabaseConfigured) {
      supabase.from('kv_inventory_items').update({ quantity: updatedItem.quantity }).eq('id', item.id).then(({ error }) => {
        if (error) console.error('[Supabase] Item quantity update error:', error.message);
      });
      supabase.from('kv_transactions').update({ status: nextStatus }).eq('id', id).then(({ error }) => {
        if (error) console.error('[Supabase] Transaction approve error:', error.message);
      });
    }

    const isLapse = item.kategori === 'habis_pakai';
    addNotification(
      `[${isLapse ? 'DIAMBIL' : 'DILULUSKAN'}] Permohonan ${isLapse ? 'ambil' : 'pinjam'} "${transaction.itemName}" oleh ${transaction.borrowerName} telah diluluskan oleh Ketua Bengkel.`,
      'lulus',
      transaction.store,
      transaction.workshop
    );

    // Trigger warning if stock falls low after approval
    if (updatedItem.quantity <= updatedItem.stokMinima) {
      addNotification(
        `[STOK RENDAH] Amaran! Stok "${updatedItem.name}" tinggal ${updatedItem.quantity} ${updatedItem.unit} (Stok minima: ${updatedItem.stokMinima}).`,
        'stok_rendah',
        updatedItem.store,
        updatedItem.workshop
      );
    }
  };

  const rejectTransaction = (id: string) => {
    const transaction = transactions.find(t => t.id === id);
    if (!transaction) return;

    setTransactions(prev =>
      prev.map(t => (t.id === id ? { ...t, status: 'Ditolak' } : t))
    );
    if (isSupabaseConfigured) {
      supabase.from('kv_transactions').update({ status: 'Ditolak' }).eq('id', id).then(({ error }) => {
        if (error) console.error('[Supabase] Transaction reject error:', error.message);
      });
    }

    addNotification(
      `[DITOLAK] Permohonan "${transaction.itemName}" oleh ${transaction.borrowerName} ditolak oleh Ketua Bengkel.`,
      'stok_rendah',
      transaction.store,
      transaction.workshop
    );
  };

  const returnItems = (id: string) => {
    const transaction = transactions.find(t => t.id === id);
    if (!transaction) return;

    const item = items.find(i => i.id === transaction.itemId);
    if (!item) return;

    // Only Peralatan can be returned
    if (item.kategori === 'habis_pakai') return;

    // Restore stock quantity
    const updatedItem = {
      ...item,
      quantity: item.quantity + transaction.quantity
    };

    const dateReturned = new Date().toLocaleDateString('ms-MY') + ' ' + new Date().toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit' });
    setItems(prev => prev.map(i => (i.id === item.id ? updatedItem : i)));
    setTransactions(prev =>
      prev.map(t =>
        t.id === id
          ? {
              ...t,
              status: 'Telah Dipulangkan',
              dateReturned
            }
          : t
      )
    );
    if (isSupabaseConfigured) {
      supabase.from('kv_inventory_items').update({ quantity: updatedItem.quantity }).eq('id', item.id).then(({ error }) => {
        if (error) console.error('[Supabase] Item return quantity error:', error.message);
      });
      supabase.from('kv_transactions').update({ status: 'Telah Dipulangkan', date_returned: dateReturned }).eq('id', id).then(({ error }) => {
        if (error) console.error('[Supabase] Transaction return error:', error.message);
      });
    }

    addNotification(
      `[PEMULANGAN] Peralatan "${transaction.itemName}" (${transaction.quantity} ${item.unit}) dipulangkan oleh ${transaction.borrowerName}.`,
      'pulang',
      transaction.store,
      transaction.workshop
    );
  };

  const clearNotifications = () => {
    if (!user) return;
    const store = user.selectedStore;
    const workshop = user.workshop;
    setNotifications(prev => prev.filter(n => !(n.store === store && n.workshop === workshop)));
    if (isSupabaseConfigured) {
      supabase.from('kv_notifications').delete().eq('store', store).eq('workshop', workshop).then(({ error }) => {
        if (error) console.error('[Supabase] Clear notifications error:', error.message);
      });
    }
  };

  const transferStock = (sourceItemId: string, targetStore: string, quantity: number, catatan?: string) => {
    if (!user) return;

    setItems(prev => {
      const source = prev.find(i => i.id === sourceItemId);
      if (!source || quantity <= 0 || quantity > source.quantity) return prev;

      // 1. Deduct from source — ONLY reduce `quantity` (baki), `totalQuantity` (jumlah asal) KEKAL
      const updatedSource: InventoryItem = {
        ...source,
        quantity: Math.max(0, source.quantity - quantity),
        // totalQuantity (jumlah/kapasiti) KEKAL TIDAK BERUBAH di stor asal
      };

      // 2. Try to find existing matching item in target store (same SKU)
      const existingTarget = prev.find(
        i => i.store === targetStore && i.workshop === source.workshop && i.sku === source.sku
      );

      let nextItems: InventoryItem[];
      if (existingTarget) {
        // Upsert: Tambah baki (quantity) & selaraskan jumlah (totalQuantity) supaya totalQuantity >= quantity
        const newQuantity = existingTarget.quantity + quantity;
        const newTotalQuantity = Math.max(existingTarget.totalQuantity + quantity, newQuantity);
        const updatedTarget: InventoryItem = {
          ...existingTarget,
          quantity: newQuantity,
          totalQuantity: newTotalQuantity,
        };

        if (isSupabaseConfigured) {
          supabase.from('kv_inventory_items').upsert([mapItemToDb(updatedSource), mapItemToDb(updatedTarget)], { onConflict: 'id' }).then(({ error }) => {
            if (error) console.error('[Supabase] Transfer stock upsert error:', error.message);
          });
        }

        nextItems = prev.map(i => {
          if (i.id === sourceItemId) return updatedSource;
          if (i.id === existingTarget.id) return updatedTarget;
          return i;
        });
      } else {
        // Insert: create new item entry in target store with initial quantity & totalQuantity
        const newTargetItem: InventoryItem = {
          ...source,
          id: generateId(),
          store: targetStore,
          quantity,
          totalQuantity: quantity,
        };
        if (isSupabaseConfigured) {
          supabase.from('kv_inventory_items').upsert([mapItemToDb(updatedSource), mapItemToDb(newTargetItem)], { onConflict: 'id' }).then(({ error }) => {
            if (error) console.error('[Supabase] Transfer stock insert error:', error.message);
          });
        }
        nextItems = prev.map(i => i.id === sourceItemId ? updatedSource : i);
        nextItems = [...nextItems, newTargetItem];
      }

      return nextItems;
    });

    // Notifications — run after state update (use current snapshot for names)
    const source = items.find(i => i.id === sourceItemId);
    if (!source) return;
    const catatanStr = catatan ? ` | Catatan: ${catatan}` : '';
    addNotification(
      `[PINDAH STOK] ${user.name} memindahkan ${quantity} ${source.unit} "${source.name}" daripada ${source.store} → ${targetStore}.${catatanStr}`,
      'tambah',
      source.store,
      source.workshop
    );
    addNotification(
      `[PINDAH STOK MASUK] ${quantity} ${source.unit} "${source.name}" diterima daripada ${source.store}.${catatanStr}`,
      'tambah',
      targetStore,
      source.workshop
    );
    addAuditLog('PINDAH', source, { quantity, targetStore, catatan });
  };

  // ── PIC: Hantar Permohonan Pindahan (tiada potongan stok) ────────────────
  const requestTransfer = (sourceItemId: string, targetStore: string, quantity: number, catatan?: string) => {
    if (!user) return;
    const source = items.find(i => i.id === sourceItemId);
    if (!source || quantity <= 0 || quantity > source.quantity) return;

    const now = new Date();
    const timestamp =
      now.toLocaleDateString('ms-MY', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
      ' ' +
      now.toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit' });

    const transfer: PendingTransfer = {
      id: generateId(),
      timestamp,
      sourceItemId,
      sourceItemName: source.name,
      sourceSku: source.sku,
      sourceStore: source.store,
      targetStore,
      workshop: source.workshop,
      quantity,
      unit: source.unit,
      requestedBy: user.name,
      requestedByRole: user.role,
      catatan,
      status: 'Menunggu Kelulusan',
    };
    setPendingTransfers(prev => [transfer, ...prev]);
    if (isSupabaseConfigured) {
      supabase.from('kv_pending_transfers').insert(mapPendingTransferToDb(transfer)).then(({ error }) => {
        if (error) console.error('[Supabase] Pending transfer insert error:', error.message);
      });
    }

    // Audit log — tandakan sebagai menunggu kelulusan
    const log: AuditLog = {
      id: generateId(),
      timestamp,
      createdAt: Date.now(),
      type: 'PINDAH',
      itemName: source.name,
      sku: source.sku,
      store: source.store,
      targetStore,
      workshop: source.workshop,
      quantity,
      unit: source.unit,
      performedBy: user.name,
      performedByRole: user.role,
      catatan,
      pendingStatus: 'Menunggu Kelulusan',
    };
    setAuditLogs(prev => [log, ...prev]);
    if (isSupabaseConfigured) {
      supabase.from('kv_audit_logs').insert(mapAuditLogToDb(log)).then(({ error }) => {
        if (error) console.error('[Supabase] Audit log transfer request error:', error.message);
      });
    }

    addNotification(
      `[PERMOHONAN PINDAHAN] ${user.name} memohon pindahan ${quantity} ${source.unit} "${source.name}" daripada ${source.store} → ${targetStore}. Menunggu kelulusan Ketua Bengkel.`,
      'pinjam',
      source.store,
      source.workshop
    );
  };

  // ── Ketua Bengkel: Luluskan Permohonan Pindahan ───────────────────────────
  const approveTransfer = (transferId: string) => {
    if (!user) return;
    const transfer = pendingTransfers.find(t => t.id === transferId);
    if (!transfer || transfer.status !== 'Menunggu Kelulusan') return;

    // Execute the actual stock transfer
    transferStock(transfer.sourceItemId, transfer.targetStore, transfer.quantity, transfer.catatan);

    // Mark as Diluluskan
    setPendingTransfers(prev =>
      prev.map(t => t.id === transferId ? { ...t, status: 'Diluluskan' } : t)
    );
    if (isSupabaseConfigured) {
      supabase.from('kv_pending_transfers').update({ status: 'Diluluskan' }).eq('id', transferId).then(({ error }) => {
        if (error) console.error('[Supabase] Approve transfer error:', error.message);
      });
    }

    // Update audit log pendingStatus
    setAuditLogs(prev =>
      prev.map(log =>
        log.type === 'PINDAH' &&
        log.store === transfer.sourceStore &&
        log.targetStore === transfer.targetStore &&
        log.pendingStatus === 'Menunggu Kelulusan'
          ? { ...log, pendingStatus: 'Diluluskan' }
          : log
      )
    );
    if (isSupabaseConfigured) {
      supabase
        .from('kv_audit_logs')
        .update({ pending_status: 'Diluluskan' })
        .eq('type', 'PINDAH')
        .eq('store', transfer.sourceStore)
        .eq('target_store', transfer.targetStore)
        .eq('pending_status', 'Menunggu Kelulusan')
        .then(({ error }) => {
          if (error) console.error('[Supabase] Audit log approve transfer error:', error.message);
        });
    }

    addNotification(
      `[PINDAHAN DILULUSKAN] ${user.name} (${user.role}) meluluskan pindahan ${transfer.quantity} ${transfer.unit} "${transfer.sourceItemName}" daripada ${transfer.sourceStore} → ${transfer.targetStore}.`,
      'lulus',
      transfer.sourceStore,
      transfer.workshop
    );
  };

  // ── Ketua Bengkel: Tolak Permohonan Pindahan ─────────────────────────────
  const rejectTransfer = (transferId: string) => {
    if (!user) return;
    const transfer = pendingTransfers.find(t => t.id === transferId);
    if (!transfer) return;
    setPendingTransfers(prev =>
      prev.map(t => t.id === transferId ? { ...t, status: 'Ditolak' } : t)
    );
    if (isSupabaseConfigured) {
      supabase.from('kv_pending_transfers').update({ status: 'Ditolak' }).eq('id', transferId).then(({ error }) => {
        if (error) console.error('[Supabase] Reject transfer error:', error.message);
      });
    }
    addNotification(
      `[PINDAHAN DITOLAK] Permohonan pindahan "${transfer.sourceItemName}" daripada ${transfer.sourceStore} → ${transfer.targetStore} telah ditolak.`,
      'tambah',
      transfer.sourceStore,
      transfer.workshop
    );
  };

  return (
    <InventoryContext.Provider
      value={{
        user,
        pendingGoogleUser,
        userAccounts,
        orgSettings,
        items,
        transactions,
        notifications,
        auditLogs,
        pendingTransfers,
        isSyncing,
        registerUser,
        loginWithPin,
        loginWithGoogle,
        linkGoogleAccount,
        createGoogleProfile,
        registerNewAccount,
        addUserAccount,
        updateUserPin,
        deleteUserAccount,
        updateOrgSettings,
        updateUserProfile,
        selectStore,
        logout,
        addItem,
        updateItem,
        deleteItem,
        requestBorrow,
        approveTransaction,
        rejectTransaction,
        returnItems,
        clearNotifications,
        transferStock,
        requestTransfer,
        approveTransfer,
        rejectTransfer,
        theme,
        toggleTheme,
      }}
    >
      {children}
    </InventoryContext.Provider>
  );
};

export const useInventory = () => {
  const context = useContext(InventoryContext);
  if (!context) {
    throw new Error('useInventory must be used within an InventoryProvider');
  }
  return context;
};
