'use client';

import React, { useEffect, useState } from 'react';
import type PhaserPitchMinigameComponent from './PhaserPitchMinigame';

type PhaserPitchMinigameProps = React.ComponentProps<typeof PhaserPitchMinigameComponent>;

/**
 * Carrega o minigame (e, dentro dele, a lib Phaser via import() dinâmico)
 * só quando a Arena 2D é aberta. Antes o dashboard importava o componente
 * estaticamente; com next/dynamic o Turbopack ainda pré-carregava o chunk
 * no HTML inicial do dashboard, então o import() manual aqui é o que de
 * fato tira esse código do carregamento inicial no celular.
 * O placeholder ocupa o mesmo espaço para não pular o layout.
 */
export default function PhaserPitchMinigameLazy(props: PhaserPitchMinigameProps) {
  const [Component, setComponent] = useState<typeof PhaserPitchMinigameComponent | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    import('./PhaserPitchMinigame')
      .then((mod) => {
        if (!cancelled) setComponent(() => mod.default);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  if (Component) return <Component {...props} />;

  return (
    <div
      role="status"
      aria-label={failed ? 'Falha ao carregar Arena 2D' : 'Carregando Arena 2D'}
      className="flex min-h-[540px] w-full max-w-[400px] flex-col items-center justify-center gap-2 rounded-2xl border border-emerald-500/30 bg-zinc-950 p-3.5 text-white shadow-2xl"
    >
      {failed ? (
        <>
          <span className="text-xs font-black uppercase tracking-wider text-rose-400">
            Não deu para carregar a Arena 2D
          </span>
          <span className="text-[11px] text-zinc-400">Confira a conexão e tente de novo.</span>
          <button
            type="button"
            onClick={() => {
              setFailed(false);
              setAttempt((n) => n + 1);
            }}
            className="mt-1 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-black uppercase tracking-wider text-zinc-950 transition active:scale-95"
          >
            Tentar de novo
          </button>
        </>
      ) : (
        <>
          <span className="text-xs font-black uppercase tracking-wider text-emerald-400">
            Carregando Arena 2D…
          </span>
          <span className="text-[11px] text-zinc-400">O campo entra em instantes.</span>
        </>
      )}
    </div>
  );
}
