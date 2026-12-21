'use client';

// Altinha 3D: cena 3D isolada e lazy — three + assets só baixam aqui, e só
// depois do toque quando a qualidade salva é Básico (auditoria 21/12/2026:
// antes entrava em Alto baixando ~5,9 MB ignorando a qualidade do jogo).
// Honestidade: é uma roda animada com mocap — o contador é da roda, não
// desempenho do jogador. Altinha jogável de verdade é a do Freestyle.
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { AltinhaAction, AltinhaQuality } from '@/lib/altinha3dScene';
import { altinhaDailyTarget, altinhaNextTier, altinhaTier } from '@/engine/modosLoop';
import { HelpTip } from '@/components/layout/HelpTip';

const ACTIONS: { id: AltinhaAction; label: string }[] = [
  { id: 'embaixadinha', label: '⚽ Altinha' },
  { id: 'drible', label: '🪄 Drible' },
  { id: 'goleiro', label: '🧤 Goleiro' },
  { id: 'chute', label: '🥅 Chute no gol' },
  { id: 'comemorar', label: '🎉 Comemorar' },
  { id: 'correr', label: '🏃 Correr' },
  { id: 'idle', label: '🧍 Parado' },
];

const QUALITIES: { id: AltinhaQuality; label: string }[] = [
  { id: 'basico', label: 'Básico' },
  { id: 'equilibrado', label: 'Equilibrado' },
  { id: 'alto', label: 'Alto' },
  { id: 'ultra', label: 'Ultra' },
];

/** Qualidade salva do jogo (chave leve espelhada pela store) ou detecção. */
function savedQuality(): AltinhaQuality {
  try {
    const saved = window.localStorage.getItem('bnr_graphics_quality');
    if (saved === 'basico' || saved === 'equilibrado' || saved === 'alto' || saved === 'ultra') return saved;
  } catch { /* segue pra detecção */ }
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  const cores = navigator.hardwareConcurrency ?? 4;
  if (memory <= 2 || cores <= 2) return 'basico';
  if (memory >= 6 && cores >= 6) return 'alto';
  return 'equilibrado';
}

