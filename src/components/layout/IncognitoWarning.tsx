'use client';

// Aviso de aba anônima/privada (auditoria 21/12/2026): save mora no
// localStorage do aparelho; em aba anônima ele some ao fechar. Heurística
// de cota (src/lib/incognito.ts) — banner dispensável, nunca trava o jogo.
import React, { useEffect, useState } from 'react';
import { detectIncognito } from '@/lib/incognito';

export function IncognitoWarning() {
  const [show, setShow] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void detectIncognito().then((yes) => { if (!cancelled && yes) setShow(true); });
    return () => { cancelled = true; };
  }, []);

  if (!show || dismissed) return null;
  return (
    <div
      role="alert"
      className="fixed top-2 left-2 right-2 sm:left-auto sm:right-4 sm:max-w-sm z-[60] rounded-2xl border border-amber-500/50 bg-zinc-950/95 p-3.5 shadow-2xl text-xs text-amber-100 space-y-2"
    >
      <p className="leading-relaxed">
        <strong>🕵️ Parece aba anônima/privada.</strong> Sua carreira fica salva
        só neste aparelho — ao fechar esta aba, o save some. Pra não perder,
        jogue numa aba normal ou exporte o backup da carreira no painel.
      </p>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="w-full min-h-11 rounded-xl bg-amber-500 text-zinc-950 font-black cursor-pointer"
      >
        Entendi
      </button>
    </div>
  );
}
