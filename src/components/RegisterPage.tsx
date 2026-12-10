import React, { useState, useRef, useEffect } from 'react';
import { useInventory } from '../context/InventoryContext';
import { useLanguage } from '../context/LanguageContext';
import { translateRole, translateWorkshop } from '../utils/i18n';
import { LanguageToggle } from './LanguageToggle';
import type { UserRole, WorkshopType, UserAccount } from '../types';

export const RegisterPage: React.FC = () => {
  const { t, lang } = useLanguage();
  const {
    userAccounts,
    pendingGoogleUser,
    loginWithPin,
    loginWithGoogle,
    linkGoogleAccount,
    createGoogleProfile,
    registerNewAccount,
    logout,
    theme,
    toggleTheme,
  } = useInventory();

  // ── Tabs Navigasi: 'login' (Lalai / Default) | 'register' ──
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');

  // ── State Log Masuk (Autocomplete Search & PIN) ──
  const [searchName, setSearchName] = useState('');
  const [selectedAccount, setSelectedAccount] = useState<UserAccount | null>(null);
  const [loginPin, setLoginPin] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [loginError, setLoginError] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);
  const pinInputRef = useRef<HTMLInputElement>(null);

  // ── State Daftar Akaun Baharu ──
  const [regName, setRegName] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('Pensyarah');
  const [regWorkshop, setRegWorkshop] = useState<WorkshopType>('Perakaunan');
  const [regPin, setRegPin] = useState('');
  const [regPasscode, setRegPasscode] = useState('');
  const [regError, setRegError] = useState('');
  const [regSuccess, setRegSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // ── State Onboarding / Pautan Google OAuth ──
  const [googleMode, setGoogleMode] = useState<'new' | 'link'>('new');
  const [googleName, setGoogleName] = useState('');
  const [googleRole, setGoogleRole] = useState<UserRole>('Pensyarah');
  const [googleWorkshop, setGoogleWorkshop] = useState<WorkshopType>('Perakaunan');
  const [googlePin, setGooglePin] = useState('');
  const [googlePasscode, setGooglePasscode] = useState('');
  const [linkAccountName, setLinkAccountName] = useState('');
  const [linkSelectedAccount, setLinkSelectedAccount] = useState<UserAccount | null>(null);
  const [isLinkDropdownOpen, setIsLinkDropdownOpen] = useState(false);
  const linkDropdownRef = useRef<HTMLDivElement>(null);
  const [linkPin, setLinkPin] = useState('');
  const linkPinInputRef = useRef<HTMLInputElement>(null);
  const [googleError, setGoogleError] = useState('');

  useEffect(() => {
    if (pendingGoogleUser?.fullName && !googleName) {
      setGoogleName(pendingGoogleUser.fullName);
    }
  }, [pendingGoogleUser, googleName]);

  // Tutup dropdown autocomplete apabila klik di luar
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
      if (linkDropdownRef.current && !linkDropdownRef.current.contains(e.target as Node)) {
        setIsLinkDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Tapis senarai pengguna untuk Autocomplete Carian Pintar
  const filteredUsers = userAccounts.filter(acc => {
    if (!searchName.trim()) return true;
    const term = searchName.toLowerCase().trim();
    return (
      acc.name.toLowerCase().includes(term) ||
      acc.workshop.toLowerCase().includes(term) ||
      acc.role.toLowerCase().includes(term)
    );
  });

  const filteredLinkUsers = userAccounts.filter(acc => {
    if (!linkAccountName.trim()) return true;
    const term = linkAccountName.toLowerCase().trim();
    return (
      acc.name.toLowerCase().includes(term) ||
      acc.workshop.toLowerCase().includes(term) ||
      acc.role.toLowerCase().includes(term)
    );
  });

  const handleSelectLinkUser = (account: UserAccount) => {
    setLinkSelectedAccount(account);
    setLinkAccountName(account.name);
    setIsLinkDropdownOpen(false);
    setGoogleError('');
    setTimeout(() => {
      linkPinInputRef.current?.focus();
    }, 100);
  };

  const handleSelectUser = (account: UserAccount) => {
    setSelectedAccount(account);
    setSearchName(account.name);
    setIsDropdownOpen(false);
    setLoginError('');
    // Fokus automatik ke ruang PIN selepas memilih nama
    setTimeout(() => {
      pinInputRef.current?.focus();
    }, 100);
  };

  const handleClearSelectedUser = () => {
    setSelectedAccount(null);
    setSearchName('');
    setLoginPin('');
    setLoginError('');
    setIsDropdownOpen(true);
  };

  // ── Pengendali Log Masuk ──
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setLoginError('');

    const targetName = selectedAccount ? selectedAccount.name : searchName.trim();
    if (!targetName) {
      setLoginError('Sila pilih atau taip nama anda.');
      return;
    }

    if (!loginPin || loginPin.length !== 4) {
      setLoginError('Sila masukkan PIN 4-Digit yang sah.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await loginWithPin(targetName, loginPin);
      if (!result.success) {
        setLoginError(result.message || 'Log masuk gagal. Sila semak PIN anda.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Pengendali Pendaftaran Akaun Baharu ──
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setRegError('');
    setRegSuccess('');

    if (!regName.trim()) {
      setRegError('Sila masukkan nama penuh anda.');
      return;
    }

    if (!regPin || regPin.length !== 4 || !/^\d{4}$/.test(regPin)) {
      setRegError('PIN mestilah tepat 4-digit nombor.');
      return;
    }

    // Kawalan Keselamatan: Master Passcode untuk Ketua Bengkel & PIC (disahkan di server)
    if (regRole === 'Ketua Bengkel' || regRole === 'PIC') {
      if (!regPasscode.trim()) {
        setRegError('Sila masukkan Kunci Pengesahan Bengkel (Master Passcode).');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const result = await registerNewAccount(
        regName.trim(),
        regRole,
        regWorkshop,
        regPin,
        regPasscode.trim() || undefined
      );
      if (!result.success) {
        setRegError(result.message || 'Pendaftaran gagal.');
      } else {
        setRegSuccess('Pendaftaran berjaya! Mengarahkan ke Dashboard...');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Pengendali Google OAuth ──
  const handleGoogleLoginClick = async () => {
    if (isSubmitting) return;
    setLoginError('');
    setRegError('');
    setIsSubmitting(true);
    try {
      const res = await loginWithGoogle();
      if (!res.success) {
        if (activeTab === 'login') {
          setLoginError(res.message || 'Log masuk Google gagal.');
        } else {
          setRegError(res.message || 'Log masuk Google gagal.');
        }
        setIsSubmitting(false);
      }
    } catch {
      setIsSubmitting(false);
    }
  };

  const handleLinkGoogleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setGoogleError('');
    const targetName = (linkSelectedAccount?.name || linkAccountName).trim();
    if (!targetName) {
      setGoogleError('Sila pilih nama akaun sedia ada anda.');
      return;
    }
    if (!/^\d{4}$/.test(linkPin)) {
      setGoogleError('PIN mestilah tepat 4-digit nombor.');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await linkGoogleAccount(targetName, linkPin);
      if (!res.success) {
        setGoogleError(res.message || 'Gagal memautkan akaun Google.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCreateGoogleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setGoogleError('');
    if (!googleName.trim()) {
      setGoogleError('Sila masukkan nama penuh anda.');
      return;
    }
    if (googlePin.trim() && !/^\d{4}$/.test(googlePin.trim())) {
      setGoogleError('PIN mestilah tepat 4-digit nombor.');
      return;
    }
    if ((googleRole === 'Ketua Bengkel' || googleRole === 'PIC') && !googlePasscode.trim()) {
      setGoogleError('Sila masukkan Kunci Pengesahan Bengkel (Master Passcode).');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await createGoogleProfile(
        googleName.trim(),
        googleRole,
        googleWorkshop,
        googlePin.trim() || undefined,
        googlePasscode.trim() || undefined
      );
      if (!res.success) {
        setGoogleError(res.message || 'Gagal mencipta profil Google.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderGoogleDividerAndButton = (btnId: string) => (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', margin: '0.35rem 0 0.15rem 0' }}>
        <div style={{ flex: 1, height: '1px', background: 'var(--card-border)' }} />
        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 500 }}>{t('auth_or')}</span>
        <div style={{ flex: 1, height: '1px', background: 'var(--card-border)' }} />
      </div>
      <button
        id={btnId}
        type="button"
        onClick={handleGoogleLoginClick}
        disabled={isSubmitting}
        className="btn btn-secondary"
        style={{
          width: '100%',
          minHeight: '44px',
          padding: '0.7rem 1rem',
          fontSize: '0.9rem',
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.6rem',
          borderRadius: '10px',
        }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z" />
          <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z" />
          <path fill="#FBBC05" d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z" />
          <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z" />
        </svg>
        <span>{t('auth_google_continue')}</span>
      </button>
    </>
  );

  return (
    <div className="auth-wrapper" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem', position: 'relative' }}>
      <div className="floating-theme-toggle" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <LanguageToggle id="lang-toggle-auth" />
        <button
          type="button"
          id="theme-toggle-auth-btn"
          onClick={toggleTheme}
          title={theme === 'light' ? 'Tukar ke Mod Malam' : 'Tukar ke Mod Cerah'}
          aria-label={theme === 'light' ? 'Tukar ke Mod Malam' : 'Tukar ke Mod Cerah'}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '36px',
            height: '36px',
            borderRadius: '0.5rem',
            background: theme === 'light' ? 'rgba(15, 23, 42, 0.08)' : '#1e293b',
            border: theme === 'light' ? '1px solid rgba(15, 23, 42, 0.15)' : '1px solid #334155',
            color: '#facc15',
            cursor: 'pointer',
            flexShrink: 0,
            fontSize: '1.05rem',
            lineHeight: 1,
            transition: 'background 0.15s ease, transform 0.15s ease',
          }}
        >
          {theme === 'light' ? '☀️' : '🌙'}
        </button>
      </div>
      <div className="auth-card glass-panel" style={{ width: '100%', maxWidth: '520px', borderRadius: '18px', padding: '2.25rem', boxShadow: '0 20px 50px rgba(0, 0, 0, 0.4)' }}>
        
        {/* Header Logo & Tajuk */}
        <div className="auth-header" style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <img
            src="/kv-inventori-logo.jpg"
            alt="Logo KV Inventori"
            style={{
              width: '72px',
              height: '72px',
              borderRadius: '12px',
              objectFit: 'cover',
              margin: '0 auto 0.75rem auto',
              display: 'block',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
            }}
          />
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, margin: '0 0 0.4rem 0', background: 'linear-gradient(135deg, #a5b4fc, #38bdf8)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            {t('app_title')}
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', margin: 0 }}>
            {t('app_subtitle')}
          </p>
        </div>

        {/* ── 0. BORANG ONBOARDING / PAUTAN GOOGLE OAUTH (JIKA BELUM DIPAUTKAN) ── */}
        {pendingGoogleUser ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              padding: '0.75rem 1rem',
              borderRadius: '10px',
              background: 'rgba(99, 102, 241, 0.12)',
              border: '1px solid rgba(99, 102, 241, 0.3)',
              flexWrap: 'wrap',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
                {pendingGoogleUser.avatarUrl && (
                  <img
                    src={pendingGoogleUser.avatarUrl}
                    alt="Google Avatar"
                    style={{ width: '36px', height: '36px', borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                  />
                )}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                    {t('auth_google_verified')}
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', wordBreak: 'break-word' }}>
                    {pendingGoogleUser.email}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="btn btn-secondary"
                style={{ fontSize: '0.76rem', padding: '0.4rem 0.75rem', minHeight: '36px' }}
              >
                {t('auth_google_signout')}
              </button>
            </div>

            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              background: 'rgba(15, 23, 42, 0.6)',
              borderRadius: '10px',
              padding: '0.3rem',
              gap: '0.3rem',
              border: '1px solid rgba(255, 255, 255, 0.08)',
            }}>
              <button
                type="button"
                onClick={() => { setGoogleMode('new'); setGoogleError(''); }}
                style={{
                  padding: '0.6rem 0.5rem',
                  borderRadius: '8px',
                  border: 'none',
                  fontSize: '0.82rem',
                  fontWeight: googleMode === 'new' ? 700 : 500,
                  background: googleMode === 'new' ? 'linear-gradient(135deg, #0891b2, #06b6d4)' : 'transparent',
                  color: googleMode === 'new' ? '#ffffff' : 'var(--text-secondary)',
                  cursor: 'pointer',
                }}
              >
                📝 {t('auth_google_tab_new')}
              </button>
              <button
                type="button"
                onClick={() => { setGoogleMode('link'); setGoogleError(''); }}
                style={{
                  padding: '0.6rem 0.5rem',
                  borderRadius: '8px',
                  border: 'none',
                  fontSize: '0.82rem',
                  fontWeight: googleMode === 'link' ? 700 : 500,
                  background: googleMode === 'link' ? 'linear-gradient(135deg, #4f46e5, #6366f1)' : 'transparent',
                  color: googleMode === 'link' ? '#ffffff' : 'var(--text-secondary)',
                  cursor: 'pointer',
                }}
              >
                🔗 {t('auth_google_tab_link')}
              </button>
            </div>

            {googleError && (
              <div style={{
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                borderRadius: '8px',
                padding: '0.75rem 1rem',
                color: '#fca5a5',
                fontSize: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
              }}>
                <span>⚠️</span>
                <span>{googleError}</span>
              </div>
            )}

            {googleMode === 'link' ? (
              <form onSubmit={handleLinkGoogleSubmit} className="auth-form" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                <div className="form-group" style={{ position: 'relative', width: '100%', boxSizing: 'border-box' }} ref={linkDropdownRef}>
                  <label htmlFor="google-link-name" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    {t('auth_google_select_account')}
                  </label>
                  <div style={{ position: 'relative', width: '100%', boxSizing: 'border-box' }}>
                    <input
                      id="google-link-name"
                      type="text"
                      className="input-field"
                      placeholder={t('auth_google_search_placeholder')}
                      value={linkAccountName}
                      autoComplete="off"
                      onChange={(e) => {
                        setLinkAccountName(e.target.value);
                        setLinkSelectedAccount(null);
                        setIsLinkDropdownOpen(true);
                        setGoogleError('');
                      }}
                      onFocus={() => setIsLinkDropdownOpen(true)}
                      style={{
                        width: '100%',
                        boxSizing: 'border-box',
                        paddingRight: linkSelectedAccount || linkAccountName ? '2.5rem' : '1rem',
                        paddingLeft: '1rem',
                        paddingTop: '0.75rem',
                        paddingBottom: '0.75rem',
                        fontSize: '0.9rem',
                      }}
                      required
                    />
                    {(linkSelectedAccount || linkAccountName) && (
                      <button
                        type="button"
                        onClick={() => {
                          setLinkSelectedAccount(null);
                          setLinkAccountName('');
                          setIsLinkDropdownOpen(true);
                        }}
                        style={{
                          position: 'absolute',
                          right: '10px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                          fontSize: '1rem',
                          padding: '0.2rem 0.4rem',
                          borderRadius: '4px',
                        }}
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  {linkSelectedAccount && (
                    <div style={{
                      marginTop: '0.5rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: 'rgba(99, 102, 241, 0.12)',
                      border: '1px solid rgba(99, 102, 241, 0.3)',
                      padding: '0.4rem 0.75rem',
                      borderRadius: '6px',
                      fontSize: '0.78rem',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <span style={{ color: '#818cf8', fontWeight: 700 }}>[{translateRole(lang, linkSelectedAccount.role)}]</span>
                        <span style={{ color: 'var(--text-secondary)' }}>•</span>
                        <span style={{ color: '#e2e8f0' }}>{translateWorkshop(lang, linkSelectedAccount.workshop)}</span>
                      </div>
                      <span style={{ color: '#34d399', fontWeight: 600 }}>{t('auth_selected_badge')}</span>
                    </div>
                  )}

                  {isLinkDropdownOpen && !linkSelectedAccount && (
                    <div style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      right: 0,
                      width: '100%',
                      boxSizing: 'border-box',
                      marginTop: '4px',
                      background: '#1e293b',
                      border: '1px solid rgba(255, 255, 255, 0.12)',
                      borderRadius: '8px',
                      boxShadow: '0 12px 30px rgba(0, 0, 0, 0.5)',
                      maxHeight: '220px',
                      overflowY: 'auto',
                      zIndex: 50,
                    }}>
                      {filteredLinkUsers.length === 0 ? (
                        <div style={{ padding: '0.85rem 1rem', fontSize: '0.82rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                          {t('auth_no_name_found', { query: linkAccountName })}
                        </div>
                      ) : (
                        filteredLinkUsers.map(userAcc => (
                          <div
                            key={userAcc.id}
                            onClick={() => handleSelectLinkUser(userAcc)}
                            style={{
                              padding: '0.65rem 1rem',
                              cursor: 'pointer',
                              borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              transition: 'background 0.15s ease',
                            }}
                            onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(99, 102, 241, 0.18)')}
                            onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                          >
                            <div>
                              <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#f8fafc' }}>
                                {userAcc.name}
                              </div>
                              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                                {translateWorkshop(lang, userAcc.workshop)}
                              </div>
                            </div>
                            <span style={{
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              padding: '0.15rem 0.45rem',
                              borderRadius: '4px',
                              background: userAcc.role === 'Ketua Bengkel' ? 'rgba(168, 85, 247, 0.2)' : userAcc.role === 'PIC' ? 'rgba(6, 182, 212, 0.2)' : 'rgba(148, 163, 184, 0.2)',
                              color: userAcc.role === 'Ketua Bengkel' ? '#c084fc' : userAcc.role === 'PIC' ? '#22d3ee' : '#94a3b8'
                            }}>
                              {translateRole(lang, userAcc.role)}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>

                <div className="form-group">
                  <label htmlFor="google-link-pin" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    {t('auth_google_link_pin_label')}
                  </label>
                  <input
                    id="google-link-pin"
                    ref={linkPinInputRef}
                    type="password"
                    maxLength={4}
                    className="input-field"
                    placeholder="••••"
                    value={linkPin}
                    onChange={(e) => setLinkPin(e.target.value.replace(/\D/g, ''))}
                    required
                    style={{ fontSize: '1.15rem', letterSpacing: '0.35em', textAlign: 'center' }}
                  />
                </div>

                <button
                  id="google-link-submit-btn"
                  type="submit"
                  disabled={isSubmitting}
                  className="btn"
                  style={{
                    width: '100%',
                    minHeight: '44px',
                    padding: '0.75rem',
                    fontSize: '0.95rem',
                    fontWeight: 700,
                    background: 'linear-gradient(135deg, #4f46e5, #6366f1)',
                    boxShadow: '0 4px 15px rgba(79, 70, 229, 0.4)',
                  }}
                >
                  {t('auth_google_link_btn')}
                </button>
              </form>
            ) : (
              <form onSubmit={handleCreateGoogleProfileSubmit} className="auth-form" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
                <div className="form-group">
                  <label htmlFor="google-new-name" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    {t('auth_reg_name_label')}
                  </label>
                  <input
                    id="google-new-name"
                    type="text"
                    className="input-field"
                    placeholder={t('auth_reg_name_placeholder')}
                    value={googleName}
                    onChange={(e) => setGoogleName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="google-new-role" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    {t('auth_reg_role_label')}
                  </label>
                  <select
                    id="google-new-role"
                    className="input-field select-field"
                    value={googleRole}
                    onChange={(e) => setGoogleRole(e.target.value as UserRole)}
                  >
                    <option value="Pensyarah">{t('auth_role_lecturer_opt')}</option>
                    <option value="PIC">{t('auth_role_pic_opt')}</option>
                    <option value="Ketua Bengkel">{t('auth_role_admin_opt')}</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="google-new-workshop" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    {t('auth_reg_workshop_label')}
                  </label>
                  <select
                    id="google-new-workshop"
                    className="input-field select-field"
                    value={googleWorkshop}
                    onChange={(e) => setGoogleWorkshop(e.target.value as WorkshopType)}
                  >
                    <option value="Perakaunan">{translateWorkshop(lang, 'Perakaunan')}</option>
                    <option value="Teknologi Penyejukan dan Penyamanan Udara">{translateWorkshop(lang, 'Teknologi Penyejukan dan Penyamanan Udara')}</option>
                    <option value="Teknologi Automotif">{translateWorkshop(lang, 'Teknologi Automotif')}</option>
                    <option value="Pengurusan Perniagaan">{translateWorkshop(lang, 'Pengurusan Perniagaan')}</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="google-new-pin" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    {t('auth_google_pin_optional')}
                  </label>
                  <input
                    id="google-new-pin"
                    type="password"
                    maxLength={4}
                    className="input-field"
                    placeholder={t('auth_google_pin_placeholder')}
                    value={googlePin}
                    onChange={(e) => setGooglePin(e.target.value.replace(/\D/g, ''))}
                    style={{ fontSize: '1rem', letterSpacing: '0.2em', textAlign: 'center' }}
                  />
                </div>

                {(googleRole === 'Ketua Bengkel' || googleRole === 'PIC') && (
                  <div className="form-group" style={{
                    background: 'rgba(245, 158, 11, 0.08)',
                    border: '1px solid rgba(245, 158, 11, 0.3)',
                    padding: '0.85rem',
                    borderRadius: '8px',
                  }}>
                    <label htmlFor="google-new-passcode" style={{ display: 'block', marginBottom: '0.35rem', fontWeight: 700, fontSize: '0.82rem', color: '#fbbf24' }}>
                      {t('auth_passcode_label')}
                    </label>
                    <input
                      id="google-new-passcode"
                      type="password"
                      className="input-field"
                      placeholder={t('auth_passcode_placeholder')}
                      value={googlePasscode}
                      onChange={(e) => setGooglePasscode(e.target.value)}
                      required
                    />
                  </div>
                )}

                <button
                  id="google-create-submit-btn"
                  type="submit"
                  disabled={isSubmitting}
                  className="btn"
                  style={{
                    width: '100%',
                    minHeight: '44px',
                    padding: '0.75rem',
                    fontSize: '0.95rem',
                    fontWeight: 700,
                    background: 'linear-gradient(135deg, #0891b2, #06b6d4)',
                    boxShadow: '0 4px 15px rgba(6, 182, 212, 0.35)',
                  }}
                >
                  {t('auth_google_save_btn')}
                </button>
              </form>
            )}
          </div>
        ) : (
        <>
        {/* ── 1. TABS NAVIGASI UTAMA [ Log Masuk ] | [ Daftar Akaun Baharu ] ── */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          background: 'rgba(15, 23, 42, 0.6)',
          borderRadius: '10px',
          padding: '0.3rem',
          gap: '0.3rem',
          marginBottom: '1.75rem',
          border: '1px solid rgba(255, 255, 255, 0.08)'
        }}>
          <button
            type="button"
            onClick={() => {
              setActiveTab('login');
              setLoginError('');
            }}
            style={{
              padding: '0.65rem 0.5rem',
              borderRadius: '8px',
              border: 'none',
              fontSize: '0.88rem',
              fontWeight: activeTab === 'login' ? 700 : 500,
              background: activeTab === 'login' ? 'linear-gradient(135deg, #4f46e5, #6366f1)' : 'transparent',
              color: activeTab === 'login' ? '#ffffff' : 'var(--text-secondary)',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              boxShadow: activeTab === 'login' ? '0 4px 15px rgba(79, 70, 229, 0.35)' : 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem'
            }}
          >
            <span>🔑</span> {t('auth_tab_login')}
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('register');
              setRegError('');
            }}
            style={{
              padding: '0.65rem 0.5rem',
              borderRadius: '8px',
              border: 'none',
              fontSize: '0.88rem',
              fontWeight: activeTab === 'register' ? 700 : 500,
              background: activeTab === 'register' ? 'linear-gradient(135deg, #0891b2, #06b6d4)' : 'transparent',
              color: activeTab === 'register' ? '#ffffff' : 'var(--text-secondary)',
              cursor: 'pointer',
              transition: 'all 0.2s ease',
              boxShadow: activeTab === 'register' ? '0 4px 15px rgba(6, 182, 212, 0.35)' : 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.4rem'
            }}
          >
            <span>📝</span> {t('auth_tab_register')}
          </button>
        </div>

        {/* ── 2. MOD LOG MASUK (CARIAN NAMA PINTAR + PIN) ── */}
        {activeTab === 'login' && (
          <form onSubmit={handleLoginSubmit} className="auth-form" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            
            {loginError && (
              <div style={{
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                borderRadius: '8px',
                padding: '0.75rem 1rem',
                color: '#fca5a5',
                fontSize: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}>
                <span>⚠️</span>
                <span>{loginError}</span>
              </div>
            )}

            {/* Ruang Carian Nama Pintar (Searchable Input / Autocomplete) */}
            <div className="form-group" style={{ position: 'relative', width: '100%', boxSizing: 'border-box' }} ref={dropdownRef}>
              <label htmlFor="search-name-input" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                {t('auth_name_label')}
              </label>
              
              <div style={{ position: 'relative', width: '100%', boxSizing: 'border-box' }}>
                <input
                  id="search-name-input"
                  type="text"
                  className="input-field"
                  placeholder={t('auth_name_placeholder')}
                  value={searchName}
                  autoComplete="off"
                  onChange={(e) => {
                    setSearchName(e.target.value);
                    setSelectedAccount(null);
                    setIsDropdownOpen(true);
                    setLoginError('');
                  }}
                  onFocus={() => setIsDropdownOpen(true)}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    paddingRight: selectedAccount || searchName ? '2.5rem' : '1rem',
                    paddingLeft: '1rem',
                    paddingTop: '0.75rem',
                    paddingBottom: '0.75rem',
                    fontSize: '0.9rem'
                  }}
                  required
                />
                
                {(selectedAccount || searchName) && (
                  <button
                    type="button"
                    onClick={handleClearSelectedUser}
                    title="Padam carian"
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-muted)',
                      cursor: 'pointer',
                      fontSize: '1rem',
                      padding: '0.2rem 0.4rem',
                      borderRadius: '4px'
                    }}
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Lencana Maklumat Pengguna yang Dipilih */}
              {selectedAccount && (
                <div style={{
                  marginTop: '0.5rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: 'rgba(99, 102, 241, 0.12)',
                  border: '1px solid rgba(99, 102, 241, 0.3)',
                  padding: '0.4rem 0.75rem',
                  borderRadius: '6px',
                  fontSize: '0.78rem'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <span style={{ color: '#818cf8', fontWeight: 700 }}>[{translateRole(lang, selectedAccount.role)}]</span>
                    <span style={{ color: 'var(--text-secondary)' }}>•</span>
                    <span style={{ color: '#e2e8f0' }}>{translateWorkshop(lang, selectedAccount.workshop)}</span>
                  </div>
                  <span style={{ color: '#34d399', fontWeight: 600 }}>{t('auth_selected_badge')}</span>
                </div>
              )}

              {/* Senarai Dropdown Autocomplete Real-time */}
              {isDropdownOpen && !selectedAccount && (
                <div style={{
                  position: 'absolute',
                  top: '100%',
                  left: 0,
                  right: 0,
                  width: '100%',
                  boxSizing: 'border-box',
                  marginTop: '4px',
                  background: '#1e293b',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  borderRadius: '8px',
                  boxShadow: '0 12px 30px rgba(0, 0, 0, 0.5)',
                  maxHeight: '220px',
                  overflowY: 'auto',
                  zIndex: 50,
                }}>
                  {filteredUsers.length === 0 ? (
                    <div style={{ padding: '0.85rem 1rem', fontSize: '0.82rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                      {t('auth_no_name_found', { query: searchName })}
                    </div>
                  ) : (
                    filteredUsers.map(userAcc => (
                      <div
                        key={userAcc.id}
                        onClick={() => handleSelectUser(userAcc)}
                        style={{
                          padding: '0.65rem 1rem',
                          cursor: 'pointer',
                          borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          transition: 'background 0.15s ease',
                        }}
                        onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(99, 102, 241, 0.18)')}
                        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: '0.88rem', color: '#f8fafc' }}>
                            {userAcc.name}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                            {translateWorkshop(lang, userAcc.workshop)}
                          </div>
                        </div>
                        <span style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '0.15rem 0.45rem',
                          borderRadius: '4px',
                          background: userAcc.role === 'Ketua Bengkel' ? 'rgba(168, 85, 247, 0.2)' : userAcc.role === 'PIC' ? 'rgba(6, 182, 212, 0.2)' : 'rgba(148, 163, 184, 0.2)',
                          color: userAcc.role === 'Ketua Bengkel' ? '#c084fc' : userAcc.role === 'PIC' ? '#22d3ee' : '#94a3b8'
                        }}>
                          {translateRole(lang, userAcc.role)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Ruang PIN 4-Digit */}
            <div className="form-group" style={{ width: '100%', boxSizing: 'border-box' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <label htmlFor="login-pin-input" style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  {t('auth_pin_label')}
                </label>
              </div>
              <input
                id="login-pin-input"
                ref={pinInputRef}
                type="password"
                maxLength={4}
                className="input-field"
                placeholder="••••"
                value={loginPin}
                onChange={(e) => setLoginPin(e.target.value.replace(/\D/g, ''))}
                required
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  fontSize: '1.25rem',
                  letterSpacing: '0.4em',
                  textAlign: 'center',
                  paddingTop: '0.65rem',
                  paddingBottom: '0.65rem',
                }}
              />
            </div>

            <button
              id="login-btn"
              type="submit"
              className="btn"
              style={{
                width: '100%',
                padding: '0.75rem',
                fontSize: '0.95rem',
                fontWeight: 700,
                marginTop: '0.5rem',
                background: 'linear-gradient(135deg, #4f46e5, #6366f1)',
                boxShadow: '0 4px 15px rgba(79, 70, 229, 0.4)'
              }}
            >
              {t('auth_login_btn')} <span>➔</span>
            </button>
            {renderGoogleDividerAndButton('google-login-btn')}
          </form>
        )}

        {/* ── 3. MOD DAFTAR AKAUN BAHARU (TERUS AKTIF) ── */}
        {activeTab === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="auth-form" style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            
            {regError && (
              <div style={{
                background: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                borderRadius: '8px',
                padding: '0.75rem 1rem',
                color: '#fca5a5',
                fontSize: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}>
                <span>⚠️</span>
                <span>{regError}</span>
              </div>
            )}

            {regSuccess && (
              <div style={{
                background: 'rgba(16, 185, 129, 0.15)',
                border: '1px solid rgba(16, 185, 129, 0.4)',
                borderRadius: '8px',
                padding: '0.75rem 1rem',
                color: '#6ee7b7',
                fontSize: '0.85rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}>
                <span>✓</span>
                <span>{regSuccess}</span>
              </div>
            )}

            {/* Nama Penuh */}
            <div className="form-group">
              <label htmlFor="reg-name-input" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                {t('auth_reg_name_label')}
              </label>
              <input
                id="reg-name-input"
                type="text"
                className="input-field"
                placeholder={t('auth_reg_name_placeholder')}
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                required
              />
            </div>

            {/* Peranan (Role) */}
            <div className="form-group">
              <label htmlFor="reg-role-select" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                {t('auth_reg_role_label')}
              </label>
              <select
                id="reg-role-select"
                className="input-field select-field"
                value={regRole}
                onChange={(e) => setRegRole(e.target.value as UserRole)}
              >
                <option value="Pensyarah">{t('auth_role_lecturer_opt')}</option>
                <option value="PIC">{t('auth_role_pic_opt')}</option>
                <option value="Ketua Bengkel">{t('auth_role_admin_opt')}</option>
              </select>
            </div>

            {/* Bengkel */}
            <div className="form-group">
              <label htmlFor="reg-workshop-select" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                {t('auth_reg_workshop_label')}
              </label>
              <select
                id="reg-workshop-select"
                className="input-field select-field"
                value={regWorkshop}
                onChange={(e) => setRegWorkshop(e.target.value as WorkshopType)}
              >
                <option value="Perakaunan">{translateWorkshop(lang, 'Perakaunan')}</option>
                <option value="Teknologi Penyejukan dan Penyamanan Udara">{translateWorkshop(lang, 'Teknologi Penyejukan dan Penyamanan Udara')}</option>
                <option value="Teknologi Automotif">{translateWorkshop(lang, 'Teknologi Automotif')}</option>
                <option value="Pengurusan Perniagaan">{translateWorkshop(lang, 'Pengurusan Perniagaan')}</option>
              </select>
            </div>

            {/* Cipta PIN 4-Digit Peribadi */}
            <div className="form-group">
              <label htmlFor="reg-pin-input" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                {t('auth_reg_pin_label')}
              </label>
              <input
                id="reg-pin-input"
                type="password"
                maxLength={4}
                className="input-field"
                placeholder={t('auth_reg_pin_placeholder')}
                value={regPin}
                onChange={(e) => setRegPin(e.target.value.replace(/\D/g, ''))}
                required
                style={{ fontSize: '1.1rem', letterSpacing: '0.3em', textAlign: 'center' }}
              />
              <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: '0.2rem', display: 'block' }}>
                {t('auth_reg_pin_help')}
              </span>
            </div>

            {/* KAWALAN KESELAMATAN (Master Passcode untuk PIC / Ketua Bengkel) */}
            {(regRole === 'Ketua Bengkel' || regRole === 'PIC') && (
              <div className="form-group" style={{
                background: 'rgba(245, 158, 11, 0.08)',
                border: '1px solid rgba(245, 158, 11, 0.3)',
                padding: '0.85rem',
                borderRadius: '8px'
              }}>
                <label htmlFor="reg-passcode-input" style={{ display: 'block', marginBottom: '0.35rem', fontWeight: 700, fontSize: '0.82rem', color: '#fbbf24' }}>
                  {t('auth_passcode_label')}
                </label>
                <input
                  id="reg-passcode-input"
                  type="password"
                  className="input-field"
                  placeholder={t('auth_passcode_placeholder')}
                  value={regPasscode}
                  onChange={(e) => setRegPasscode(e.target.value)}
                  required
                />
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '0.25rem', display: 'block' }}>
                  {t('auth_passcode_help')}
                </span>
              </div>
            )}

            <button
              id="register-submit-btn"
              type="submit"
              className="btn"
              style={{
                width: '100%',
                padding: '0.75rem',
                fontSize: '0.95rem',
                fontWeight: 700,
                marginTop: '0.5rem',
                background: 'linear-gradient(135deg, #0891b2, #06b6d4)',
                boxShadow: '0 4px 15px rgba(6, 182, 212, 0.35)'
              }}
            >
              {t('auth_register_btn')} <span>➔</span>
            </button>
            {renderGoogleDividerAndButton('google-register-btn')}
          </form>
        )}
        </>
        )}
      </div>
    </div>
  );
};
