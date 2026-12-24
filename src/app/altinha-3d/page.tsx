'use client';

// Altinha: jogo de timing LEVE (anel CSS + rAF, sem three) jogável em
// qualquer qualidade, inclusive Básico sem baixar pacote pesado — toque
// quando o anel que encolhe coincidir com o anel alvo. Desafio diário com
// meta igual pra todo mundo e compartilhamento no WhatsApp por ação do
// usuário. Abaixo, a roda 3D mocap continua como extra opcional: three +
// assets só baixam aqui, e só depois do toque quando a qualidade salva é
// Básico (gate da auditoria 21/12/2026 intacto).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { AltinhaAction, AltinhaQuality } from '@/lib/altinha3dScene';
import {
  ALTINHA_GOOD_WINDOW,
  ALTINHA_PERFECT_WINDOW,
  EMPTY_DAILY_CLAIM,
  altinhaDailyChallenge,
  altinhaDateKey,
  altinhaShareText,
  altinhaWhatsAppUrl,
  applyTimeout,
  applyTouch,
  claimDailyReward,
  createAltinhaGame,
  dailyProgress,
  isDailyCompleted,
  ringPeriodMs,
  updateRecord,
  type AltinhaDailyClaimState,
  type AltinhaHitGrade,
  type AltinhaLateralGrade,
  type AltinhaTimingState,
} from '@/engine/altinhaTiming';
import { HelpTip } from '@/components/layout/HelpTip';
import { ChibiCharacter } from '@/components/game/ChibiCharacter';
import type { ChibiAction } from '@/engine/chibiV4';
import { altinhaBallDropY, bonecoActionForFeedback, stepBoneco } from '@/engine/altinhaBoneco';

/** Boneco em código pro Básico: zero download, mesma silhueta chibi. */
function BonecoSvg() {
  return (
    <svg viewBox="0 0 100 150" className="h-full w-auto" aria-hidden>
      <ellipse cx="50" cy="146" rx="26" ry="4" fill="rgba(0,0,0,0.35)" />
      <rect x="34" y="104" width="11" height="34" rx="5" fill="#8a5a3b" />
      <rect x="55" y="104" width="11" height="34" rx="5" fill="#8a5a3b" />
      <rect x="30" y="134" width="18" height="8" rx="4" fill="#111" />
      <rect x="52" y="134" width="18" height="8" rx="4" fill="#111" />
      <rect x="30" y="88" width="40" height="22" rx="6" fill="#065f46" />
      <path d="M28 52 Q50 44 72 52 L76 92 L24 92 Z" fill="#10b981" />
      <rect x="14" y="54" width="12" height="34" rx="6" transform="rotate(18 20 54)" fill="#8a5a3b" />
      <rect x="74" y="54" width="12" height="34" rx="6" transform="rotate(-18 80 54)" fill="#8a5a3b" />
      <circle cx="50" cy="32" r="24" fill="#a06a42" />
      <path d="M26 30 Q28 6 50 6 Q72 6 74 30 Q62 18 50 18 Q38 18 26 30Z" fill="#140d08" />
      <circle cx="41" cy="34" r="3" fill="#140d08" />
      <circle cx="59" cy="34" r="3" fill="#140d08" />
      <path d="M43 45 Q50 50 57 45" stroke="#140d08" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  );
}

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

// Anel móvel: começa a 1,75× o alvo e encolhe até 0,6× no ciclo; a janela
// boa fecha em 0,78× — passou disso sem tocar, é erro.
const RING_START_SCALE = 1.75;
const RING_END_SCALE = 0.6;
/** Toque ignorado logo após o ciclo reiniciar (anti toque duplo acidental). */
const TAP_GRACE_MS = 200;

const BEST_KEY = 'bnr_altinha_timing_best';
const DAILY_KEY = 'bnr_altinha_timing_daily';

interface DailyStored {
  dateKey: string;
  bestScore: number;
  bestCombo: number;
  claim: AltinhaDailyClaimState;
}

