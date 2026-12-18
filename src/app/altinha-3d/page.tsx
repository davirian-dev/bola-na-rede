'use client';

// Altinha 3D (etapa C): cena 3D isolada e lazy — three + assets só baixam aqui.
// Básico não paga o peso no resto do jogo; qualidade escolhível na tela.
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { AltinhaAction, AltinhaQuality } from '@/lib/altinha3dScene';

const ACTIONS: { id: AltinhaAction; label: string }[] = [
  { id: 'embaixadinha', label: '⚽ Altinha' },
  { id: 'chute', label: '🥅 Chute no gol' },
  { id: 'comemorar', label: '🎉 Comemorar' },
  { id: 'correr', label: '🏃 Correr' },
  { id: 'idle', label: '🧍 Parado' },
];

const QUALITIES: { id: AltinhaQuality; label: string }[] = [
  { id: 'basico', label: 'Básico' },
  { id: 'alto', label: 'Alto' },
  { id: 'ultra', label: 'Ultra' },
];

export default function Altinha3DPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<Awaited<ReturnType<typeof import('@/lib/altinha3dScene').createAltinhaScene>> | null>(null);
  const [action, setAction] = useState<AltinhaAction>('embaixadinha');
  const [quality, setQuality] = useState<AltinhaQuality>('alto');
  const [juggles, setJuggles] = useState(0);
  const [best, setBest] = useState(() => (typeof window === 'undefined' ? 0 : Number(window.localStorage.getItem('bnr_altinha3d_best') || 0)));
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    import('@/lib/altinha3dScene')
      .then(({ createAltinhaScene }) => {
        if (cancelled || !canvasRef.current) return null;
        return createAltinhaScene(canvasRef.current, 'alto', () => {
          setJuggles((n) => {
            const next = n + 1;
            setBest((b) => {
              const nb = Math.max(b, next);
              window.localStorage.setItem('bnr_altinha3d_best', String(nb));
              return nb;
            });
            return next;
          });
        });
      })
      .then((scene) => {
        if (!scene) return;
        if (cancelled) { scene.dispose(); return; }
        sceneRef.current = scene;
        scene.setAction('embaixadinha');
        setReady(true);
      })
      .catch((err) => { console.error('altinha-3d', err); setError(true); });
    return () => {
      cancelled = true;
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  const chooseAction = (next: AltinhaAction) => {
    setAction(next);
    if (next === 'embaixadinha') setJuggles(0);
    sceneRef.current?.setAction(next);
  };

  const chooseQuality = (next: AltinhaQuality) => {
    setQuality(next);
    sceneRef.current?.setQuality(next);
  };

  return (
    <main className="min-h-dvh bg-zinc-950 text-white flex flex-col">
      <header className="flex items-center gap-3 px-4 py-3">
        <Link href="/dashboard" className="min-h-[44px] flex items-center px-3 rounded-xl bg-white/10 font-bold text-sm">
          ← Voltar
        </Link>
        <div>
          <h1 className="font-black text-lg leading-tight">Altinha 3D</h1>
          <p className="text-xs text-zinc-400">Roda de embaixadinha na praia, com mocap de verdade</p>
        </div>
        <div className="ml-auto text-right">
          <p className="font-black text-xl leading-tight">{juggles}</p>
          <p className="text-[11px] text-zinc-400">toques · recorde {best}</p>
        </div>
      </header>

      <div className="relative flex-1 min-h-[52dvh]">
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" aria-label="Cena 3D da altinha" />
        {!ready && !error && (
          <p className="absolute inset-0 flex items-center justify-center font-bold text-zinc-300">
            Carregando a roda…
          </p>
        )}
        {error && (
          <p className="absolute inset-0 flex items-center justify-center font-bold text-zinc-300 px-6 text-center">
            Teu aparelho não abriu o 3D. O resto do jogo segue normal.
          </p>
        )}
      </div>

      <div className="px-4 pb-5 pt-3 space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {ACTIONS.slice(0, 3).map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => chooseAction(a.id)}
              className={`min-h-[52px] rounded-2xl font-black text-sm cursor-pointer ${action === a.id ? 'bg-amber-400 text-zinc-950' : 'bg-white/10 text-white'}`}
            >
              {a.label}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {ACTIONS.slice(3).map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => chooseAction(a.id)}
              className={`min-h-[52px] rounded-2xl font-black text-sm cursor-pointer ${action === a.id ? 'bg-amber-400 text-zinc-950' : 'bg-white/10 text-white'}`}
            >
              {a.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-zinc-400">Qualidade</span>
          {QUALITIES.map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() => chooseQuality(q.id)}
              className={`min-h-[44px] px-4 rounded-xl font-bold text-sm cursor-pointer ${quality === q.id ? 'bg-emerald-500 text-emerald-950' : 'bg-white/10 text-white'}`}
            >
              {q.label}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
