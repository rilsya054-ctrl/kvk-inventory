import React from 'react';

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

const TOAST_STYLES: Record<ToastType, { bg: string; border: string; icon: string; accent: string }> = {
  success: {
    bg: 'rgba(6, 78, 59, 0.94)',
    border: 'rgba(16, 185, 129, 0.45)',
    icon: '✅',
    accent: '#34d399',
  },
  error: {
    bg: 'rgba(127, 29, 29, 0.94)',
    border: 'rgba(239, 68, 68, 0.5)',
    icon: '⚠️',
    accent: '#fca5a5',
  },
  info: {
    bg: 'rgba(15, 23, 42, 0.94)',
    border: 'rgba(56, 189, 248, 0.45)',
    icon: 'ℹ️',
    accent: '#7dd3fc',
  },
};

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      style={{
        position: 'fixed',
        top: '1rem',
        right: '1rem',
        zIndex: 9999,
        display: 'flex',
        flexDirection: 'column',
        gap: '0.6rem',
        maxWidth: 'min(380px, calc(100vw - 2rem))',
        pointerEvents: 'none',
      }}
    >
      {toasts.map((toast) => {
        const style = TOAST_STYLES[toast.type];
        return (
          <div
            key={toast.id}
            role="status"
            style={{
              pointerEvents: 'auto',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.65rem',
              padding: '0.8rem 0.95rem',
              borderRadius: '0.75rem',
              background: style.bg,
              border: `1px solid ${style.border}`,
              color: '#f8fafc',
              boxShadow: '0 12px 28px rgba(0, 0, 0, 0.35)',
              backdropFilter: 'blur(10px)',
              fontSize: '0.84rem',
              lineHeight: 1.45,
              animation: 'fadeIn 0.2s ease-out',
            }}
          >
            <span style={{ fontSize: '1rem', lineHeight: 1.2, flexShrink: 0 }}>{style.icon}</span>
            <div style={{ flex: 1, wordBreak: 'break-word' }}>{toast.message}</div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Tutup notifikasi"
              style={{
                background: 'transparent',
                border: 'none',
                color: style.accent,
                cursor: 'pointer',
                fontSize: '1.05rem',
                lineHeight: 1,
                padding: '0 0.15rem',
                flexShrink: 0,
              }}
            >
              &times;
            </button>
          </div>
        );
      })}
    </div>
  );
};
