'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';

// NÃO importar de '@/store/saveFile' aqui: este banner vive no layout raiz
// e o import estático arrastava zod+lz-string (~126 KB) pro JS inicial de
// TODA rota, até /privacidade. O nome do evento é o mesmo de
// PERSIST_FAILURE_EVENT em saveFile.ts; a falha só nasce numa gravação
// depois do mount (a flag é em memória, reload zera), então ouvir o
// evento basta — sem baixar o módulo do save.
const PERSIST_FAILURE_EVENT = 'bola-na-rede:persist-failure';

/** Avisa quando o aparelho não conseguiu gravar a carreira (cota cheia). */
export function PersistFailureBanner() {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const onEvent = (e: Event) => setFailed(Boolean((e as CustomEvent).detail?.failed));
    window.addEventListener(PERSIST_FAILURE_EVENT, onEvent);
    return () => window.removeEventListener(PERSIST_FAILURE_EVENT, onEvent);
  }, []);
  if (!failed) return null;
  return (
    <div role="alert" className="fixed left-3 right-3 bottom-20 md:bottom-4 z-[70] rounded-2xl border border-red-500/60 bg-card p-3 shadow-2xl flex items-center gap-3">
      <p className="flex-1 text-xs font-bold">
        ⚠️ Não consegui salvar neste aparelho (espaço cheio). Exporte o backup agora para não perder a carreira.
      </p>
      <Link href="/dashboard#gestao" className="shrink-0 rounded-xl bg-red-600 text-white text-xs font-black px-3 min-h-[44px] flex items-center">
        Exportar
      </Link>
    </div>
  );
}
