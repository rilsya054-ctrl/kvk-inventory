import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type { User, InventoryItem, Transaction, Notification, UserRole, WorkshopType, AuditLog, AuditLogType, PendingTransfer, UserAccount, OrganizationSettings } from '../types';
import { WORKSHOP_STORES, STOR_INDUK, defaultOrgSettings } from '../types';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { ToastContainer, type ToastItem, type ToastType } from '../components/ToastContainer';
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
  returnItems: (id: string, returnQty?: number, note?: string) => void;
  clearNotifications: () => void;
  readNotificationIds: string[];
  dismissedNotificationIds: string[];
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: (ids: string[]) => void;
  transferStock: (sourceItemId: string, targetStore: string, quantity: number, catatan?: string) => void;
  requestTransfer: (sourceItemId: string, targetStore: string, quantity: number, catatan?: string) => void;
  approveTransfer: (transferId: string) => void;
  rejectTransfer: (transferId: string) => void;
  theme: 'dark' | 'light';
  toggleTheme: () => void;
  showToast: (message: string, type?: ToastType) => void;
}

const InventoryContext = createContext<InventoryContextType | undefined>(undefined);

// Helper to generate IDs
const generateId = () => Math.random().toString(36).substr(2, 9);

// Phase 4: Mock data removed — all data served exclusively from Supabase with RLS workshop isolation.

