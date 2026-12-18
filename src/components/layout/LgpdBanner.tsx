'use client';

import { useEffect, useState } from 'react';

const STORAGE_KEY = 'bolanarede_lgpd_consent';

export function LgpdBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem(STORAGE_KEY)) {
      setVisible(true);
      document.body.classList.add('lgpd-open');
    }
    return () => document.body.classList.remove('lgpd-open');
  }, []);

  function accept() {
    localStorage.setItem(STORAGE_KEY, 'accepted');
    (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag?.('consent', 'update', { analytics_storage: 'granted' });
    setVisible(false);
    document.body.classList.remove('lgpd-open');
  }

  function decline() {
    localStorage.setItem(STORAGE_KEY, 'declined');
    (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag?.('consent', 'update', { analytics_storage: 'denied', ad_storage: 'denied' });
    setVisible(false);
    document.body.classList.remove('lgpd-open');
  }

  if (!visible) return null;

  return (
    <div className="fixed bottom-2 left-2 right-2 sm:bottom-4 sm:left-6 sm:right-auto sm:max-w-md z-40 bg-slate-900/95 border border-white/15 rounded-2xl p-2.5 shadow-2xl backdrop-blur-md text-[11px] text-slate-300 flex items-center gap-3">
      <p className="flex-1 leading-snug">
        Usamos cookies essenciais e métricas para melhorar sua experiência no Bola na Rede. Veja nossa{' '}
        <a href="/privacidade" className="text-emerald-400 underline font-semibold">
          Política de Privacidade
        </a>
        .
      </p>
      <div className="flex flex-col gap-1.5 shrink-0">
        <button
          onClick={decline}
          className="px-3.5 min-h-[44px] rounded-lg border border-white/15 text-slate-300 hover:bg-white/10 transition-colors"
        >
          Recusar
        </button>
        <button
          onClick={accept}
          className="px-3.5 min-h-[44px] rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black font-semibold transition-colors"
        >
          Aceitar
        </button>
      </div>
    </div>
  );
}
