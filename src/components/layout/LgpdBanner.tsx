'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

const STORAGE_KEY = 'bolanarede_lgpd_consent';

const subscribeConsent = (onChange: () => void) => {
  window.addEventListener('storage', onChange);
  return () => window.removeEventListener('storage', onChange);
};

export function LgpdBanner() {
  const [dismissed, setDismissed] = useState(false);
  const needsConsent = useSyncExternalStore(
    subscribeConsent,
    () => !localStorage.getItem(STORAGE_KEY),
    () => false,
  );
  const visible = needsConsent && !dismissed;

  useEffect(() => {
    if (visible) document.body.classList.add('lgpd-open');
    return () => document.body.classList.remove('lgpd-open');
  }, [visible]);

  function accept() {
    localStorage.setItem(STORAGE_KEY, 'accepted');
    (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag?.('consent', 'update', { analytics_storage: 'granted' });
    setDismissed(true);
    document.body.classList.remove('lgpd-open');
  }

  function decline() {
    localStorage.setItem(STORAGE_KEY, 'declined');
    (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag?.('consent', 'update', { analytics_storage: 'denied', ad_storage: 'denied' });
    setDismissed(true);
    document.body.classList.remove('lgpd-open');
  }

  if (!visible) return null;

  return (
    <div className="fixed bottom-2 left-2 right-2 sm:bottom-4 sm:left-6 sm:right-auto sm:max-w-md z-40 bg-card/95 border border-border rounded-3xl p-3 shadow-2xl backdrop-blur-xl text-xs text-muted-foreground flex flex-col gap-2.5">
      <p className="flex-1 leading-snug">
        Usamos cookies essenciais e métricas para melhorar sua experiência no Bola na Rede. Veja nossa{' '}
        <a href="/privacidade" className="text-emerald-400 underline font-semibold">
          Política de Privacidade
        </a>
        .
      </p>
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={decline}
          className="px-3.5 min-h-11 rounded-full border border-border text-foreground font-bold active:bg-secondary transition-colors"
        >
          Recusar
        </button>
        <button
          onClick={accept}
          className="px-3.5 min-h-11 rounded-full bg-emerald-500 hover:bg-emerald-400 text-emerald-950 font-black transition-colors"
        >
          Aceitar
        </button>
      </div>
    </div>
  );
}
