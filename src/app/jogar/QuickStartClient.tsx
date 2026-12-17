'use client';

// Quick-start reel -> jogar: espera a hidratação do save (localStorage) antes
// de decidir, pra nunca sobrescrever uma carreira existente. Com save, só
// continua; sem save, cria a carreira rápida padrão como visitante (sem
// cadastro) e cai direto no dashboard.

import React, { useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useGameStore } from '@/store/gameStore';
import { decideQuickStart } from '@/lib/quickStart';

export function QuickStartClient() {
  const router = useRouter();
  const startedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;

    const run = () => {
      if (cancelled || startedRef.current) return;
      startedRef.current = true;
      const state = useGameStore.getState();
      const decision = decideQuickStart(state);
      if (decision.action === 'create') {
        state.setGuestMode(true);
        state.startPlayerCareer(decision.params);
      }
      router.replace('/dashboard');
    };

    if (useGameStore.persist.hasHydrated()) {
      run();
    } else {
      unsubscribe = useGameStore.persist.onFinishHydration(() => {
        unsubscribe?.();
        run();
      });
    }

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [router]);

  return (
    <main className="min-h-screen flex items-center justify-center bg-background text-foreground px-4">
      <div className="text-center space-y-4 max-w-sm">
        <div className="w-10 h-10 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm font-black uppercase tracking-wider">Entrando em campo…</p>
        <p className="text-xs text-muted-foreground font-semibold">
          Sem cadastro: se você já tem carreira salva neste aparelho, ela continua de onde parou.
        </p>
        <div className="flex flex-col gap-2 pt-2">
          <Link
            href="/new-career"
            className="text-xs font-bold text-emerald-400 underline underline-offset-4"
          >
            Prefiro criar meu jogador do meu jeito
          </Link>
          <Link
            href="/entrar"
            className="text-xs font-bold text-muted-foreground underline underline-offset-4"
          >
            Já tenho conta
          </Link>
        </div>
      </div>
    </main>
  );
}
