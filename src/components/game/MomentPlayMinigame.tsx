'use client';

import { useModalDismiss } from '@/hooks/useModalDismiss';

// ==============================================================================
// BOLA NA REDE — LANCE DECISIVO COM FÍSICA (Onda A)
// Chutes/passes com física determinística, continuidade/combo e deslize
// contínuo. Jogadores animados por código (cores/iniciais do kit, sem foto
// nem escudo oficial), qualidade Automático/Básico/Equilibrado/Alto/Ultra e
// alternativa completa por botões/teclado ao gesto.
// ==============================================================================

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import { packFor } from '@/engine/positionPacks';
import { footAdvantage, sideFromAim } from '@/engine/ambidexterity';
import { drawChibiSprite, useChibiPack } from '@/components/game/ChibiCharacter';
import { chibiFrame } from '@/engine/chibiV4';
import { sound } from '@/lib/soundEffects';
import { haptic, HAPTIC } from '@/lib/haptics';
import {
  MOMENT_TYPES,
  PASS_TYPES,
  QUALITY_OPTIONS,
  SHOT_TYPES,
  comboMultiplier,
  continuityRating,
  continuitySequence,
  deriveSeed,
  downgradeQuality,
  evaluateSwipe,
  gestureSpinFromPath,
  resolveMoment,
  resolveQuality,
  shouldDowngradeForFps,
  stageTimeLimit,
  swipeLayout,
  type GraphicsQualityPreset,
  type GraphicsQualitySetting,
  type MomentResult,
  type MomentTypeId,
  type SwipePoint,
  type SwipeResult,
} from '@/engine/momentPhysics';
import {
  DRIBBLE_GESTURES,
  addOusadia,
  canGamebreaker,
  classifyDribbleSwipe,
  defenderLean,
  evaluateDribble,
  normalizeOusadia,
  ousadiaGainForMoment,
  ousadiaReplayAction,
  resolveGamebreaker,
  type DribbleGesture,
  type DribbleResult,
} from '@/engine/ousadia';

export type MomentPlayMode = 'moment' | 'continuity' | 'swipe';

export interface MomentPlayResult {
  success: boolean;
  goal: boolean;
  pass: boolean;
  points: number;
  ratingBonus: number;
  label: string;
  playMode: MomentPlayMode;
  /** Barra Ousadia depois do lance (0–100). */
  ousadiaBar?: number;
  /** Lance executado como Gamebreaker (barra cheia consumida). */
  gamebreaker?: boolean;
  /** Desfecho do drible pré-lance, se houve. */
  dribbleOutcome?: DribbleResult['outcome'];
}

interface MomentPlayMinigameProps {
  mode?: 'training' | 'match_clutch';
  initialPlayMode?: MomentPlayMode;
  /** Seed do lance (partida: fixture+minuto). Mesma seed = mesmo sorteio. */
  seed: string;
  attributes?: Record<string, number | undefined>;
  opponentOverall?: number;
  homeColor?: string;
  awayColor?: string;
  playerInitials?: string;
  onResult?: (result: MomentPlayResult) => void;
  onClose?: () => void;
}

const W = 560;
const H = 400;
const SKIN_TONES = ['#fce7d2', '#f5cba7', '#c68b59', '#8d5524', '#5b3a1e'];
const HAIR_COLORS = ['#18181b', '#3f2d20', '#6b4f2a', '#a16207', '#27272a'];

function initialsHash(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) % 997;
  return h;
}

interface DrawPlayerOpts {
  kit: string;
  kitAlt: string;
  initials: string;
  scale: number;
  phase: number;
  pose: 'idle' | 'run' | 'kick' | 'dive' | 'head' | 'bicycle' | 'keeper';
  detail: boolean;
  shadow: boolean;
  seedNum: number;
  /** goal = costas pra câmera encarando o gol; camera = rosto (goleiro/defesa). */
  facing?: 'camera' | 'goal';
}

