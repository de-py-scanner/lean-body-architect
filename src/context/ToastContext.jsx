import { createContext, useContext, useState, useCallback, useRef, useEffect, useMemo } from 'react';

const ToastContext = createContext(null);

const TYPE_STYLES = {
  success: 'bg-emerald-900/95 border-emerald-500/70 text-emerald-50',
  error: 'bg-red-900/95 border-red-500/70 text-red-50',
  warning: 'bg-amber-900/95 border-amber-500/70 text-amber-50',
  info: 'bg-gray-900/95 border-blue-500/70 text-gray-50',
};

const ACTION_STYLES = {
  success: 'bg-emerald-600 hover:bg-emerald-500 text-white',
  error: 'bg-red-600 hover:bg-red-500 text-white',
  warning: 'bg-amber-600 hover:bg-amber-500 text-white',
  info: 'bg-blue-600 hover:bg-blue-500 text-white',
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast must be used within ToastProvider');
  }
  return ctx;
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, options = {}) => {
      const {
        type = 'info',
        actionLabel = null,
        onAction = null,
        duration = options.actionLabel ? 6000 : 4000,
      } = options;

      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const toast = { id, message, type, actionLabel, onAction };

      setToasts((prev) => [...prev.slice(-3), toast]);

      if (duration > 0) {
        const timer = setTimeout(() => {
          dismissToast(id);
        }, duration);
        timersRef.current.set(id, timer);
      }

      return id;
    },
    [dismissToast]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const value = useMemo(
    () => ({ showToast, dismissToast }),
    [showToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl border shadow-xl backdrop-blur-sm text-sm transition-all ${
              TYPE_STYLES[t.type] || TYPE_STYLES.info
            }`}
          >
            <span className="font-medium leading-snug break-words">{t.message}</span>
            <div className="flex items-center gap-2 shrink-0">
              {t.actionLabel && typeof t.onAction === 'function' && (
                <button
                  type="button"
                  onClick={() => {
                    t.onAction();
                    dismissToast(t.id);
                  }}
                  className={`px-2.5 py-1 rounded-md text-xs font-bold transition ${
                    ACTION_STYLES[t.type] || ACTION_STYLES.info
                  }`}
                >
                  {t.actionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Hinweis schließen"
                className="text-white/70 hover:text-white text-base leading-none px-1"
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};