function loadDaily(dateKey: string): DailyStored {
  const fresh: DailyStored = { dateKey, bestScore: 0, bestCombo: 0, claim: EMPTY_DAILY_CLAIM };
  try {
    const raw = window.localStorage.getItem(DAILY_KEY);
    if (!raw) return fresh;
    const parsed = JSON.parse(raw) as Partial<DailyStored>;
    const claim: AltinhaDailyClaimState = {
      lastCompletedDateKey: typeof parsed.claim?.lastCompletedDateKey === 'string'
        ? parsed.claim.lastCompletedDateKey : null,
      totalCompletions: Number(parsed.claim?.totalCompletions) || 0,
      totalReward: Number(parsed.claim?.totalReward) || 0,
    };
    // Melhor do dia só vale pro dia dele; a trava anti-farm (claim) persiste.
    if (parsed.dateKey !== dateKey) return { ...fresh, claim };
    return {
      dateKey,
      bestScore: Number(parsed.bestScore) || 0,
      bestCombo: Number(parsed.bestCombo) || 0,
      claim,
    };
  } catch {
    return fresh;
  }
}

type Phase = 'idle' | 'playing' | 'over';

interface Feedback { grade: AltinhaHitGrade | 'timeout'; points: number; id: number; lateral?: AltinhaLateralGrade; postureBroken?: boolean }

const FEEDBACK_LABEL: Record<Feedback['grade'], string> = {
  perfeito: 'PERFEITO!',
  bom: 'Bom!',
  erro: 'Errou o tempo!',
  timeout: 'Passou do ponto!',
};

const FEEDBACK_CLASS: Record<Feedback['grade'], string> = {
  perfeito: 'text-amber-300',
  bom: 'text-emerald-300',
  erro: 'text-red-400',
  timeout: 'text-red-400',
};