export default function Altinha3DPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<Awaited<ReturnType<typeof import('@/lib/altinha3dScene').createAltinhaScene>> | null>(null);
  const [action, setAction] = useState<AltinhaAction>('embaixadinha');
  const [quality, setQuality] = useState<AltinhaQuality>('equilibrado');
  // null = ainda decidindo; false = Básico segurando o download até o toque.
  const [started, setStarted] = useState<boolean | null>(null);
  const [juggles, setJuggles] = useState(0);
  const [best, setBest] = useState(() => (typeof window === 'undefined' ? 0 : Number(window.localStorage.getItem('bnr_altinha3d_best') || 0)));
  const [ready, setReady] = useState(false);
  const [dailyDone, setDailyDone] = useState(() => {
    if (typeof window === 'undefined') return false;
    const now = new Date();
    return window.localStorage.getItem('bnr_altinha3d_daily') === `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
  });
  const [error, setError] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      const q = savedQuality();
      setQuality(q);
      // Básico não baixa pacote pesado sem o jogador pedir explicitamente.
      setStarted(q !== 'basico');
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!started) return;
    let cancelled = false;
    import('@/lib/altinha3dScene')
      .then(({ createAltinhaScene }) => {
        if (cancelled || !canvasRef.current) return null;
        return createAltinhaScene(canvasRef.current, quality, () => {
          setJuggles((n) => {
            const next = n + 1;
            setBest((b) => {
              const nb = Math.max(b, next);
              window.localStorage.setItem('bnr_altinha3d_best', String(nb));
              return nb;
            });
            const now = new Date();
            const key = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
            setBest((b) => {
              if (next >= altinhaDailyTarget(key, b)) {
                window.localStorage.setItem('bnr_altinha3d_daily', key);
                setDailyDone(true);
              }
              return b;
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
    // quality inicial só: troca depois vai por setQuality, sem recriar a cena.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started]);

  const chooseAction = (next: AltinhaAction) => {
    setAction(next);
    if (next === 'embaixadinha') setJuggles(0);
    sceneRef.current?.setAction(next);
  };

  const chooseQuality = (next: AltinhaQuality) => {
    setQuality(next);
    // Sair do Básico pelo seletor inicia a cena (antes ficava preso no gate).
    if (next !== 'basico') setStarted(true);
    try { window.localStorage.setItem('bnr_graphics_quality', next); } catch { /* segue */ }
    sceneRef.current?.setQuality(next);
  };

  return (
    <main className="min-h-dvh bg-zinc-950 text-white flex flex-col">
      <header className="flex items-center gap-3 px-4 py-3">
        <Link href="/dashboard" className="min-h-[44px] flex items-center px-3 rounded-xl bg-white/10 font-bold text-sm">
          ← Voltar
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="font-black text-lg leading-tight whitespace-nowrap">Altinha 3D</h1>
          <p className="text-xs text-zinc-400">Roda animada (mocap)</p>
        </div>
        <HelpTip
          id="altinha-3d"
          title="Como funciona a Altinha 3D"
          lines={[
            'É uma roda animada: os toques contam sozinhos, sem você tocar — recorde aqui é da roda, não teu.',
            'Troque a ação nos botões (drible, goleiro, chute…) e a qualidade conforme teu aparelho.',
            'Altinha jogável, com timing e erro, é a do Freestyle no Centro de Treinamento.',
          ]}
        />
        <div className="ml-auto text-right shrink-0">
          <p className="font-black text-xl leading-tight">{juggles}</p>
          <p className="text-[11px] text-zinc-400">toques · rec. {best}</p>
        </div>
      </header>

      <div className="relative flex-1 min-h-[52dvh]">
        <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" aria-label="Cena 3D da altinha" />
        {started === false && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
            <p className="text-4xl" aria-hidden>⚽</p>
            <p className="font-black">Qualidade Básico ativa</p>
            <p className="text-sm text-zinc-400 max-w-sm">
              Pra respeitar teu aparelho, a cena 3D (uns 5,9 MB) só baixa se você pedir.
              A altinha jogável do Freestyle é leve e já roda no Básico.
            </p>
            <button
              type="button"
              onClick={() => setStarted(true)}
              className="min-h-[52px] px-6 rounded-2xl bg-emerald-500 text-emerald-950 font-black cursor-pointer"
            >
              Carregar a roda 3D mesmo assim
            </button>
            <Link href="/dashboard" className="min-h-[44px] flex items-center px-4 rounded-xl bg-white/10 font-bold text-sm">
              Voltar e jogar o Freestyle
            </Link>
          </div>
        )}
        {started && !ready && !error && (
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

      <div className="px-4 pt-3">
        {(() => {
          const now = new Date();
          const key = `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
          const target = altinhaDailyTarget(key, best);
          const tier = altinhaTier(best);
          const nextTier = altinhaNextTier(best);
          return (
            <div className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs font-bold">
                <span>{dailyDone ? '✅ Meta do dia da roda cumprida' : `🎯 Meta do dia da roda: ${target} toques`}</span>
                <span className="text-amber-300">{tier.label}{nextTier ? ` · próximo nível aos ${nextTier.min}` : ''}</span>
              </div>
              <div className="h-2 rounded-full bg-white/10 overflow-hidden" role="progressbar" aria-valuenow={Math.min(juggles, target)} aria-valuemax={target}>
                <div className="h-full bg-amber-400 transition-all" style={{ width: `${Math.min(100, (juggles / target) * 100)}%` }} />
              </div>
              <button
                type="button"
                onClick={() => {
                  const text = `⚽ A roda da Altinha 3D do Bola na Rede fez ${Math.max(juggles, best)} toques seguidos (animação com mocap). Vem ver: https://bolanarede.davirian.live/altinha-3d`;
                  if (navigator.share) { void navigator.share({ text }).catch(() => undefined); }
                  else { window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank'); }
                }}
                className="min-h-[44px] w-full rounded-xl bg-emerald-500 text-emerald-950 font-black text-sm cursor-pointer"
              >
                Compartilhar a roda
              </button>
            </div>
          );
        })()}
      </div>

      <div className="px-4 pb-5 pt-3 space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {ACTIONS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => chooseAction(a.id)}
              className={`min-h-[48px] rounded-2xl font-black text-[13px] cursor-pointer ${action === a.id ? 'bg-amber-400 text-zinc-950' : 'bg-white/10 text-white'}`}
            >
              {a.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold text-zinc-400">Qualidade</span>
          {QUALITIES.map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() => chooseQuality(q.id)}
              className={`min-h-[44px] px-3.5 rounded-xl font-bold text-sm cursor-pointer ${quality === q.id ? 'bg-emerald-500 text-emerald-950' : 'bg-white/10 text-white'}`}
            >
              {q.label}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
