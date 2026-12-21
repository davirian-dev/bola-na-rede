'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useGameStore } from '@/store/gameStore';
import { useModalDismiss } from '@/hooks/useModalDismiss';
import { AppHeader } from '@/components/layout/AppHeader';
import { DesktopSidebar } from '@/components/layout/DesktopSidebar';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { HelpTip } from '@/components/layout/HelpTip';
import {
  DESAFIO_SCENARIOS,
  dailyDesafio,
  evaluateDesafio,
  parseDesafioSave,
  playDesafioMatch,
  type DesafioMatchResult,
  type DesafioPosture,
  type DesafioSave,
  type DesafioScenario,
} from '@/engine/desafios';
import {
  Trophy, Play, ArrowLeft, CheckCircle2, Sparkles, Swords, Shield, Scale, CalendarDays, RotateCcw,
} from 'lucide-react';
import confetti from 'canvas-confetti';

const STORAGE_KEY = 'bnr_desafios_v1';

const DIFF_COLOR: Record<DesafioScenario['difficulty'], string> = {
  'Fácil': 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
  'Médio': 'text-sky-400 bg-sky-500/10 border-sky-500/30',
  'Difícil': 'text-amber-400 bg-amber-500/10 border-amber-500/30',
  'Lendário': 'text-rose-400 bg-rose-500/10 border-rose-500/30',
};

const POSTURES: { id: DesafioPosture; label: string; hint: string; icon: React.ReactNode }[] = [
  { id: 'atacar', label: 'Atacar', hint: 'Marca mais, sofre mais', icon: <Swords className="w-4 h-4" /> },
  { id: 'equilibrar', label: 'Equilibrar', hint: 'Jogo controlado', icon: <Scale className="w-4 h-4" /> },
  { id: 'defender', label: 'Defender', hint: 'Segura o resultado', icon: <Shield className="w-4 h-4" /> },
];

function todayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