export default function Altinha3DPage() {
  // --- Jogo de timing (leve, sem three) ---
  const [phase, setPhase] = useState<Phase>('idle');
  const [game, setGame] = useState<AltinhaTimingState>(() => createAltinhaGame());
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [record, setRecord] = useState(0);
  const [dateKey, setDateKey] = useState('');
  const [daily, setDaily] = useState<DailyStored | null>(null);
  const [dailyJustClaimed, setDailyJustClaimed] = useState(false);

  const gameRef = useRef(game);
  const phaseRef = useRef<Phase>('idle');
  const recordRef = useRef(0);
  const [recordAtStart, setRecordAtStart] = useState(0);
  const dailyRef = useRef<DailyStored | null>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const bonecoRef = useRef<HTMLDivElement>(null);
  const ballRef = useRef<HTMLParagraphElement>(null);
  const bonecoXRef = useRef(0);
  const [bonecoAction, setBonecoAction] = useState<ChibiAction>('respiracao');
  const bonecoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cycleElapsedRef = useRef(0);
  const scaleRef = useRef(RING_START_SCALE);
  const feedbackIdRef = useRef(0);

  const challenge = dateKey ? altinhaDailyChallenge(dateKey) : null;
  const progress = challenge && daily
    ? dailyProgress(challenge, {
      score: Math.max(daily.bestScore, game.score),
      bestCombo: Math.max(daily.bestCombo, game.bestCombo),
    })
    : null;
  const dailyDone = Boolean(daily && dateKey && isDailyCompleted(daily.claim, dateKey));
  const isNewRecord = phase === 'over' && game.score > 0 && game.score > recordAtStart;

  const persistDaily = useCallback((next: DailyStored) => {
    dailyRef.current = next;
    setDaily(next);
    try { window.localStorage.setItem(DAILY_KEY, JSON.stringify(next)); } catch { /* segue */ }
  }, []);

  /** Aplica um novo estado do jogo: recorde, melhor do dia e meta (1x/dia). */
  const commitGame = useCallback((next: AltinhaTimingState) => {
    gameRef.current = next;
    setGame(next);

    const rec = updateRecord(recordRef.current, next.score);
    if (rec.record !== recordRef.current) {
      recordRef.current = rec.record;
      setRecord(rec.record);
      try { window.localStorage.setItem(BEST_KEY, String(rec.record)); } catch { /* segue */ }
    }

    const stored = dailyRef.current;
    if (stored) {
      let updated = stored;
      if (next.score > updated.bestScore || next.bestCombo > updated.bestCombo) {
        updated = {
          ...updated,
          bestScore: Math.max(updated.bestScore, next.score),
          bestCombo: Math.max(updated.bestCombo, next.bestCombo),
        };
      }
      // Meta batida resgata na hora, mas só 1x por dia (anti-farm).
      const chal = altinhaDailyChallenge(updated.dateKey);
      const done = dailyProgress(chal, {
        score: Math.max(updated.bestScore, next.score),
        bestCombo: Math.max(updated.bestCombo, next.bestCombo),
      }).completed;
      const claim = claimDailyReward(updated.claim, updated.dateKey, done);
      if (claim.granted) {
        updated = { ...updated, claim: claim.state };
        setDailyJustClaimed(true);
      }
      if (updated !== stored) persistDaily(updated);
    }
  }, [persistDaily]);

  /** Boneco reage ao toque e volta pra embaixadinha. */
  const reactBoneco = useCallback((grade: Feedback['grade'], lateral?: AltinhaLateralGrade) => {
    setBonecoAction(bonecoActionForFeedback(grade, lateral));
    if (bonecoTimerRef.current) clearTimeout(bonecoTimerRef.current);
    bonecoTimerRef.current = setTimeout(() => {
      if (phaseRef.current === 'playing') setBonecoAction('embaixadinha');
    }, 650);
  }, []);

  const startGame = useCallback(() => {
    bonecoXRef.current = 0;
    setBonecoAction('embaixadinha');
    const fresh = createAltinhaGame();
    setRecordAtStart(recordRef.current);
    cycleElapsedRef.current = 0;
    scaleRef.current = RING_START_SCALE;
    setFeedback(null);
    setDailyJustClaimed(false);
    phaseRef.current = 'playing';
    setPhase('playing');
    gameRef.current = fresh;
    setGame(fresh);
  }, []);

  const finishIfOver = useCallback((next: AltinhaTimingState) => {
    if (next.over) {
      phaseRef.current = 'over';
      setPhase('over');
      setBonecoAction(next.score > recordRef.current && next.score > 0 ? 'comemoracao' : 'tristeza');
    }
  }, []);

  // Toque com posição: -1 esquerda … 1 direita. Bola fora do eixo pede
  // buscar do lado dela; tocar de longe força a postura (ver engine).
  const tap = useCallback((playerOffset = 0) => {
    if (phaseRef.current !== 'playing') return;
    if (cycleElapsedRef.current < TAP_GRACE_MS) return;
    const distance = Math.abs(scaleRef.current - 1);
    const { state: next, grade, pointsEarned, lateral, postureBroken } = applyTouch(gameRef.current, distance, playerOffset);
    feedbackIdRef.current += 1;
    setFeedback({ grade, points: pointsEarned, id: feedbackIdRef.current, lateral, postureBroken });
    reactBoneco(grade, lateral);
    cycleElapsedRef.current = 0;
    scaleRef.current = RING_START_SCALE;
    commitGame(next);
    finishIfOver(next);
  }, [commitGame, finishIfOver, reactBoneco]);

  // Loop do anel: rAF com delta limitado (aba oculta não vira erro grátis)
  // e transform direto no DOM — sem re-render a 60fps, leve no Básico.
  useEffect(() => {
    if (phase !== 'playing') return;
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const delta = Math.min(now - last, 50);
      last = now;
      cycleElapsedRef.current += delta;
      const period = ringPeriodMs(gameRef.current.hits);
      const scale = RING_START_SCALE
        - (RING_START_SCALE - RING_END_SCALE) * (cycleElapsedRef.current / period);
      scaleRef.current = scale;

      if (scale < 1 - ALTINHA_GOOD_WINDOW) {
        const next = applyTimeout(gameRef.current);
        feedbackIdRef.current += 1;
        setFeedback({ grade: 'timeout', points: 0, id: feedbackIdRef.current, lateral: 'centrado' });
        reactBoneco('timeout');
        cycleElapsedRef.current = 0;
        scaleRef.current = RING_START_SCALE;
        commitGame(next);
        finishIfOver(next);
      } else if (ringRef.current) {
        const distance = Math.abs(scale - 1);
        ringRef.current.style.transform = `translate(calc(-50% + ${gameRef.current.ballOffset * 92}px), -50%) scale(${scale})`;
        ringRef.current.style.borderColor = distance <= ALTINHA_PERFECT_WINDOW
          ? '#fbbf24'
          : distance <= ALTINHA_GOOD_WINDOW ? '#34d399' : 'rgba(255,255,255,0.55)';
        ringRef.current.style.opacity = '1';
      }
      // Boneco busca a bola (esquerda/direita) e a bola desce pro toque.
      const step = stepBoneco(bonecoXRef.current, gameRef.current.ballOffset, delta);
      bonecoXRef.current = step.x;
      if (bonecoRef.current) {
        bonecoRef.current.style.transform =
          `translateX(calc(-50% + ${step.x}px)) rotate(${step.tiltDeg}deg) scaleX(${step.facing})`;
      }
      if (ballRef.current) {
        // Bola menor, deslocada pro lado externo da busca (simétrico
        // esquerda/direita) e acima do rosto: não cobre o olho do boneco.
        const side = gameRef.current.ballOffset < 0 ? -1 : 1;
        ballRef.current.style.transform =
          `translate(calc(-50% + ${gameRef.current.ballOffset * 92 + side * 42}px), calc(-50% + ${altinhaBallDropY(scaleRef.current) - 84}px))`;
      }
      if (phaseRef.current === 'playing') raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [phase, commitGame, finishIfOver, reactBoneco]);

  // --- Roda 3D (extra opcional, gate Básico intacto) ---
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<Awaited<ReturnType<typeof import('@/lib/altinha3dScene').createAltinhaScene>> | null>(null);
  const [action, setAction] = useState<AltinhaAction>('embaixadinha');
  const [quality, setQuality] = useState<AltinhaQuality>('equilibrado');
  // null = ainda decidindo; false = Básico segurando o download até o toque.
  const [started, setStarted] = useState<boolean | null>(null);
  const [juggles, setJuggles] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  // Uma tela só (Davi 24/12): Roda 3D escondida atrás de toque.
  const [rodaAberta, setRodaAberta] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      const key = altinhaDateKey(new Date());
      setDateKey(key);
      const stored = loadDaily(key);
      dailyRef.current = stored;
      setDaily(stored);
      try {
        const best = Number(window.localStorage.getItem(BEST_KEY) || 0) || 0;
        recordRef.current = best;
        setRecord(best);
      } catch { /* sem storage: recorde só da sessão */ }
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
          setJuggles((n) => n + 1);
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

  const shareScore = Math.max(game.score, daily?.bestScore ?? 0);
  const shareCombo = game.score >= (daily?.bestScore ?? 0)
    ? game.bestCombo
    : (daily?.bestCombo ?? 0);
  const shareUrl = altinhaWhatsAppUrl(altinhaShareText({
    score: shareScore,
    bestCombo: shareCombo,
    challenge,
    dailyCompleted: dailyDone,
  }));

  return (
    <main className="min-h-dvh bg-zinc-950 text-white flex flex-col overflow-x-hidden">
      <header className="flex items-center gap-3 px-4 py-3 w-full max-w-xl mx-auto">
        <Link href="/dashboard" className="min-h-[44px] flex items-center px-3 rounded-xl bg-white/10 font-bold text-sm shrink-0">
          ← Voltar
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="font-black text-lg leading-tight whitespace-nowrap">Altinha</h1>
          <p className="text-xs text-zinc-400">Timing jogável + roda 3D extra</p>
        </div>
        <HelpTip
          id="altinha-3d"
          title="Como jogar a Altinha"
          lines={[
            'O anel encolhe em direção ao anel alvo: toque no botão grande (ou na arena) quando os dois coincidirem.',
            'Perfeito vale 100 e bom vale 50, vezes o multiplicador do combo (sobe a cada 5 acertos seguidos, até 5x). Errou ou deixou passar: perde 1 das 3 vidas e o combo zera.',
            'O boneco busca a bola pra esquerda e direita fazendo freestyle: toque quando a bola descer até ele e os anéis coincidirem.',
            'A cada acerto o anel fica mais rápido. Depois dos primeiros toques a bola cai fora do eixo: toque do lado dela (◀ ▶ ou no lado da arena) pra buscar — bônus e combo sobe. Tocar de longe força a postura (metade dos pontos, combo parado); longe demais não alcança. Postura zerada quebra o combo.',
            'O desafio do dia tem a mesma meta pra todo mundo e só conclui 1x por dia — repetir não acumula.',
            'A roda 3D abaixo é um extra animado (mocap). No Básico ela só baixa se você pedir; o jogo de timing é leve e já roda.',
          ]}
        />
      </header>

      <div className="w-full max-w-xl mx-auto px-4 space-y-3">
        {/* Placar do timing */}
        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="rounded-2xl bg-white/5 border border-white/10 py-2 px-1 min-w-0">
            <p className="font-black text-lg leading-tight truncate">{game.score.toLocaleString('pt-BR')}</p>
            <p className="text-[11px] text-zinc-400">pontos</p>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/10 py-2 px-1 min-w-0">
            <p className="font-black text-lg leading-tight truncate">
              {game.combo}<span className="text-amber-300 text-sm"> ×{game.multiplier}</span>
            </p>
            <p className="text-[11px] text-zinc-400">combo</p>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/10 py-2 px-1 min-w-0">
            <p className="font-black text-lg leading-tight" aria-label={`${game.lives} vidas restantes`}>
              <span aria-hidden>{'●'.repeat(game.lives)}<span className="text-zinc-700">{'●'.repeat(Math.max(0, 3 - game.lives))}</span></span>
            </p>
            <p className="text-[11px] text-zinc-400">vidas</p>
          </div>
          <div className="rounded-2xl bg-white/5 border border-white/10 py-2 px-1 min-w-0">
            <p className="font-black text-lg leading-tight truncate">{record.toLocaleString('pt-BR')}</p>
            <p className="text-[11px] text-zinc-400">recorde</p>
          </div>
        </div>

        {/* Postura: forçar de longe cobra; centrado recupera */}
        <div className="flex items-center gap-2" aria-label={`Postura ${game.posture} de 100`}>
          <span className="text-[11px] font-bold text-zinc-400 shrink-0">🧍 Postura</span>
          <div className="h-2.5 flex-1 rounded-full bg-white/10 overflow-hidden" role="progressbar" aria-valuenow={game.posture} aria-valuemax={100}>
            <div
              className={`h-full transition-all ${game.posture <= 25 ? 'bg-red-400' : game.posture <= 50 ? 'bg-amber-400' : 'bg-emerald-400'}`}
              style={{ width: `${game.posture}%` }}
            />
          </div>
          <span className="text-[11px] font-black shrink-0">{game.posture}</span>
        </div>

        {/* Arena do timing */}
        <div
          role="button"
          aria-label={phase === 'playing' ? 'Arena da altinha: toque quando os anéis coincidirem' : 'Arena da altinha'}
          onPointerDown={(e) => {
            e.preventDefault();
            const rect = e.currentTarget.getBoundingClientRect();
            tap(Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1)));
          }}
          className="relative h-[288px] sm:h-[360px] rounded-3xl bg-gradient-to-b from-emerald-950/70 to-zinc-900 border border-white/10 overflow-hidden select-none touch-manipulation cursor-pointer"
        >
          {/* Anel alvo */}
          <div
            aria-hidden
            className="absolute left-1/2 top-1/2 w-[176px] h-[176px] rounded-full border-4 border-dashed border-white/35 transition-transform duration-200"
            style={{ transform: `translate(calc(-50% + ${game.ballOffset * 92}px), -50%)` }}
          />
          {/* Anel que encolhe */}
          <div
            ref={ringRef}
            aria-hidden
            className="absolute left-1/2 top-1/2 w-[176px] h-[176px] rounded-full border-4"
            style={{
              transform: `translate(-50%, -50%) scale(${RING_START_SCALE})`,
              borderColor: 'rgba(255,255,255,0.55)',
              opacity: phase === 'playing' ? 1 : 0.25,
            }}
          />
          {/* Boneco buscando a bola: sprite por qualidade, SVG no Básico */}
          <div
            ref={bonecoRef}
            aria-hidden
            className="absolute left-1/2 bottom-0 h-[248px] sm:h-[300px] pointer-events-none will-change-transform"
            style={{ transform: 'translateX(-50%)' }}
          >
            <ChibiCharacter
              action={bonecoAction}
              className="h-full w-auto"
              label=""
              fallback={<BonecoSvg />}
            />
          </div>
          <p
            ref={ballRef}
            aria-hidden
            className="absolute left-1/2 top-1/2 text-[36px] leading-none will-change-transform"
            style={{ transform: `translate(calc(-50% + ${game.ballOffset * 92 + (game.ballOffset < 0 ? -42 : 42)}px), calc(-50% - 84px))` }}
          >⚽</p>
          {phase === 'playing' && Math.abs(game.ballOffset) >= 0.3 && (
            <p aria-live="polite" className="absolute left-0 right-0 bottom-3 text-center font-black text-sm text-amber-300">
              {game.ballOffset > 0 ? 'Bola caindo à direita → busca! ▶' : '◀ Bola caindo à esquerda — busca!'}
            </p>
          )}

          {feedback && phase === 'playing' && (
            <p
              key={feedback.id}
              aria-live="polite"
              className={`absolute left-0 right-0 top-4 text-center font-black text-2xl ${FEEDBACK_CLASS[feedback.grade]}`}
            >
              {feedback.postureBroken
                ? 'Postura quebrou — combo zerou!'
                : feedback.lateral === 'buscou'
                  ? 'Buscou fora do eixo!'
                  : feedback.lateral === 'forcado'
                    ? 'Forçado — postura!'
                    : feedback.lateral === 'fora'
                      ? 'Não alcançou!'
                      : FEEDBACK_LABEL[feedback.grade]}
              {feedback.points > 0 ? <span className="text-base align-middle"> +{feedback.points}</span> : null}
            </p>
          )}

          {phase === 'idle' && (
            <div className="absolute inset-x-4 bottom-3 px-4 py-2 text-center rounded-2xl bg-zinc-950/65 backdrop-blur-sm">
              <p className="font-black">Toque quando os anéis coincidirem</p>
              <p className="text-xs text-zinc-400 mt-1">Perfeito no centro · 3 vidas · depois a bola sai do eixo: busca do lado dela</p>
            </div>
          )}

          {phase === 'over' && (
            <div className="absolute inset-x-3 bottom-3 flex flex-col items-center gap-0.5 px-4 py-3 text-center rounded-2xl bg-zinc-950/92 border border-white/15 shadow-2xl">
              <p className="font-black text-base leading-tight">Fim de jogo</p>
              <p className="font-black text-3xl leading-tight">{game.score.toLocaleString('pt-BR')} <span className="text-sm text-zinc-400">pontos</span></p>
              <p className="text-sm text-zinc-300">
                Melhor combo {game.bestCombo} · {game.perfects} perfeitos · {game.goods} bons · {game.lateralSaves} buscas fora do eixo
              </p>
              {isNewRecord
                ? <p className="font-black text-amber-300">🏆 Novo recorde!</p>
                : <p className="text-xs text-zinc-400">Recorde: {record.toLocaleString('pt-BR')} pontos</p>}
              {dailyJustClaimed && <p className="font-black text-emerald-300">✅ Desafio do dia concluído!</p>}
            </div>
          )}
        </div>

        {/* Botão principal perto do polegar */}
        {phase === 'playing' ? (
          <div className="grid grid-cols-[1fr_1.4fr_1fr] gap-2" role="group" aria-label="Toque buscando a bola: esquerda, centro ou direita">
            {([
              { offset: -0.55, label: '◀', aria: 'Toque buscando à esquerda' },
              { offset: 0, label: 'TOQUE! ⚽', aria: 'Toque no centro' },
              { offset: 0.55, label: '▶', aria: 'Toque buscando à direita' },
            ] as const).map((zone) => (
              <button
                key={zone.aria}
                type="button"
                aria-label={zone.aria}
                onPointerDown={(e) => { e.preventDefault(); tap(zone.offset); }}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); tap(zone.offset); }
                  if (e.key === 'ArrowLeft') { e.preventDefault(); tap(-0.55); }
                  if (e.key === 'ArrowRight') { e.preventDefault(); tap(0.55); }
                }}
                className="min-h-[64px] rounded-3xl bg-emerald-500 active:bg-emerald-400 text-emerald-950 font-black text-2xl cursor-pointer touch-manipulation select-none"
              >
                {zone.label}
              </button>
            ))}
          </div>
        ) : (
          <button
            type="button"
            onClick={startGame}
            className="min-h-[64px] w-full rounded-3xl bg-emerald-500 active:bg-emerald-400 text-emerald-950 font-black text-2xl cursor-pointer touch-manipulation"
          >
            {phase === 'over' ? '↻ Jogar de novo' : '▶ Jogar'}
          </button>
        )}

        {/* Desafio diário */}
        <section aria-label="Desafio diário da altinha" className="rounded-2xl bg-white/5 border border-white/10 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="font-black text-sm">🎯 Desafio do dia</p>
            {dailyDone
              ? <span className="text-xs font-black text-emerald-300 shrink-0">✅ Concluído</span>
              : <span className="text-xs font-bold text-zinc-400 shrink-0">vale 1x hoje</span>}
          </div>
          {challenge && progress ? (
            <>
              <p className="text-sm text-zinc-200">{challenge.label}</p>
              <div
                className="h-2.5 rounded-full bg-white/10 overflow-hidden"
                role="progressbar"
                aria-valuenow={progress.current}
                aria-valuemax={progress.target}
                aria-label={`Progresso do desafio: ${progress.current} de ${progress.target}`}
              >
                <div
                  className={`h-full transition-all ${dailyDone ? 'bg-emerald-400' : 'bg-amber-400'}`}
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
              <p className="text-xs text-zinc-400">
                {dailyDone
                  ? 'Meta batida hoje — repetir não acumula, volta amanhã pra nova meta.'
                  : `Progresso: ${progress.current.toLocaleString('pt-BR')} de ${progress.target.toLocaleString('pt-BR')} (${progress.percent}%)`}
              </p>
            </>
          ) : (
            <p className="text-sm text-zinc-400">Carregando a meta de hoje…</p>
          )}
          <a
            href={shareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[48px] w-full flex items-center justify-center rounded-2xl bg-emerald-500 text-emerald-950 font-black text-base"
          >
            Compartilhar no WhatsApp
          </a>
        </section>
      </div>

      {/* Roda 3D escondida por toque: essencial cabe numa tela só */}
      <div className="w-full max-w-xl mx-auto px-4 pt-3">
        <button
          type="button"
          aria-expanded={rodaAberta}
          onClick={() => setRodaAberta((v) => !v)}
          className="w-full min-h-11 rounded-2xl bg-white/10 text-white font-black text-sm cursor-pointer"
        >
          {rodaAberta ? 'Esconder a Roda 3D ▴' : 'Roda 3D (extra) ▾'}
        </button>
      </div>
      {rodaAberta && (
      <section aria-label="Roda 3D (extra opcional)" className="w-full max-w-xl mx-auto px-4 pt-4 pb-6 space-y-3">
        <div className="flex items-end justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-black text-base leading-tight">Roda 3D <span className="text-zinc-400 font-bold text-xs">(extra opcional)</span></h2>
            <p className="text-xs text-zinc-400">Animação com mocap — os toques contam sozinhos.</p>
          </div>
          {started && ready && (
            <p className="text-right shrink-0">
              <span className="font-black text-lg leading-tight">{juggles}</span>
              <span className="block text-[11px] text-zinc-400">toques da roda</span>
            </p>
          )}
        </div>

        <div className="relative h-[38dvh] min-h-[260px] rounded-3xl overflow-hidden border border-white/10 bg-zinc-900">
          <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" aria-label="Cena 3D da altinha" />
          {started === false && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center">
              <p className="text-4xl" aria-hidden>⚽</p>
              <p className="font-black">Qualidade Básico ativa</p>
              <p className="text-sm text-zinc-400 max-w-sm">
                Pra respeitar teu aparelho, a cena 3D (uns 5,9 MB) só baixa se você pedir.
                O jogo de timing acima é leve e já roda no Básico.
              </p>
              <button
                type="button"
                onClick={() => setStarted(true)}
                className="min-h-[52px] px-6 rounded-2xl bg-emerald-500 text-emerald-950 font-black cursor-pointer"
              >
                Carregar a roda 3D mesmo assim
              </button>
            </div>
          )}
          {started && !ready && !error && (
            <p className="absolute inset-0 flex items-center justify-center font-bold text-zinc-300">
              Carregando a roda…
            </p>
          )}
          {error && (
            <p className="absolute inset-0 flex items-center justify-center font-bold text-zinc-300 px-6 text-center">
              Teu aparelho não abriu o 3D. O jogo de timing acima segue normal.
            </p>
          )}
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {ACTIONS.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => chooseAction(a.id)}
              className={`min-h-[44px] rounded-2xl font-black text-[12px] leading-tight cursor-pointer px-1 ${action === a.id ? 'bg-amber-400 text-zinc-950' : 'bg-white/10 text-white'}`}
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
      </section>
      )}
    </main>
  );
}
