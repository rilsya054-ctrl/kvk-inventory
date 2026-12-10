import React from 'react';
import { useLanguage } from '../context/LanguageContext';

interface LanguageToggleProps {
  compact?: boolean;
  id?: string;
}

export const LanguageToggle: React.FC<LanguageToggleProps> = ({ compact = false, id }) => {
  const { lang, setLang, toggleLang } = useLanguage();

  if (compact) {
    return (
      <button
        type="button"
        id={id}
        onClick={toggleLang}
        title={lang === 'ms' ? 'Switch to English' : 'Tukar ke Bahasa Melayu'}
        aria-label={lang === 'ms' ? 'Switch to English' : 'Tukar ke Bahasa Melayu'}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '0.25rem',
          padding: '0 0.55rem',
          height: '38px',
          borderRadius: '0.5rem',
          background: 'rgba(30, 41, 59, 0.85)',
          border: '1px solid #334155',
          color: '#e2e8f0',
          fontSize: '0.72rem',
          fontWeight: 700,
          letterSpacing: '0.03em',
          cursor: 'pointer',
          flexShrink: 0,
          whiteSpace: 'nowrap',
        }}
      >
        <span>🌐</span>
        <span>{lang.toUpperCase()}</span>
      </button>
    );
  }

  return (
    <div
      id={id}
      role="group"
      aria-label="Language toggle"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        background: 'rgba(15, 23, 42, 0.72)',
        border: '1px solid var(--card-border)',
        borderRadius: '999px',
        padding: '2px',
        gap: '2px',
        backdropFilter: 'blur(8px)',
      }}
    >
      <button
        type="button"
        onClick={() => setLang('ms')}
        style={{
          border: 'none',
          borderRadius: '999px',
          padding: '0.28rem 0.6rem',
          fontSize: '0.72rem',
          fontWeight: 700,
          cursor: 'pointer',
          background: lang === 'ms' ? 'linear-gradient(135deg, #4f46e5, #6366f1)' : 'transparent',
          color: lang === 'ms' ? '#ffffff' : 'var(--text-secondary)',
          transition: 'all 0.15s ease',
        }}
      >
        BM
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        style={{
          border: 'none',
          borderRadius: '999px',
          padding: '0.28rem 0.6rem',
          fontSize: '0.72rem',
          fontWeight: 700,
          cursor: 'pointer',
          background: lang === 'en' ? 'linear-gradient(135deg, #0891b2, #06b6d4)' : 'transparent',
          color: lang === 'en' ? '#ffffff' : 'var(--text-secondary)',
          transition: 'all 0.15s ease',
        }}
      >
        EN
      </button>
    </div>
  );
};