export default function DesafiosPage() {
  const playerOverall = useGameStore((s) => s.playerProfile?.overall);
  const [save, setSave] = useState<DesafioSave>(() =>
    parseDesafioSave(typeof window === 'undefined' ? null : window.localStorage.getItem(STORAGE_KEY)));
  const [active, setActive] = useState<DesafioScenario | null>(null);
  const [results, setResults] = useState<DesafioMatchResult[]>([]);
  useModalDismiss(Boolean(active), () => setActive(null));

  const daily = useMemo(() => dailyDesafio(todayKey()), []);
  const dailyDone = save.dailyDoneOn === todayKey();
  const progress = active ? evaluateDesafio(active, results) : null;

  const persist = (next: DesafioSave) => {
    setSave(next);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  };

  const start = (scenario: DesafioScenario) => {
    setActive(scenario);
    setResults([]);
  };

  const playLockRef = useRef(false);
  const playMatch = (posture: DesafioPosture) => {
    if (!active || !progress || progress.finished) return;
    // Double-tap jogava 2 partidas de uma vez (results do closure).
    if (playLockRef.current) return;
    playLockRef.current = true;
    setTimeout(() => { playLockRef.current = false; }, 600);
    const result = playDesafioMatch(active, posture, Math.random, playerOverall);
    const nextResults = [...results, result];
    setResults(nextResults);
    const finalProgress = evaluateDesafio(active, nextResults);
    if (finalProgress.finished) {
      const firstWin = finalProgress.won && !save.completed.includes(active.id);
      const isDaily = active.id === daily.id && finalProgress.won && !dailyDone;
      persist({
        completed: firstWin ? [...save.completed, active.id] : save.completed,
        attempts: { ...save.attempts, [active.id]: (save.attempts[active.id] || 0) + 1 },
        points: save.points + (firstWin ? active.rewardPoints : 0) + (isDaily ? 50 : 0),
        dailyDoneOn: isDaily ? todayKey() : save.dailyDoneOn,
      });
      if (finalProgress.won) confetti({ particleCount: 90, spread: 80, origin: { y: 0.6 } });
    }
  };

  const metaLabel = (sc: DesafioScenario) =>
    sc.kind === 'pontos' ? `${sc.target} pts em ${sc.matches} jogos`
      : sc.kind === 'gols' ? `${sc.target} gols teus em ${sc.matches} jogos`
        : `${sc.matches} jogos invicto`;

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-background text-foreground flex flex-col">
      <AppHeader />
      <div className="flex-1 flex overflow-hidden min-w-0 w-full max-w-full">
        <DesktopSidebar />
        <main className="flex-1 min-w-0 overflow-y-auto px-4 lg:px-8 py-6 pb-24 md:pb-8 max-w-5xl mx-auto w-full space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Link href="/dashboard" aria-label="Voltar" className="p-1 rounded-lg hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors">
                  <ArrowLeft className="w-4 h-4" />
                </Link>
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-500">Modo de Jogo Rápido</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-black text-foreground">Cenários &amp; Desafios</h1>
              <p className="text-xs text-muted-foreground mt-0.5">
                Missão curta, decisão a cada jogo: atacar, equilibrar ou defender. Ganhou, a medalha é tua — progresso salvo neste aparelho.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <HelpTip
                id="desafios"
                title="Como jogar os cenários"
                lines={[
                  'Cada cenário é uma missão curta: a cada jogo você escolhe a postura — atacar marca e sofre mais, defender segura o invicto.',
                  'A % no card é a chance estimada de cumprir a missão com a melhor postura (simulação). Lendário é pra tentar várias vezes mesmo.',
                  'Pontos de desafio são medalha de coleção neste aparelho — não compram item nem viram moeda.',
                  'Se a meta escapar no meio, dá pra tentar de novo na hora, sem clicar os jogos restantes.',
                ]}
              />
              <span className="px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 font-bold text-xs flex items-center gap-1.5">
                <Trophy className="w-4 h-4" />
                {save.completed.length}/{DESAFIO_SCENARIOS.length} · {save.points} pts
              </span>
            </div>
          </div>

          <section className="p-5 rounded-3xl border border-amber-500/40 bg-amber-500/5 flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1 min-w-0">
              <p className="text-[10px] font-black uppercase tracking-widest text-amber-400 flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5" /> Desafio do dia · +50 pts bônus
              </p>
              <h2 className="font-display text-lg font-black mt-1">{daily.title} — {daily.clubName}</h2>
              <p className="text-xs text-muted-foreground mt-0.5">{daily.winCondition}</p>
            </div>
            {dailyDone ? (
              <span className="px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-400 font-black text-xs flex items-center gap-1 shrink-0">
                <CheckCircle2 className="w-4 h-4" /> Feito hoje
              </span>
            ) : (
              <button type="button" onClick={() => start(daily)} className="min-h-[44px] px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-black text-sm flex items-center gap-1.5 shrink-0 cursor-pointer">
                <Play className="w-4 h-4 fill-current" /> Jogar o do dia
              </button>
            )}
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {DESAFIO_SCENARIOS.map((sc) => {
              const isCompleted = save.completed.includes(sc.id);
              const attempts = save.attempts[sc.id] || 0;
              return (
                <article key={sc.id} className={`p-5 rounded-3xl border flex flex-col justify-between space-y-4 ${isCompleted ? 'bg-secondary/60 border-emerald-500/40' : 'bg-card border-border'}`}>
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">{sc.tag}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase border ${DIFF_COLOR[sc.difficulty]}`}>{sc.difficulty} · ~{sc.winRateEstimate}%</span>
                    </div>
                    <h3 className="font-display text-lg font-black mb-1">{sc.title}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed mb-3">{sc.description}</p>
                    <div className="p-3 rounded-2xl bg-secondary/50 border border-border space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2"><span className="text-muted-foreground">Clube:</span><strong>{sc.clubName}</strong></div>
                      <div className="flex items-center justify-between gap-2"><span className="text-muted-foreground">Situação:</span><span className="text-amber-400 font-semibold text-right">{sc.startingSituation}</span></div>
                      <div className="flex items-center justify-between gap-2"><span className="text-muted-foreground">Missão:</span><span className="text-emerald-400 font-semibold text-right">{metaLabel(sc)}</span></div>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-border/80 flex items-center justify-between gap-3">
                    <span className="text-xs font-mono font-black text-amber-400 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> +{sc.rewardPoints} pts
                      {attempts > 0 && <span className="text-muted-foreground font-sans font-semibold">· {attempts} tentativa{attempts > 1 ? 's' : ''}</span>}
                    </span>
                    <button type="button" onClick={() => start(sc)} className="min-h-[44px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs flex items-center gap-1.5 cursor-pointer">
                      {isCompleted ? <><CheckCircle2 className="w-3.5 h-3.5" /> Superado · de novo</> : <><Play className="w-3.5 h-3.5 fill-current" /> Jogar desafio</>}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </main>
      </div>

      {active && progress && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-md" role="dialog" aria-modal="true" aria-label={active.title}>
          <div className="bg-card text-foreground border-2 border-emerald-500/40 rounded-t-3xl sm:rounded-3xl max-w-lg w-full max-h-[92dvh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400">{active.tag}</p>
                <h3 className="font-display text-xl font-black">{active.title}</h3>
                <p className="text-xs text-muted-foreground mt-0.5">{active.clubName} · {active.winCondition}</p>
              </div>
              <button type="button" onClick={() => setActive(null)} aria-label="Fechar" className="min-w-[44px] min-h-[44px] rounded-full hover:bg-secondary text-muted-foreground cursor-pointer">✕</button>
            </div>

            <div>
              <div className="flex justify-between text-xs font-bold mb-1.5">
                <span>Jogo {Math.min(progress.played + 1, active.matches)} de {active.matches}</span>
                <span className="text-emerald-400">
                  {active.kind === 'pontos' ? `${progress.points}/${active.target} pts`
                    : active.kind === 'gols' ? `${progress.yourGoals}/${active.target} gols teus`
                      : `${progress.unbeaten}/${active.matches} invicto`}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-secondary overflow-hidden" role="progressbar" aria-valuenow={progress.value} aria-valuemax={active.target}>
                <div className="h-full bg-emerald-500 transition-all" style={{ width: `${Math.min(100, (progress.value / active.target) * 100)}%` }} />
              </div>
              {!progress.finished && !progress.alive && (
                <div className="mt-2 space-y-2">
                  <p className="text-xs text-rose-400 font-bold">A meta escapou — não precisa clicar os jogos restantes.</p>
                  <button
                    type="button"
                    onClick={() => {
                      persist({ ...save, attempts: { ...save.attempts, [active.id]: (save.attempts[active.id] || 0) + 1 } });
                      start(active);
                    }}
                    className="w-full min-h-[48px] rounded-xl bg-rose-500 text-white font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" /> Tentar de novo agora
                  </button>
                </div>
              )}
            </div>

            {results.length > 0 && (
              <ul className="space-y-1.5 text-xs">
                {results.map((r, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-secondary/50 border border-border">
                    <span className="font-bold">Jogo {i + 1} · {POSTURES.find((p) => p.id === r.posture)?.label}</span>
                    <span className={r.outcome === 'win' ? 'text-emerald-400 font-black' : r.outcome === 'draw' ? 'text-amber-400 font-black' : 'text-rose-400 font-black'}>
                      {r.goalsFor} × {r.goalsAgainst}{r.yourGoals > 0 ? ` · ${r.yourGoals} gol${r.yourGoals > 1 ? 's' : ''} teu${r.yourGoals > 1 ? 's' : ''}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            {progress.finished ? (
              <div className="space-y-3">
                <p className={`text-center font-display text-lg font-black ${progress.won ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {progress.won ? '🏆 Missão cumprida!' : 'Missão não cumprida desta vez.'}
                </p>
                <div className="flex gap-2">
                  <button type="button" onClick={() => start(active)} className="flex-1 min-h-[48px] rounded-xl bg-secondary font-black text-sm flex items-center justify-center gap-1.5 cursor-pointer">
                    <RotateCcw className="w-4 h-4" /> Tentar de novo
                  </button>
                  <button type="button" onClick={() => setActive(null)} className="flex-1 min-h-[48px] rounded-xl bg-emerald-500 text-zinc-950 font-black text-sm cursor-pointer">
                    Voltar aos desafios
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <p className="text-xs font-black uppercase tracking-wider text-muted-foreground mb-2">Postura pro jogo {progress.played + 1}</p>
                <div className="grid grid-cols-3 gap-2">
                  {POSTURES.map((p) => (
                    <button key={p.id} type="button" onClick={() => playMatch(p.id)} className="min-h-[64px] rounded-2xl bg-secondary hover:bg-emerald-500/20 border border-border font-black text-sm flex flex-col items-center justify-center gap-0.5 px-1 cursor-pointer">
                      <span className="flex items-center gap-1">{p.icon}{p.label}</span>
                      <span className="text-[10px] font-semibold text-muted-foreground text-center leading-tight">{p.hint}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      <MobileBottomNav />
    </div>
  );
}
