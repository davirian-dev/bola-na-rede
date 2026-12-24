'use client';

import { useModalDismiss } from '@/hooks/useModalDismiss';

// Circuito da Praia — freestyle/futebol arte do Bola na Rede.
// Pista de cones/bonecos em praia/rua (cenário próprio, farol genérico),
// joystick MOVE à esquerda + gesto SKILL à direita, cadeia de truques,
// Caderno da Pelada com desbloqueio por conchas e batalha 1x1 contra CPU.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useGameStore } from '@/store/gameStore';
import {
  CELEBRATIONS, FREESTYLE_TRICKS, FreestyleMode, FreestyleResult, SkillDirection,
  SCENARIOS, ScenarioId, celebrationById, celebrationPose,
  chainMultiplier, cpuBattleScore, dribbleBook, duelBonusForTrick, duelShotChance,
  cpuLevelForShells, finishDuel, shortLevel, finishFreestyle, generateTrack, judgeTrick, narrationLine,
  playerLook, scenarioById, styleRanking, trickForDirection, unlockedTricks,
  STYLE_METER_MAX, activateStyleSpecial, addStyleMeter, decayStyleMeter, ruaShotChance, ruaStyleScore, styleMeterGain, stylePassForChain,
  CUSTOM_OPTIONS, LIFESTYLE_ITEMS, PlayerCustomization, TOURNAMENT_ROUNDS,
  ALTINHA_PARTNERS, BATTLE_FORMATS, CONTRACT_STAGES, FLOW_SPECIAL, FREESTYLE_CAREER_STAGES, FREESTYLE_SCENES, TRICK_CATEGORIES, ballTouchPhysics, flowGain, judgeFreestyleRun, pannaResult, replayShareText, trickCategory, managerRetirement, physicalDecline, regenerationProspect, retirementChance, retirementFarewell, TRICK_CARDS, trickCardsForShells, FAME_POSTS, HOUSE_SPOTS, HOUSE_TIERS, ORIGIN_PHASES, contractStageForShells, fameFollowers, houseTierForShells, nearestHouseSpot, ageScaleForPhase, altinhaJudge, altinhaTouchForDirection, altinhaWind, careerRiskOutcome, judgeTournamentRun, originPhaseForShells, temptationAllowedForPhase, lifeEventForWeek, sanitizeCustomization, temptationForWeek, tournamentAdvance, tournamentOpponent, unlockedLifestyle,
} from '@/engine/freestyle';
import { QUALITY_OPTIONS, resolveQuality } from '@/engine/momentPhysics';
import { longShadow, parallaxOffset, particleBudget, texturePoints } from '@/engine/visualV2';
import { V3_FRAME_H, V3_FRAME_W, V3_FOOT_Y, atlasFrameV3, ballLiftV3, beardAssetKey, footAnchor, hairAssetKey, hexToRgb, recolorMap, spriteScale } from '@/engine/visualV3';
import PaperDoll from '@/components/game/PaperDoll';
import { chibiFacingForFreestyle, chibiFrame, chibiPackForQuality } from '@/engine/chibiV4';
import { ChibiCharacter, chibiImage, drawChibiSprite, ensureChibiAssets } from '@/components/game/ChibiCharacter';
import { EquilibrioState, equilibrioVerdict, equilibrioZone, gearForShells, newEquilibrio, startPose, stepEquilibrio } from '@/engine/equilibrio';
import { ensureEtapaBTextures, etapaBGroundTexture } from '@/lib/etapaBTextures';
import { sound } from '@/lib/soundEffects';
import { haptic, HAPTIC } from '@/lib/haptics';
import { shareResultText } from '@/lib/shareResult';
import { freestyleDailyObjective } from '@/engine/modosLoop';
import { ALTINHA_POSTURE_START, ballOffsetForHits } from '@/engine/altinhaTiming';
import { bufferInput, takeBuffered, fixedSteps, playerFsm, defenderFsm, hypeGain, hypeDecay, gamebreakerReady, gamebreakerShotBonus, DUEL_Z_MULT, DEFENDER_CHASE_PER_S, SKILL_INVULN_MS, BufferedInput } from '@/engine/arenaFsm';

interface Props {
  seed: string;
  attributes?: Record<string, number | undefined>;
  homeColor?: string;
  playerInitials?: string;
  shells?: number;
  bestScore?: number;
  celebrationId?: string;
  playerName?: string;
  onSelectCelebration?: (id: string) => void;
  customization?: PlayerCustomization;
  lifestyle?: string[];
  tournamentTitles?: number;
  /** Total da coleção de troféus (vitrine) p/ sala da casa sincronizar. */
  trophyCount?: number;
  lifeReputation?: number;
  careerRisk?: number;
  onUpdateProfile?: (patch: Record<string, unknown>) => void;
  onResult: (result: FreestyleResult) => void;
  onClose: () => void;
}

interface Hud {
  score: number; chain: number; time: number; progress: number;
  message: string; finished: boolean; shells: number; styleMeter: number; special: boolean; goals: number; cpuGoals: number;
  judge?: ReturnType<typeof judgeFreestyleRun>;
}