/** Jogador animado por código: kit por cores/listras/iniciais, sem foto/escudo. */
function drawAnimatedPlayer(ctx: CanvasRenderingContext2D, x: number, y: number, o: DrawPlayerOpts) {
  const s = o.scale;
  const skin = SKIN_TONES[o.seedNum % SKIN_TONES.length];
  const hair = HAIR_COLORS[o.seedNum % HAIR_COLORS.length];
  ctx.save();
  ctx.translate(x, y);
  if (o.pose === 'dive') ctx.rotate(1.15);
  if (o.pose === 'bicycle') ctx.rotate(-2.4);
  if (o.pose === 'head') ctx.translate(0, -10 * s + Math.sin(o.phase) * 2 * s);
  if (o.shadow) {
    // Sombra longa da hora dourada no detalhe (Ultra/Alto), curta no básico.
    ctx.fillStyle = o.detail ? 'rgba(60,30,5,0.32)' : 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(o.detail ? 12 * s : 0, 2 * s, (o.detail ? 26 : 16) * s, 5 * s, o.detail ? -0.1 : 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const swing = o.pose === 'run' ? Math.sin(o.phase) * 14 * s : o.pose === 'kick' ? 16 * s : 4 * s;
  ctx.lineCap = 'round';
  // Pernas (meião + chuteira)
  for (const side of [-1, 1]) {
    const footX = side * 7 * s + (side < 0 ? -swing : swing);
    const footY = o.pose === 'bicycle' ? -34 * s : 0;
    ctx.strokeStyle = skin;
    ctx.lineWidth = 6 * s;
    ctx.beginPath();
    ctx.moveTo(side * 6 * s, -26 * s);
    ctx.lineTo(footX, footY - 4 * s);
    ctx.stroke();
    ctx.strokeStyle = o.kitAlt;
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(footX, footY - 10 * s);
    ctx.lineTo(footX, footY - 3 * s);
    ctx.stroke();
    ctx.fillStyle = '#18181b';
    ctx.fillRect(footX - 4 * s, footY - 4 * s, 10 * s, 4 * s);
  }
  // Calção
  ctx.fillStyle = '#18181b';
  ctx.fillRect(-11 * s, -38 * s, 22 * s, 14 * s);
  // Camisa do kit (listras verticais no detalhe) com volume/tecido
  if (o.detail) {
    const grad = ctx.createLinearGradient(-14 * s, 0, 14 * s, 0);
    grad.addColorStop(0, 'rgba(0,0,0,0.35)'); grad.addColorStop(0.45, 'rgba(255,255,255,0.16)'); grad.addColorStop(1, 'rgba(0,0,0,0.18)');
    ctx.fillStyle = o.kit;
    ctx.beginPath(); ctx.roundRect(-14 * s, -66 * s, 28 * s, 30 * s, 6 * s); ctx.fill();
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.roundRect(-14 * s, -66 * s, 28 * s, 30 * s, 6 * s); ctx.fill();
  }
  ctx.fillStyle = o.kit;
  ctx.beginPath();
  ctx.roundRect(-14 * s, -66 * s, 28 * s, 30 * s, 6 * s);
  ctx.fill();
  if (o.detail) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = o.kitAlt;
    for (let i = -1; i <= 1; i++) ctx.fillRect(i * 10 * s - 3 * s, -66 * s, 6 * s, 30 * s);
    ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = `900 ${(o.facing === 'goal' ? 15 : 10) * s}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(o.facing === 'goal' ? '10' : o.initials.slice(0, 3).toUpperCase(), 0, -44 * s);
  }
  // Braços
  const armSwing = o.pose === 'run' ? Math.sin(o.phase) * 10 * s : o.pose === 'keeper' || o.pose === 'dive' ? 18 * s : 6 * s;
  ctx.strokeStyle = skin;
  ctx.lineWidth = 5.5 * s;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 13 * s, -60 * s);
    ctx.lineTo(side * (18 * s + (o.pose === 'keeper' || o.pose === 'dive' ? 8 * s : 0)), -42 * s + (side < 0 ? armSwing : -armSwing));
    ctx.stroke();
  }
  // Cabeça + cabelo (sem rosto de atleta real)
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -76 * s, 10 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hair;
  ctx.beginPath();
  if (o.facing === 'goal') ctx.arc(0, -77 * s, 10.2 * s, Math.PI * 0.95, Math.PI * 2.05);
  else ctx.arc(0, -79 * s, 10 * s, Math.PI, Math.PI * 2);
  ctx.fill();
  if (o.facing === 'goal') { ctx.beginPath(); ctx.ellipse(0, -72 * s, 9.6 * s, 6.5 * s, 0, 0, Math.PI * 2); ctx.fill(); }
  if (o.detail && o.seedNum % 4 === 0) ctx.fillRect(-3 * s, -90 * s, 6 * s, 8 * s); // moicano
  if (o.detail && o.facing !== 'goal') {
    // Expressão: foco no lance, esforço no chute/mergulho, alegria no cabeceio.
    ctx.fillStyle = '#1c1410';
    for (const ex of [-3.5, 3.5]) { ctx.beginPath(); ctx.arc(ex * s, -75 * s, 1.3 * s, 0, Math.PI * 2); ctx.fill(); }
    ctx.strokeStyle = hair; ctx.lineWidth = 1.6 * s; ctx.lineCap = 'round';
    const browY = o.pose === 'kick' || o.pose === 'dive' ? -79.5 : -80.5;
    ctx.beginPath();
    ctx.moveTo(-6 * s, browY * s); ctx.lineTo(-1.5 * s, (browY + (o.pose === 'kick' ? 1.4 : 0)) * s);
    ctx.moveTo(6 * s, browY * s); ctx.lineTo(1.5 * s, (browY + (o.pose === 'kick' ? 1.4 : 0)) * s);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(90,45,30,0.9)'; ctx.lineWidth = 1.5 * s;
    ctx.beginPath();
    if (o.pose === 'head' || o.pose === 'bicycle') ctx.arc(0, -70.5 * s, 3.4 * s, 0.15 * Math.PI, 0.85 * Math.PI);
    else { ctx.moveTo(-2.6 * s, -69.5 * s); ctx.lineTo(2.6 * s, -69.5 * s); }
    ctx.stroke();
    // Luz de contorno dourada no ombro/cabeça
    ctx.strokeStyle = 'rgba(250,204,21,0.55)'; ctx.lineWidth = 1.6 * s;
    ctx.beginPath(); ctx.arc(0, -76 * s, 10 * s, -0.9, 0.5); ctx.stroke();
  }
  ctx.restore();
}

export function MomentPlayMinigame({
  mode = 'training',
  initialPlayMode = 'moment',
  seed,
  attributes = {},
  opponentOverall = 70,
  homeColor = '#10b981',
  awayColor = '#dc2626',
  playerInitials = '10',
  onResult,
  onClose,
}: MomentPlayMinigameProps) {
  useModalDismiss(Boolean(onClose), () => onClose?.());
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const graphicsQuality = useGameStore((s) => s.graphicsQuality ?? 'auto');
  const playerPosition = useGameStore((s) => s.playerProfile?.position);
  const preferredFoot = useGameStore((s) => s.playerProfile?.preferredFoot);
  const recordMomentRecord = useGameStore((s) => s.recordMomentRecord);
  const storedOusadia = useGameStore((s) => s.playerProfile?.ousadiaBar);
  const setOusadiaBar = useGameStore((s) => s.setOusadiaBar);
  // Lances do pacote da posição vêm primeiro, marcados com ★.
  const recommendedMoments = playerPosition ? packFor(playerPosition).momentTypeIds : [];
  const orderedTypes = <T extends { id: string }>(types: T[]): T[] =>
    [...types].sort((a, b) => Number(recommendedMoments.includes(b.id)) - Number(recommendedMoments.includes(a.id)));
  const setGraphicsQuality = useGameStore((s) => s.setGraphicsQuality);
  const chibiPack = useChibiPack('goal'); // cobrador encara o gol: pacote de costas
  const chibiReplayPack = useChibiPack('camera'); // corte do drible/Gamebreaker (extras Mixamo no Alto/Ultra)

  const [playMode, setPlayMode] = useState<MomentPlayMode>(initialPlayMode);
  const [typeId, setTypeId] = useState<MomentTypeId>('colocado');
  const [aimX, setAimX] = useState(0.65);
  const [aimY, setAimY] = useState(0.55);
  const [power, setPower] = useState(0.85);
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<'idle' | 'animating' | 'result'>('idle');
  const [feedback, setFeedback] = useState('Arraste curvo pra dar efeito na bola e solte pra executar — ou use os botões abaixo.');
  const [lastResult, setLastResult] = useState<MomentResult | null>(null);
  const [swipeResult, setSwipeResult] = useState<SwipeResult | null>(null);
  const [stage, setStage] = useState(0);
  const [combo, setCombo] = useState(0);
  const [points, setPoints] = useState(0);
  const [timeLeft, setTimeLeft] = useState(stageTimeLimit(0));
  const [ousadia, setOusadia] = useState(() => normalizeOusadia(storedOusadia));
  const [dribble, setDribble] = useState<DribbleResult | null>(null);
  const [dribbleArmed, setDribbleArmed] = useState(false);
  const [gamebreakerUsed, setGamebreakerUsed] = useState(false);
  const [effectivePreset, setEffectivePreset] = useState<GraphicsQualityPreset>(() =>
    typeof window === 'undefined' ? 'equilibrado' : resolveQuality(graphicsQuality, { deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory, hardwareConcurrency: navigator.hardwareConcurrency, devicePixelRatio: window.devicePixelRatio }).id,
  );

  const dribbleAttemptKey = playMode === 'continuity' ? stage : mode === 'training' ? attempt : 0;
  const lean = defenderLean(seed, dribbleAttemptKey);
  const sequence = useMemo(() => continuitySequence(seed), [seed]);
  const swipe = useMemo(() => swipeLayout(seed), [seed]);
  const activeTypeId: MomentTypeId = playMode === 'continuity' ? sequence[Math.min(stage, sequence.length - 1)] : typeId;
  const def = MOMENT_TYPES[activeTypeId];
  const attribute = attributes[def.attribute] ?? attributes.overall ?? 72;

  const stateRef = useRef({
    phase: 'idle' as 'idle' | 'animating' | 'result',
    animStart: 0,
    result: null as MomentResult | null,
    aimX: 0.65,
    aimY: 0.55,
    swipePath: [] as SwipePoint[], gesturePath: [] as {x:number;y:number}[],
    swipeActive: false,
    stageDeadline: 0,
    reported: false,
    ousadia: normalizeOusadia(storedOusadia),
    replayKind: null as DribbleGesture | 'gamebreaker' | null,
    replayUntil: 0,
    lean: 'esquerda' as 'esquerda' | 'direita',
    showDefender: false,
  });
  // Anti-farm: no treino a barra é local da sessão (pratica drible e
  // Gamebreaker sem encher/gastar a barra que vale na partida).
  const updateOusadia = useCallback((next: number) => {
    const value = normalizeOusadia(next);
    stateRef.current.ousadia = value;
    setOusadia(value);
    if (mode === 'match_clutch') setOusadiaBar(value);
    return value;
  }, [mode, setOusadiaBar]);
  useEffect(() => {
    stateRef.current.lean = lean;
    stateRef.current.showDefender = playMode !== 'swipe';
  }, [lean, playMode]);
  useEffect(() => {
    stateRef.current.aimX = aimX;
    stateRef.current.aimY = aimY;
  }, [aimX, aimY]);

  const reducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const deviceHints = useCallback(() => {
    const nav = navigator as Navigator & { deviceMemory?: number };
    return {
      deviceMemory: nav.deviceMemory,
      hardwareConcurrency: nav.hardwareConcurrency,
      devicePixelRatio: window.devicePixelRatio,
      screenWidth: window.screen?.width,
    };
  }, []);


  const reportResult = useCallback(
    (result: MomentPlayResult) => {
      if (mode === 'match_clutch' && stateRef.current.reported) return;
      stateRef.current.reported = true;
      onResult?.(result);
    },
    [mode, onResult],
  );

  const pendingMatchResult = useRef<MomentPlayResult | null>(null);

  const finishContinuity = (scored: boolean, totalPoints: number, stagesDone: number, label: string) => {
      const rating = continuityRating(totalPoints, stagesDone, sequence.length, scored);
      setPhase('result');
      stateRef.current.phase = 'result';
      setFeedback(`${label} Nota do lance: ${rating.toFixed(1)} · ${totalPoints} pts`);
      if (mode === 'training') {
        reportResult({
          success: scored || stagesDone >= 2,
          goal: scored,
          pass: !scored && stagesDone >= 2,
          points: totalPoints,
          ratingBonus: scored ? 0.5 : stagesDone >= 2 ? 0.25 : 0,
          label,
          playMode: 'continuity',
          ousadiaBar: stateRef.current.ousadia,
          gamebreaker: gamebreakerUsed,
          dribbleOutcome: dribble?.outcome,
        });
      } else {
        stateRef.current.result = null;
        setLastResult(null);
        // No clutch, o botão Continuar entrega o resultado (guardado no ref).
        pendingMatchResult.current = {
          success: scored || stagesDone >= 2,
          goal: scored,
          pass: !scored && stagesDone >= 2,
          points: totalPoints,
          ratingBonus: scored ? 0.5 : stagesDone >= 2 ? 0.25 : 0,
          label,
          playMode: 'continuity',
          ousadiaBar: stateRef.current.ousadia,
          gamebreaker: gamebreakerUsed,
          dribbleOutcome: dribble?.outcome,
        };
      }
  };
  const doDribble = (gesture: DribbleGesture) => {
      if (stateRef.current.phase !== 'idle' || playMode === 'swipe' || dribble) return;
      const result = evaluateDribble({
        gesture,
        seed,
        attempt: dribbleAttemptKey,
        dribbling: attributes.dribbling ?? attributes.overall ?? 72,
        opponentOverall,
      });
      setDribble(result);
      setDribbleArmed(false);
      const bar = updateOusadia(addOusadia(stateRef.current.ousadia, result.ousadiaDelta));
      stateRef.current.replayKind = gesture;
      stateRef.current.replayUntil = performance.now() + (reducedMotion ? 350 : 1100);
      setFeedback(`${result.label} Ousadia ${bar}/100${canGamebreaker(bar) && def.kind === 'shot' ? ' — GAMEBREAKER pronto!' : ''} Agora mira e executa.`);
      if (result.outcome === 'limpo') { sound.playCheer(); haptic(HAPTIC.tap); }
      else if (result.outcome === 'desarmado') { sound.playWhistle(); haptic(HAPTIC.miss); }
      else haptic(HAPTIC.tap);
  };

  const execute = (pressureFactor = 1, useGamebreaker = false) => {
      if (stateRef.current.phase !== 'idle' || playMode === 'swipe') return;
      if (useGamebreaker && (def.kind !== 'shot' || !canGamebreaker(stateRef.current.ousadia))) return;
      const attemptSeed =
        playMode === 'continuity'
          ? deriveSeed(seed, stage)
          : mode === 'training'
            ? `${seed}-treino-${attempt}`
            : seed;
      const momentInput = {
        typeId: activeTypeId,
        seed: attemptSeed,
        aimX: stateRef.current.aimX,
        aimY: stateRef.current.aimY,
        power,
        attribute,
        opponentOverall,
        combo: (playMode === 'continuity' ? combo : 0) + (dribble?.comboBonus ?? 0),
        pressureFactor: Math.max(pressureFactor, dribble?.pressureFactor ?? 1),
        preferredFoot,
        gestureSpin: gestureSpinFromPath(stateRef.current.gesturePath),
      };
      const gb = useGamebreaker
        ? resolveGamebreaker({ ...momentInput, ousadiaBar: stateRef.current.ousadia })
        : null;
      if (useGamebreaker && !gb) return;
      const result = gb ? gb.result : resolveMoment(momentInput);
      if (gb) {
        updateOusadia(gb.ousadiaAfter);
        setGamebreakerUsed(true);
        stateRef.current.replayKind = 'gamebreaker';
        stateRef.current.replayUntil = performance.now() + (reducedMotion ? 350 : 1100);
      }
      stateRef.current.result = result;
      stateRef.current.phase = 'animating';
      stateRef.current.animStart = performance.now();
      setLastResult(result);
      setPhase('animating');
      setFeedback('Bola a caminho…');
      // Sensação do lance: chute sai com som e vibração curta.
      sound.playKickPower(Math.round(power * 100));
      haptic(HAPTIC.kick);
  };
  const executeRef = useRef(execute);
  useEffect(() => {
    executeRef.current = execute;
  });

  // Fim da animação da trajetória → resolve a etapa/lance.
  useEffect(() => {
    if (phase !== 'animating') return;
    const timer = setTimeout(
      () => {
        const result = stateRef.current.result;
        if (!result) return;
        if (result.outcome === 'goal') { sound.playGoal(); haptic(HAPTIC.goal); }
        else if (result.success) { sound.playCheer(); haptic(HAPTIC.tap); }
        else { sound.playWhistle(); haptic(HAPTIC.miss); }
        // Recordes de distância/velocidade + mapa de calor (vitrine/perfil)
        recordMomentRecord({
          kind: result.kind,
          success: result.success,
          goal: result.outcome === 'goal',
          distanceM: MOMENT_TYPES[result.typeId].distance,
          speedKmh: result.speedAtImpact * 3.6,
          impactX: result.impact.x,
          impactY: result.impact.y,
          chain: playMode === 'continuity' ? combo + (result.success ? 1 : 0) : undefined,
        });
        const barAfter = updateOusadia(addOusadia(stateRef.current.ousadia, ousadiaGainForMoment(result)));
        if (playMode === 'continuity') {
          const gained = result.success ? Math.round(result.points * comboMultiplier(combo)) : 0;
          const total = points + gained;
          if (result.success && stage < sequence.length - 1) {
            setPoints(total);
            setCombo(combo + 1);
            setDribble(null);
            setGamebreakerUsed(false);
            setStage(stage + 1);
            setTimeLeft(stageTimeLimit(stage + 1));
            stateRef.current.stageDeadline = performance.now() + stageTimeLimit(stage + 1) * 1000;
            stateRef.current.phase = 'idle';
            setPhase('idle');
            setFeedback(`${result.label} Execução ${result.executionLabel.toLowerCase()} (${result.executionQuality}/100). Combo x${comboMultiplier(combo + 1).toFixed(1)} — próxima: ${MOMENT_TYPES[sequence[stage + 1]].label}.`);
            return;
          }
          setPoints(total);
          finishContinuity(result.outcome === 'goal', total, result.success ? stage + 1 : stage, result.label);
          return;
        }
        stateRef.current.phase = 'result';
        setPhase('result');
        setFeedback(`${result.label} Execução ${result.executionLabel.toLowerCase()} (${result.executionQuality}/100) · ${result.points} pts`);
        const playResult: MomentPlayResult = {
          success: result.success,
          goal: result.outcome === 'goal',
          pass: result.kind === 'pass' && result.success,
          points: result.points,
          ratingBonus: result.ratingBonus,
          label: result.label,
          playMode,
          ousadiaBar: barAfter,
          gamebreaker: gamebreakerUsed,
          dribbleOutcome: dribble?.outcome,
        };
        if (mode === 'training') reportResult(playResult);
        else pendingMatchResult.current = playResult;
      },
      reducedMotion ? 300 : 1050,
    );
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const finishSwipe = useCallback(
    (releasedEarly: boolean) => {
      if (stateRef.current.phase !== 'idle') return;
      const result = evaluateSwipe(stateRef.current.swipePath, swipe.teammates, swipe.defenders, releasedEarly);
      recordMomentRecord({
        kind: 'pass', success: result.success, goal: result.outcome === 'goal',
        distanceM: result.reached * 8, speedKmh: 0, impactX: 0, impactY: 0,
        chain: result.reached,
      });
      if (result.outcome === 'goal') { sound.playGoal(); haptic(HAPTIC.goal); }
      else if (result.success) { sound.playCheer(); haptic(HAPTIC.tap); }
      else { sound.playWhistle(); haptic(HAPTIC.miss); }
      setSwipeResult(result);
      stateRef.current.phase = 'result';
      setPhase('result');
      setFeedback(`${result.label} (${result.reached}/${result.totalTeammates} companheiros · ${result.points} pts)`);
      const playResult: MomentPlayResult = {
        success: result.success,
        goal: result.outcome === 'goal',
        pass: result.outcome !== 'goal' && result.success,
        points: result.points,
        ratingBonus: result.ratingBonus,
        label: result.label,
        playMode: 'swipe',
      };
      if (mode === 'training') reportResult(playResult);
      else pendingMatchResult.current = playResult;
    },
    [mode, recordMomentRecord, reportResult, swipe.teammates, swipe.defenders, setFeedback],
  );

  const resetAttempt = (nextMode?: MomentPlayMode) => {
      // Clutch é lance único: depois de executar, nada reseta o momento.
      if (mode === 'match_clutch' && stateRef.current.phase !== 'idle') return;
      if (nextMode) setPlayMode(nextMode);
      setAttempt((a) => a + 1);
      setStage(0);
      setCombo(0);
      setPoints(0);
      setTimeLeft(stageTimeLimit(0));
      setLastResult(null);
      setSwipeResult(null);
      setDribble(null);
      setDribbleArmed(false);
      setGamebreakerUsed(false);
      stateRef.current.replayKind = null;
      stateRef.current.result = null;
      stateRef.current.swipePath = [];
      stateRef.current.phase = 'idle';
      stateRef.current.reported = false;
      pendingMatchResult.current = null;
      stateRef.current.stageDeadline = 0; // efeito da pressão arma o prazo
      setPhase('idle');
      setFeedback(
        (nextMode ?? playMode) === 'swipe'
          ? 'Encoste e deslize sem soltar, passando pelos companheiros até o gol. Ou use as setas.'
          : 'Arraste curvo pra dar efeito na bola e solte pra executar — ou use os botões abaixo.',
      );
  };

  // Pressão da continuidade: estourar o tempo força a decisão (erro x1,8).
  useEffect(() => {
    if (playMode !== 'continuity' || phase !== 'idle') return;
    if (!stateRef.current.stageDeadline) {
      stateRef.current.stageDeadline = performance.now() + stageTimeLimit(stage) * 1000;
    }
    const interval = setInterval(() => {
      const left = (stateRef.current.stageDeadline - performance.now()) / 1000;
      setTimeLeft(Math.max(0, left));
      if (left <= 0) {
        clearInterval(interval);
        setFeedback('Pressão! Decisão no sufoco…');
        executeRef.current(1.8);
      }
    }, 120);
    return () => clearInterval(interval);
  }, [playMode, phase, stage]);

  // -------------------------------------------------------------------------
  // Canvas: cena 2.5D, jogadores animados, qualidade governa DPR/fps/detalhe
  // -------------------------------------------------------------------------
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) return;
    let raf = 0;
    let lastFrame = 0;
    let frames = 0;
    let fpsWindowStart = performance.now();
    const preset = resolveQuality(effectivePreset, {});
    // Backing pelo tamanho CSS real: Ultra nítido sem renderizar 15x pixels à toa.
    let scale = 1;
    const resize = () => {
      const cssW = canvas.clientWidth || W;
      scale = (cssW / W) * Math.min(preset.dpr, window.devicePixelRatio || 1);
      const bw = Math.max(280, Math.round(W * scale));
      if (canvas.width !== bw) { canvas.width = bw; canvas.height = Math.round(bw * H / W); }
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);

    const project = (x: number, y: number, z: number, distance: number) => {
      const progress = Math.min(1.15, z / Math.max(1, distance));
      const scale = 1 - progress * 0.38;
      return {
        sx: W / 2 + x * 40 * scale,
        sy: 352 - Math.pow(progress, 0.85) * 188 - y * 36 * scale,
        scale,
      };
    };
    const swipeProject = (p: SwipePoint) => ({
      sx: W / 2 + p.x * 21,
      sy: 382 - (p.z / 48) * 322,
    });

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      const interval = 1000 / preset.fpsCap;
      if (now - lastFrame < interval - 1) return;
      lastFrame = now - ((now - lastFrame) % interval);
      frames++;
      if (graphicsQuality === 'auto' && now - fpsWindowStart >= 2000) {
        const fps = (frames * 1000) / (now - fpsWindowStart);
        frames = 0;
        fpsWindowStart = now;
        if (shouldDowngradeForFps(fps, preset)) {
          setEffectivePreset((cur) => downgradeQuality(cur));
        }
      }
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      const t = now / 1000;
      // Arquibancada + torcida (densidade pela qualidade)
      ctx.fillStyle = '#0b1220';
      ctx.fillRect(0, 0, W, 92);
      const crowdCount = Math.round(260 * preset.crowd);
      const crowdColors = ['#f8fafc', homeColor, '#fbbf24', '#38bdf8'];
      for (let i = 0; i < crowdCount; i++) {
        const cx = (i * 37) % W;
        const cy = 8 + ((i * 53) % 76);
        ctx.fillStyle = crowdColors[i % 4];
        ctx.globalAlpha = 0.5;
        ctx.fillRect(cx, cy, 3, 3);
      }
      ctx.globalAlpha = 1;
      // Gramado em perspectiva com faixas
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 ? '#047857' : '#065f46';
        const y0 = 92 + i * 39;
        ctx.fillRect(0, y0, W, 39);
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 2;
      ctx.strokeRect(36, 118, W - 72, 250);

      const st = stateRef.current;
      if (playMode === 'swipe') {
        // Gol no topo
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 4;
        ctx.strokeRect(W / 2 - 76, 34, 152, 30);
        swipe.defenders.forEach((d, i) => {
          const p = swipeProject(d);
          drawAnimatedPlayer(ctx, p.sx, p.sy, {
            kit: awayColor, kitAlt: '#ffffff', initials: 'ZAG', scale: 0.52,
            phase: t * 7 + i, pose: 'run', detail: preset.detail, shadow: preset.shadows, seedNum: i + 3,
          });
        });
        swipe.teammates.forEach((m, i) => {
          const p = swipeProject(m);
          const reached = st.swipePath.some((pt) => Math.hypot(pt.x - m.x, pt.z - m.z) < 1.7);
          ctx.strokeStyle = reached ? '#34d399' : '#fbbf24';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.ellipse(p.sx, p.sy + 3, 17, 6, 0, 0, Math.PI * 2);
          ctx.stroke();
          drawAnimatedPlayer(ctx, p.sx, p.sy, {
            kit: homeColor, kitAlt: '#ffffff', initials: String(i + 2), scale: 0.52, facing: 'goal',
            phase: t * 8 + i * 2, pose: 'run', detail: preset.detail, shadow: preset.shadows, seedNum: i + 7,
          });
        });
        // Caminho deslizado + bola na ponta
        if (st.swipePath.length > 1) {
          ctx.strokeStyle = '#fde68a';
          ctx.lineWidth = 4;
          ctx.lineJoin = 'round';
          ctx.beginPath();
          st.swipePath.forEach((pt, i) => {
            const p = swipeProject(pt);
            if (i === 0) ctx.moveTo(p.sx, p.sy);
            else ctx.lineTo(p.sx, p.sy);
          });
          ctx.stroke();
        }
        const ballPt = st.swipePath[st.swipePath.length - 1] ?? { x: 0, z: 0 };
        const bp = swipeProject(ballPt);
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        ctx.arc(bp.sx, bp.sy - 5, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#18181b';
        ctx.stroke();
        const swipeChibi = chibiPack ? drawChibiSprite(ctx, chibiPack, {
          x: bp.sx - 30, y: bp.sy + 10, height: 168, facing: 'goal',
          ...(st.swipeActive ? chibiFrame(now, {}, 1.4) : { action: 'respiracao' as const, index: Math.floor(now / 200) % 8 }),
        }) : false;
        if (!swipeChibi) drawAnimatedPlayer(ctx, bp.sx - 24, bp.sy + 8, {
          kit: homeColor, kitAlt: '#ffffff', initials: playerInitials, scale: 0.72, facing: 'goal',
          phase: t * 10, pose: st.swipeActive ? 'run' : 'idle', detail: preset.detail, shadow: preset.shadows, seedNum: initialsHash(playerInitials),
        });
        return;
      }

      const distance = def.distance;
      const isShot = def.kind === 'shot';
      // Gol / alvo
      if (isShot) {
        ctx.fillStyle = 'rgba(10,25,20,0.55)';
        ctx.fillRect(W / 2 - 148, 66, 296, 100);
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1;
        for (let gx = W / 2 - 148; gx <= W / 2 + 148; gx += preset.detail ? 16 : 28) {
          ctx.beginPath(); ctx.moveTo(gx, 66); ctx.lineTo(gx, 166); ctx.stroke();
        }
        for (let gy = 66; gy <= 166; gy += 16) {
          ctx.beginPath(); ctx.moveTo(W / 2 - 148, gy); ctx.lineTo(W / 2 + 148, gy); ctx.stroke();
        }
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.strokeRect(W / 2 - 148, 66, 296, 100);
      }
      // Barreira
      if (def.wall) {
        for (let i = 0; i < 4; i++) {
          const p = project(-1.6 + i * 0.55, 0, 9.15, distance);
          drawAnimatedPlayer(ctx, p.sx, p.sy, {
            kit: awayColor, kitAlt: '#ffffff', initials: 'BAR', scale: 0.72 * p.scale + 0.2,
            phase: t * 3 + i, pose: 'idle', detail: preset.detail, shadow: preset.shadows, seedNum: i + 11,
          });
        }
      }
      // Companheiro / defensor do passe
      if (!isShot) {
        const rp = project(def.receiverX ?? 0, 0, distance, distance);
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(rp.sx, rp.sy + 3, 20, 7, 0, 0, Math.PI * 2);
        ctx.stroke();
        drawAnimatedPlayer(ctx, rp.sx, rp.sy, {
          kit: homeColor, kitAlt: '#ffffff', initials: 'ATA', scale: 0.78, facing: 'goal',
          phase: t * 9, pose: 'run', detail: preset.detail, shadow: preset.shadows, seedNum: 5,
        });
        const dp = project((def.receiverX ?? 0) * 0.4, 0, distance * 0.55, distance);
        drawAnimatedPlayer(ctx, dp.sx + Math.sin(t * 2) * 18, dp.sy, {
          kit: awayColor, kitAlt: '#ffffff', initials: 'ZAG', scale: 0.85,
          phase: t * 8, pose: 'run', detail: preset.detail, shadow: preset.shadows, seedNum: 9,
        });
      }
      // Goleiro (mergulha na animação conforme a seed)
      if (isShot) {
        const animating = st.phase === 'animating' || st.phase === 'result';
        const diveX = animating && st.result ? st.result.keeperDiveX * 34 : Math.sin(t * 2.2) * 26;
        drawAnimatedPlayer(ctx, W / 2 + diveX, 168, {
          kit: '#f59e0b', kitAlt: '#18181b', initials: 'GOL', scale: 0.8,
          phase: t * 6, pose: animating ? 'dive' : 'keeper', detail: preset.detail, shadow: preset.shadows, seedNum: 2,
        });
      }
      // Mira (prévia tracejada só do começo — não entrega o resultado)
      if (st.phase === 'idle') {
        const target = isShot
          ? { sx: W / 2 + st.aimX * 132, sy: 162 - st.aimY * 88 }
          : project((def.receiverX ?? 0) + st.aimX * 1.6, st.aimY * 1.4, distance, distance);
        ctx.strokeStyle = 'rgba(253,230,138,0.9)';
        ctx.setLineDash([6, 6]);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(W / 2, 338);
        ctx.lineTo(W / 2 + (target.sx - W / 2) * 0.45, 338 + (target.sy - 338) * 0.45);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(target.sx, target.sy, 11, 0, Math.PI * 2);
        ctx.stroke();
      }
      // Bola: parada, ou seguindo a trajetória física calculada
      let ball = { x: 0, y: def.startHeight, z: 0 };
      if ((st.phase === 'animating' || st.phase === 'result') && st.result) {
        const traj = st.result.trajectory;
        const totalT = traj[traj.length - 1]?.t || 1;
        const elapsed = st.phase === 'result' ? totalT : Math.min(totalT, ((now - st.animStart) / (reducedMotion ? 300 : 1050)) * totalT);
        const idx = traj.findIndex((p) => p.t >= elapsed);
        ball = traj[idx === -1 ? traj.length - 1 : idx];
        // Rastro (comprimento pela qualidade)
        ctx.fillStyle = 'rgba(251,191,36,0.55)';
        const from = Math.max(0, (idx === -1 ? traj.length : idx) - preset.trail);
        for (let i = from; i < (idx === -1 ? traj.length : idx); i++) {
          const p = project(traj[i].x, traj[i].y, traj[i].z, distance);
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, 3.5 * p.scale + 1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      const bp = project(ball.x, ball.y, ball.z, distance);
      if (preset.shadows) {
        const sp = project(ball.x, 0, ball.z, distance);
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.beginPath();
        ctx.ellipse(sp.sx, sp.sy, 10 * bp.scale, 4 * bp.scale, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(bp.sx, bp.sy, Math.max(5, 11 * bp.scale), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(bp.sx, bp.sy, Math.max(2, 4 * bp.scale), 0, Math.PI * 2);
      ctx.fill();
      // Marcador do drible: pende visivelmente pra um lado — cortar contra
      // a inclinação é a leitura certa do gesto Ousadia.
      if (st.showDefender && st.phase === 'idle') {
        const leanDir = st.lean === 'esquerda' ? -1 : 1;
        ctx.save();
        ctx.translate(W / 2 + 52 + leanDir * 10, 372);
        ctx.rotate(leanDir * 0.16);
        ctx.translate(-(W / 2 + 52 + leanDir * 10), -372);
        drawAnimatedPlayer(ctx, W / 2 + 52 + leanDir * 10, 372, {
          kit: awayColor, kitAlt: '#ffffff', initials: 'ZAG', scale: 0.98,
          phase: t * 6, pose: 'idle', detail: preset.detail, shadow: preset.shadows, seedNum: 9,
        });
        ctx.restore();
      }
      // Cobrador animado (pose pelo tipo: bicicleta/cabeceio/chute)
      const pose =
        activeTypeId === 'bicicleta' && st.phase !== 'idle'
          ? 'bicycle'
          : activeTypeId === 'cabeceio'
            ? 'head'
            : st.phase === 'animating'
              ? 'kick'
              : 'idle';
      const replayActive = st.replayKind !== null && now < st.replayUntil;
      const chibiState = st.phase === 'result' && st.result?.outcome === 'goal'
        ? { celebrating: true }
        : st.phase === 'animating'
          ? (isShot ? { shooting: true } : { tricking: true })
          : replayActive
            ? { tricking: true }
            : null;
      const shooterChibi = chibiPack ? drawChibiSprite(ctx, chibiPack, {
        x: W / 2 - 62, y: 394, height: 218, facing: 'goal',
        ...(chibiState ? chibiFrame(now, chibiState, 1.2) : { action: 'respiracao' as const, index: Math.floor(now / 200) % 8 }),
      }) : false;
      if (!shooterChibi) drawAnimatedPlayer(ctx, W / 2 - 34, 366, {
        kit: homeColor, kitAlt: '#ffffff', initials: playerInitials, scale: 1.05, facing: 'goal',
        phase: t * 9, pose: replayActive ? 'run' : pose, detail: preset.detail, shadow: preset.shadows, seedNum: initialsHash(playerInitials),
      });
      // Corte/replay do gesto: sprite de frente reaproveitado ('akka'/
      // 'bicicleta' extras Mixamo no Alto/Ultra, 'truque' autoral no resto;
      // Básico desenha em código). Sem asset novo, sem download no Básico.
      if (replayActive && st.replayKind) {
        const rx = W - 118;
        const ry = 8;
        ctx.save();
        ctx.fillStyle = 'rgba(9,9,11,0.82)';
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(rx, ry, 110, 118, 12);
        ctx.fill();
        ctx.stroke();
        ctx.clip();
        const replayDrawn = chibiReplayPack ? drawChibiSprite(ctx, chibiReplayPack, {
          x: rx + 55, y: ry + 112, height: 150, facing: 'camera',
          action: ousadiaReplayAction(st.replayKind),
          index: Math.floor(now / 110) % 8,
        }) : false;
        if (!replayDrawn) drawAnimatedPlayer(ctx, rx + 55, ry + 104, {
          kit: homeColor, kitAlt: '#ffffff', initials: playerInitials, scale: 0.95,
          phase: t * 11, pose: st.replayKind === 'gamebreaker' || st.replayKind === 'chapeu' ? 'bicycle' : 'run',
          detail: preset.detail, shadow: false, seedNum: initialsHash(playerInitials),
        });
        ctx.restore();
        ctx.fillStyle = '#fbbf24';
        ctx.font = '900 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(st.replayKind === 'gamebreaker' ? 'GAMEBREAKER' : 'OUSADIA', rx + 55, ry + 132);
      }
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro?.disconnect(); };
  }, [activeTypeId, def, effectivePreset, graphicsQuality, homeColor, awayColor, playMode, playerInitials, reducedMotion, swipe, chibiPack, chibiReplayPack]);

  // -------------------------------------------------------------------------
  // Gestos
  // -------------------------------------------------------------------------
  const dragRef = useRef<{ id: number; rect: DOMRect; moved: number; x: number; y: number } | null>(null);
  const canvasPoint = (e: React.PointerEvent) => {
    const rect = dragRef.current?.rect ?? canvasRef.current!.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  };
  const swipeFieldPoint = (e: React.PointerEvent): SwipePoint => {
    const p = canvasPoint(e);
    return { x: (p.x - W / 2) / 21, z: ((382 - p.y) / 322) * 48 };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (phase !== 'idle' || dragRef.current) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = { id: e.pointerId, rect: canvasRef.current!.getBoundingClientRect(), moved: 0, x: e.clientX, y: e.clientY };
    if (playMode === 'swipe') {
      stateRef.current.swipeActive = true;
      stateRef.current.swipePath = [{ x: 0, z: 0 }, swipeFieldPoint(e)];
      return;
    }
    const p = canvasPoint(e);
    stateRef.current.gesturePath = [p];
    stateRef.current.aimX = Math.max(-1, Math.min(1, (p.x - W / 2) / 150));
    stateRef.current.aimY = Math.max(0, Math.min(1, (330 - p.y) / 260));
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (phase !== 'idle' || dragRef.current?.id !== e.pointerId) return;
    dragRef.current.moved = Math.max(dragRef.current.moved, Math.hypot(e.clientX - dragRef.current.x, e.clientY - dragRef.current.y));
    if (playMode === 'swipe') {
      if (!stateRef.current.swipeActive) return;
      const pt = swipeFieldPoint(e);
      const path = stateRef.current.swipePath;
      const last = path[path.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.z - last.z) > 0.45) path.push(pt);
      return;
    }
    if (e.buttons !== 1) return;
    const p = canvasPoint(e);
    stateRef.current.gesturePath.push(p);
    stateRef.current.aimX = Math.max(-1, Math.min(1, (p.x - W / 2) / 150));
    stateRef.current.aimY = Math.max(0, Math.min(1, (330 - p.y) / 260));
  };
  const onPointerCancel = () => {
    dragRef.current = null;
    stateRef.current.swipeActive = false;
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (phase !== 'idle' || dragRef.current?.id !== e.pointerId) return;
    const moved = dragRef.current.moved;
    const startX = dragRef.current.x;
    const startY = dragRef.current.y;
    dragRef.current = null;
    // Drible armado: o swipe vira gesto (esq/dir/chapéu), não mira nem chute.
    if (dribbleArmed && playMode !== 'swipe') {
      const gesture = classifyDribbleSwipe(e.clientX - startX, e.clientY - startY);
      if (!gesture) {
        setFeedback('Gesto não reconhecido: deslize firme pra esquerda, direita ou pra cima (chapéu) — ou use os botões de drible.');
        return;
      }
      doDribble(gesture);
      return;
    }
    if (playMode === 'swipe') {
      if (!stateRef.current.swipeActive) return;
      stateRef.current.swipeActive = false;
      finishSwipe(true);
      return;
    }
    // Toque acidental não executa: precisa arrastar pra mirar (botão/teclado seguem valendo).
    if (moved < 10) { setFeedback('Arraste pra mirar e solte pra executar — toque sozinho não chuta.'); return; }
    setAimX(stateRef.current.aimX); setAimY(stateRef.current.aimY);
    execute();
  };

  const swipeButtonStep = (dx: number, dz: number) => {
    if (phase !== 'idle') return;
    const path = stateRef.current.swipePath;
    if (path.length === 0) path.push({ x: 0, z: 0 });
    const last = path[path.length - 1];
    path.push({ x: Math.max(-11, Math.min(11, last.x + dx)), z: Math.min(48, last.z + dz) });
    setFeedback(`Caminho: ${path.length - 1} trechos. Continue até o gol ou finalize.`);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (phase !== 'idle') return;
    if (dribbleArmed && playMode !== 'swipe') {
      if (e.key === 'ArrowLeft') { doDribble('esquerda'); e.preventDefault(); return; }
      if (e.key === 'ArrowRight') { doDribble('direita'); e.preventDefault(); return; }
      if (e.key === 'ArrowUp') { doDribble('chapeu'); e.preventDefault(); return; }
    }
    if (e.key === 'ArrowLeft') { setAimX((v) => Math.max(-1, v - 0.15)); e.preventDefault(); }
    if (e.key === 'ArrowRight') { setAimX((v) => Math.min(1, v + 0.15)); e.preventDefault(); }
    if (e.key === 'ArrowUp') { setAimY((v) => Math.min(1, v + 0.12)); e.preventDefault(); }
    if (e.key === 'ArrowDown') { setAimY((v) => Math.max(0, v - 0.12)); e.preventDefault(); }
    if ((e.key === ' ' || e.key === 'Enter') && playMode !== 'swipe') { execute(); e.preventDefault(); }
  };

  const chipClass = (active: boolean) =>
    `px-2.5 py-1.5 rounded-full text-[11px] font-bold border transition cursor-pointer min-h-[44px] ${
      active
        ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
        : 'bg-zinc-900 text-zinc-200 border-zinc-700 hover:border-emerald-500'
    }`;

  return (
    <section aria-label="Lance decisivo com física" className="w-full max-w-[580px] mx-auto space-y-3 shrink-0">
      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Modo do lance">
        {(
          [
            ['moment', '🎯 Chutes e passes'],
            ['continuity', '🔁 Continuidade'],
            ['swipe', '👆 Deslize contínuo'],
          ] as [MomentPlayMode, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={playMode === id}
            disabled={(mode === 'match_clutch' && id !== initialPlayMode) || phase !== 'idle'}
            onClick={() => resetAttempt(id)}
            className={chipClass(playMode === id)}
          >
            {label}
          </button>
        ))}
        <label className="ml-auto flex items-center gap-1.5 text-[11px] font-bold text-zinc-300">
          Qualidade
          <select
            aria-label="Qualidade gráfica"
            value={graphicsQuality}
            onChange={(e) => {
              const next = e.target.value as GraphicsQualitySetting;
              setGraphicsQuality(next);
              setEffectivePreset(resolveQuality(next, deviceHints()).id);
            }}
            className="bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1.5 text-[11px] min-h-[44px]"
          >
            {QUALITY_OPTIONS.map((q) => (
              <option key={q.id} value={q.id} title={q.hint}>
                {q.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {playMode === 'continuity' && (
        <div className="flex items-center gap-3 text-xs font-bold text-zinc-200" aria-label={`Etapa ${stage + 1} de ${sequence.length}, combo ${comboMultiplier(combo)}`}>
          <span>
            Etapa {Math.min(stage + 1, sequence.length)}/{sequence.length}: {def.label}
          </span>
          <span className="text-amber-300">Combo x{comboMultiplier(combo).toFixed(1)} · {points} pts</span>
          <span className="flex gap-1" aria-hidden="true">
            {sequence.map((_, i) => (
              <span key={i} className={`w-2.5 h-2.5 rounded-full ${i < stage ? 'bg-emerald-400' : i === stage ? 'bg-amber-300' : 'bg-zinc-700'}`} />
            ))}
          </span>
          <span className="ml-auto tabular-nums" aria-label={`Tempo restante ${timeLeft.toFixed(1)} segundos`}>
            ⏱ {timeLeft.toFixed(1)}s
          </span>
        </div>
      )}
      {playMode === 'continuity' && (
        <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden" aria-hidden="true">
          <div
            className={`h-full transition-[width] duration-100 ${timeLeft < 2 ? 'bg-red-500' : 'bg-emerald-400'}`}
            style={{ width: `${Math.max(0, Math.min(100, (timeLeft / stageTimeLimit(stage)) * 100))}%` }}
          />
        </div>
      )}

      {/* Barra Ousadia: enche com drible limpo + execução limpa; cheia
          libera o Gamebreaker (bônus limitado, sem gol garantido). */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px] font-black uppercase tracking-wide">
          <span className={canGamebreaker(ousadia) ? 'text-amber-300' : 'text-zinc-300'}>
            🔥 Ousadia {ousadia}/100{canGamebreaker(ousadia) ? ' — Gamebreaker pronto!' : ''}
          </span>
          <span className="normal-case font-bold text-zinc-500">drible limpo enche · cheia = chute especial{mode === 'training' ? ' · treino não grava a barra' : ''}</span>
        </div>
        <div
          role="progressbar"
          aria-label="Barra Ousadia"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={ousadia}
          className="h-3 rounded-full bg-zinc-800 border border-zinc-700 overflow-hidden"
        >
          <div
            className={`h-full transition-[width] duration-300 ${canGamebreaker(ousadia) ? 'bg-amber-400' : 'bg-orange-500'}`}
            style={{ width: `${ousadia}%` }}
          />
        </div>
      </div>

      {/* P0 21/12: canvas solto em pai flex era esmagado em faixa de ~8px
          no aparelho. Wrapper com aspect-ratio + shrink-0 e canvas absoluto
          garantem a cena inteira em qualquer altura de modal. */}
      <div className="relative w-full shrink-0 overflow-hidden rounded-2xl border border-emerald-900 bg-zinc-950" style={{ aspectRatio: `${W}/${H}` }}>
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          tabIndex={0}
          role="img"
          aria-label={
            playMode === 'swipe'
              ? 'Campo do deslize contínuo: desenhe o caminho da bola pelos companheiros até o gol, ou use os botões de seta.'
              : `Cena do lance: ${def.label}. Arraste para mirar e solte para executar, ou use as setas do teclado e espaço.`
          }
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          onKeyDown={onKeyDown}
          className="absolute inset-0 block h-full w-full touch-none select-none focus:outline-none focus:ring-2 focus:ring-emerald-400"
        />
        {phase !== 'idle' && (
          <div
            aria-live="polite"
            className={`pointer-events-none absolute inset-x-2 bottom-2 rounded-xl px-3 py-2 text-center text-sm font-black shadow-lg ${
              phase === 'animating'
                ? 'bg-zinc-950/85 text-zinc-100'
                : lastResult?.success || swipeResult?.success
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'bg-rose-600 text-white'
            }`}
          >
            {phase === 'animating' ? '⚽ Bola a caminho…' : feedback}
          </div>
        )}
      </div>

      <p aria-live="polite" className={`text-sm font-bold min-h-[44px] rounded-xl px-3 py-2 border ${phase === 'result' && lastResult ? (lastResult.success ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300' : 'bg-rose-500/15 border-rose-500/50 text-rose-300') : 'border-transparent text-zinc-100'}`}>
        {phase === 'result' && lastResult ? (lastResult.kind === 'pass' ? (lastResult.success ? '✅ Passe certo! ' : '❌ Passe errado. ') : (lastResult.success ? '✅ ' : '❌ ')) : ''}{feedback}
      </p>

      {playMode !== 'swipe' && phase === 'idle' && !dribble && (
        <div className="space-y-1.5" aria-label="Drible antes do lance">
          <p className="text-[11px] font-black uppercase tracking-wide text-zinc-400">
            Drible (opcional, 1x por lance) — marcador inclinado pra {lean}: corte contra ele
          </p>
          <div className="flex flex-wrap gap-1.5">
            {DRIBBLE_GESTURES.map((g) => (
              <button key={g.id} type="button" title={g.hint} onClick={() => doDribble(g.id)} className={chipClass(false)}>
                {g.label}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={dribbleArmed}
              onClick={() => {
                setDribbleArmed((v) => !v);
                setFeedback(dribbleArmed
                  ? 'Arraste pra mirar e solte pra executar — ou use os botões abaixo.'
                  : 'Drible armado: deslize no campo pra esquerda, direita ou pra cima (chapéu).');
              }}
              className={chipClass(dribbleArmed)}
            >
              👆 {dribbleArmed ? 'Swipe armado…' : 'Driblar no swipe'}
            </button>
          </div>
        </div>
      )}
      {playMode !== 'swipe' && dribble && phase === 'idle' && (
        <p className="text-xs font-bold text-amber-300">
          {dribble.outcome === 'limpo' ? '✨ Drible limpo — chute com vantagem.' : dribble.outcome === 'sufoco' ? '💨 Passou no sufoco.' : '⚠️ Desarmado — chute sob pressão.'}
        </p>
      )}

      {playMode === 'moment' && (
        <div className="space-y-2">
          <div>
            <p className="text-[11px] font-black uppercase tracking-wide text-zinc-400 mb-1">Passes</p>
            <div className="flex flex-wrap gap-1.5">
              {orderedTypes(PASS_TYPES).map((t) => (
                <button key={t.id} type="button" disabled={phase !== 'idle'} aria-pressed={typeId === t.id} title={t.hint} onClick={() => { setTypeId(t.id); resetAttempt(); }} className={chipClass(typeId === t.id)}>
                  {recommendedMoments.includes(t.id) ? '★ ' : ''}{t.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[11px] font-black uppercase tracking-wide text-zinc-400 mb-1">Chutes</p>
            <div className="flex flex-wrap gap-1.5">
              {orderedTypes(SHOT_TYPES).map((t) => (
                <button key={t.id} type="button" disabled={phase !== 'idle'} aria-pressed={typeId === t.id} title={t.hint} onClick={() => { setTypeId(t.id); resetAttempt(); }} className={chipClass(typeId === t.id)}>
                  {recommendedMoments.includes(t.id) ? '★ ' : ''}{t.label}
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs text-zinc-400">
            {def.hint} · atributo que manda: <strong className="text-zinc-200">{attribute}</strong> · distância {def.distance}m
            {(() => { const f = footAdvantage(preferredFoot, def.id === 'cruzamento' || def.id === 'escanteio' ? 'cross' : def.kind, sideFromAim(def.kind === 'shot' ? aimX : (def.receiverX ?? 0) / 3)); return f.label ? <> · <span className={f.weakFoot ? 'text-amber-300' : 'text-emerald-300'}>{f.label}</span></> : null; })()}
          </p>
        </div>
      )}

      {playMode !== 'swipe' ? (
        <div className="grid grid-cols-1 min-[560px]:grid-cols-3 gap-2" aria-label="Controles alternativos ao gesto">
          <div className="flex gap-1 [&>button]:flex-1" role="group" aria-label="Mira lateral">
            <button type="button" className={chipClass(aimX < -0.3)} onClick={() => { setAimX(-0.72); setFeedback('Mira: esquerda. Agora escolhe a altura e executa!'); }}>◀ Esq.</button>
            <button type="button" className={chipClass(Math.abs(aimX) <= 0.3)} onClick={() => { setAimX(0); setFeedback('Mira: centro. Agora escolhe a altura e executa!'); }}>Centro</button>
            <button type="button" className={chipClass(aimX > 0.3)} onClick={() => { setAimX(0.72); setFeedback('Mira: direita. Agora escolhe a altura e executa!'); }}>Dir. ▶</button>
          </div>
          <div className="flex gap-1 justify-center [&>button]:flex-1" role="group" aria-label="Altura da mira">
            <button type="button" className={chipClass(aimY < 0.35)} onClick={() => { setAimY(0.18); setFeedback('Altura: baixa, rasteira. Executa quando quiser!'); }}>Baixo</button>
            <button type="button" className={chipClass(aimY >= 0.35 && aimY < 0.7)} onClick={() => { setAimY(0.55); setFeedback('Altura: média. Executa quando quiser!'); }}>Médio</button>
            <button type="button" className={chipClass(aimY >= 0.7)} onClick={() => { setAimY(0.85); setFeedback('Altura: alta, no ângulo. Executa quando quiser!'); }}>Alto</button>
          </div>
          <label className="flex items-center gap-2 text-[11px] font-bold text-zinc-300">
            Potência {Math.round(power * 100)}%
            <input
              type="range"
              min={30}
              max={115}
              value={Math.round(power * 100)}
              aria-label="Potência do lance"
              onChange={(e) => setPower(Number(e.target.value) / 100)}
              className="w-full accent-emerald-400"
            />
          </label>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2" aria-label="Controles alternativos do deslize">
          <button type="button" className={chipClass(false)} onClick={() => swipeButtonStep(-3, 3.2)}>↖ Esquerda</button>
          <button type="button" className={chipClass(false)} onClick={() => swipeButtonStep(0, 3.6)}>↑ Avançar</button>
          <button type="button" className={chipClass(false)} onClick={() => swipeButtonStep(3, 3.2)}>↗ Direita</button>
          <button type="button" className={chipClass(false)} onClick={() => { stateRef.current.swipePath = []; setFeedback('Caminho limpo. Deslize de novo.'); }}>
            Limpar caminho
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {phase === 'idle' && playMode !== 'swipe' && (
          <button
            type="button"
            onClick={() => execute()}
            className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-sm min-h-[48px] cursor-pointer"
          >
            Executar {def.label}
          </button>
        )}
        {phase === 'idle' && playMode !== 'swipe' && def.kind === 'shot' && canGamebreaker(ousadia) && (
          <button
            type="button"
            onClick={() => execute(1, true)}
            title="Consome a barra cheia: bônus de execução, mas goleiro ainda defende e mira errada sai"
            className="px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-black text-sm min-h-[48px] cursor-pointer"
          >
            🔥 Gamebreaker {def.label}
          </button>
        )}
        {phase === 'idle' && playMode === 'swipe' && (
          <button
            type="button"
            onClick={() => finishSwipe(false)}
            className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-sm min-h-[48px] cursor-pointer"
          >
            Finalizar deslize
          </button>
        )}
        {phase === 'result' && mode === 'training' && (
          <button
            type="button"
            onClick={() => resetAttempt()}
            className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-sm min-h-[48px] cursor-pointer"
          >
            Novo lance
          </button>
        )}
        {phase === 'result' && mode === 'match_clutch' && (
          <button
            type="button"
            onClick={() => pendingMatchResult.current && reportResult(pendingMatchResult.current)}
            className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-sm min-h-[48px] cursor-pointer"
          >
            Continuar partida
          </button>
        )}
        {onClose && phase !== 'result' && (
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-200 font-bold text-sm min-h-[48px] cursor-pointer"
          >
            {mode === 'match_clutch' ? 'Pular lance' : 'Fechar'}
          </button>
        )}
        <span className="ml-auto self-center text-[10px] text-zinc-500">
          {effectivePreset} · seed do lance fixa (sem reroll)
        </span>
      </div>
      {(lastResult || swipeResult) && phase === 'result' && (
        <p className="text-xs text-zinc-400">
          {lastResult
            ? `Resultado físico: ${lastResult.outcome} · velocidade no alvo ${lastResult.speedAtImpact.toFixed(1)} m/s`
            : `Deslize: ${swipeResult?.outcome} · ${swipeResult?.reached}/${swipeResult?.totalTeammates} companheiros`}
        </p>
      )}
    </section>
  );
}
