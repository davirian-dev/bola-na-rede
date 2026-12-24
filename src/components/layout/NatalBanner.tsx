'use client';

import { useState, useSyncExternalStore } from 'react';

// natal-2026: faixa reversível 24-25/12 America/Sao_Paulo; remover em 26/12.
// Bug S23+ (24/12): a versão anterior era um script com faixa fixa que
// cobria conteúdo/CTA ao rolar (e inserir nó solto no body quebrava a
// hidratação). Agora é componente React em fluxo no topo: empurra o
// conteúdo pra baixo e rola junto com a página, sem sobrepor nada.
const subscribe = () => () => {};

function isNatal(): boolean {
  try {
    const p = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    return p === '2026-12-24' || p === '2026-12-25';
  } catch {
    return false;
  }
}

export function NatalBanner() {
  const [dismissed, setDismissed] = useState(false);
  const natal = useSyncExternalStore(subscribe, isNatal, () => false);

  if (!natal || dismissed) return null;

  return (
    <div
      id="natal-2026-banner"
      role="note"
      className="relative z-[60] border-b-2 border-[#22c55e] bg-[#07130c] py-2.5 pl-3.5 pr-[52px] text-center text-sm font-semibold leading-[1.45] text-[#eafff1]"
    >
      🎄 Feliz Natal! Boas festas — que venha uma temporada de golaços. ⚽
      <button
        type="button"
        aria-label="Fechar faixa de Natal"
        onClick={() => setDismissed(true)}
        className="absolute right-1 top-1/2 h-11 w-11 -translate-y-1/2 cursor-pointer border-0 bg-transparent text-2xl leading-none text-inherit"
      >
        ×
      </button>
    </div>
  );
}