export const InventoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const saved = sessionStorage.getItem('kv_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const processingTxIdsRef = useRef<Set<string>>(new Set());

  const [userAccounts, setUserAccounts] = useState<UserAccount[]>([]);

  // Phase 4: Workshop-sensitive tables are NEVER pre-loaded from localStorage when Supabase is configured.
  // This prevents cross-user data leakage on shared devices — data is always fetched fresh from Supabase
  // after login with RLS enforcing workshop isolation at the database level.
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>(() => {
    try {
      const saved = sessionStorage.getItem('kv_user');
      const parsedUser = saved ? (JSON.parse(saved) as User) : null;
      const key = parsedUser?.id ? `kv_read_notifications_${parsedUser.id}` : 'kv_read_notifications_guest';
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [dismissedNotificationIds, setDismissedNotificationIds] = useState<string[]>(() => {
    try {
      const saved = sessionStorage.getItem('kv_user');
      const parsedUser = saved ? (JSON.parse(saved) as User) : null;
      const key = parsedUser?.id ? `kv_dismissed_notifications_${parsedUser.id}` : 'kv_dismissed_notifications_guest';
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [pendingTransfers, setPendingTransfers] = useState<PendingTransfer[]>([]);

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
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts(prev => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3500);
  }, []);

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

  const syncDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const syncResolversRef = useRef<Array<() => void>>([]);
  const lastFocusSyncRef = useRef<number>(0);

  // Core Supabase fetch execution
  const executeSyncFromSupabase = useCallback(async () => {
    if (!isSupabaseConfigured) return;
    lastFocusSyncRef.current = Date.now();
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

  // Debounced (400ms) cloud sync to prevent concurrent SELECT * bursts during bulk operations
  const syncAllFromSupabase = useCallback((): Promise<void> => {
    if (!isSupabaseConfigured) return Promise.resolve();
    return new Promise<void>((resolve) => {
      syncResolversRef.current.push(resolve);
      if (syncDebounceTimerRef.current) {
        clearTimeout(syncDebounceTimerRef.current);
      }
      syncDebounceTimerRef.current = setTimeout(async () => {
        syncDebounceTimerRef.current = null;
        const resolvers = syncResolversRef.current.splice(0);
        try {
          await executeSyncFromSupabase();
        } finally {
          resolvers.forEach((r) => r());
        }
      }, 400);
    });
  }, [executeSyncFromSupabase]);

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

    // Phase 4: Clean up legacy localStorage keys that may contain cross-workshop data.
    // These are no longer written when Supabase is configured; remove any stale values
    // from before this upgrade so shared-device users cannot see each other's data.
    try {
      localStorage.removeItem('kv_user');
      localStorage.removeItem('kv_user_accounts');
      localStorage.removeItem('kv_inventory_items');
      localStorage.removeItem('kv_transactions');
      localStorage.removeItem('kv_notifications');
      localStorage.removeItem('kv_audit_logs');
      localStorage.removeItem('kv_pending_transfers');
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

    // Debounced (400ms) realtime table refetch helper
    const realtimeTimers: Record<string, ReturnType<typeof setTimeout>> = {};
    const scheduleRealtime = (key: string, fn: () => void) => {
      if (realtimeTimers[key]) clearTimeout(realtimeTimers[key]);
      realtimeTimers[key] = setTimeout(fn, 400);
    };

    // Realtime cross-device synchronization
    const channel = supabase
      .channel('kv-inventori-cloud-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kv_user_accounts' }, () => {
        scheduleRealtime('users', () => {
          fetchLoginProfilesFromSupabase().then(res => {
            if (res.data) setUserAccounts(res.data);
          });
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kv_inventory_items' }, () => {
        // Phase 4: RLS enforces workshop isolation at DB level; refetch only returns current user's workshop data.
        scheduleRealtime('items', () => {
          supabase.from('kv_inventory_items').select('*').order('created_at', { ascending: true }).then(({ data }) => {
            if (data) setItems(data.map(r => mapItemFromDb(r as Record<string, unknown>)));
          });
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kv_transactions' }, () => {
        scheduleRealtime('tx', () => {
          supabase.from('kv_transactions').select('*').order('created_at', { ascending: false }).then(({ data }) => {
            if (data) setTransactions(data.map(r => mapTransactionFromDb(r as Record<string, unknown>)));
          });
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kv_notifications' }, () => {
        scheduleRealtime('notif', () => {
          supabase.from('kv_notifications').select('*').order('created_at', { ascending: false }).then(({ data }) => {
            if (data) setNotifications(data.map(r => mapNotificationFromDb(r as Record<string, unknown>)));
          });
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kv_audit_logs' }, () => {
        scheduleRealtime('audit', () => {
          supabase.from('kv_audit_logs').select('*').order('created_at', { ascending: false }).then(({ data }) => {
            if (data) setAuditLogs(data.map(r => mapAuditLogFromDb(r as Record<string, unknown>)));
          });
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kv_pending_transfers' }, () => {
        scheduleRealtime('transfers', () => {
          supabase.from('kv_pending_transfers').select('*').order('created_at', { ascending: false }).then(({ data }) => {
            if (data) setPendingTransfers(data.map(r => mapPendingTransferFromDb(r as Record<string, unknown>)));
          });
        });
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'kv_organization_settings' }, () => {
        scheduleRealtime('org', () => {
          supabase.from('kv_organization_settings').select('*').eq('id', 'default').maybeSingle().then(({ data }) => {
            if (data) setOrgSettings(mapOrgSettingsFromDb(data as Record<string, unknown>));
          });
        });
      })
      .subscribe();

    const handleFocus = () => {
      const now = Date.now();
      if (now - lastFocusSyncRef.current < 15_000) return;
      lastFocusSyncRef.current = now;
      syncAllFromSupabase();
    };
    window.addEventListener('focus', handleFocus);

    return () => {
      window.removeEventListener('focus', handleFocus);
      Object.values(realtimeTimers).forEach(t => clearTimeout(t));
      authListener.subscription.unsubscribe();
      supabase.removeChannel(channel);
    };
  }, [syncAllFromSupabase, resolveGoogleSession]);

  useEffect(() => {
    localStorage.setItem('kv_organization_settings', JSON.stringify(orgSettings));
  }, [orgSettings]);

  // Save active profile session (no PINs) to sessionStorage
  useEffect(() => {
    if (user) {
      sessionStorage.setItem('kv_user', JSON.stringify(user));
    } else {
      sessionStorage.removeItem('kv_user');
    }
  }, [user]);

  // Phase 4: Workshop-sensitive data is NOT cached to localStorage when Supabase is configured.
  // All sensitive tables (items, transactions, notifications, audit logs, pending transfers) are
  // served exclusively from Supabase with RLS workshop isolation. This prevents data from
  // Bengkel A leaking to Bengkel B on a shared device (e.g. school computer).
  // localStorage is only used as an offline fallback when Supabase is not configured.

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

    // Phase 4: Clear all workshop-scoped data from memory on logout.
    // This ensures user from Bengkel A cannot see data after Bengkel B logs in on same device.
    setItems([]);
    setTransactions([]);
    setNotifications([]);
    setAuditLogs([]);
    setPendingTransfers([]);

    try {
      sessionStorage.removeItem('kv_user');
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
    sessionStorage.setItem('kv_user', JSON.stringify(newUser));

    await syncAllFromSupabase();

    return { success: true };
  };

  const addUserAccount = async (
    accountData: Omit<UserAccount, 'id' | 'registeredAt'> & { pin: string }
  ): Promise<{ success: boolean; message?: string }> => {
    if (!user || user.role !== 'Ketua Bengkel') {
      return { success: false, message: 'Hanya Ketua Bengkel boleh menambah ahli bengkel.' };
    }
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
    if (!user || user.role !== 'Ketua Bengkel') return;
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
    if (!user || user.role !== 'Ketua Bengkel') return;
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
    if (!user || user.role !== 'Ketua Bengkel') return;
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
    sessionStorage.setItem('kv_user', JSON.stringify(updatedUser));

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

  // Inventory CRUD (Ketua Bengkel & PIC only)
  const addItem = (newItemData: Omit<InventoryItem, 'id' | 'store' | 'workshop' | 'totalQuantity'> & { totalQuantity?: number }) => {
    if (!user || !user.selectedStore) return;
    if (user.role !== 'Ketua Bengkel' && user.role !== 'PIC') return;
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
        if (error) {
          console.error('[Supabase] Item insert error:', error.message);
          setItems(prev => prev.filter(i => i.id !== newItem.id));
          showToast(`Gagal menyimpan barang ke pangkalan data: ${error.message}`, 'error');
        }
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
    if (!user || (user.role !== 'Ketua Bengkel' && user.role !== 'PIC')) return;
    if (updatedItem.workshop !== user.workshop) return;
    const previousItem = items.find(item => item.id === updatedItem.id);
    setItems(prev => prev.map(item => (item.id === updatedItem.id ? updatedItem : item)));
    if (isSupabaseConfigured) {
      supabase
        .from('kv_inventory_items')
        .update(mapItemToDb(updatedItem))
        .eq('id', updatedItem.id)
        .eq('workshop', user.workshop)
        .then(({ error }) => {
          if (error) {
            console.error('[Supabase] Item update error:', error.message);
            if (previousItem) {
              setItems(prev => prev.map(item => (item.id === updatedItem.id ? previousItem : item)));
            } else {
              syncAllFromSupabase();
            }
            showToast(`Gagal mengemaskini barang di pangkalan data: ${error.message}`, 'error');
          }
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
    if (!user || (user.role !== 'Ketua Bengkel' && user.role !== 'PIC')) return;
    const itemToDelete = items.find(i => i.id === id);
    if (!itemToDelete || itemToDelete.workshop !== user.workshop) return;
    setItems(prev => prev.filter(item => item.id !== id));
    if (isSupabaseConfigured) {
      supabase
        .from('kv_inventory_items')
        .delete()
        .eq('id', id)
        .eq('workshop', user.workshop)
        .then(({ error }) => {
          if (error) {
            console.error('[Supabase] Item delete error:', error.message);
            setItems(prev => [...prev, itemToDelete]);
            showToast(`Gagal memadam barang di pangkalan data: ${error.message}`, 'error');
          }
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
    if (!item || item.workshop !== user.workshop || quantity <= 0) return;

    const isBarangLuak = item.kategori === 'habis_pakai';
    const newTransaction: Transaction = {
      id: generateId(),
      itemId,
      itemName: item.name,
      store: item.store,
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
        if (error) {
          console.error('[Supabase] Transaction insert error:', error.message);
          setTransactions(prev => prev.filter(t => t.id !== newTransaction.id));
          showToast(`Gagal menghantar permohonan ke pangkalan data: ${error.message}`, 'error');
        }
      });
    }

    addNotification(
      `[${isBarangLuak ? 'PENGAMBILAN' : 'PINJAMAN'}] Permohonan ${isBarangLuak ? 'ambil' : 'pinjam'} "${item.name}" (${quantity} ${item.unit}) oleh ${user.role} ${user.name} sedang menunggu kelulusan Ketua Bengkel.`,
      'pinjam',
      item.store,
      user.workshop
    );
  };

  const approveTransaction = (id: string) => {
    if (!user || (user.role !== 'Ketua Bengkel' && user.role !== 'PIC')) return;
    if (processingTxIdsRef.current.has(id)) return;
    const transaction = transactions.find(t => t.id === id);
    if (!transaction || transaction.workshop !== user.workshop || transaction.status !== 'Menunggu Kelulusan') return;

    // Check inventory quantity
    const item = items.find(i => i.id === transaction.itemId);
    if (!item) {
      showToast('Ralat: Barang tidak dijumpai dalam stor.', 'error');
      return;
    }

    if (item.quantity < transaction.quantity) {
      showToast('Ralat: Kuantiti barang dalam stor tidak mencukupi untuk kelulusan.', 'error');
      return;
    }

    processingTxIdsRef.current.add(id);

    const isBarangLuak = item.kategori === 'habis_pakai' || transaction.kategori === 'habis_pakai';

    // Deduct stock quantity (stok_semasa), clamped >= 0
    const updatedItem: InventoryItem = {
      ...item,
      quantity: Math.max(0, item.quantity - transaction.quantity)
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
      Promise.all([
        supabase
          .from('kv_inventory_items')
          .update({ quantity: updatedItem.quantity })
          .eq('id', item.id)
          .eq('workshop', user.workshop)
          .then(({ error }) => {
            if (error) {
              console.error('[Supabase] Item quantity update error:', error.message);
              syncAllFromSupabase();
            }
          }),
        supabase
          .from('kv_transactions')
          .update({ status: nextStatus })
          .eq('id', id)
          .eq('workshop', user.workshop)
          .then(({ error }) => {
            if (error) {
              console.error('[Supabase] Transaction approve error:', error.message);
              syncAllFromSupabase();
            }
          }),
      ]).finally(() => {
        processingTxIdsRef.current.delete(id);
      });
    } else {
      processingTxIdsRef.current.delete(id);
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
    if (!user || (user.role !== 'Ketua Bengkel' && user.role !== 'PIC')) return;
    if (processingTxIdsRef.current.has(id)) return;
    const transaction = transactions.find(t => t.id === id);
    if (!transaction || transaction.workshop !== user.workshop || transaction.status !== 'Menunggu Kelulusan') return;

    processingTxIdsRef.current.add(id);

    setTransactions(prev =>
      prev.map(t => (t.id === id ? { ...t, status: 'Ditolak' } : t))
    );
    if (isSupabaseConfigured) {
      supabase
        .from('kv_transactions')
        .update({ status: 'Ditolak' })
        .eq('id', id)
        .eq('workshop', user.workshop)
        .then(({ error }) => {
          processingTxIdsRef.current.delete(id);
          if (error) {
            console.error('[Supabase] Transaction reject error:', error.message);
            syncAllFromSupabase();
          }
        });
    } else {
      processingTxIdsRef.current.delete(id);
    }

    addNotification(
      `[DITOLAK] Permohonan "${transaction.itemName}" oleh ${transaction.borrowerName} ditolak oleh Ketua Bengkel.`,
      'stok_rendah',
      transaction.store,
      transaction.workshop
    );
  };

  const returnItems = (id: string, returnQty?: number, note?: string) => {
    if (!user || (user.role !== 'Ketua Bengkel' && user.role !== 'PIC')) return;
    if (processingTxIdsRef.current.has(id)) return;
    const transaction = transactions.find(t => t.id === id);
    if (!transaction || transaction.workshop !== user.workshop || transaction.status !== 'Diluluskan') return;

    processingTxIdsRef.current.add(id);
    setTimeout(() => {
      processingTxIdsRef.current.delete(id);
    }, 1500);

    const item =
      items.find(i => i.id === transaction.itemId) ||
      items.find(
        i =>
          i.workshop === transaction.workshop &&
          i.store === transaction.store &&
          i.name.trim().toLowerCase() === transaction.itemName.trim().toLowerCase()
      );

    const qtyToReturn =
      returnQty !== undefined
        ? Math.min(Math.max(1, Math.floor(returnQty)), transaction.quantity)
        : transaction.quantity;

    const unitLabel = item?.unit || 'unit';

    const dateReturned =
      new Date().toLocaleDateString('ms-MY') +
      ' ' +
      new Date().toLocaleTimeString('ms-MY', { hour: '2-digit', minute: '2-digit' });
    const trimmedNote = (note || '').trim();
    const isFullReturn = qtyToReturn >= transaction.quantity;

    // Restore stock quantity only if matching inventory item still exists
    if (item) {
      const updatedItem = {
        ...item,
        quantity: item.quantity + qtyToReturn
      };

      setItems(prev => prev.map(i => (i.id === item.id ? updatedItem : i)));
      if (isSupabaseConfigured) {
        supabase
          .from('kv_inventory_items')
          .update({ quantity: updatedItem.quantity })
          .eq('id', item.id)
          .eq('workshop', user.workshop)
          .then(({ error }) => {
            if (error) {
              console.error('[Supabase] Item return quantity error:', error.message);
              syncAllFromSupabase();
            }
          });
      }
    }

    const isEnLang = typeof window !== 'undefined' && localStorage.getItem('kv_lang') === 'en';

    if (isFullReturn) {
      const returnNotePrefix = isEnLang ? 'Return Note:' : 'Catatan Pulangan:';
      const updatedPurpose = trimmedNote
        ? `${transaction.purpose ? `${transaction.purpose} | ` : ''}${returnNotePrefix} ${trimmedNote}`
        : transaction.purpose;

      setTransactions(prev =>
        prev.map(t =>
          t.id === id
            ? {
                ...t,
                status: 'Telah Dipulangkan',
                dateReturned,
                purpose: updatedPurpose
              }
            : t
        )
      );

      if (isSupabaseConfigured) {
        supabase
          .from('kv_transactions')
          .update({
            status: 'Telah Dipulangkan',
            date_returned: dateReturned,
            purpose: updatedPurpose
          })
          .eq('id', id)
          .eq('workshop', user.workshop)
          .then(({ error }) => {
            if (error) {
              console.error('[Supabase] Transaction return error:', error.message);
              syncAllFromSupabase();
            }
          });
      }

      addNotification(
        `[PEMULANGAN] Peralatan "${transaction.itemName}" (${qtyToReturn} ${unitLabel}) dipulangkan oleh ${transaction.borrowerName}.${trimmedNote ? ` Catatan: ${trimmedNote}` : ''}`,
        'pulang',
        transaction.store,
        transaction.workshop
      );
    } else {
      const remainingQty = transaction.quantity - qtyToReturn;
      const partialLabel = isEnLang ? 'Partial Return' : 'Pulangan Separa';
      const noteLabel = isEnLang ? 'Note:' : 'Catatan:';
      const partialPurpose = `${transaction.purpose ? `${transaction.purpose} | ` : ''}${partialLabel} (${qtyToReturn}/${transaction.quantity} ${unitLabel})${trimmedNote ? ` — ${noteLabel} ${trimmedNote}` : ''}`;

      const returnedRecord: Transaction = {
        id: crypto.randomUUID(),
        itemId: transaction.itemId,
        itemName: transaction.itemName,
        store: transaction.store,
        workshop: transaction.workshop,
        borrowerName: transaction.borrowerName,
        borrowerRole: transaction.borrowerRole,
        quantity: qtyToReturn,
        purpose: partialPurpose,
        dateBorrowed: transaction.dateBorrowed,
        dateReturned,
        tarikhJangkaPulang: transaction.tarikhJangkaPulang,
        tarikhMahuPinjam: transaction.tarikhMahuPinjam,
        status: 'Telah Dipulangkan',
        kategori: transaction.kategori
      };

      setTransactions(prev => [
        returnedRecord,
        ...prev.map(t => (t.id === id ? { ...t, quantity: remainingQty } : t))
      ]);

      if (isSupabaseConfigured) {
        supabase
          .from('kv_transactions')
          .update({ quantity: remainingQty })
          .eq('id', id)
          .eq('workshop', user.workshop)
          .then(({ error }) => {
            if (error) {
              console.error('[Supabase] Transaction partial return update error:', error.message);
              syncAllFromSupabase();
            }
          });
        supabase
          .from('kv_transactions')
          .insert(mapTransactionToDb(returnedRecord))
          .then(({ error }) => {
            if (error) {
              console.error('[Supabase] Transaction partial return insert error:', error.message);
              syncAllFromSupabase();
            }
          });
      }

      addNotification(
        `[PEMULANGAN SEPARA] ${qtyToReturn} ${unitLabel} "${transaction.itemName}" dipulangkan oleh ${transaction.borrowerName}. Baki belum pulang: ${remainingQty} ${unitLabel}.${trimmedNote ? ` Catatan: ${trimmedNote}` : ''}`,
        'pulang',
        transaction.store,
        transaction.workshop
      );
    }
  };

  const readNotifStorageKey = user?.id
    ? `kv_read_notifications_${user.id}`
    : 'kv_read_notifications_guest';

  const dismissedNotifStorageKey = user?.id
    ? `kv_dismissed_notifications_${user.id}`
    : 'kv_dismissed_notifications_guest';

  useEffect(() => {
    try {
      const raw = localStorage.getItem(readNotifStorageKey);
      setReadNotificationIds(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      setReadNotificationIds([]);
    }
  }, [readNotifStorageKey]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(dismissedNotifStorageKey);
      setDismissedNotificationIds(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      setDismissedNotificationIds([]);
    }
  }, [dismissedNotifStorageKey]);

  const syncUserNotificationColumn = useCallback((ids: string[], column: 'read_by' | 'dismissed_by') => {
    if (!isSupabaseConfigured || !user?.id || ids.length === 0) return;
    const uid = user.id;
    const targetIds = new Set(ids);
    const matchingNotifs = notifications.filter(n => targetIds.has(n.id));
    matchingNotifs.forEach(n => {
      const existing = column === 'read_by' ? (n.readBy ?? []) : (n.dismissedBy ?? []);
      if (existing.includes(uid)) return;
      const nextArr = [...existing, uid];
      supabase
        .from('kv_notifications')
        .update({ [column]: nextArr })
        .eq('id', n.id)
        .then(({ error }) => {
          if (error && !error.message.includes('column') && !error.message.includes('schema cache')) {
            console.error(`[Supabase] Update ${column} error:`, error.message);
          }
        });
    });
  }, [user?.id, notifications]);

  const markNotificationAsRead = useCallback((id: string) => {
    setReadNotificationIds(prev => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id].slice(-500);
      try {
        localStorage.setItem(readNotifStorageKey, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
    syncUserNotificationColumn([id], 'read_by');
  }, [readNotifStorageKey, syncUserNotificationColumn]);

  const markAllNotificationsAsRead = useCallback((ids: string[]) => {
    if (ids.length === 0) return;
    setReadNotificationIds(prev => {
      const missing = ids.filter(id => !prev.includes(id));
      if (missing.length === 0) return prev;
      const next = [...prev, ...missing].slice(-500);
      try {
        localStorage.setItem(readNotifStorageKey, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
    syncUserNotificationColumn(ids, 'read_by');
  }, [readNotifStorageKey, syncUserNotificationColumn]);

  const clearNotifications = () => {
    if (!user) return;
    const store = user.selectedStore;
    const workshop = user.workshop;
    const isInduk = store === STOR_INDUK;
    const idsToDismiss = notifications
      .filter(n => n.workshop === workshop && (isInduk || n.store === store))
      .map(n => n.id);

    if (idsToDismiss.length === 0) return;

    setDismissedNotificationIds(prev => {
      const missing = idsToDismiss.filter(id => !prev.includes(id));
      if (missing.length === 0) return prev;
      const next = [...prev, ...missing].slice(-500);
      try {
        localStorage.setItem(dismissedNotifStorageKey, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });

    markAllNotificationsAsRead(idsToDismiss);
    syncUserNotificationColumn(idsToDismiss, 'dismissed_by');
  };

  const transferStock = (sourceItemId: string, targetStore: string, quantity: number, catatan?: string) => {
    if (!user || user.role !== 'Ketua Bengkel') return;

    const source = items.find(i => i.id === sourceItemId);
    if (!source || source.workshop !== user.workshop || quantity <= 0 || quantity > source.quantity) return;

    // 1. Deduct from source — ONLY reduce `quantity` (baki), `totalQuantity` (jumlah asal) KEKAL
    const updatedSource: InventoryItem = {
      ...source,
      quantity: Math.max(0, source.quantity - quantity),
    };

    // 2. Try to find existing matching item in target store (same SKU, or fallback by normalized name)
    const normalizedSourceName = source.name.trim().toLowerCase();
    const existingTarget =
      items.find(
        i => i.store === targetStore && i.workshop === source.workshop && i.sku === source.sku
      ) ||
      items.find(
        i =>
          i.store === targetStore &&
          i.workshop === source.workshop &&
          i.name.trim().toLowerCase() === normalizedSourceName
      );

    if (existingTarget) {
      const newQuantity = existingTarget.quantity + quantity;
      const newTotalQuantity = Math.max(existingTarget.totalQuantity + quantity, newQuantity);
      const updatedTarget: InventoryItem = {
        ...existingTarget,
        quantity: newQuantity,
        totalQuantity: newTotalQuantity,
      };

      setItems(prev =>
        prev.map(i => {
          if (i.id === sourceItemId) return updatedSource;
          if (i.id === existingTarget.id) return updatedTarget;
          return i;
        })
      );

      if (isSupabaseConfigured) {
        supabase
          .from('kv_inventory_items')
          .upsert([mapItemToDb(updatedSource), mapItemToDb(updatedTarget)], { onConflict: 'id' })
          .then(({ error }) => {
            if (error) {
              console.error('[Supabase] Transfer stock upsert error:', error.message);
              syncAllFromSupabase();
            }
          });
      }
    } else {
      const newTargetItem: InventoryItem = {
        ...source,
        id: generateId(),
        store: targetStore,
        quantity,
        totalQuantity: quantity,
      };

      setItems(prev => [
        ...prev.map(i => (i.id === sourceItemId ? updatedSource : i)),
        newTargetItem,
      ]);

      if (isSupabaseConfigured) {
        supabase
          .from('kv_inventory_items')
          .upsert([mapItemToDb(updatedSource), mapItemToDb(newTargetItem)], { onConflict: 'id' })
          .then(({ error }) => {
            if (error) {
              console.error('[Supabase] Transfer stock insert error:', error.message);
              syncAllFromSupabase();
            }
          });
      }
    }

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
    if (!user || (user.role !== 'Ketua Bengkel' && user.role !== 'PIC')) return;
    const source = items.find(i => i.id === sourceItemId);
    if (!source || source.workshop !== user.workshop || quantity <= 0 || quantity > source.quantity) return;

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
        if (error) {
          console.error('[Supabase] Pending transfer insert error:', error.message);
          setPendingTransfers(prev => prev.filter(t => t.id !== transfer.id));
          showToast(`Gagal menghantar permohonan pindahan: ${error.message}`, 'error');
        }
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
    if (!user || user.role !== 'Ketua Bengkel') return;
    const transfer = pendingTransfers.find(t => t.id === transferId);
    if (!transfer || transfer.workshop !== user.workshop || transfer.status !== 'Menunggu Kelulusan') return;

    // Execute the actual stock transfer
    transferStock(transfer.sourceItemId, transfer.targetStore, transfer.quantity, transfer.catatan);

    // Mark as Diluluskan
    setPendingTransfers(prev =>
      prev.map(t => t.id === transferId ? { ...t, status: 'Diluluskan' } : t)
    );
    if (isSupabaseConfigured) {
      supabase
        .from('kv_pending_transfers')
        .update({ status: 'Diluluskan' })
        .eq('id', transferId)
        .eq('workshop', user.workshop)
        .then(({ error }) => {
          if (error) {
            console.error('[Supabase] Approve transfer error:', error.message);
            syncAllFromSupabase();
          }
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
        .eq('workshop', user.workshop)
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
    if (!user || user.role !== 'Ketua Bengkel') return;
    const transfer = pendingTransfers.find(t => t.id === transferId);
    if (!transfer || transfer.workshop !== user.workshop || transfer.status !== 'Menunggu Kelulusan') return;
    setPendingTransfers(prev =>
      prev.map(t => t.id === transferId ? { ...t, status: 'Ditolak' } : t)
    );
    if (isSupabaseConfigured) {
      supabase
        .from('kv_pending_transfers')
        .update({ status: 'Ditolak' })
        .eq('id', transferId)
        .eq('workshop', user.workshop)
        .then(({ error }) => {
          if (error) {
            console.error('[Supabase] Reject transfer error:', error.message);
            syncAllFromSupabase();
          }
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
        readNotificationIds,
        dismissedNotificationIds,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        transferStock,
        requestTransfer,
        approveTransfer,
        rejectTransfer,
        theme,
        toggleTheme,
        showToast,
      }}
    >
      {children}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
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