export function FreestyleMinigame({ seed: weekSeed, attributes, homeColor = '#10b981', playerInitials = '10', shells = 0, bestScore = 0, celebrationId, playerName = 'Você', onSelectCelebration, customization, lifestyle = [], tournamentTitles = 0, trophyCount = 0, lifeReputation = 0, careerRisk = 0, onUpdateProfile, onResult, onClose }: Props) {
  useModalDismiss(true, onClose);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const qualitySetting = useGameStore((s) => s.graphicsQuality ?? 'auto');
  const setGraphicsQuality = useGameStore((s) => s.setGraphicsQuality);
  const [mode, setMode] = useState<FreestyleMode>('circuito');
  const [scenarioId, setScenarioId] = useState<ScenarioId>('praia-itapua');
  const [percussion, setPercussion] = useState(false);
  const [visualStyle, setVisualStyle] = useState<'cartoon' | 'v3' | '3d' | 'chibi'>(() => { const v = typeof window !== 'undefined' ? window.localStorage.getItem('bnr_visual_style') : null; return v === '3d' || v === 'v3' || v === 'cartoon' ? v : 'chibi'; });
  const [haptics, setHaptics] = useState(true);
  const [showTutorial, setShowTutorial] = useState(() => typeof window === 'undefined' || !window.localStorage.getItem('bnr_freestyle_tutorial_seen'));
  const [showBook, setShowBook] = useState(false);
  const [finishedDismissedFor, setFinishedDismissedFor] = useState('');
  const [showCelebrations, setShowCelebrations] = useState(false);
  const [panel, setPanel] = useState<'none' | 'torneio' | 'personalizar' | 'vida' | 'jornada' | 'casa'>('none');
  const [tournamentRound, setTournamentRound] = useState(0);
  const [tournamentMsg, setTournamentMsg] = useState('');
  const dailyObjective = freestyleDailyObjective((() => { const n = new Date(); return `${n.getFullYear()}-${n.getMonth() + 1}-${n.getDate()}`; })());
  const [dailyDone, setDailyDone] = useState(() => {
    if (typeof window === 'undefined') return false;
    const n = new Date();
    return window.localStorage.getItem('bnr_freestyle_daily') === `${n.getFullYear()}-${n.getMonth() + 1}-${n.getDate()}`;
  });
  const [lifeMsg, setLifeMsg] = useState('');
  const [housePos, setHousePos] = useState({ x: 0.5, y: 0.55 });
  const [houseMsg, setHouseMsg] = useState('Anda pela casa com os botões e interage nos cômodos.');
  const houseCanvasRef = useRef<HTMLCanvasElement>(null);
  const houseTier = houseTierForShells(shells);
  const followers = fameFollowers({ shells, tournamentTitles, lifeReputation, bestScore });
  const contractStage = contractStageForShells(shells);
  const custom = sanitizeCustomization(customization);
  const celebrateAt = useRef(0);
  const [run, setRun] = useState(0);
  const [sessionSalt] = useState(() => Math.floor(Math.random() * 1_000_000));
  // Pista/CPU/torneio novos a cada sessão (antes: mesma semana = mesma pista).
  const seed = `${weekSeed}-${sessionSalt}-${run}`;
  const opponent = tournamentOpponent(seed, tournamentRound);
  const lifeEvent = lifeEventForWeek(weekSeed, run);
  const temptation = temptationForWeek(weekSeed, run + 3);
  const [hud, setHud] = useState<Hud>({ score: 0, chain: 0, time: 75, progress: 0, message: 'Toque em SKILL ou mova pra começar — o relógio só anda depois do primeiro toque!', finished: false, shells: 0, styleMeter: 0, special: false, goals: 0, cpuGoals: 0 });
  const dribbling = attributes?.dribbling ?? attributes?.overall ?? 65;
  const cpuScore = cpuBattleScore(seed, cpuLevelForShells(shells));
  const gameRef = useRef({
    x: 0, z: 0, move: 0, score: 0, chain: 0, bestChain: 0, tricks: 0,
    lastTrickId: null as string | null, time: 75, hits: 0, invulnUntil: 0,
    trickUntil: 0, message: '', finished: false, reported: false,
    passed: new Set<number>(), ballY: 0.4, ballVy: 0, startedAt: 0, started: false, goals: 0, cpuGoals: 0, defenderX: 0.3, defender2X: -0.4, gkX: 0, shots: 0, styleMeter: 0, specialUntil: 0, specialsUsed: 0, passes: 0, distinct: new Set<string>(), trickCounts: new Map<string, number>(), eq: newEquilibrio(), hype: 0, telegraphUntil: 0, recoverUntil: 0, buffered: null as BufferedInput<{ dir: SkillDirection; fast: boolean }> | null, lastTackleAt: -99999, lastGoalAt: -99999, fsm: 'parado' as string, defenderState: 'perseguindo' as string, ballX: 0, posture: ALTINHA_POSTURE_START,
  });
  const skillStart = useRef<{ x: number; y: number; t: number; id: number } | null>(null);
  const joyStart = useRef<{ x: number; id: number } | null>(null);
  const [joyKnob, setJoyKnob] = useState(0);
  const [joyBase, setJoyBase] = useState<{ x: number; y: number } | null>(null);
  useEffect(() => { if (qualitySetting !== 'basico' && qualitySetting !== 'equilibrado') { ensureV3Assets(); ensureEtapaBTextures(); } }, [qualitySetting]);
  // Chibi v4: pacote WebP só na qualidade que usa (Básico não baixa nada).
  useEffect(() => {
    if (visualStyle !== 'chibi' || typeof window === 'undefined') return;
    const q = resolveQuality(qualitySetting, {
      hardwareConcurrency: navigator.hardwareConcurrency, deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
      devicePixelRatio: window.devicePixelRatio, screenWidth: window.innerWidth,
    });
    const pack = chibiPackForQuality(q.id);
    if (pack) ensureChibiAssets(pack, chibiFacingForFreestyle(mode));
  }, [qualitySetting, visualStyle, mode]);
  const showFinished = finishedDismissedFor !== `${mode}-${run}`;
  const paused = showTutorial || panel !== 'none' || showBook || showCelebrations;
  const pausedRef = useRef(paused);
  useEffect(() => { pausedRef.current = paused; }, [paused]);

  const reset = useCallback((nextMode: FreestyleMode, nextRun: number) => {
    gameRef.current = {
      x: 0, z: 0, move: 0, score: 0, chain: 0, bestChain: 0, tricks: 0,
      lastTrickId: null, time: nextMode === 'embaixadinha' || nextMode === 'altinha' ? 60 : (nextMode === 'x1' || nextMode === 'x2' || nextMode === 'rua' || nextMode === 'panna' || nextMode === 'equilibrio') ? 90 : 75, hits: 0,
      invulnUntil: 0, trickUntil: 0, message: '', finished: false, reported: false,
      passed: new Set(), ballY: 0.4, ballVy: 0, startedAt: performance.now(), started: false, goals: 0, cpuGoals: 0, defenderX: 0.3, defender2X: -0.4, gkX: 0, shots: 0, styleMeter: 0, specialUntil: 0, specialsUsed: 0, passes: 0, distinct: new Set<string>(), trickCounts: new Map<string, number>(), eq: newEquilibrio(), hype: 0, telegraphUntil: 0, recoverUntil: 0, buffered: null, lastTackleAt: -99999, lastGoalAt: -99999, fsm: 'parado', defenderState: 'perseguindo', ballX: 0, posture: ALTINHA_POSTURE_START,
    };
    setHud({ score: 0, chain: 0, time: nextMode === 'embaixadinha' || nextMode === 'altinha' ? 60 : (nextMode === 'x1' || nextMode === 'x2' || nextMode === 'rua' || nextMode === 'panna' || nextMode === 'equilibrio') ? 90 : 75, progress: 0, message: nextMode === 'equilibrio' ? 'Equilíbrio da Bola: microajuste no MOVE pra manter no ponto verde. SKILL ↑ = pose arriscada (pontos x2,4, zona menor)!' : nextMode === 'altinha' ? 'Altinha na roda: pé ↑, cabeça ↓, peito ◀, coxa ▶, calcanhar ↓ rápido. A bola sai do eixo — busca com o MOVE antes de tocar; forçar de longe quebra a postura!' : nextMode === 'rua' ? 'Rua 4x4: dribla, toca bonito, enche a Barra de Estilo e ativa o ESPECIAL!' : nextMode === 'embaixadinha' ? 'Toque SKILL ↑ no ritmo pra manter a bola no ar!' : 'Conduza driblando até o gol!', finished: false, shells: 0, styleMeter: 0, special: false, goals: 0, cpuGoals: 0 });
    void nextRun;
  }, []);

  const doSkill = useCallback((direction: SkillDirection, fast = false) => {
    const g = gameRef.current;
    if (g.finished) return;
    g.started = true;
    const now = performance.now();
    // Cooldown do truque + buffer 120ms: input no fim do cooldown não se perde.
    if (now < g.trickUntil) { g.buffered = bufferInput(g.buffered, { dir: direction, fast }, now); return; }
    const track = generateTrack(seed, 1);
    const nearDefender = track.some((o) => o.kind === 'boneco' && Math.abs(o.z - g.z) < 0.09 && Math.abs(o.x - g.x) < 0.45);
    if (mode === 'equilibrio') {
      if (direction === 'up' || direction === 'down') {
        const before = g.eq.poses;
        g.eq = startPose(g.eq, now);
        if (g.eq.poses > before) { g.trickUntil = now + 600; g.message = '🔥 POSE! Zona menor, pontos x2,4 — segura o equilíbrio!'; }
      } else {
        // Toque curto = microajuste: empurra o marcador pra direção tocada.
        g.eq = { ...g.eq, vel: g.eq.vel + (direction === 'right' ? 0.34 : -0.34) };
      }
      if (haptics && typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(14);
      return;
    }
    if (mode === 'embaixadinha' && direction === 'up') {
      const timing = Math.abs(g.ballY - 0.12);
      if (timing > 0.35) { g.message = 'Fora do ritmo — a bola caiu!'; g.chain = 0; g.ballY = 0.4; g.ballVy = 0; return; }
      g.ballVy = 1.6 + Math.min(0.7, g.chain * 0.03);
    }
    if (mode === 'altinha') {
      const touch = altinhaTouchForDirection(direction, fast);
      const judgedAlt = altinhaJudge({ touchId: touch.id, lastTouchId: g.lastTrickId, chain: g.chain, timingError: Math.abs(g.ballY - 0.12), ballOffset: g.ballX, playerOffset: g.x, posture: g.posture });
      g.posture = judgedAlt.posture;
      if (judgedAlt.dropped) { g.chain = 0; g.ballY = 0.4; g.ballVy = 0; g.message = judgedAlt.label; g.lastTrickId = null; return; }
      g.ballVy = 1.55 + Math.min(0.7, judgedAlt.chain * 0.03);
      // Próxima bola: sai do eixo conforme os toques + empurrão do vento.
      g.ballX = Math.max(-0.8, Math.min(0.8, ballOffsetForHits(g.tricks + 1) + altinhaWind(seed, g.tricks) * 0.15));
      g.score += judgedAlt.points; g.chain = judgedAlt.chain; g.bestChain = Math.max(g.bestChain, g.chain);
      g.tricks += 1; g.distinct.add(touch.id); g.lastTrickId = touch.id;
      const partner = ALTINHA_PARTNERS[g.tricks % ALTINHA_PARTNERS.length];
      const phys = ballTouchPhysics({ timingError: Math.abs(g.ballY - 0.12), spin: judgedAlt.chain / 10, power: 0.6 });
      const beatBonus = percussion ? flowGain({ repeated: false, newCategory: true, onBeat: true }) : 0;
      if (beatBonus) g.score += beatBonus;
      g.message = `${judgedAlt.label} • ${partner} devolveu • vento ${altinhaWind(seed, g.tricks) > 0 ? '→' : '←'} • ${phys.label} (${phys.heightM}m)${beatBonus ? ` • na batida +${beatBonus}` : ''}`;
      g.invulnUntil = now + 500; g.trickUntil = now + 450;
      sound.playPoint();
      return;
    }
    const trick = trickForDirection(direction, shells, fast, g.tricks);
    const judged = judgeTrick({ trick, lastTrickId: g.lastTrickId, chain: g.chain, nearDefender, dribbling, usedCount: g.trickCounts.get(trick.id) ?? 0 });
    g.trickCounts.set(trick.id, (g.trickCounts.get(trick.id) ?? 0) + 1);
    const duelBonus = (mode === 'x1' || mode === 'x2') ? duelBonusForTrick(trick.id, nearDefender) : 0;
    const specialActive = mode === 'rua' && now < g.specialUntil;
    const stylePoints = specialActive ? judged.points * 2 : judged.points;
    if (mode === 'rua' && !specialActive) {
      const filled = addStyleMeter(g.styleMeter, styleMeterGain({ points: judged.points, repeated: judged.repeated, nearDefender, kind: 'trick' }));
      g.styleMeter = filled.meter;
      if (filled.ready) g.message = '🔥 BARRA DE ESTILO CHEIA! Aperta ESPECIAL (E) pro momento turbinado!';
    }
    if (mode === 'x1' || mode === 'x2' || mode === 'panna') {
      g.hype = Math.min(100, g.hype + hypeGain({ repeated: judged.repeated, nearDefender, chain: g.chain }));
      if (gamebreakerReady(g.hype)) g.message = '⚡ HYPE CHEIO — GAMEBREAKER no próximo chute!';
    }
    g.score += stylePoints + duelBonus;
    g.chain = judged.chain;
    g.bestChain = Math.max(g.bestChain, g.chain);
    g.tricks += 1;
    g.distinct.add(trick.id);
    g.lastTrickId = trick.id;
    if (!g.message.includes('BARRA')) g.message = `${judged.label} +${stylePoints + duelBonus}${specialActive ? ' (ESPECIAL x2!)' : ''}${duelBonus ? ' (bônus do drible!)' : ''} ${g.chain >= 3 ? narrationLine('trick', seed, g.tricks) : ''}`;
    if (mode === 'panna' && trick.id.includes('caneta') && nearDefender) {
      g.goals = 3; g.time = Math.min(g.time, 0.01);
      g.message = pannaResult(true, g.goals, g.cpuGoals).label;
    }
    g.invulnUntil = now + ((mode === 'x1' || mode === 'x2' || mode === 'rua' || mode === 'panna') ? SKILL_INVULN_MS : 550);
    g.trickUntil = now + 550;
    sound.playPoint();
    if (haptics && typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate(judged.repeated ? 12 : 28);
    if (direction === 'left') g.x = Math.max(-1, g.x - 0.28);
    if (direction === 'right') g.x = Math.min(1, g.x + 0.28);
  }, [dribbling, mode, seed, shells, percussion, haptics]);


  const doStylePass = useCallback(() => {
    const g = gameRef.current;
    if (g.finished || mode !== 'rua') return;
    if (performance.now() < g.trickUntil) return;
    const pass = stylePassForChain(g.chain);
    const specialActive = performance.now() < g.specialUntil;
    const points = Math.round((specialActive ? pass.points * 2 : pass.points) / (1 + g.passes * 0.25));
    g.score += points; g.passes += 1; g.chain += 1; g.bestChain = Math.max(g.bestChain, g.chain);
    g.x = Math.max(-1, Math.min(1, -g.x * 0.6));
    g.z = Math.min(0.97, g.z + 0.07);
    if (!specialActive) {
      const filled = addStyleMeter(g.styleMeter, styleMeterGain({ points: pass.points, repeated: false, nearDefender: false, kind: 'pass' }));
      g.styleMeter = filled.meter;
      g.message = filled.ready ? '🔥 BARRA DE ESTILO CHEIA! Aperta ESPECIAL (E)!' : `${pass.name}! +${points} — parceiro devolveu redonda`;
    } else g.message = `${pass.name} no ESPECIAL! +${points}`;
    g.invulnUntil = performance.now() + 550; g.trickUntil = performance.now() + 550;
  }, [mode]);

  const activateSpecial = useCallback(() => {
    const g = gameRef.current;
    if (mode !== 'rua' || g.finished) return;
    const special = activateStyleSpecial(g.styleMeter);
    if (!special) { g.message = `Barra de estilo em ${Math.round(g.styleMeter)}% — dribla e toca bonito pra encher!`; return; }
    g.specialUntil = performance.now() + special.secondsLeft * 1000;
    g.specialsUsed += 1;
    g.message = '⚡ MOMENTO ESPECIAL! 8s de chute/drible turbinado, pontos x2!';
  }, [mode]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let lastFrame = 0;
    let hudAt = 0;
    let accS = 0;
    let drawnOnce = false;
    const track = generateTrack(seed, 1);
    const quality = resolveQuality(qualitySetting, {
      hardwareConcurrency: navigator.hardwareConcurrency, deviceMemory: (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
      devicePixelRatio: window.devicePixelRatio, screenWidth: window.innerWidth,
    });
    const scenario = scenarioById(scenarioId);
    const celebration = celebrationById(celebrationId, shells);
    // Backing pelo tamanho CSS real x qualidade (Básico leve, Ultra nítido).
    const resize = () => {
      const canvas = canvasRef.current; if (!canvas) return;
      const cssW = canvas.clientWidth || 560;
      const scale = Math.min(quality.dpr, window.devicePixelRatio || 1);
      const bw = Math.max(280, Math.round(cssW * scale));
      if (canvas.width !== bw) { canvas.width = bw; canvas.height = Math.round(bw * 400 / 560); }
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' && canvasRef.current ? new ResizeObserver(resize) : null;
    if (ro && canvasRef.current) ro.observe(canvasRef.current);
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d', { alpha: false });
      const g = gameRef.current;
      // Pausa de verdade: tutorial/painel aberto ou aba oculta não gasta tempo nem bateria.
      if ((pausedRef.current && drawnOnce) || document.hidden) { last = now; return; }
      const interval = 1000 / (g.finished ? Math.min(quality.fpsCap, 15) : quality.fpsCap);
      if (now - lastFrame < interval - 1) return;
      lastFrame = now - ((now - lastFrame) % interval);
      const frameDt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const fixed = fixedSteps(accS, frameDt); accS = fixed.accS;
      const dt = fixed.dtS;
      if (dt <= 0 && drawnOnce) return;
      if (canvas && ctx) {
        if (!g.finished && g.started) {
          const buffered = now >= g.trickUntil ? takeBuffered(g.buffered, now) : null;
          if (buffered) { g.buffered = null; doSkill(buffered.dir, buffered.fast); }
          if (mode === 'x1' || mode === 'x2' || mode === 'panna') g.hype = hypeDecay(g.hype, dt, false);
          g.fsm = playerFsm({ started: g.started, finished: g.finished, tricking: now < g.trickUntil, shooting: g.z > 0.9, tackledAgoMs: now - g.lastTackleAt, goalAgoMs: now - g.lastGoalAt, moving: g.move !== 0 });
          g.time -= dt;
          if (mode === 'rua') g.styleMeter = decayStyleMeter(g.styleMeter, dt, now < g.specialUntil);
          if (mode === 'equilibrio') {
            const gear = gearForShells(shells);
            // MOVE p/ direita empurra o marcador p/ direita: lean = -move na física.
            g.eq = stepEquilibrio(g.eq, { dt, lean: -g.move, terrainGrip: scenario.grip, gear, now, seedNum: (seed.length % 7) });
            g.score = g.eq.score; g.chain = Math.floor(g.eq.chain); g.bestChain = g.eq.bestChain;
            g.tricks = Math.floor(g.eq.touches); g.x = g.eq.angle * 0.55;
            g.z = Math.min(1, g.eq.distanceM / 300);
            if (g.eq.fallen) g.time = Math.min(g.time, 0);
          } else if (mode === 'embaixadinha' || mode === 'altinha') {
            // Deslocamento lateral curto: MOVE busca a bola fora do eixo.
            if (mode === 'altinha') g.x = Math.max(-1, Math.min(1, g.x + g.move * dt * 1.5));
            g.ballVy -= 2.6 * dt;
            g.ballY += g.ballVy * dt;
            if (g.ballY <= 0) { g.ballY = 0.4; g.ballVy = 0; g.chain = 0; g.message = 'A bola caiu — recomeça a sequência!'; }
            g.z = Math.min(1, g.tricks / 30);
          } else {
            g.x = Math.max(-1, Math.min(1, g.x + g.move * dt * 1.7 * scenario.grip));
            g.z += dt * (0.016 + Math.min(0.01, g.chain * 0.0012)) * scenario.speed * ((mode === 'x1' || mode === 'x2' || mode === 'rua' || mode === 'panna') ? DUEL_Z_MULT : 1) * (mode === 'rua' && now < g.specialUntil ? 1.45 : 1);
            if (mode === 'x1' || mode === 'x2' || mode === 'rua' || mode === 'panna') {
              // Defensor(es) CPU perseguem com atraso; goleiro acompanha a bola.
              g.defenderX += Math.max(-dt * DEFENDER_CHASE_PER_S, Math.min(dt * DEFENDER_CHASE_PER_S, g.x - g.defenderX));
              g.defender2X += Math.max(-dt * 0.7, Math.min(dt * 0.7, -g.x * 0.7 - g.defender2X));
              g.gkX += Math.max(-dt * 1.1, Math.min(dt * 1.1, g.x * 0.8 - g.gkX));
              const def = defenderFsm({ distX: g.defenderX - g.x, z: g.z, invulnerable: now <= g.invulnUntil, telegraphUntilMs: g.telegraphUntil, recoverUntilMs: g.recoverUntil, nowMs: now });
              g.telegraphUntil = def.telegraphUntilMs; g.defenderState = def.state;
              if (def.state === 'telegraph' && g.defenderState === 'telegraph') g.message = '⚠️ O defensor vai dar o bote — dribla AGORA (SKILL)!';
              if (def.canTackle) {
                g.cpuGoals += 1; g.chain = 0; g.z = 0.05; g.shots += 1; g.hype = Math.max(0, g.hype - 30); g.lastTackleAt = now; g.recoverUntil = now + 1200; g.telegraphUntil = 0; if (mode === 'rua') g.styleMeter = Math.max(0, g.styleMeter - 25);
                g.message = `Desarmado! CPU ${g.cpuGoals} x ${g.goals} você. ${narrationLine('miss', seed, g.shots)}`;
                g.invulnUntil = now + 1500;
              }
            }
            for (const o of track) {
              if (g.passed.has(o.id) || o.z > g.z) continue;
              g.passed.add(o.id);
              const dist = Math.abs(o.x - g.x);
              if (o.kind === 'portao' && dist < 0.55) { g.score += 150; g.message = 'Portão limpo! +150'; }
              else if (dist < 0.17 && now > g.invulnUntil) {
                g.hits += 1; g.chain = 0; g.score = Math.max(0, g.score - 120);
                g.message = o.kind === 'boneco' ? 'O boneco te parou! Use SKILL perto dele.' : 'Derrubou o cone! Sequência quebrada.';
                g.invulnUntil = now + 1000;
              } else if (dist >= 0.17 && dist < 0.4) { g.score += 40; }
            }
          }
          const isDuel = mode === 'x1' || mode === 'x2' || mode === 'rua' || mode === 'panna';
          if (isDuel && g.z >= 1 && !g.finished) {
            g.shots += 1;
            const chance = Math.min(0.97, (mode === 'rua' ? ruaShotChance({ dribbling, chain: g.chain, specialActive: now < g.specialUntil, styleScore: g.score }) : duelShotChance({ dribbling, chain: g.chain, lastTrickId: g.lastTrickId, mode })) + gamebreakerShotBonus(g.hype));
            if (gamebreakerReady(g.hype)) { g.hype = 0; g.message = '⚡ GAMEBREAKER!'; }
            const roll = Math.random();
            if (roll < chance) {
              g.goals += 1; g.score += 500; sound.playGoal(); haptic(HAPTIC.goal);
              g.message = `${narrationLine('goal', seed, g.shots)} Você ${g.goals} x ${g.cpuGoals} CPU`;
              celebrateAt.current = now; g.lastGoalAt = now;
            } else {
              g.message = narrationLine('miss', seed, g.shots);
            }
            g.z = 0.05; g.chain = 0;
          }
          const done = g.time <= 0 || (!isDuel && g.z >= 1) || g.hits >= 3 || (isDuel && (g.goals >= 3 || g.cpuGoals >= 3));
          if (done) {
            g.finished = true;
            const finishedTrack = mode === 'equilibrio' ? g.eq.distanceM >= 40 : mode === 'torneio' ? g.score > opponent.targetScore : isDuel ? g.goals > g.cpuGoals : g.z >= 1;
            if (finishedTrack && mode !== 'embaixadinha' && mode !== 'altinha' && !isDuel) g.score += 500;
            if (mode === 'rua') g.score = ruaStyleScore({ trickPoints: g.score, goals: g.goals, bestChain: g.bestChain, specialsUsed: g.specialsUsed, won: g.goals > g.cpuGoals });
            else if (isDuel) g.score += finishDuel(g.goals, g.cpuGoals).bonus;
            const result = finishFreestyle({
              sessionId: `freestyle-${seed}-${mode}-${run}-${gameRef.current.startedAt}`,
              mode, score: g.score, bestChain: g.bestChain, tricks: g.tricks,
              finished: finishedTrack || mode === 'embaixadinha' || mode === 'altinha' || mode === 'equilibrio' || isDuel, cpuScore,
              won: isDuel || (mode as string) === 'rua' ? g.goals > g.cpuGoals : undefined,
            });
            if (mode === 'torneio') {
              const judge = judgeTournamentRun({ score: g.score, tricks: g.tricks, bestChain: g.bestChain, distinctTricks: g.distinct.size, finished: g.z >= 1 });
              const adv = tournamentAdvance(tournamentRound, g.score, opponent);
              g.message = adv.champion
                ? `${adv.trophy} CAMPEÃO do Campeonato de Freestyle! Juiz: estilo ${judge.estilo} • variedade ${judge.variedade} • execução ${judge.execucao} = ${judge.total}. ${judge.verdict}`
                : adv.won
                  ? `Venceu ${opponent.name} (${g.score} x ${opponent.targetScore})! Juiz ${judge.total}/100 — próximo: ${TOURNAMENT_ROUNDS[adv.nextRound ?? 0]}`
                  : `Caiu nas ${opponent.roundLabel} pra ${opponent.name} (${g.score} x ${opponent.targetScore}). Juiz ${judge.total}/100 — ${judge.verdict}`;
              setTournamentMsg(g.message);
              onUpdateProfile?.({
                bestTournamentRound: Math.max(tournamentRound, adv.won ? tournamentRound + 1 : tournamentRound),
                ...(adv.champion ? { tournamentTitles: tournamentTitles + 1 } : {}),
              });
            }
            g.message = mode === 'equilibrio' ? `⚖️ ${equilibrioVerdict(g.eq.distanceM)} ${Math.floor(g.eq.distanceM)}m • ${Math.floor(g.eq.touches)} toques • ${g.eq.poses} pose(s) • ${g.score} pts` : mode === 'torneio' ? g.message : mode === 'rua'
              ? `Rua 4x4: você ${g.goals} x ${g.cpuGoals} CPU • ${g.score} pts de estilo • ${g.specialsUsed} momento(s) especial(is) ⚡`
              : isDuel
              ? g.goals > g.cpuGoals ? `${mode.toUpperCase()} é seu! ${g.goals} x ${g.cpuGoals} na CPU 🏆` : g.goals === g.cpuGoals ? `Empate no ${mode.toUpperCase()}: ${g.goals} x ${g.cpuGoals}` : `CPU levou o ${mode.toUpperCase()}: ${g.cpuGoals} x ${g.goals}. Tenta a caneta!`
              : mode === 'batalha'
              ? result.wonBattle ? `Você venceu a batalha! ${g.score} x ${cpuScore} da CPU` : `CPU levou: ${cpuScore} x ${g.score}. Tenta variar os truques!`
              : finishedTrack ? 'Chegou no gol! +500 de chegada' : 'Fim da sessão — veja suas conchas';
            const dailyHit = !dailyDone && mode === dailyObjective.mode && g.score >= dailyObjective.targetScore;
            if (dailyHit) {
              // Objetivo garante o teto da sessão (3), não soma por cima:
              // a store paga min(3, shells, 6/semana) — promessa = pagamento.
              result.shells = Math.max(result.shells, dailyObjective.rewardShells);
              g.message += ` 🎯 Objetivo do dia cumprido: sessão paga ${dailyObjective.rewardShells} conchas (teto da sessão, máx. 6/semana)!`;
              try {
                const n = new Date();
                window.localStorage.setItem('bnr_freestyle_daily', `${n.getFullYear()}-${n.getMonth() + 1}-${n.getDate()}`);
              } catch { /* segue */ }
              setDailyDone(true);
            }
            setHud({ score: g.score, chain: g.chain, time: Math.max(0, g.time), progress: Math.min(1, g.z), message: g.message, finished: true, shells: result.shells, styleMeter: g.styleMeter, special: now < g.specialUntil, goals: g.goals, cpuGoals: g.cpuGoals, judge: judgeFreestyleRun({ tricks: g.tricks, distinct: g.distinct.size, categories: new Set([...g.distinct].map(trickCategory)).size, bestChain: g.bestChain, drops: g.hits }) });
            if (finishedTrack || result.wonBattle) celebrateAt.current = now;
            if (!g.reported) { g.reported = true; onResult(result); }
          }
        }
        ctx.setTransform(canvas.width / 560, 0, 0, canvas.width / 560, 0, 0);
        drawScene(ctx, 560, 400, g, track, mode, custom.shirtColor || homeColor, String(custom.number || playerInitials), Math.round(quality.crowd * 24), now, celebration, celebrateAt.current, quality.id, scenario, seed, custom, g.eq, gearForShells(shells).zone, visualStyle);
        drawnOnce = true;
        if (now - hudAt > 200 && !g.finished) {
          hudAt = now;
          setHud({ score: g.score, chain: g.chain, time: Math.max(0, g.time), progress: Math.min(1, g.z), message: g.message || hud.message, finished: false, shells: 0, styleMeter: (mode === 'x1' || mode === 'x2' || mode === 'panna') ? g.hype : g.styleMeter, special: now < g.specialUntil || gamebreakerReady(g.hype), goals: g.goals, cpuGoals: g.cpuGoals });
        }
      }
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro?.disconnect(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, run, seed, qualitySetting, homeColor, playerInitials, scenarioId, celebrationId, shells, custom, visualStyle]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (e.repeat && e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const g = gameRef.current;
      if (e.key === 'ArrowLeft') { e.preventDefault(); g.move = -1; g.started = true; }
      if (e.key === 'ArrowRight') { e.preventDefault(); g.move = 1; g.started = true; }
      if (e.key === 'a' || e.key === 'A') doSkill('left');
      if (e.key === 'd' || e.key === 'D') doSkill('right');
      if (e.key === 'w' || e.key === 'W' || e.key === ' ') { e.preventDefault(); doSkill('up'); }
      if (e.key === 's' || e.key === 'S') doSkill('down');
      if (e.key === 'e' || e.key === 'E') activateSpecial();
      if (e.key === 'q' || e.key === 'Q') doStylePass();
    };
    const onUp = (e: KeyboardEvent) => { if (e.key.startsWith('Arrow')) gameRef.current.move = 0; };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onUp);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onUp); };
  }, [doSkill, activateSpecial, doStylePass]);

  useEffect(() => {
    if (!percussion) return;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    let step = 0;
    const tick = () => {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator(); const gain = ctx.createGain();
      // Percussão original sintetizada: surdo grave + caixa aguda alternando.
      osc.frequency.value = step % 4 === 0 ? 72 : step % 2 === 0 ? 180 : 320;
      gain.gain.setValueAtTime(step % 4 === 0 ? 0.22 : 0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain); gain.connect(ctx.destination); osc.start(t); osc.stop(t + 0.18);
      step += 1;
    };
    tick();
    const id = window.setInterval(tick, 240);
    return () => { window.clearInterval(id); void ctx.close(); };
  }, [percussion]);

  useEffect(() => {
    if (panel !== 'casa') return;
    const canvas = houseCanvasRef.current; const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const w = canvas.width; const h = canvas.height;
    ctx.fillStyle = '#fef3c7'; ctx.fillRect(0, 0, w, h);
    for (let row = 0; row < 7; row++) for (let col = 0; col < 10; col++) {
      const cx = 40 + col * 52 + (row % 2) * 26; const cy = 52 + row * 34;
      ctx.fillStyle = (row + col) % 2 ? '#fde68a' : '#fcd34d';
      ctx.beginPath(); ctx.moveTo(cx, cy - 16); ctx.lineTo(cx + 26, cy); ctx.lineTo(cx, cy + 16); ctx.lineTo(cx - 26, cy); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#92400e'; ctx.fillRect(0, 0, w, 34);
    ctx.fillStyle = '#fff'; ctx.font = '900 15px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(`${houseTier.icon} ${houseTier.name} — anda e interage`, w / 2, 22);
    for (const spot of HOUSE_SPOTS) {
      const open = houseTier.rooms.includes(spot.id);
      const px = spot.x * w; const py = 40 + spot.y * (h - 60);
      ctx.globalAlpha = open ? 1 : 0.35;
      ctx.fillStyle = open ? '#fff' : '#d6d3d1';
      ctx.beginPath(); ctx.ellipse(px, py + 16, 34, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.font = '26px sans-serif'; ctx.fillText(open ? spot.icon : '🔒', px, py + 8);
      ctx.fillStyle = '#451a03'; ctx.font = '700 10px sans-serif'; ctx.fillText(spot.name, px, py + 30);
      ctx.globalAlpha = 1;
    }
    const ax = housePos.x * w; const ay = 40 + housePos.y * (h - 60);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(ax, ay + 26, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
    if (visualStyle === 'chibi') return;
    ctx.fillStyle = custom.shirtColor; ctx.fillRect(ax - 14, ay - 18, 28, 30);
    ctx.fillStyle = '#fff'; ctx.font = '900 13px sans-serif'; ctx.fillText(String(custom.number), ax, ay + 3);
    ctx.fillStyle = custom.skin; ctx.beginPath(); ctx.arc(ax, ay - 28, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = custom.hairColor; ctx.beginPath(); ctx.arc(ax, ay - 34, 11, Math.PI, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#111827'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ax - 6, ay + 12); ctx.lineTo(ax - 10, ay + 26); ctx.moveTo(ax + 6, ay + 12); ctx.lineTo(ax + 10, ay + 26); ctx.stroke();
  }, [panel, housePos, houseTier, custom, visualStyle]);

  const ranking = styleRanking(Math.max(bestScore, hud.score), seed);
  const unlocked = unlockedTricks(shells);

  return (
    <div className="relative flex flex-col gap-2.5 lg:grid lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-4 lg:h-full">
      {/* Coluna de escolhas (desktop) — no celular vira fluxo reordenado via order */}
      <div className="contents lg:flex lg:flex-col lg:gap-2.5 lg:min-h-0">
      <button
        type="button"
        onClick={() => { const id = dailyObjective.mode as FreestyleMode; setMode(id); reset(id, run); }}
        className="order-1 lg:order-none w-full min-h-[44px] lg:min-h-[40px] rounded-2xl border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-left text-[11px] leading-snug font-bold cursor-pointer"
      >
        {dailyDone
          ? '✅ Objetivo do dia cumprido — volta amanhã pra outro'
          : `🎯 Objetivo do dia: ${dailyObjective.targetScore.toLocaleString('pt-BR')} pts no ${dailyObjective.modeLabel} · garante ${dailyObjective.rewardShells} conchas na sessão (toca pra ir)`}
      </button>
      <button type="button" onClick={() => { setMode('circuito'); reset('circuito', run); setHud((h)=>({...h,time:shortLevel(seed).seconds,message:shortLevel(seed).label+' — sessão rápida, bate a meta!'})); }} className="order-2 lg:order-none w-full min-h-[44px] lg:min-h-[40px] rounded-2xl border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-left text-[11px] leading-snug font-bold cursor-pointer">⏱️ {shortLevel(seed).label} (toca pra jogar)</button>
      <div className="order-3 lg:order-none grid grid-cols-4 lg:flex lg:flex-wrap gap-1.5" aria-label="Modos freestyle">
        {([['circuito', '🏖️ Circuito'], ['embaixadinha', '⚽ Embaixadinha'], ['batalha', '🥊 Batalha CPU'], ['x1', '⚔️ X1'], ['x2', '👥 X2'], ['rua', '🏙️ Rua 4x4 Style'], ['torneio', '🏆 Campeonato'], ['altinha', '🏖️ Altinha'], ['panna', '😱 Panna 1x1'], ['equilibrio', '⚖️ Equilíbrio']] as [FreestyleMode, string][]).map(([id, label]) => (
          <button key={id} type="button" onClick={() => { setMode(id); reset(id, run); }}
            className={`px-1 py-2 min-h-[44px] lg:min-h-[36px] lg:px-2 lg:py-1.5 rounded-xl text-[10px] sm:text-[11px] leading-tight font-bold cursor-pointer ${mode === id ? 'bg-amber-400 text-zinc-950' : 'bg-secondary text-muted-foreground'}`}>{label}</button>
        ))}
      </div>
      <div className="order-10 lg:order-none grid grid-cols-2 lg:flex lg:flex-wrap gap-1.5" aria-label="Painéis e ajustes do freestyle">
        {([['torneio', `🏆 Torneio${tournamentTitles ? ` (${tournamentTitles} título${tournamentTitles > 1 ? 's' : ''})` : ''}`], ['personalizar', '🎨 Personalizar'], ['vida', '🏠 Vida do jogador'], ['jornada', '🌱 Jornada'], ['casa', '🏡 Casa dos sonhos']] as const).map(([id, label]) => (
          <button key={id} type="button" onClick={() => setPanel((v) => v === id ? 'none' : id)}
            className={`px-2 py-2 min-h-[44px] lg:min-h-[36px] lg:py-1.5 rounded-xl text-[11px] leading-tight font-bold cursor-pointer ${panel === id ? 'bg-emerald-500 text-emerald-950' : 'bg-secondary text-muted-foreground'}`}>{label}</button>
        ))}
        <button type="button" onClick={() => setShowBook((v) => !v)} className="px-2 py-2 min-h-[44px] lg:min-h-[36px] lg:py-1.5 rounded-xl text-[11px] leading-tight font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 cursor-pointer">
          📖 Livro de Dribles ({unlocked.length}/{FREESTYLE_TRICKS.length})
        </button>
        <button type="button" onClick={() => setShowCelebrations((v) => !v)} className="px-2 py-2 min-h-[44px] lg:min-h-[36px] lg:py-1.5 rounded-xl text-[11px] leading-tight font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 cursor-pointer">
          🎉 Comemoração: {celebrationById(celebrationId, shells).icon} {celebrationById(celebrationId, shells).name}
        </button>
        <select aria-label="Cenário" value={scenarioId} onChange={(e) => setScenarioId(e.target.value as ScenarioId)}
          className="bg-emerald-500/15 text-emerald-200 border border-emerald-500/30 rounded-xl px-2 py-2 min-h-[44px] lg:min-h-[36px] lg:py-1.5 text-[11px] font-bold w-full lg:w-auto">
          {SCENARIOS.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
        </select>
        <button type="button" onClick={() => setPercussion((v) => !v)} className="px-2 py-2 min-h-[44px] lg:min-h-[36px] lg:py-1.5 rounded-xl text-[11px] leading-tight font-bold bg-secondary cursor-pointer">{percussion ? '🥁 Percussão ON' : '🥁 Percussão'}</button>
        <button type="button" aria-label="Estilo do personagem: chibi 3D, cartoon, v3 limpo ou boneco 3D Ultra" onClick={() => { const next = visualStyle === 'chibi' ? 'cartoon' : visualStyle === 'cartoon' ? 'v3' : visualStyle === 'v3' ? '3d' : 'chibi'; setVisualStyle(next); try { window.localStorage.setItem('bnr_visual_style', next); } catch { /* segue */ } }} className={`px-2 py-2 min-h-[44px] lg:min-h-[36px] lg:py-1.5 rounded-xl text-[11px] leading-tight font-bold cursor-pointer ${visualStyle !== 'v3' ? 'bg-amber-400 text-zinc-950' : 'bg-secondary'}`}>{visualStyle === 'chibi' ? '🧒 Chibi 3D ON' : visualStyle === 'cartoon' ? '🎨 Cartoon ON' : visualStyle === '3d' ? '🧊 Boneco 3D ON' : '🎨 Estilo: v3 limpo'}</button>
        <a href="/altinha-3d" className="px-3 py-2.5 min-h-[44px] flex items-center rounded-xl text-[11px] font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30">⚽ Altinha 3D</a>
        <select aria-label="Qualidade gráfica" value={qualitySetting} onChange={(e) => setGraphicsQuality(e.target.value as typeof qualitySetting)}
          className="lg:ml-auto bg-secondary rounded-xl px-2 py-2 min-h-[44px] lg:min-h-[36px] lg:py-1.5 text-[11px] font-bold w-full lg:w-auto">
          {QUALITY_OPTIONS.map((q) => <option key={q.id} value={q.id}>{q.label}</option>)}
        </select>
      </div>
      </div>

      {/* Coluna do jogo: HUD, tutorial, pista e truques */}
      <div className="contents lg:flex lg:flex-col lg:gap-2 lg:min-w-0">
      <div className="order-4 lg:order-none flex flex-wrap gap-1.5 text-[11px] font-bold">
        <span className="bnr-chip">🏆 {playerName}: {hud.score} pts</span>
        <span className="bnr-chip">🔥 Sequência {hud.chain} (x{chainMultiplier(hud.chain).toFixed(2).replace('.', ',')})</span>
        <span className="bnr-chip">⏱️ {Math.ceil(hud.time)}s</span>
        <span className="bnr-chip">🐚 {shells} conchas</span>
        {mode === 'batalha' && <span>CPU: {cpuScore} pts</span>}
        {(mode === 'x1' || mode === 'x2' || mode === 'panna') && <span>⚽ Você {hud.goals} x {hud.cpuGoals} CPU (primeiro a 3)</span>}
        {mode === 'rua' && <span>🏙️ Rua 4x4: você {hud.goals} x {hud.cpuGoals} CPU • 90s</span>}
        {mode === 'equilibrio' && <span>⚖️ {gearForShells(shells).icon} {gearForShells(shells).name} • ponto verde = combo • pose x2,4</span>}
        <span className="hidden sm:inline">{scenarioById(scenarioId).icon} {scenarioById(scenarioId).description}</span>
        {bestScore > 0 && <span>Recorde: {bestScore}</span>}
      </div>
      <div className="order-5 lg:order-none h-1.5 rounded-full bg-secondary overflow-hidden" aria-label="Progresso da pista">
        <div className="h-full bg-amber-400 transition-all" style={{ width: `${Math.round(hud.progress * 100)}%` }} />
      </div>
      {mode === 'rua' && (
        <div className="order-5 lg:order-none space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-black">
            <span>{hud.special ? '⚡ MOMENTO ESPECIAL!' : '🔥 Barra de Estilo'}</span>
            <span>{Math.round(hud.styleMeter)}%</span>
            <button type="button" onClick={activateSpecial} disabled={hud.styleMeter < STYLE_METER_MAX || hud.special}
              className="ml-auto px-3 py-2 rounded-xl bg-amber-400 text-zinc-950 disabled:opacity-40 cursor-pointer" aria-label="Ativar momento especial de estilo">
              ⚡ ESPECIAL (E)
            </button>
            <button type="button" onClick={doStylePass} className="px-3 py-2 rounded-xl bg-emerald-500 text-emerald-950 font-black cursor-pointer" aria-label="Passe bonito pro parceiro">
              🤝 Passe bonito (Q)
            </button>
          </div>
          <div className="h-3 rounded-full bg-secondary overflow-hidden" role="progressbar" aria-valuenow={Math.round(hud.styleMeter)} aria-valuemin={0} aria-valuemax={100} aria-label="Barra de estilo">
            <div className={`h-full transition-all ${hud.special ? 'bg-amber-300' : 'bg-gradient-to-r from-emerald-500 to-amber-400'}`} style={{ width: `${hud.styleMeter}%` }} />
          </div>
          <p className="text-[10px] text-muted-foreground">Drible variado e passe bonito enchem a barra. Cheia, ativa 8s turbinados: pontos x2, mais velocidade e chute forte. Repetir truque e ser desarmado esfria.</p>
        </div>
      )}
      {(mode === 'x1' || mode === 'x2' || mode === 'panna') && (
        <div className="order-5 lg:order-none space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-black"><span>{hud.special ? '⚡ GAMEBREAKER PRONTO!' : '🔥 Hype'}</span><span>{Math.round(hud.styleMeter)}%</span></div>
          <div className="h-3 rounded-full bg-secondary overflow-hidden" role="progressbar" aria-valuenow={Math.round(hud.styleMeter)} aria-valuemin={0} aria-valuemax={100} aria-label="Barra de hype">
            <div className={`h-full transition-all ${hud.special ? 'bg-amber-300' : 'bg-gradient-to-r from-fuchsia-500 to-amber-400'}`} style={{ width: `${hud.styleMeter}%` }} />
          </div>
        </div>
      )}
      <p className="order-5 lg:order-none text-[11px] font-semibold text-amber-300 min-h-4 leading-tight" aria-live="polite">{hud.message}</p>
      {showTutorial && (
        <div className="order-6 lg:order-none flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 text-[11px] leading-snug">
          <p className="font-black mr-auto">🎓 Tutorial rápido (10s)</p>
          <p className="hidden sm:block w-full order-3">⏸️ O tempo só corre depois do tutorial. ◀ MOVE conduz • ✨ SKILL desliza truque • varia o truque pra subir combo • na Rua, enche a barra e aperta ESPECIAL • Altinha: toca no ritmo sem deixar cair. Equilíbrio: microajuste curto no MOVE, pose no SKILL ↑.</p>
          <div className="flex gap-1.5">
            <button type="button" onClick={() => { setShowTutorial(false); try { window.localStorage.setItem('bnr_freestyle_tutorial_seen', '1'); } catch { /* segue */ } }} className="px-3 py-2 min-h-[44px] lg:min-h-[36px] rounded-xl bg-emerald-500 text-emerald-950 font-black cursor-pointer">Entendi, bora jogar</button>
            <button type="button" onClick={() => setHaptics((v) => !v)} className="px-3 py-2 rounded-xl bg-secondary font-black cursor-pointer">{haptics ? '📳 Vibração ON' : '📴 Vibração OFF'}</button>
          </div>
        </div>
      )}

      <div className="order-7 lg:order-none relative select-none mx-auto w-full max-w-[min(560px,calc((100dvh-390px)*1.4))]">
        <canvas ref={canvasRef} width={560} height={400} role="img" style={{ aspectRatio: '560/400' }} className="w-full h-auto rounded-3xl border border-amber-400/40 shadow-[0_18px_50px_rgba(0,0,0,.35)] touch-none" aria-label="Pista freestyle com cones e bonecos" />
        {/* MOVE: joystick esquerdo */}
        <div
          aria-label="Joystick mover"
          className="absolute w-[4.5rem] h-[4.5rem] rounded-full bg-black/20 border border-white/30 backdrop-blur-[2px] touch-none flex items-center justify-center text-white text-[10px] font-black"
          style={joyBase ? { left: joyBase.x, top: joyBase.y } : { left: 8, bottom: 8 }}
          onPointerDown={(e) => { if (joyStart.current) return; joyStart.current = { x: e.clientX, id: e.pointerId }; const box = (e.currentTarget.parentElement as HTMLElement).getBoundingClientRect(); setJoyBase({ x: Math.max(4, Math.min(box.width / 2 - 76, e.clientX - box.left - 36)), y: Math.max(4, Math.min(box.height - 76, e.clientY - box.top - 36)) }); (e.target as HTMLElement).setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (joyStart.current?.id !== e.pointerId) return; const raw = Math.max(-1, Math.min(1, (e.clientX - joyStart.current.x) / 36)); const v = Math.abs(raw) < 0.12 ? 0 : raw; gameRef.current.move = v; if (v !== 0) gameRef.current.started = true; setJoyKnob(v); }}
          onPointerUp={(e) => { if (joyStart.current?.id !== e.pointerId) return; joyStart.current = null; gameRef.current.move = 0; setJoyKnob(0); setJoyBase(null); }}
          onPointerCancel={() => { joyStart.current = null; gameRef.current.move = 0; setJoyKnob(0); setJoyBase(null); }}
        ><span className="relative block w-10 h-10 rounded-full border border-white/50"><span className="absolute top-1/2 left-1/2 w-8 h-8 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/85 text-zinc-900 flex items-center justify-center" style={{ transform: `translate(calc(-50% + ${joyKnob * 20}px), -50%)` }}>◀▶</span></span><span className="absolute bottom-1">MOVE</span></div>
        {/* SKILL: gesto à direita */}
        <div
          aria-label="Área de gesto skill: deslize numa direção"
          className="absolute bottom-2 right-2 w-[4.5rem] h-[4.5rem] rounded-full bg-amber-400/15 border border-amber-300/50 backdrop-blur-[2px] touch-none flex items-center justify-center text-amber-100 text-[10px] font-black"
          onPointerDown={(e) => { if (skillStart.current) return; skillStart.current = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; (e.target as HTMLElement).setPointerCapture(e.pointerId); }}
          onPointerCancel={() => { skillStart.current = null; }}
          onPointerUp={(e) => {
            const s = skillStart.current; if (!s || s.id !== e.pointerId) return; skillStart.current = null;
            const dx = e.clientX - s.x; const dy = e.clientY - s.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 14) { if (mode === 'embaixadinha' || mode === 'altinha' || mode === 'equilibrio') doSkill('up'); return; }
            const fast = dist / Math.max(1, performance.now() - s.t) > 0.55;
            doSkill(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'), fast);
          }}
        >✨ SKILL</div>
      </div>

      <div className="order-8 lg:order-none sticky bottom-0 z-10 lg:static grid grid-cols-4 gap-1.5 bg-card/95 lg:bg-transparent backdrop-blur py-1.5 lg:py-0" aria-label="Truques por botão (alternativa ao gesto)">
        {((mode === 'equilibrio'
          ? [['left', '◀ Inclinar'], ['up', '▲ Pose 🔥'], ['down', '▼ Pose 🔥'], ['right', '▶ Inclinar']]
          : mode === 'altinha'
          ? [['left', '◀ Peito'], ['up', '▲ Pé'], ['down', '▼ Cabeça/Calcanhar'], ['right', '▶ Coxa']]
          : [['left', '◀ Pedalada'], ['up', '▲ Chapéu'], ['down', mode === 'x2' ? '▼ Tabela c/ parceiro' : '▼ Lambreta'], ['right', '▶ Corte']]) as [SkillDirection, string][]).map(([dir, label]) => (
          <button key={dir} type="button" onClick={() => doSkill(dir, true)} className="min-h-12 lg:min-h-10 py-2 px-1 rounded-2xl bg-secondary text-xs font-bold cursor-pointer active:bg-amber-400 active:text-zinc-950">{label}</button>
        ))}
      </div>
      <p className="order-9 lg:order-none hidden sm:block text-[10px] leading-tight text-muted-foreground">Esquerda conduz, direita faz o truque. Variar o truque sobe a Sequência da Resenha; repetir esfria. Teclado: setas movem, A/W/S/D fazem truque.</p>

      {(panel !== 'none' || showBook || showCelebrations || (hud.finished && showFinished)) && (
      <div className="absolute inset-0 lg:inset-y-0 lg:left-0 lg:right-auto lg:w-[450px] z-30 overflow-y-auto rounded-2xl border border-emerald-500/40 bg-card p-3 shadow-2xl space-y-3">
        <div className="sticky -top-3 z-10 -mx-3 -mt-3 px-3 py-2 bg-card/95 backdrop-blur flex items-center justify-between border-b border-border">
          <span className="text-[11px] font-black uppercase tracking-wide text-emerald-300">Freestyle</span>
          <button type="button" onClick={() => { setPanel('none'); setShowBook(false); setShowCelebrations(false); if (hud.finished) setFinishedDismissedFor(`${mode}-${run}`); }} className="min-h-[40px] px-3 rounded-xl bg-secondary text-[11px] font-black cursor-pointer">✕ Fechar</button>
        </div>
      {hud.finished && showFinished && (
        <div className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-3 space-y-2">
          <p className="text-sm font-black">Fim: {hud.score} pts • +{hud.shells} concha(s) 🐚</p>
          {mode === 'torneio' && <p className="text-xs font-bold">{tournamentMsg}</p>}
          {hud.judge && (<p className="text-[11px]">🧑‍⚖️ Juiz IA: dificuldade {hud.judge.dificuldade} • controle {hud.judge.controle} • originalidade {hud.judge.originalidade} • execução {hud.judge.execucao} = <b>{hud.judge.total}/100</b> • 🎬 Replay câmera lenta pronto pra compartilhar</p>)}
          <div className="text-[11px] space-y-0.5">
            <p className="font-bold">Ranking de estilo (CPU, não é online):</p>
            {ranking.map((r, i) => <p key={r.name} className={r.you ? 'text-amber-300 font-black' : ''}>{i + 1}. {r.name} — {r.score}</p>)}
          </div>
          <p className="text-xs font-bold">🎉 Comemoração do gol: {celebrationById(celebrationId, shells).icon} {celebrationById(celebrationId, shells).name}</p>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => { const next = run + 1; setRun(next); reset(mode, next); }} className="px-3 py-2 rounded-xl bg-amber-400 text-zinc-950 text-xs font-black cursor-pointer">Jogar de novo</button>
            {mode === 'torneio' && hud.score > opponent.targetScore && tournamentRound < 3 && (
              <button type="button" onClick={() => { setTournamentRound(tournamentRound + 1); const next = run + 1; setRun(next); reset('torneio', next); }} className="px-3 py-2 rounded-xl bg-amber-400 text-zinc-950 text-xs font-black cursor-pointer">Próxima fase: {TOURNAMENT_ROUNDS[tournamentRound + 1]} →</button>
            )}
            {mode === 'torneio' && (hud.score <= opponent.targetScore || tournamentRound >= 3) && (
              <button type="button" onClick={() => { setTournamentRound(0); const next = run + 1; setRun(next); reset('torneio', next); }} className="px-3 py-2 rounded-xl bg-amber-400 text-zinc-950 text-xs font-black cursor-pointer">Novo campeonato (oitavas)</button>
            )}
            <button type="button" onClick={() => void shareResultText({ title: 'Freestyle no Bola na Rede', text: replayShareText(custom.nickname, hud.score, hud.judge?.total ?? 0) })} className="px-3 py-2 rounded-xl bg-[#25D366] text-zinc-950 text-xs font-black cursor-pointer">Compartilhar no WhatsApp</button>
          </div>
        </div>
      )}

      {panel === 'casa' && (
        <div className="rounded-2xl border border-amber-500/40 p-3 space-y-3 text-[11px]">
          <p className="text-xs font-black">🏡 Casa dos sonhos jogável — favela → mansão</p>
          <div className="flex flex-wrap gap-1">{HOUSE_TIERS.map((tier) => (
            <span key={tier.id} className={`px-2 py-1 rounded-lg font-bold ${tier.id === houseTier.id ? 'bg-amber-400 text-zinc-950' : shells >= tier.unlockShells ? 'bg-emerald-500/30' : 'bg-secondary opacity-60'}`}>{shells >= tier.unlockShells ? tier.icon : '🔒'} {tier.name}{shells >= tier.unlockShells ? '' : ` 🐚${tier.unlockShells}`}</span>))}
          </div>
          <div className="relative">
            <canvas ref={houseCanvasRef} width={560} height={320} className="w-full rounded-2xl border border-amber-400/40 touch-none" aria-label="Casa isométrica jogável com cômodos" />
            {visualStyle === 'chibi' && (
              <div className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-[88%]" style={{ left: `${housePos.x * 100}%`, top: `${((40 + housePos.y * 260) / 320) * 100}%` }}>
                <ChibiCharacter action="corrida" className="h-20 w-10 object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,0.45)]" label="Seu chibi andando pela casa" />
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <div className="grid grid-cols-3 gap-1 w-32" aria-label="Mover avatar na casa">
              <span />
              <button type="button" aria-label="Andar pra cima" onClick={() => setHousePos((p) => ({ ...p, y: Math.max(0.05, p.y - 0.09) }))} className="py-2 rounded-lg bg-secondary font-black cursor-pointer">▲</button>
              <span />
              <button type="button" aria-label="Andar pra esquerda" onClick={() => setHousePos((p) => ({ ...p, x: Math.max(0.04, p.x - 0.08) }))} className="py-2 rounded-lg bg-secondary font-black cursor-pointer">◀</button>
              <button type="button" aria-label="Andar pra baixo" onClick={() => setHousePos((p) => ({ ...p, y: Math.min(0.95, p.y + 0.09) }))} className="py-2 rounded-lg bg-secondary font-black cursor-pointer">▼</button>
              <button type="button" aria-label="Andar pra direita" onClick={() => setHousePos((p) => ({ ...p, x: Math.min(0.96, p.x + 0.08) }))} className="py-2 rounded-lg bg-secondary font-black cursor-pointer">▶</button>
            </div>
            <div className="flex-1 space-y-1.5">
              <p aria-live="polite" className="font-bold text-amber-300">{houseMsg}</p>
              <button type="button" className="px-3 py-2.5 rounded-xl bg-amber-400 text-zinc-950 font-black cursor-pointer"
                onClick={() => {
                  const spot = nearestHouseSpot(housePos.x, housePos.y, houseTier.rooms);
                  if (!spot) { setHouseMsg('Chega perto de um cômodo liberado pra interagir.'); return; }
                  if (spot.id === 'tv') setHouseMsg(`📺 Entrevista: "${custom.nickname}, da rua pro mundo!" Fama: ${followers.toLocaleString('pt-BR')} seguidores fictícios.`);
                  else if (spot.id === 'celular') setHouseMsg(`📱 Post fictício: "${FAME_POSTS[Math.floor(housePos.x * 10) % FAME_POSTS.length]}" • ${followers.toLocaleString('pt-BR')} seguidores`);
                  else if (spot.id === 'trofeus') setHouseMsg(`🏆 Vitrine: ${trophyCount} conquista(s) no total — ${tournamentTitles} título(s) de freestyle, recorde ${bestScore} pts. Sincronizado com a Sala de Troféus!`);
                  else setHouseMsg(`${spot.icon} ${spot.action}: ${spot.effect}.`);
                  if (spot.id === 'tv' || spot.id === 'celular') onUpdateProfile?.({ lifeReputation: lifeReputation + 1 });
                }}>
                ✨ Interagir{nearestHouseSpot(housePos.x, housePos.y, houseTier.rooms) ? `: ${nearestHouseSpot(housePos.x, housePos.y, houseTier.rooms)?.name}` : ''}
              </button>
            </div>
          </div>
          <div className="rounded-xl bg-secondary p-2.5 space-y-1.5">
            <p className="font-black">{contractStage.icon} Contrato: {contractStage.name}</p>
            <p className="text-muted-foreground">{contractStage.text}</p>
            <div className="flex flex-wrap gap-1">{CONTRACT_STAGES.map((stage) => (
              <span key={stage.id} className={`px-2 py-1 rounded-lg font-bold ${stage.id === contractStage.id ? 'bg-fuchsia-500 text-white' : 'bg-background/40'}`}>{stage.icon} {stage.name}</span>))}
            </div>
            <p>⭐ Fama: <b>{followers.toLocaleString('pt-BR')}</b> seguidores fictícios • entrevista e posts sobem com conchas, títulos e moral.</p>
          </div>
        </div>
      )}

      {panel === 'jornada' && (
        <div className="rounded-2xl border border-emerald-500/40 p-3 space-y-2 text-[11px]">
          <div className="flex items-end gap-2">
            {visualStyle === 'chibi' && <ChibiCharacter action="corrida" className="h-24 w-12 shrink-0 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.4)]" label="Seu chibi na jornada" />}
            <p className="text-xs font-black pb-2">🌱 Jornada — começa criança com sonho de jogador</p>
          </div>
          <p>Fase atual pelas conchas: <b>{originPhaseForShells(shells).icon} {originPhaseForShells(shells).title}</b> ({originPhaseForShells(shells).ageLabel}) • tamanho do personagem x{ageScaleForPhase(originPhaseForShells(shells).id).toFixed(2).replace('.', ',')} e cresce com a idade na personalização.</p>
          {ORIGIN_PHASES.map((phase) => {
            const open = shells >= phase.unlockShells;
            return (
              <div key={phase.id} className={`rounded-xl p-2.5 flex items-center gap-2 ${open ? 'bg-secondary' : 'bg-secondary/40 opacity-60'}`}>
                <span className="text-xl">{open ? phase.icon : '🔒'}</span>
                <span className="flex-1"><b>{phase.title}</b> • {phase.ageLabel}<br /><span className="text-muted-foreground">{phase.goal} • {scenarioById(phase.scenarioId).icon} {scenarioById(phase.scenarioId).name}</span></span>
                {open
                  ? <button type="button" onClick={() => { setMode(phase.mode); setScenarioId(phase.scenarioId); reset(phase.mode, run); }} className="px-2.5 py-2 rounded-xl bg-emerald-500 text-white font-black cursor-pointer">Jogar fase</button>
                  : <b className="text-amber-300">🐚 {phase.unlockShells}</b>}
              </div>
            );
          })}
          <div className="rounded-xl bg-secondary p-2.5 space-y-1">
            <p className="font-black">🏆 Carreira freestyle: quadra do bairro → mundial</p>
            <p>{FREESTYLE_CAREER_STAGES.map((stage) => `${shells >= stage.unlockShells ? stage.icon : '🔒'} ${stage.name}`).join(' → ')}</p>
          </div>
          <div className="rounded-xl bg-secondary p-2.5 space-y-1">
            <p className="font-black">⏳ Tempo e aposentadoria</p>
            <p>Envelhecimento por temporada: {physicalDecline(30).label} (30 anos), {physicalDecline(35).label.toLowerCase()} (35+). Chance de aposentar sobe com idade/lesão e cai com desempenho/título — hoje, aos 34 com 1 lesão: {Math.round(retirementChance({ age: 34, overall: 78, injuries: 1, titles: 1 }) * 100)}%.</p>
            <p>{retirementFarewell(custom.nickname, tournamentTitles, 0).text} {retirementFarewell(custom.nickname, tournamentTitles, 0).nextChapter}</p>
            <p>Treinador também aposenta: {managerRetirement(68, 22, tournamentTitles).legacy} Regeneração da base: {regenerationProspect(seed, 2026).name}, {regenerationProspect(seed, 2026).age} anos, potencial {regenerationProspect(seed, 2026).potential}.</p>
          </div>
          <p className="text-muted-foreground">Infância é só pelada e sonho — tentação/crime só aparece da adolescência em diante, sem arma com criança. Peneira usa o juiz de variedade/execução; base liga Copinha/Sub-20 da carreira; contrato abre o topo.</p>
        </div>
      )}

      {panel === 'torneio' && (
        <div className="rounded-2xl border border-fuchsia-500/40 p-3 space-y-2 text-[11px]">
          <p className="text-xs font-black">🏆 Campeonato de Freestyle — chaveamento contra CPU (não é online)</p>
          <div className="flex flex-wrap gap-1">{TOURNAMENT_ROUNDS.map((r, i) => (
            <span key={r} className={`px-2 py-1 rounded-lg font-bold ${i === tournamentRound ? 'bg-fuchsia-500 text-white' : i < tournamentRound ? 'bg-emerald-500/30' : 'bg-secondary'}`}>{i < tournamentRound ? '✓ ' : ''}{r}</span>))}
          </div>
          <p>Adversário: <b>{opponent.name}</b> • estilo: {opponent.style} • meta <b>{opponent.targetScore} pts</b> • cenário sorteado no seletor acima.</p>
          <p className="text-muted-foreground">Juiz avalia estilo, variedade de truques e execução. Venceu, avança; perdeu, recomeça das oitavas. Título entra no teu perfil e a recompensa segue o limite semanal anti-farm.</p>
          <button type="button" onClick={() => { setMode('torneio'); reset('torneio', run); }} className="px-3 py-2 rounded-xl bg-fuchsia-500 text-white font-black cursor-pointer">Jogar {opponent.roundLabel} contra {opponent.name}</button>
          {tournamentMsg && <p className="font-bold text-fuchsia-300">{tournamentMsg}</p>}
        </div>
      )}

      {panel === 'personalizar' && (
        <div className="rounded-2xl border border-cyan-500/40 p-3 space-y-3 text-[11px]">
          <p className="text-xs font-black">🎨 Personalizar jogador/time — desbloqueio jogando 🐚, sem venda de item real</p>
          <div className="flex items-center gap-3">
            <div className="relative w-24 h-48 rounded-2xl shrink-0 overflow-hidden" style={{ background: `linear-gradient(180deg,#7dd3fc 55%, ${scenarioById(custom.scenarioId).ground} 55%)` }}>
              {visualStyle === 'chibi' ? <ChibiCharacter className="absolute inset-0 w-full h-full object-contain" fallback={<PaperDoll custom={custom} className="absolute inset-0 w-full h-full" />} /> : <PaperDoll custom={custom} className="absolute inset-0 w-full h-full" />}
              <div className="absolute bottom-1 left-2 text-lg">⚽</div>
              <div className="absolute bottom-1 right-1 text-sm" style={{ color: custom.flagColor }}>🚩</div>
            </div>
            <div className="space-y-1">
              <p><b>{custom.nickname}</b> • camisa {custom.number} • {custom.heightCm}cm • corpo {custom.body}</p>
              <p>Cabelo {custom.hairStyle}{custom.beard ? ' + barba' : ''} • tatuagem: {custom.tattoo}</p>
              <p>Cenário favorito: {scenarioById(custom.scenarioId).icon} {scenarioById(custom.scenarioId).name}</p>
              <p className="text-muted-foreground">O chibi aparece em todos os modos: partida, Arena, jornada, casa e dashboard. Salva no teu save.</p>
            </div>
          </div>
          {([
            ['Tom de pele', 'skin', CUSTOM_OPTIONS.skins], ['Cor do cabelo', 'hairColor', CUSTOM_OPTIONS.hairColors],
            ['Camisa', 'shirtColor', CUSTOM_OPTIONS.colors], ['Calção', 'shortsColor', CUSTOM_OPTIONS.colors],
            ['Meião', 'socksColor', CUSTOM_OPTIONS.colors], ['Chuteira', 'bootsColor', CUSTOM_OPTIONS.colors],
            ['Bola', 'ballColor', CUSTOM_OPTIONS.colors], ['Bandeira da torcida', 'flagColor', CUSTOM_OPTIONS.colors],
          ] as [string, keyof PlayerCustomization, string[]][]).map(([label, key, colors]) => (
            <div key={key} className="flex items-center gap-1.5 flex-wrap"><span className="w-28 font-bold">{label}</span>
              {colors.map((color) => (
                <button key={color} type="button" aria-label={`${label} ${color}`} onClick={() => onUpdateProfile?.({ customization: sanitizeCustomization({ ...custom, [key]: color }) })}
                  className={`w-7 h-7 rounded-full border-2 cursor-pointer ${custom[key] === color ? 'border-amber-300 scale-110' : 'border-white/30'}`} style={{ background: color }} />
              ))}
            </div>
          ))}
          <div className="grid grid-cols-2 gap-2">
            <label className="font-bold">Cabelo
              <select value={custom.hairStyle} onChange={(e) => onUpdateProfile?.({ customization: sanitizeCustomization({ ...custom, hairStyle: e.target.value }) })} className="block w-full mt-1 bg-secondary rounded-lg px-2 py-2">
                {CUSTOM_OPTIONS.hairStyles.map((h) => <option key={h} value={h}>{h}</option>)}
              </select></label>
            <label className="font-bold">Tatuagem (desenho original)
              <select value={custom.tattoo} onChange={(e) => onUpdateProfile?.({ customization: sanitizeCustomization({ ...custom, tattoo: e.target.value }) })} className="block w-full mt-1 bg-secondary rounded-lg px-2 py-2">
                {CUSTOM_OPTIONS.tattoos.map((t) => <option key={t} value={t}>{t}</option>)}
              </select></label>
            <label className="font-bold">Lugar da tatuagem
              <select value={custom.tattooPlace} onChange={(e) => onUpdateProfile?.({ customization: sanitizeCustomization({ ...custom, tattooPlace: e.target.value as PlayerCustomization['tattooPlace'] }) })} className="block w-full mt-1 bg-secondary rounded-lg px-2 py-2">
                {CUSTOM_OPTIONS.tattooPlaces.map((t) => <option key={t} value={t}>{t === 'braco' ? 'Braço' : t === 'pescoco' ? 'Pescoço' : 'Perna'}</option>)}
              </select></label>
            <label className="font-bold">Tamanho da tatuagem
              <select value={custom.tattooSize} onChange={(e) => onUpdateProfile?.({ customization: sanitizeCustomization({ ...custom, tattooSize: e.target.value as PlayerCustomization['tattooSize'] }) })} className="block w-full mt-1 bg-secondary rounded-lg px-2 py-2">
                {CUSTOM_OPTIONS.tattooSizes.map((t) => <option key={t} value={t}>{t === 'media' ? 'Média' : t === 'pequena' ? 'Pequena' : 'Grande'}</option>)}
              </select></label>
            <div className="font-bold">Cor da tatuagem
              <div className="flex gap-1.5 mt-1">{CUSTOM_OPTIONS.tattooColors.map((color) => (
                <button key={color} type="button" aria-label={`Cor da tatuagem ${color}`} onClick={() => onUpdateProfile?.({ customization: sanitizeCustomization({ ...custom, tattooColor: color }) })}
                  className={`w-7 h-7 rounded-full border-2 cursor-pointer ${custom.tattooColor === color ? 'border-amber-300 scale-110' : 'border-white/30'}`} style={{ background: color }} />
              ))}</div></div>
            <label className="font-bold">Padrão da camisa
              <select value={custom.shirtPattern} onChange={(e) => onUpdateProfile?.({ customization: sanitizeCustomization({ ...custom, shirtPattern: e.target.value as PlayerCustomization['shirtPattern'] }) })} className="block w-full mt-1 bg-secondary rounded-lg px-2 py-2">
                {CUSTOM_OPTIONS.patterns.map((t) => <option key={t} value={t}>{t}</option>)}
              </select></label>
            <label className="font-bold">Corpo
              <select value={custom.body} onChange={(e) => onUpdateProfile?.({ customization: sanitizeCustomization({ ...custom, body: e.target.value as PlayerCustomization['body'] }) })} className="block w-full mt-1 bg-secondary rounded-lg px-2 py-2">
                {CUSTOM_OPTIONS.bodies.map((t) => <option key={t} value={t}>{t}</option>)}
              </select></label>
            <label className="font-bold">Cenário favorito
              <select value={custom.scenarioId} onChange={(e) => { const id = e.target.value as ScenarioId; setScenarioId(id); onUpdateProfile?.({ customization: sanitizeCustomization({ ...custom, scenarioId: id }) }); }} className="block w-full mt-1 bg-secondary rounded-lg px-2 py-2">
                {SCENARIOS.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
              </select></label>
            <label className="font-bold">Barba
              <select value={custom.beardStyle} onChange={(e) => onUpdateProfile?.({ customization: sanitizeCustomization({ ...custom, beardStyle: e.target.value as PlayerCustomization['beardStyle'] }) })} className="block w-full mt-1 bg-secondary rounded-lg px-2 py-2">
                {CUSTOM_OPTIONS.beardStyles.map((t) => <option key={t} value={t}>{({ sem: 'Sem barba', aparada: 'Barba aparada', cheia: 'Barba cheia', cavanhaque: 'Cavanhaque', bigode: 'Bigode', costeletas: 'Costeletas', sombreada: 'Barba sombreada' } as Record<string, string>)[t] ?? t}</option>)}
              </select></label>
            <label className="font-bold">Risco na sobrancelha
              <select value={custom.browSlit} onChange={(e) => onUpdateProfile?.({ customization: sanitizeCustomization({ ...custom, browSlit: e.target.value as PlayerCustomization['browSlit'] }) })} className="block w-full mt-1 bg-secondary rounded-lg px-2 py-2">
                {CUSTOM_OPTIONS.browSlits.map((t) => <option key={t} value={t}>{t === 'sem' ? 'Sem risco' : t === '1-cada-lado' ? '1 em cada lado' : t.replace('-', ' risco(s) ')}</option>)}
              </select></label>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <label className="font-bold">Apelido
              <input value={custom.nickname} maxLength={16} onChange={(e) => onUpdateProfile?.({ customization: sanitizeCustomization({ ...custom, nickname: e.target.value }) })} className="block w-full mt-1 bg-secondary rounded-lg px-2 py-2" /></label>
            <label className="font-bold">Número
              <input type="number" min={1} max={99} value={custom.number} onChange={(e) => onUpdateProfile?.({ customization: sanitizeCustomization({ ...custom, number: Number(e.target.value) }) })} className="block w-full mt-1 bg-secondary rounded-lg px-2 py-2" /></label>
            <label className="font-bold">Altura (cm)
              <input type="number" min={150} max={210} value={custom.heightCm} onChange={(e) => onUpdateProfile?.({ customization: sanitizeCustomization({ ...custom, heightCm: Number(e.target.value) }) })} className="block w-full mt-1 bg-secondary rounded-lg px-2 py-2" /></label>
          </div>
        </div>
      )}

      {panel === 'vida' && (
        <div className="rounded-2xl border border-emerald-500/40 p-3 space-y-3 text-[11px]">
          <div className="flex items-end gap-2">
            {visualStyle === 'chibi' && <ChibiCharacter className="h-24 w-12 shrink-0 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.4)]" label="Seu chibi na vida do jogador" />}
            <p className="text-xs font-black pb-2">🏠 Vida do jogador — bairro, família e escolhas fora de campo</p>
          </div>
          <p>Moral no bairro/torcida: <b>{lifeReputation}</b> • Conchas: <b>{shells} 🐚</b> (desbloqueia jogando, sem gastar e sem dinheiro real)</p>
          <div className="rounded-xl bg-secondary p-2.5 space-y-1.5">
            <p className="font-black">📍 {lifeEvent.title}</p>
            <p className="text-muted-foreground">{lifeEvent.text}</p>
            <div className="flex flex-wrap gap-1.5">
              {lifeEvent.choices.map((choice) => (
                <button key={choice.label} type="button" className="px-2.5 py-2 rounded-xl bg-emerald-500 text-white font-bold cursor-pointer"
                  onClick={() => { setLifeMsg(`${choice.consequence} (+${choice.reputation} moral)`); onUpdateProfile?.({ lifeReputation: lifeReputation + choice.reputation }); }}>
                  {choice.label}
                </button>
              ))}
            </div>
            {lifeMsg && <p className="font-bold text-emerald-300" aria-live="polite">{lifeMsg}</p>}
          </div>
          {temptationAllowedForPhase(originPhaseForShells(shells).id) && (<div className="rounded-xl border border-red-500/40 bg-red-500/10 p-2.5 space-y-1.5">
            <p className="font-black">⚠️ Tentação da rua: {temptation.title}</p>
            <p className="text-[10px] text-muted-foreground">Classificação: {temptation.contentNote}. Ficção com consequência — sem instrução de crime real, sem glorificar.</p>
            <p className="text-muted-foreground">{temptation.text}</p>
            <p>Risco de carreira: <b>{careerRisk}</b> — {careerRiskOutcome(careerRisk).label}. {careerRiskOutcome(careerRisk).seasonImpact}</p>
            <div className="flex flex-wrap gap-1.5">
              {temptation.choices.map((choice) => (
                <button key={choice.label} type="button" className={`px-2.5 py-2 rounded-xl font-bold cursor-pointer ${choice.careerRisk > 20 ? 'bg-red-600 text-white' : 'bg-emerald-500 text-white'}`}
                  onClick={() => { setLifeMsg(`${choice.consequence}${choice.suspensionWeeks ? ` Suspensão narrativa: ${choice.suspensionWeeks} semanas.` : ''}`); onUpdateProfile?.({ lifeReputation: lifeReputation + choice.reputation, careerRisk: Math.max(0, Math.min(100, careerRisk + choice.careerRisk - (choice.careerRisk === 0 ? 10 : 0))) }); }}>
                  {choice.label}
                </button>
              ))}
            </div>
          </div>)}
          {(['casa', 'carro', 'roupa', 'bico', 'celular', 'colecionavel'] as const).map((kind) => (
            <div key={kind} className="space-y-1">
              <p className="font-black capitalize">{kind === 'colecionavel' ? 'Colecionáveis do bairro' : kind}</p>
              <div className="flex flex-wrap gap-1.5">
                {LIFESTYLE_ITEMS.filter((i) => i.kind === kind).map((item) => {
                  const open = shells >= item.unlockShells;
                  const chosen = lifestyle.includes(item.id);
                  return (
                    <button key={item.id} type="button" disabled={!open} title={item.description}
                      onClick={() => onUpdateProfile?.({ lifestyle: [...lifestyle.filter((id) => !LIFESTYLE_ITEMS.some((x) => x.id === id && x.kind === kind)), item.id] })}
                      className={`px-2.5 py-2 rounded-xl font-bold text-left ${chosen ? 'bg-emerald-500 text-white' : open ? 'bg-secondary cursor-pointer' : 'bg-secondary/40 opacity-55'}`}>
                      {open ? item.icon : '🔒'} {item.name}{open ? '' : ` • 🐚${item.unlockShells}`}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <p className="text-muted-foreground">Identidade, amizade/rivalidade, celular fictício e colecionável — vida de craque sem crime, sem arma e sem copiar jogo nenhum. {unlockedLifestyle(shells).length}/{LIFESTYLE_ITEMS.length} liberados.</p>
        </div>
      )}

      {showBook && (
        <div className="rounded-2xl border border-cyan-500/30 p-3 space-y-2">
          <p className="text-xs font-black">📖 Livro de Dribles — desbloqueia com conchas jogando 🐚</p>
          <p className="text-[11px] font-bold">Categorias: {TRICK_CATEGORIES.map((c) => `${c.icon} ${c.name} (${c.examples})`).join(' • ')}</p>
          <p className="text-[11px]">Formatos: {BATTLE_FORMATS.map((b) => b.name).join(' • ')} • Cenários: {FREESTYLE_SCENES.join(', ')} • Flow: câmera lenta x{FLOW_SPECIAL.slowMotion} + pontos x{FLOW_SPECIAL.pointsMultiplier} por {FLOW_SPECIAL.seconds}s</p>
          <p className="text-[11px] font-bold">🃏 Cartas de truque da altinha ({trickCardsForShells(shells).length}/{TRICK_CARDS.length}): {TRICK_CARDS.map((c) => `${shells >= c.unlockShells ? c.icon : '🔒'} ${c.name} (${c.rarity}, master x${c.masterChain})`).join(' • ')}</p>
          {dribbleBook().map((group) => (
            <div key={group.level} className="space-y-1.5">
              <p className="text-[11px] font-black text-cyan-300">{group.label}</p>
              {group.tricks.map((t) => {
                const open = shells >= t.unlockShells;
                return (
                  <div key={t.id} className={`text-[11px] rounded-xl p-2 flex items-center gap-2 ${open ? 'bg-secondary' : 'bg-secondary/40 opacity-60'}`}>
                    <span className="text-base">{open ? '⚽' : '🔒'}</span>
                    <span className="flex-1"><b>{t.name}</b> <span className="text-amber-300">{'★'.repeat(t.stars)}{'☆'.repeat(5 - t.stars)}</span><br /><span className="text-muted-foreground">{t.description}</span></span>
                    <span className="text-center"><b>{t.gestureIcons}</b><br /><span className="text-muted-foreground">{t.gesture}</span></span>
                    <b className="text-amber-300">{open ? `${t.points} pts` : `🐚 ${t.unlockShells}`}</b>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {showCelebrations && (
        <div className="rounded-2xl border border-pink-500/30 p-3 space-y-1.5">
          <p className="text-xs font-black">🎉 Comemorações de gol — escolha a sua, desbloqueia com conchas 🐚</p>
          {CELEBRATIONS.map((c) => {
            const open = shells >= c.unlockShells;
            const selected = celebrationById(celebrationId, shells).id === c.id;
            return (
              <div key={c.id} className={`text-[11px] rounded-xl p-2 flex items-center gap-2 ${selected ? 'bg-pink-500/20 border border-pink-400/50' : open ? 'bg-secondary' : 'bg-secondary/40 opacity-60'}`}>
                <span className="text-xl">{open ? c.icon : '🔒'}</span>
                <span className="flex-1"><b>{c.name}</b> <span className="text-amber-300">{'★'.repeat(c.stars)}{'☆'.repeat(5 - c.stars)}</span><br /><span className="text-muted-foreground">{c.description}</span></span>
                {open ? (
                  <>
                    <button type="button" onClick={() => { onSelectCelebration?.(c.id); celebrateAt.current = performance.now(); }} className="px-2 py-1.5 rounded-lg bg-pink-500 text-white font-black cursor-pointer">{selected ? '▶ De novo' : 'Escolher + testar'}</button>
                  </>
                ) : <b className="text-amber-300">🐚 {c.unlockShells}</b>}
              </div>
            );
          })}
          <p className="text-[10px] text-muted-foreground">A escolhida toca quando você chega no gol do circuito ou vence a batalha. Compartilhe no fim da sessão.</p>
        </div>
      )}

      </div>
      )}
      <button type="button" onClick={onClose} className="order-12 lg:hidden min-h-[44px] self-start text-[11px] font-bold text-muted-foreground cursor-pointer">Fechar freestyle</button>
      </div>
    </div>
  );
}

function drawScene(
  ctx: CanvasRenderingContext2D, w: number, h: number,
  g: { x: number; z: number; chain: number; trickUntil: number; ballY: number; defenderX?: number; defender2X?: number; gkX?: number; ballX?: number; posture?: number },
  track: ReturnType<typeof generateTrack>, mode: FreestyleMode,
  homeColor: string, initials: string, particles: number, now: number,
  celebration?: ReturnType<typeof celebrationById>, celebrateAt = 0, qualityId = 'equilibrado',
  scenario = scenarioById(undefined), seed = 'pelada',
  custom: PlayerCustomization = sanitizeCustomization(undefined),
  eq?: EquilibrioState, eqZone = 0.2, visualStyle: 'cartoon' | 'v3' | '3d' | 'chibi' = 'chibi',
) {
  // Céu, mar e farol genérico (cenário próprio de praia)
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.45);
  sky.addColorStop(0, scenario.sky); sky.addColorStop(1, '#fef3c7');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h * 0.45);
  ctx.fillStyle = '#0ea5e9'; ctx.fillRect(0, h * 0.3, w, h * 0.15);
  // Camadas v3 por cenário (Alto/Ultra) com parallax; 3D exagera a profundidade.
  const layers = qualityId === 'ultra' || qualityId === 'alto' ? scenarioLayersV3(scenario.id) : null;
  const depthBoost = visualStyle === '3d' && qualityId === 'ultra' ? 1.8 : 1;
  if (layers?.far.complete && layers.far.naturalWidth > 0) {
    ctx.drawImage(layers.far, parallaxOffset(g.x, 'far') * depthBoost - 24, 0, w + 48, h * 0.62);
  }
  if (layers?.mid.complete && layers.mid.naturalWidth > 0) {
    ctx.globalAlpha = 0.95;
    ctx.drawImage(layers.mid, parallaxOffset(g.x, 'mid') * depthBoost - 34, h * 0.1, w + 68, h * 0.62);
    ctx.globalAlpha = 1;
  }
  if (qualityId !== 'basico' && !layers) {
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 5; i++) { const cx = ((i * 137 + now / 90) % (w + 90)) - 45; const cy = 26 + (i % 3) * 22;
      ctx.beginPath(); ctx.ellipse(cx, cy, 34, 11, 0, 0, Math.PI * 2); ctx.ellipse(cx + 24, cy + 3, 24, 9, 0, 0, Math.PI * 2); ctx.fill(); }
    // Casinhas da comunidade no morro (silhueta própria, janelas acesas)
    for (let i = 0; i < 14; i++) { const bx = i * 42 + (i % 3) * 6; const bh = 26 + ((i * 29) % 34);
      ctx.fillStyle = i % 2 ? 'rgba(120,53,15,.55)' : 'rgba(87,83,78,.55)'; ctx.fillRect(bx, h * 0.45 - bh, 34, bh);
      ctx.fillStyle = 'rgba(253,224,71,.9)'; ctx.fillRect(bx + 6, h * 0.45 - bh + 8, 5, 6); ctx.fillRect(bx + 20, h * 0.45 - bh + 16, 5, 6); }
  }
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  for (let i = 0; i < Math.min(24, particles); i++) ctx.fillRect((i * 67 + now / 60) % w, h * 0.32 + (i % 4) * 7, 22, 2);
  // Farol listrado desenhado por nós (só sem camadas v3)
  if (!layers) { ctx.fillStyle = '#f8fafc'; ctx.fillRect(w * 0.84, h * 0.08, 20, 92);
  ctx.fillStyle = '#111827';
  for (let i = 0; i < 3; i++) ctx.fillRect(w * 0.84, h * 0.08 + 14 + i * 28, 20, 12);
  ctx.fillStyle = '#fbbf24'; ctx.beginPath(); ctx.arc(w * 0.84 + 10, h * 0.08 - 4, 7, 0, Math.PI * 2); ctx.fill(); }
  // Bandeirinhas verde-amarelas genéricas + torcida da comunidade
  for (let row = 0; row < (qualityId === 'basico' ? 1 : 2); row++) {
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = i % 2 ? '#facc15' : '#16a34a';
      const bx = (i / 18) * w + (row ? 14 : 0); const by = 14 + row * 20 + Math.sin(i) * 3;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + 16, by); ctx.lineTo(bx + 8, by + 13); ctx.closePath(); ctx.fill();
    }
  }
  const looks = [playerLook(seed, 1), playerLook(seed, 2), playerLook(seed, 3), playerLook(seed, 4)];
  for (let i = 0; i < (layers ? 0 : Math.min(36, particles + 12)); i++) {
    const look = looks[i % looks.length];
    ctx.fillStyle = look.skin;
    ctx.beginPath(); ctx.arc(12 + (i * 37) % (w - 24), h * 0.4 + (i % 3) * 9, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = i % 2 ? '#16a34a' : '#facc15';
    ctx.fillRect(8 + (i * 37) % (w - 24), h * 0.4 + 4 + (i % 3) * 9, 8, 7);
  }
  // Areia + pista. Etapa B: textura real CC0 do chão (Alto/Ultra, lazy);
  // Básico/Equilibrado seguem na cor chapada, sem baixar o chunk.
  ctx.fillStyle = scenario.ground; ctx.fillRect(0, h * 0.45, w, h * 0.55);
  if (qualityId === 'alto' || qualityId === 'ultra') {
    const groundTex = etapaBGroundTexture(scenario.id);
    if (groundTex) {
      const pattern = ctx.createPattern(groundTex, 'repeat');
      if (pattern) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = pattern;
        ctx.fillRect(0, h * 0.45, w, h * 0.55);
        ctx.restore();
      }
    }
  }
  if (qualityId !== 'basico') {
    for (const t of texturePoints(seed + scenario.id, qualityId === 'ultra' ? 240 : 120)) {
      const ty = h * 0.46 + t.y * h * 0.52; const spread = 0.24 + (ty / h - 0.45) * 1.15;
      ctx.fillStyle = t.light ? 'rgba(255,255,255,.14)' : 'rgba(0,0,0,.16)';
      ctx.beginPath(); ctx.ellipse(w / 2 + (t.x - 0.5) * w * spread * 2, ty, t.r * (1 + t.y * 2), t.r, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,.14)';
  ctx.beginPath();
  ctx.moveTo(w * 0.38, h * 0.45); ctx.lineTo(w * 0.62, h * 0.45); ctx.lineTo(w * 0.96, h); ctx.lineTo(w * 0.04, h); ctx.closePath(); ctx.fill();
  if (qualityId !== 'basico') { ctx.fillStyle = 'rgba(255,255,255,.07)';
    for (let i = 0; i < 6; i++) { const y0 = h * (0.47 + i * 0.085); ctx.beginPath();
      ctx.moveTo(w * (0.37 - i * 0.055), y0); ctx.lineTo(w * (0.63 + i * 0.055), y0);
      ctx.lineTo(w * (0.66 + i * 0.055), y0 + h * 0.04); ctx.lineTo(w * (0.34 - i * 0.055), y0 + h * 0.04); ctx.closePath(); ctx.fill(); } }
  ctx.strokeStyle = scenario.line; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(w * 0.38, h * 0.45); ctx.lineTo(w * 0.04, h); ctx.moveTo(w * 0.62, h * 0.45); ctx.lineTo(w * 0.96, h); ctx.stroke();

  const project = (x: number, z: number) => {
    const rel = Math.max(0, z - g.z);
    const scale = 1 / (1 + rel * 5.5);
    return { px: w / 2 + x * w * 0.42 * scale, py: h * 0.45 + (1 - scale) * h * 0.52, scale };
  };
  // Gol ao fundo
  const goal = project(0, 1);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, 5 * goal.scale + 1);
  ctx.strokeRect(goal.px - 70 * goal.scale - 18, goal.py - 52 * goal.scale - 12, 140 * goal.scale + 36, 52 * goal.scale + 12);
  if (qualityId !== 'basico') { ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1;
    for (let i = 1; i < 8; i++) { const gx = goal.px - 70 * goal.scale - 18 + i * (140 * goal.scale + 36) / 8;
      ctx.beginPath(); ctx.moveTo(gx, goal.py - 52 * goal.scale - 12); ctx.lineTo(gx, goal.py); ctx.stroke(); } }
  // Obstáculos
  for (const o of [...track].sort((a, b) => b.z - a.z)) {
    if (o.z < g.z - 0.02) continue;
    const { px, py, scale } = project(o.x, o.z);
    const s = Math.max(0.25, scale);
    if (o.kind === 'cone') {
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.moveTo(px, py - 30 * s); ctx.lineTo(px - 13 * s, py); ctx.lineTo(px + 13 * s, py); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.fillRect(px - 8 * s, py - 16 * s, 16 * s, 5 * s);
    } else if (o.kind === 'portao') {
      ctx.fillStyle = '#06b6d4'; ctx.fillRect(px - 3 * s, py - 44 * s, 6 * s, 44 * s);
      ctx.beginPath(); ctx.arc(px, py - 48 * s, 6 * s, 0, Math.PI * 2); ctx.fill();
    } else {
      // Boneco de treino
      ctx.fillStyle = '#dc2626'; ctx.fillRect(px - 14 * s, py - 62 * s, 28 * s, 40 * s);
      ctx.fillStyle = '#fca5a5'; ctx.beginPath(); ctx.arc(px, py - 72 * s, 11 * s, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 5 * s;
      ctx.beginPath(); ctx.moveTo(px - 8 * s, py - 22 * s); ctx.lineTo(px - 12 * s, py); ctx.moveTo(px + 8 * s, py - 22 * s); ctx.lineTo(px + 12 * s, py); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = `900 ${Math.max(9, 18 * s)}px sans-serif`; ctx.textAlign = 'center';
      ctx.fillText('X', px, py - 36 * s);
    }
  }
  // X1/X2: defensor(es), goleiro e parceiro (diversidade de tons/cabelos)
  if (mode === 'x1' || mode === 'x2' || mode === 'rua' || mode === 'panna') {
    const drawActor = (ax: number, az: number, color: string, label: string, idx: number, back = false) => {
      const pr = project(ax, az); const sc = Math.max(0.35, pr.scale);
      const look = playerLook(seed, idx);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(pr.px, pr.py + 4, 22 * sc, 5 * sc, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#111827'; ctx.lineWidth = 6 * sc; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(pr.px - 6 * sc, pr.py - 24 * sc); ctx.lineTo(pr.px - 12 * sc, pr.py);
      ctx.moveTo(pr.px + 6 * sc, pr.py - 24 * sc); ctx.lineTo(pr.px + 12 * sc, pr.py); ctx.stroke();
      ctx.fillStyle = color; ctx.fillRect(pr.px - 17 * sc, pr.py - 58 * sc, 34 * sc, 36 * sc);
      ctx.fillStyle = look.skin; ctx.beginPath(); ctx.arc(pr.px, pr.py - 68 * sc, 11 * sc, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = look.hair; ctx.beginPath(); if (back) ctx.arc(pr.px, pr.py - 70 * sc, 11 * sc, 0, Math.PI * 2); else ctx.arc(pr.px, pr.py - 74 * sc, 11 * sc, Math.PI, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `900 ${Math.max(8, 15 * sc)}px sans-serif`; ctx.textAlign = 'center';
      ctx.fillText(label, pr.px, pr.py - 34 * sc);
    };
    drawActor(g.gkX ?? 0, 0.97, '#facc15', 'GK', 5);
    drawActor(g.defenderX ?? 0.3, Math.min(0.92, g.z + 0.22), '#dc2626', 'X', 6);
    if (mode === 'x2' || mode === 'rua') {
      drawActor(g.defender2X ?? -0.4, Math.min(0.92, g.z + 0.34), '#991b1b', 'X', 7);
      drawActor(Math.max(-1, Math.min(1, -g.x * 0.8)), Math.max(0, g.z - 0.04), '#16a34a', '9', 8, true);
    }
  }
  // Jogador (costas) + bola
  const celebrating = celebrateAt > 0 && now - celebrateAt < 2600;
  const pose = celebrating && celebration ? celebrationPose(celebration.anim, (now - celebrateAt) / 2600) : null;
  const px = w / 2 + g.x * w * 0.34 + (pose ? pose.sway : 0);
  const py = h * 0.86;
  const tricking = now < g.trickUntil;
  const bob = Math.sin(now / 130) * 3 - (pose ? pose.jump : 0);
  // Atlas v3 limpo: personalização completa (pele/cabelo/barba/tattoo/kit),
  // contato pé no chão (sola em py+36), ciclo preso à velocidade.
  let spriteDrawn = false;
  let ballAnchor = { x: px + 30, y: py + 30 };
  const speedFactor = scenario.speed * (1 + Math.min(0.5, g.chain * 0.04)) * (mode === 'rua' && g.chain >= 3 ? 1.25 : 1);
  const balancing = mode === 'equilibrio';
  // Chibi Blender v4 (WebP pré-renderizado): Equilibrado pacote 256,
  // Alto/Ultra 384; Básico não baixa e cai no desenho em código abaixo.
  if (visualStyle === 'chibi' && qualityId !== 'basico' && typeof window !== 'undefined') {
    const pack = chibiPackForQuality(qualityId);
    const shooting = (mode === 'x1' || mode === 'x2' || mode === 'rua' || mode === 'panna') && g.z > 0.9 && !celebrating;
    // Cauda visual do truque: pose fica visível ~900ms sem travar o próximo gesto.
    const cf = chibiFrame(now, { celebrating, tricking: (tricking || now < g.trickUntil + 400) && !balancing, balancing, shooting, juggling: mode === 'embaixadinha' || mode === 'altinha' }, speedFactor);
    const scale = spriteScale(custom);
    const dh = 308 * scale.y;
    const facing = chibiFacingForFreestyle(mode);
    if (pack && chibiImage(pack, cf.action, cf.index, facing)) {
      const shadow = longShadow(dh, qualityId);
      ctx.fillStyle = `rgba(60,30,5,${shadow.alpha})`;
      ctx.beginPath(); ctx.ellipse(px + shadow.dx * 0.45, py + 37, dh / 2 * scale.x * 0.42, 8, -0.12, 0, Math.PI * 2); ctx.fill();
    }
    spriteDrawn = pack ? drawChibiSprite(ctx, pack, {
      x: px, y: py + 36, height: dh, facing, ...cf,
      scaleX: scale.x, rot: balancing && eq ? eq.angle * 0.34 : 0,
    }) : false;
    if (spriteDrawn) ballAnchor = { x: px + 26, y: py + 30 };
  }
  if (!spriteDrawn && chibiFacingForFreestyle(mode) === 'camera' && (qualityId === 'ultra' || qualityId === 'alto') && typeof window !== 'undefined') {
    const frame = atlasFrameV3(now, { celebrating, tricking: tricking && !balancing, balancing }, speedFactor);
    const scale = spriteScale(custom);
    const dw = (visualStyle === '3d' && qualityId === 'ultra' ? 132 : 118) * scale.x;
    const dh = dw * V3_FRAME_H / V3_FRAME_W * scale.y;
    const dx = px - dw / 2;
    const dy = py + 36 - dh * (V3_FOOT_Y / V3_FRAME_H) + (celebrating ? bob : 0);
    const shadow = longShadow(dh, qualityId);
    ctx.fillStyle = `rgba(60,30,5,${shadow.alpha})`;
    ctx.beginPath(); ctx.ellipse(px + shadow.dx * 0.45, py + 37, dw * 0.42, 8, -0.12, 0, Math.PI * 2); ctx.fill();
    const composite = playerCompositeV3(custom, visualStyle === '3d' && qualityId === 'ultra');
    if (composite) {
      ctx.save();
      if (balancing && eq) { // inclina com o equilíbrio, pivô no pé
        ctx.translate(px, py + 36); ctx.rotate(eq.angle * 0.34); ctx.translate(-px, -(py + 36));
      }
      if (visualStyle === '3d' && qualityId === 'ultra') { // sway de câmera leve
        ctx.translate(Math.sin(now / 900) * 3, 0);
      }
      if (visualStyle === 'cartoon') {
        // Contorno limpo cartoon: silhueta escura deslocada atrás do sprite.
        const sil = silhouetteV3(composite);
        if (sil) for (const [ox, oy] of [[-2.5, 0], [2.5, 0], [0, -2.5], [0, 2.5], [-1.8, -1.8], [1.8, 1.8]] as const) {
          ctx.drawImage(sil, frame * V3_FRAME_W, 0, V3_FRAME_W, V3_FRAME_H, dx + ox, dy + oy, dw, dh);
        }
      }
      ctx.drawImage(composite, frame * V3_FRAME_W, 0, V3_FRAME_W, V3_FRAME_H, dx, dy, dw, dh);
      ctx.restore();
      spriteDrawn = true;
      const anchor = footAnchor(frame);
      ballAnchor = { x: dx + anchor.x * dw, y: dy + anchor.y * dh };
    }
    const budget = particleBudget(qualityId, g.chain);
    for (let i = 0; i < budget; i++) {
      const t = texturePoints(seed + i, 1)[0];
      const drift = (now / (14 + (i % 5) * 4) + i * 47) % (w + 30);
      ctx.fillStyle = i % 3 ? 'rgba(255,236,190,.5)' : 'rgba(245,158,11,.65)';
      ctx.beginPath(); ctx.arc(drift - 15, h * 0.5 + t.y * h * 0.45 + Math.sin(now / 300 + i) * 4, t.r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(px, py + 34, 34, 8, 0, 0, Math.PI * 2); ctx.fill();
  if (!spriteDrawn) {
  ctx.strokeStyle = '#111827'; ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(px - 8, py + 8); ctx.lineTo(px - 16, py + 34);
  ctx.moveTo(px + 8, py + 8); ctx.lineTo(px + (tricking ? 30 : 16), py + (tricking ? 18 : 34));
  ctx.stroke();
  const squash = pose ? 1 - pose.kneel * 0.35 - pose.sit * 0.45 : 1;
  const spinScale = pose && pose.spin ? Math.abs(Math.cos(pose.spin)) * 0.7 + 0.3 : 1;
  ctx.save();
  ctx.translate(px, py + bob); ctx.rotate(pose ? pose.lean : 0); ctx.translate(-px, -(py + bob));
  ctx.fillStyle = homeColor; ctx.fillRect(px - 24 * spinScale, py - 42 * squash + bob, 48 * spinScale, 52 * squash);
  // Braços da comemoração (ângulo procedural)
  if (pose) {
    ctx.strokeStyle = homeColor; ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(px - 22, py - 34 + bob); ctx.lineTo(px - 22 - Math.sin(pose.armL) * 34, py - 34 + bob - Math.cos(pose.armL) * 34 + 20);
    ctx.moveTo(px + 22, py - 34 + bob); ctx.lineTo(px + 22 + Math.sin(pose.armR) * 34, py - 34 + bob - Math.cos(pose.armR) * 34 + 20);
    ctx.stroke();
    if (celebration) { ctx.font = '900 26px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(celebration.icon, px, py - 96 + bob); }
  }
  ctx.restore();
  }
  if (!(spriteDrawn && visualStyle === 'chibi')) { ctx.fillStyle = '#fff'; ctx.font = '900 22px sans-serif'; ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(0,0,0,.55)'; ctx.lineWidth = 4; ctx.strokeText(initials, px + 4, py - 52 + bob);
  ctx.fillText(initials, px + 4, py - 52 + bob); }
  if (!spriteDrawn) {
    ctx.fillStyle = custom.skin; ctx.beginPath(); ctx.arc(px, py - 58 + bob, 15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = custom.hairStyle === 'platinado' ? '#e8c97a' : custom.hairColor; ctx.beginPath(); if (chibiFacingForFreestyle(mode) === 'goal') ctx.arc(px, py - 60 + bob, 15, 0, Math.PI * 2); else ctx.arc(px, py - 66 + bob, 15, Math.PI, Math.PI * 2); ctx.fill();
    if (chibiFacingForFreestyle(mode) === 'camera' && custom.beardStyle !== 'sem') { ctx.fillStyle = custom.hairColor; ctx.beginPath(); ctx.arc(px, py - 50 + bob, 11, 0.15 * Math.PI, 0.85 * Math.PI); ctx.fill(); }
    // Braços balançando na corrida
    const swing = Math.sin(now / 130) * 10;
    ctx.strokeStyle = homeColor; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px - 22, py - 34 + bob); ctx.lineTo(px - 34, py - 6 + bob + swing);
    ctx.moveTo(px + 22, py - 34 + bob); ctx.lineTo(px + 34, py - 6 + bob - swing); ctx.stroke();
  }
  const ballLift = (mode === 'embaixadinha' || mode === 'altinha' ? g.ballY * 90
    : ballLiftV3(now, { celebrating, tricking: tricking && !balancing, balancing }, speedFactor) * 110) * scenario.bounce;
  const bx = (spriteDrawn ? ballAnchor.x + 14 : px + 30) + (mode === 'altinha' ? ((g.ballX ?? 0) - g.x) * 120 : 0);
  const by = (spriteDrawn ? ballAnchor.y : py + 30) - ballLift;
  ctx.fillStyle = `rgba(0,0,0,${Math.max(0.08, 0.3 - ballLift / 300)})`;
  ctx.beginPath(); ctx.ellipse(bx, py + 42, Math.max(6, 15 - ballLift / 9), 4, 0, 0, Math.PI * 2); ctx.fill();
  if (g.chain >= 2 && qualityId !== 'basico') { for (let i = 1; i <= 4; i++) {
    ctx.fillStyle = `rgba(245,158,11,${0.32 - i * 0.07})`;
    ctx.beginPath(); ctx.arc(bx - i * 13, by + Math.sin(now / 90 - i) * 5, 9 - i, 0, Math.PI * 2); ctx.fill(); } }
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(bx, by, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#111827';
  ctx.beginPath(); ctx.arc(bx, by, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(bx - 8, by - 6, 3, 0, Math.PI * 2); ctx.arc(bx + 8, by + 5, 3, 0, Math.PI * 2); ctx.fill();
  // Iluminação/profundidade: brilho do sol, faixas do piso e vinheta suave
  if (qualityId !== 'basico') {
  const glow = ctx.createRadialGradient(w * 0.82, h * 0.08, 8, w * 0.82, h * 0.08, 190);
  glow.addColorStop(0, 'rgba(255,240,180,.55)'); glow.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h * 0.55);
  ctx.fillStyle = 'rgba(255,255,255,.06)';
  for (let i = 0; i < 5; i++) ctx.fillRect(0, h * (0.52 + i * 0.1), w, h * 0.035);
  const vignette = ctx.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, h * 0.95);
  vignette.addColorStop(0, 'rgba(0,0,0,0)'); vignette.addColorStop(1, 'rgba(0,0,0,.28)');
  ctx.fillStyle = vignette; ctx.fillRect(0, 0, w, h);
  }
  if (balancing && eq) {
    const barW = Math.min(420, w - 80); const barX = (w - barW) / 2; const barY = h - 34;
    const zone = equilibrioZone({ zone: eqZone } as never, now < eq.poseUntil);
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.roundRect(barX - 8, barY - 22, barW + 16, 46, 12); ctx.fill();
    ctx.fillStyle = '#dc2626'; ctx.beginPath(); ctx.roundRect(barX, barY, barW, 12, 6); ctx.fill();
    ctx.fillStyle = '#f59e0b'; ctx.fillRect(barX + barW * (0.5 - zone * 1.9), barY, barW * zone * 3.8, 12);
    ctx.fillStyle = '#22c55e'; ctx.fillRect(barX + barW * (0.5 - zone / 2), barY, barW * zone, 12);
    const markerX = barX + barW * (0.5 + Math.max(-0.5, Math.min(0.5, eq.angle / 2)));
    ctx.fillStyle = '#fff'; ctx.fillRect(markerX - 2, barY - 6, 4, 24);
    ctx.font = '900 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fef3c7';
    ctx.fillText(`⚖️ ${Math.floor(eq.distanceM)}m • ${Math.floor(eq.touches)} toques${now < eq.poseUntil ? ' • POSE x2,4 🔥' : ''}`, w / 2, barY - 10);
  }
  if (mode === 'altinha') {
    // Postura da altinha: barra leve (retângulos) em qualquer qualidade.
    const posture = Math.max(0, Math.min(100, g.posture ?? ALTINHA_POSTURE_START));
    const barW = Math.min(320, w - 80); const barX = (w - barW) / 2; const barY = h - 30;
    ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.roundRect(barX - 8, barY - 22, barW + 16, 42, 12); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.roundRect(barX, barY, barW, 10, 5); ctx.fill();
    ctx.fillStyle = posture <= 25 ? '#f87171' : posture <= 50 ? '#fbbf24' : '#34d399';
    if (posture > 0) { ctx.beginPath(); ctx.roundRect(barX, barY, barW * posture / 100, 10, 5); ctx.fill(); }
    ctx.font = '900 12px sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fef3c7';
    const side = Math.abs(g.ballX ?? 0) >= 0.3 ? ((g.ballX ?? 0) > 0 ? ' • bola à direita, busca ▶' : ' • ◀ bola à esquerda, busca') : '';
    ctx.fillText(`🧍 Postura ${Math.round(posture)}${side}`, w / 2, barY - 8);
  }
  if (g.chain >= 3) {
    ctx.fillStyle = '#f59e0b'; ctx.font = '900 20px sans-serif';
    ctx.fillText(`🔥 x${chainMultiplier(g.chain).toFixed(2).replace('.', ',')}`, w / 2, 30);
  }
}

// --- Assets v3 (chunk lazy: Básico/Equilibrado não baixam os 679KB) ---
type V3Module = typeof import('@/engine/visualAssetsV3');
let v3Module: V3Module | null = null;
let v3Loading = false;
const v3Images = new Map<string, HTMLImageElement>();
function ensureV3Assets() {
  if (v3Module || v3Loading || typeof window === 'undefined') return;
  v3Loading = true;
  void import('@/engine/visualAssetsV3').then((mod) => {
    v3Module = mod;
    for (const [name, src] of Object.entries(mod)) {
      const img = new Image(); img.src = src as string; v3Images.set(name, img);
    }
  }).catch(() => { v3Loading = false; });
}
function v3Img(name: string): HTMLImageElement | null {
  const img = v3Images.get(name);
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}
function scenarioLayersV3(scenarioId: string): { far: HTMLImageElement; mid: HTMLImageElement } | null {
  ensureV3Assets();
  const key = scenarioId.toUpperCase().replace(/-/g, '_');
  const far = v3Img(`SCENARIO_${key}_FAR_V3`); const mid = v3Img(`SCENARIO_${key}_MID_V3`);
  return far && mid ? { far, mid } : null;
}

const compositeCache = new Map<string, HTMLCanvasElement>();
/**
 * Composite do personagem v3 com a personalização: corpo + cabelo + barba +
 * tatuagem (lugar/tamanho) + risco sobrancelha (+ shade 3D no Ultra),
 * recolorido pelos placeholders. Cache por combinação; 1x por troca.
 */
function playerCompositeV3(custom: PlayerCustomization, shade3d: boolean): HTMLCanvasElement | null {
  ensureV3Assets();
  if (typeof document === 'undefined') return null;
  const key = JSON.stringify([custom.skin, custom.hairColor, custom.hairStyle, custom.beardStyle, custom.browSlit,
    custom.tattoo, custom.tattooColor, custom.tattooSize, custom.tattooPlace,
    custom.shirtColor, custom.shirtPattern, custom.shortsColor, custom.socksColor, custom.bootsColor, shade3d]);
  const hit = compositeCache.get(key); if (hit) return hit;
  const body = v3Img('PLAYER_ATLAS_V3');
  const hair = v3Img(`PLAYER_HAIR_${hairAssetKey(custom.hairStyle)}_V3`);
  if (!body || !hair) return null;
  const c = document.createElement('canvas');
  c.width = body.naturalWidth; c.height = body.naturalHeight;
  const x = c.getContext('2d'); if (!x) return null;
  x.drawImage(body, 0, 0);
  x.drawImage(hair, 0, 0);
  const beardKey = beardAssetKey(custom.beardStyle);
  const beard = beardKey ? v3Img(`PLAYER_BEARD_${beardKey}_V3`) : null;
  if (beard) x.drawImage(beard, 0, 0);
  if (custom.browSlit !== 'sem') {
    const brow = v3Img(`PLAYER_BROW_${custom.browSlit.toUpperCase().replace(/-/g, '_')}_V3`);
    if (brow) x.drawImage(brow, 0, 0);
  }
  if (custom.tattoo !== 'nenhuma') {
    const tattoo = v3Img(`PLAYER_TATTOO_${custom.tattooPlace.toUpperCase()}_V3`);
    if (tattoo) {
      const sizeScale = custom.tattooSize === 'pequena' ? 0.72 : custom.tattooSize === 'grande' ? 1.35 : 1;
      // Escala em torno da âncora aproximada de cada lugar, frame a frame.
      const anchor = custom.tattooPlace === 'pescoco' ? { x: 100, y: 92 } : custom.tattooPlace === 'perna' ? { x: 92, y: 262 } : { x: 172, y: 196 };
      for (let f = 0; f < 24; f++) {
        x.save();
        x.translate(f * V3_FRAME_W + anchor.x, anchor.y);
        x.scale(sizeScale, sizeScale);
        x.drawImage(tattoo, f * V3_FRAME_W, 0, V3_FRAME_W, V3_FRAME_H, -anchor.x, -anchor.y, V3_FRAME_W, V3_FRAME_H);
        x.restore();
      }
    }
  }
  // Recolor placeholders -> personalização (vizinho mais próximo p/ bordas AA).
  const effective = custom.hairStyle === 'platinado' ? { ...custom, hairColor: '#e8c97a' } : custom;
  const map = recolorMap(effective);
  if (custom.shirtPattern !== 'faixa') map.set('253,224,71', hexToRgb(custom.shirtColor));
  map.set('45,55,70', hexToRgb(custom.tattooColor));
  const entries = [...map.entries()].map(([k, rgb]) => ({ from: k.split(',').map(Number), rgb }));
  const img = x.getImageData(0, 0, c.width, c.height);
  const data = img.data;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    let best: [number, number, number] | null = null; let bestDist = 3600;
    for (const e of entries) {
      const dr = data[i] - e.from[0]; const dg = data[i + 1] - e.from[1]; const db = data[i + 2] - e.from[2];
      const dist = dr * dr + dg * dg + db * db;
      if (dist < bestDist) { bestDist = dist; best = e.rgb; }
    }
    if (best) { data[i] = best[0]; data[i + 1] = best[1]; data[i + 2] = best[2]; }
  }
  x.putImageData(img, 0, 0);
  // Padrão da camisa sobre a máscara (listras/metade), faixa já vem no atlas.
  if (custom.shirtPattern === 'listras' || custom.shirtPattern === 'metade') {
    const mask = v3Img('PLAYER_SHIRT_MASK_V3');
    if (mask) {
      const pat = document.createElement('canvas'); pat.width = c.width; pat.height = c.height;
      const px = pat.getContext('2d');
      if (px) {
        px.fillStyle = 'rgba(255,255,255,.92)';
        if (custom.shirtPattern === 'listras') { for (let i = 0; i < pat.width; i += 56) px.fillRect(i, 0, 24, pat.height); }
        else { for (let f = 0; f < 24; f++) px.fillRect(f * V3_FRAME_W + V3_FRAME_W / 2, 0, V3_FRAME_W / 2, pat.height); }
        px.globalCompositeOperation = 'destination-in'; px.drawImage(mask, 0, 0);
        x.drawImage(pat, 0, 0);
      }
    }
  }
  if (shade3d) {
    const shade = v3Img('PLAYER_SHADE3D_V3');
    if (shade) { x.globalCompositeOperation = 'overlay'; x.drawImage(shade, 0, 0); x.globalCompositeOperation = 'source-over'; }
  }
  if (compositeCache.size > 8) compositeCache.clear();
  compositeCache.set(key, c);
  return c;
}

const silhouetteCache = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
function silhouetteV3(composite: HTMLCanvasElement): HTMLCanvasElement | null {
  const hit = silhouetteCache.get(composite); if (hit) return hit;
  const c = document.createElement('canvas'); c.width = composite.width; c.height = composite.height;
  const x = c.getContext('2d'); if (!x) return null;
  x.drawImage(composite, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = '#10231b'; x.fillRect(0, 0, c.width, c.height);
  silhouetteCache.set(composite, c);
  return c;
}

