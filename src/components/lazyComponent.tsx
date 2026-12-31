'use client';

import React, { useEffect, useState } from 'react';

/**
 * Carrega um componente pesado (modal/minigame) só quando ele é aberto.
 * Import manual em vez de next/dynamic: o Turbopack pré-carregava o chunk
 * no HTML inicial, anulando o ganho no celular fraco. O placeholder ocupa
 * a tela com status acessível e oferece retry se a rede falhar.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyComponent<C extends React.FunctionComponent<any>>(
  loader: () => Promise<{ default: C }>,
  label: string,
  inline = false,
): C {
  // Cache por componente: reabrir não pisca o placeholder de novo.
  let cached: C | null = null;
  function Lazy(props: React.ComponentProps<C>) {
    const [Component, setComponent] = useState<C | null>(() => cached);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
      if (cached) return;
      let cancelled = false;
      loader()
        .then((mod) => {
          cached = mod.default;
          if (!cancelled) setComponent(() => mod.default);
        })
        .catch(() => {
          if (!cancelled) setFailed(true);
        });
      return () => {
        cancelled = true;
      };
      // loader é estável por definição no módulo chamador.
    }, [attempt]);

    if (Component) return <Component {...props} />;

    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={failed ? `Falha ao carregar ${label}` : `Carregando ${label}`}
        className={inline
          ? 'flex min-h-40 flex-col items-center justify-center gap-2 rounded-3xl border border-border bg-card p-4 text-center'
          : 'fixed inset-0 z-50 flex flex-col items-center justify-center gap-2 bg-black/85 p-4 text-center text-white'}
      >
        {failed ? (
          <>
            <span className="text-sm font-black uppercase tracking-wider text-rose-400">
              Não deu para carregar: {label}
            </span>
            <span className="text-xs text-zinc-400">Confira a conexão e tente de novo.</span>
            <button
              type="button"
              onClick={() => {
                setFailed(false);
                setAttempt((n) => n + 1);
              }}
              className="mt-1 min-h-[44px] rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black uppercase tracking-wider text-zinc-950 transition active:scale-95"
            >
              Tentar de novo
            </button>
          </>
        ) : (
          <>
            <span className="text-sm font-black uppercase tracking-wider text-emerald-400">
              Carregando {label}…
            </span>
            <span className="text-xs text-zinc-400">Entra em instantes, sem sair da carreira.</span>
          </>
        )}
      </div>
    );
  }
  Lazy.displayName = `Lazy(${label})`;
  return Lazy as C;
}
