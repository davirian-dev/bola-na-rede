'use client';

import { useModalDismiss } from '@/hooks/useModalDismiss';

import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { useGameStore } from '@/store/gameStore';
import { Club, Division, Fixture, LiveMatchSnapshot, PlayerAttributes, Position, TacticalFormation } from '@/types/game';
import {
  concededAfterDefensiveFailChance,
  computeNpcRating,
  computeUserRating,
  EFFORT_ENERGY_COST,
  EFFORT_TRIGGER_MINUTES,
  fatigueInjuryMultiplier,
  momentMinutesForPosition,
  staminaAtMinute,
  emptyMatchCounters,
  goalConversionChance,
  injuryChancePerMoment,
  MatchEventCounters,
  pickMvp,
  pickLiveEventCategory,
  LiveEventCategory,
  pickWeightedScorer,
  POSTURE_EFFECTS,
  summarizeMatchStats,
  TacticPosture,
  teammateFinishChance,
  userAttackShare,
} from '@/engine/liveMatchRules';
import { ClubBadge } from '@/components/game/ClubBadge';
import { resolveVipStadium } from '@/engine/vipStadium';
import { dampFactor, FrameClock } from '@/lib/frameClock';
import { NSSPenaltyMinigame } from '@/components/game/NSSPenaltyMinigame';
import { NSSFreeKickMinigame } from '@/components/game/NSSFreeKickMinigame';
import { NSSLongShotMinigame } from '@/components/game/NSSLongShotMinigame';
import { NSSHeaderMinigame } from '@/components/game/NSSHeaderMinigame';
import { NSSInsideBoxMinigame } from '@/components/game/NSSInsideBoxMinigame';
import { NSSDefenseMinigame } from '@/components/game/NSSDefenseMinigame';
import { NSSPassMinigame } from '@/components/game/NSSPassMinigame';
import { MomentPlayMinigame, type MomentPlayResult } from '@/components/game/MomentPlayMinigame';
import { DribbleMinigame } from '@/components/match/DribbleMinigame';
import { GoalkeeperMinigame } from '@/components/match/GoalkeeperMinigame';
import { DefenseMinigame } from '@/components/match/DefenseMinigame';
import PhaserPitchMinigame from '@/components/match/PhaserPitchMinigameLazy';
import { TacticalBoardMinigame } from '@/components/manager/TacticalBoardMinigame';
import { ManagerSpeechMinigame } from '@/components/manager/ManagerSpeechMinigame';
import { ChibiCharacter, drawChibiSprite, useChibiPack } from '@/components/game/ChibiCharacter';
import { chibiActionForMoment, chibiFacingForMoment, chibiFrame } from '@/engine/chibiV4';
import {
  advanceStride,
  ballDampForWeather,
  BALL_VISUAL,
  computeTacticalTargets,
  createGoalCutscene,
  createKickoffLock,
  crowdDots,
  goalCutsceneState,
  kickoffLockState,
  limbSwing,
  MATCH_VISUAL_CONFIG,
  nextControlledIndex,
  pickControlledIndex,
  pushBallTrail,
  shortPlayerName,
  skipGoalCutscene,
  squadVariants,
  stepTowards,
  type CharacterVariant,
  type CrowdDot,
  type GoalCutscene,
  type KickoffLock,
  type Vec,
  type VisualGender,
} from '@/engine/matchVisuals';
import { 
  Play, 
  Pause, 
  FastForward, 
  Trophy, 
  Flame, 
  Target, 
  Zap, 
  CheckCircle2, 
  X, 
  AlertCircle,
  Users,
  Shield,
  Activity,
  Sparkles,
  ArrowRight
} from 'lucide-react';

interface LiveMatchModalProps {
  isOpen: boolean;
  onClose: () => void;
  fixture: Fixture;
  homeClub: Club;
  awayClub: Club;
  onFinishMatch: (result: {
    fixtureId: string;
    homeScore: number;
    awayScore: number;
    scorers: { playerId: string; minute: number; assistPlayerId?: string; playerName?: string; assistPlayerName?: string }[];
    ratings: Record<string, number>;
    mvpPlayerId: string;
  }) => void;
}

interface MatchComment {
  minute: number;
  text: string;
  type: 'goal' | 'chance' | 'card' | 'normal';
}

const DEFAULT_SUB_ATTRIBUTES: PlayerAttributes = {
  pace: 65,
  dribbling: 65,
  tackling: 60,
  defending: 60,
  attacking: 60,
  finishing: 60,
  passing: 65,
  positioning: 65,
  heading: 60,
  crossing: 60,
  shooting: 60,
  jumping: 60,
  playmaker: 60,
  elasticity: 55,
  physical: 65,
  vision: 65,
  composure: 65,
};

interface VisualPlayerState {
  pos: Vec;
  phase: number;
  speed: number;
  variant: CharacterVariant;
}

/**
 * Mini-jogador procedural (zero download — vale pro Básico): corpo na cor do
 * kit, cabeça com tom de pele/cabelo variados (incl. jogadoras de cabelo
 * longo/coque/trança) e pernas/braços balançando pela velocidade real de
 * deslocamento. Substitui os pontinhos parados de 4,5px.
 */
function drawMiniPlayer(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  variant: CharacterVariant,
  swing: ReturnType<typeof limbSwing>,
  scale = 1,
) {
  const bob = swing.bob * scale;
  const feetY = y + 9 * scale;
  const hipY = y + 2.5 * scale - bob;
  const shoulderY = y - 4 * scale - bob;
  const headY = y - 8 * scale - bob;
  const headR = 3.6 * scale;

  // Sombra no gramado
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(x, feetY + 1.2 * scale, 6 * scale, 2 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineCap = 'round';
  // Pernas (meião na cor secundária + chuteira escura)
  for (const side of [-1, 1]) {
    const footX = x + side * 2.4 * scale + swing.legSwing * side * scale;
    const footY = feetY - Math.max(0, swing.legSwing * side) * 0.55 * scale;
    ctx.strokeStyle = variant.skinTone;
    ctx.lineWidth = 2.1 * scale;
    ctx.beginPath();
    ctx.moveTo(x + side * 2 * scale, hipY);
    ctx.lineTo(footX, footY - 2.6 * scale);
    ctx.stroke();
    ctx.strokeStyle = variant.kitSecondary;
    ctx.beginPath();
    ctx.moveTo(footX, footY - 2.6 * scale);
    ctx.lineTo(footX, footY);
    ctx.stroke();
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.ellipse(footX + 0.8 * scale, footY + 0.4 * scale, 1.9 * scale, 1 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cabelo longo/trança/dreads atrás do corpo
  if (variant.hairStyle === 'longo' || variant.hairStyle === 'dreads') {
    ctx.fillStyle = variant.hairColor;
    ctx.beginPath();
    ctx.ellipse(x, headY + 3.4 * scale, headR + 1.1 * scale, 6.4 * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  if (variant.hairStyle === 'tranca') {
    ctx.strokeStyle = variant.hairColor;
    ctx.lineWidth = 1.8 * scale;
    ctx.beginPath();
    ctx.moveTo(x + headR * 0.7, headY);
    ctx.quadraticCurveTo(x + headR + 2 * scale, headY + 5 * scale, x + headR + 0.6 * scale, shoulderY + 4 * scale);
    ctx.stroke();
  }

  // Shorts + camisa do kit com faixa secundária
  ctx.fillStyle = variant.shorts;
  ctx.fillRect(x - 4.2 * scale, hipY - 1.4 * scale, 8.4 * scale, 3.6 * scale);
  ctx.fillStyle = variant.kitPrimary;
  ctx.beginPath();
  ctx.roundRect(x - 4.8 * scale, shoulderY - 1 * scale, 9.6 * scale, 7.6 * scale, 2.4 * scale);
  ctx.fill();
  ctx.fillStyle = variant.kitSecondary;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(x - 1.1 * scale, shoulderY - 1 * scale, 2.2 * scale, 7.6 * scale);
  ctx.globalAlpha = 1;

  // Braços balançando ao contrário das pernas
  for (const side of [-1, 1]) {
    const handX = x + side * 6.4 * scale + swing.armSwing * side * scale;
    const handY = hipY + 0.6 * scale - Math.max(0, -swing.armSwing * side) * 0.4 * scale;
    ctx.strokeStyle = variant.kitPrimary;
    ctx.lineWidth = 2.4 * scale;
    ctx.beginPath();
    ctx.moveTo(x + side * 4.4 * scale, shoulderY + 0.6 * scale);
    ctx.lineTo(x + side * 5.6 * scale, (shoulderY + handY) / 2);
    ctx.stroke();
    ctx.strokeStyle = variant.skinTone;
    ctx.lineWidth = 1.9 * scale;
    ctx.beginPath();
    ctx.moveTo(x + side * 5.6 * scale, (shoulderY + handY) / 2);
    ctx.lineTo(handX, handY);
    ctx.stroke();
  }

  // Cabeça + cabelo por estilo
  ctx.fillStyle = variant.skinTone;
  ctx.beginPath();
  ctx.arc(x, headY, headR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = variant.hairColor;
  if (variant.hairStyle === 'afro') {
    ctx.beginPath();
    ctx.arc(x, headY - 1.6 * scale, headR + 1.5 * scale, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x - headR, headY - 0.6 * scale, 1.9 * scale, 0, Math.PI * 2);
    ctx.arc(x + headR, headY - 0.6 * scale, 1.9 * scale, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant.hairStyle === 'coque') {
    ctx.beginPath();
    ctx.arc(x, headY - headR - 1.2 * scale, 1.9 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, headY - 0.8 * scale, headR, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();
  } else if (variant.hairStyle === 'buzz') {
    ctx.beginPath();
    ctx.arc(x, headY - 0.5 * scale, headR, Math.PI * 1.08, Math.PI * 1.92);
    ctx.lineTo(x + headR * 0.8, headY - 0.5 * scale);
    ctx.closePath();
    ctx.fill();
  } else if (variant.hairStyle !== 'careca') {
    // curto / longo / tranca / dreads / franja: tampa de cabelo
    ctx.beginPath();
    ctx.arc(x, headY - 0.9 * scale, headR + 0.3 * scale, Math.PI * 0.98, Math.PI * 2.02);
    ctx.fill();
    if (variant.hairStyle === 'franja') {
      ctx.fillRect(x - headR, headY - 1.7 * scale, headR * 2, 1.5 * scale);
    }
  }
}

export function LiveMatchModal({
  isOpen,
  onClose,
  fixture,
  homeClub,
  awayClub,
  onFinishMatch,
}: LiveMatchModalProps) {
  // P0 21/12: voltar do Android no FIM fechava sem contabilizar a partida
  // (softlock/perda de progresso). No apito final, voltar = concluir.
  // Durante a partida, fechar retoma do snapshot anti-reroll.
  const dismissRef = useRef<() => void>(() => onClose());
  useModalDismiss(isOpen, () => dismissRef.current());
  const mode = useGameStore((s) => s.mode);
  const playerProfile = useGameStore((s) => s.playerProfile);
  const managerProfile = useGameStore((s) => s.managerProfile);
  const drinkEnergyCan = useGameStore((s) => s.drinkEnergyCan);
  const matchPlayPreference = useGameStore((s) => s.matchPlayPreference ?? 'full');
  const setMatchPlayPreference = useGameStore((s) => s.setMatchPlayPreference);

  // Anti-reroll: se há snapshot desta partida (fechou/recarregou no meio),
  // retoma exatamente de onde parou em vez de sortear um jogo novo.
  const [snapshot] = useState<LiveMatchSnapshot | undefined>(() => {
    const state = useGameStore.getState();
    const snap = state.liveMatchSnapshot;
    return snap && snap.fixtureId === fixture.id && snap.week === state.currentWeek && snap.seasonYear === state.seasonYear
      ? snap
      : undefined;
  });

  // Estados do Placar e Cronômetro
  const [minute, setMinute] = useState(snapshot?.minute ?? 0);
  const [isPlaying, setIsPlaying] = useState(!snapshot?.isFinished);
  const [simSpeed, setSimSpeed] = useState<number>(() => matchPlayPreference === 'moments' ? 160 : matchPlayPreference === 'simulate' ? 35 : 350); // ms por minuto
  const [homeScore, setHomeScore] = useState(snapshot?.homeScore ?? 0);
  const [awayScore, setAwayScore] = useState(snapshot?.awayScore ?? 0);
  const [scorers, setScorers] = useState<{ playerId: string; name: string; minute: number; assistPlayerId?: string; assistPlayerName?: string }[]>(snapshot?.scorers ?? []);
  const [comments, setComments] = useState<MatchComment[]>(
    snapshot?.comments?.length
      ? snapshot.comments
      : [{ minute: 0, text: 'Bola rolando! Início de partida com grande público no estádio!', type: 'normal' }]
  );
  const [isFinished, setIsFinished] = useState(snapshot?.isFinished ?? false);

  // Estados dos Momentos Decisivos (New Star Soccer & RPG)
  const [activeMoment, setActiveMoment] = useState<
    | 'none'
    | 'penalty_minigame'
    | 'free_kick_minigame'
    | 'long_shot_minigame'
    | 'header_minigame'
    | 'inside_box_minigame'
    | 'defense_minigame'
    | 'pass_minigame'
    | 'dribble_minigame'
    | 'goalkeeper_shot'
    | 'goalkeeper_rush'
    | 'goalkeeper_cross'
    | 'defense_tackle'
    | 'defense_interception'
    | 'defense_aerial'
    | 'phaser_arena'
    | 'moment_play'
    | 'continuity_play'
    | 'swipe_play'
    | 'rpg_decision'
  >('none');
  const [momentResolved, setMomentResolved] = useState(false);

  // Estados Táticos (Modo Treinador e Jogador) — postura entra no motor
  const [tacticPosture, setTacticPosture] = useState<TacticPosture>(snapshot?.tacticPosture ?? 'balanced');
  const [hasSubstituted, setHasSubstituted] = useState(false);

  // Estados de Substituição (Até 5 substituições na partida)
  const [subsLeft, setSubsLeft] = useState(snapshot?.subsLeft ?? 5);
  const [isSubModalOpen, setIsSubModalOpen] = useState(false);
  const [subOutPlayerId, setSubOutPlayerId] = useState<string | null>(null);
  const [subInPlayerId, setSubInPlayerId] = useState<string | null>(null);

  // Radar 2D de Campo em Canvas2D
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chibiPack = useChibiPack('goal');
  const ballPosRef = useRef({ x: 160, y: 75, targetX: 160, targetY: 75 });
  // Visuais da partida (lote movimento): estado dos 22 mini-jogadores,
  // rastro da bola, trava de saída e espelho p/ o loop de desenho.
  const visualPlayersRef = useRef<{ key: string; home: VisualPlayerState[]; away: VisualPlayerState[] } | null>(null);
  const ballTrailRef = useRef<Vec[]>([]);
  const kickoffLockRef = useRef<KickoffLock | null>(null);
  const kickoffArmedRef = useRef(false);
  const nearestRingRef = useRef(-1);
  const goalCutsceneRef = useRef<GoalCutscene | null>(null);
  const crowdRef = useRef<{ key: string; dots: CrowdDot[] } | null>(null);
  const visualInfoRef = useRef({ minute: 0, effort: 2 as 1 | 2 | 3, userName: 'Você', userGender: undefined as VisualGender | undefined, userPosition: undefined as Position | undefined, userEnergy: undefined as number | undefined });
  const [viewTab, setViewTab] = useState<'radar' | 'lineups'>('radar');

  // Estatísticas de Impedimento e VAR
  const [homeOffsides, setHomeOffsides] = useState(snapshot?.homeOffsides ?? 0);
  const [awayOffsides, setAwayOffsides] = useState(snapshot?.awayOffsides ?? 0);
  const [varReviewBanner, setVarReviewBanner] = useState<string | null>(null);

  // Nível de Esforço do Atleta (1: Cadenciado, 2: Equilibrado, 3: Sangue no Olho)
  const [effortLevel, setEffortLevel] = useState<1 | 2 | 3>(snapshot?.effortLevel ?? 2);
  const [userInjuredInMatch, setUserInjuredInMatch] = useState(snapshot?.userInjured ?? false);
  const [userSentOff, setUserSentOff] = useState(snapshot?.userSentOff ?? false);
  const [userSubbedOff, setUserSubbedOff] = useState(false);
  const [confirmAbandon, setConfirmAbandon] = useState(false);
  const [simRest, setSimRest] = useState(matchPlayPreference === 'simulate');
  const simRestRef = useRef(matchPlayPreference === 'simulate');

  // Contadores de eventos (estatísticas derivadas, coerentes com o placar)
  const [counters, setCounters] = useState<MatchEventCounters>(snapshot?.counters ?? emptyMatchCounters());
  // Bônus/penalidades de nota vindos dos minigames
  const [ratingBonusTotal, setRatingBonusTotal] = useState(snapshot?.userRatingBonus ?? 0);
  const [ratingPenaltyTotal, setRatingPenaltyTotal] = useState(snapshot?.userRatingPenalty ?? 0);
  const addRatingBonus = (value: number) => setRatingBonusTotal((v) => v + value);
  const addRatingPenalty = (value: number) => setRatingPenaltyTotal((v) => v + value);
  const cardsRef = useRef<Record<string, number>>({});
  const recentLiveEventsRef = useRef<LiveEventCategory[]>([]);
  const finishedAppliedRef = useRef(false);
  const [uniformKit, setUniformKit] = useState<'home' | 'away'>('home');

  // Minijogos de Intervalo do Treinador
  const [isHalfTimeSpeechOpen, setIsHalfTimeSpeechOpen] = useState(false);
  const [isHalfTimeBoardOpen, setIsHalfTimeBoardOpen] = useState(false);
  const [halfTimeActionDone, setHalfTimeActionDone] = useState(false);

  // Estatísticas do pós-jogo são derivadas dos eventos (summarizeMatchStats),
  // nunca sorteadas no apito inicial.

  const isUserHome = mode === 'player' 
    ? playerProfile?.clubId === homeClub.id 
    : managerProfile?.clubId === homeClub.id;

  const isUserAway = mode === 'player'
    ? playerProfile?.clubId === awayClub.id
    : managerProfile?.clubId === awayClub.id;

  const userActorName = mode === 'player' 
    ? (playerProfile?.nickname || playerProfile?.name || 'Craque') 
    : (managerProfile?.name || 'Professor');

  const userClub = isUserHome ? homeClub : awayClub;
  const oppClub = isUserHome ? awayClub : homeClub;

  // Escalações Titulares 11x11 e Banco de Reservas
  const isYouthMatch = fixture.competition === 'sub_20';
  const oppRosterForBalance = (isYouthMatch ? oppClub.youthRoster : oppClub.roster) || [];
  const oppTop11 = oppRosterForBalance.slice(0, 11);
  const oppOverallAvg = oppTop11.length > 0
    ? Math.round(oppTop11.reduce((acc, p) => acc + p.overall, 0) / oppTop11.length)
    : Math.round(52 + (oppClub.reputation || 70) * 0.4);
  const matchDivision = (fixture.division || oppClub.division || userClub.division) as Division;
  const rawHomeRoster = (isYouthMatch ? homeClub.youthRoster : homeClub.roster) || [];
  const rawAwayRoster = (isYouthMatch ? awayClub.youthRoster : awayClub.roster) || [];

  const initialHomeStarters = rawHomeRoster.slice(0, 11).map((p, idx) => {
    const isMe = mode === 'player' && playerProfile && isUserHome && p.id === playerProfile.id;
    if (isMe && playerProfile) {
      return {
        id: playerProfile.id,
        name: playerProfile.name,
        position: playerProfile.position,
        overall: playerProfile.overall,
        number: playerProfile.jerseyNumber || 10,
        isUser: true,
        isCaptain: Boolean(playerProfile.isCaptain || (homeClub.captainPlayerId === playerProfile.id)),
        isPenalty: Boolean(playerProfile.isPenaltyTaker || (homeClub.penaltyTakerPlayerId === playerProfile.id)),
        isFreeKick: Boolean(playerProfile.isFreeKickTaker || (homeClub.freeKickTakerPlayerId === playerProfile.id)),
      };
    }
    return {
      id: p.id,
      name: p.name,
      position: p.position,
      overall: p.overall,
      number: idx + 1,
      isUser: false,
      isCaptain: Boolean((homeClub.captainPlayerId || rawHomeRoster[0]?.id) === p.id),
      isPenalty: Boolean((homeClub.penaltyTakerPlayerId || rawHomeRoster[10]?.id) === p.id),
      isFreeKick: Boolean((homeClub.freeKickTakerPlayerId || rawHomeRoster[9]?.id) === p.id),
    };
  });

  const initialAwayStarters = rawAwayRoster.slice(0, 11).map((p, idx) => {
    const isMe = mode === 'player' && playerProfile && isUserAway && p.id === playerProfile.id;
    if (isMe && playerProfile) {
      return {
        id: playerProfile.id,
        name: playerProfile.name,
        position: playerProfile.position,
        overall: playerProfile.overall,
        number: playerProfile.jerseyNumber || 10,
        isUser: true,
        isCaptain: Boolean(playerProfile.isCaptain || (awayClub.captainPlayerId === playerProfile.id)),
        isPenalty: Boolean(playerProfile.isPenaltyTaker || (awayClub.penaltyTakerPlayerId === playerProfile.id)),
        isFreeKick: Boolean(playerProfile.isFreeKickTaker || (awayClub.freeKickTakerPlayerId === playerProfile.id)),
      };
    }
    return {
      id: p.id,
      name: p.name,
      position: p.position,
      overall: p.overall,
      number: idx + 1,
      isUser: false,
      isCaptain: Boolean((awayClub.captainPlayerId || rawAwayRoster[0]?.id) === p.id),
      isPenalty: Boolean((awayClub.penaltyTakerPlayerId || rawAwayRoster[10]?.id) === p.id),
      isFreeKick: Boolean((awayClub.freeKickTakerPlayerId || rawAwayRoster[9]?.id) === p.id),
    };
  });

  const [homeLineup, setHomeLineup] = useState(snapshot?.homeLineup ?? initialHomeStarters);
  const [awayLineup, setAwayLineup] = useState(snapshot?.awayLineup ?? initialAwayStarters);
  const [homeBench, setHomeBench] = useState(
    snapshot ? rawHomeRoster.filter((p) => snapshot.homeBenchIds.includes(p.id)) : rawHomeRoster.slice(11, 22)
  );
  const [awayBench, setAwayBench] = useState(
    snapshot ? rawAwayRoster.filter((p) => snapshot.awayBenchIds.includes(p.id)) : rawAwayRoster.slice(11, 22)
  );

  // Refs espelho p/ o loop da partida enxergar postura/esforço/escalação atuais
  const postureRef = useRef(tacticPosture);
  const effortRef = useRef(effortLevel);
  const homeLineupRef = useRef(homeLineup);
  const awayLineupRef = useRef(awayLineup);
  const userOutRef = useRef(false);
  useEffect(() => { postureRef.current = tacticPosture; }, [tacticPosture]);
  useEffect(() => { effortRef.current = effortLevel; }, [effortLevel]);
  useEffect(() => { homeLineupRef.current = homeLineup; }, [homeLineup]);
  useEffect(() => {
    visualInfoRef.current = {
      minute,
      effort: effortLevel,
      userName: userActorName,
      userGender: playerProfile?.gender === 'feminino' ? 'F' : playerProfile?.gender === 'masculino' ? 'M' : undefined,
      userPosition: playerProfile?.position,
      userEnergy: playerProfile?.energy,
    };
  });
  const startKickoffLock = () => {
    ballPosRef.current = { x: 160, y: 75, targetX: 160, targetY: 75 };
    ballTrailRef.current = [];
    kickoffLockRef.current = createKickoffLock(performance.now());
  };
  useEffect(() => {
    if (!isOpen) {
      // Reabre na próxima partida: trava de saída vale de novo.
      kickoffArmedRef.current = false;
      return;
    }
    if (kickoffArmedRef.current) return;
    kickoffArmedRef.current = true;
    if (!snapshot || snapshot.minute === 0) startKickoffLock();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);
  const prevGoalTotalRef = useRef(homeScore + awayScore);
  const prevScoreRef = useRef({ home: homeScore, away: awayScore });
  useEffect(() => {
    const total = homeScore + awayScore;
    if (total > prevGoalTotalRef.current && isOpen && !isFinished) {
      startKickoffLock();
      // Cutscene curta de gol: banner por ~1,6s sem pausar a simulação;
      // toque no campo pula (onClick do canvas).
      const homeScored = homeScore > prevScoreRef.current.home;
      const lastScorer = scorers[scorers.length - 1];
      goalCutsceneRef.current = createGoalCutscene(
        performance.now(),
        homeScored ? homeClub.name : awayClub.name,
        lastScorer?.name,
      );
    }
    prevGoalTotalRef.current = total;
    prevScoreRef.current = { home: homeScore, away: awayScore };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homeScore, awayScore]);
  useEffect(() => { awayLineupRef.current = awayLineup; }, [awayLineup]);
  useEffect(() => {
    userOutRef.current = userInjuredInMatch || userSentOff || userSubbedOff;
  }, [userInjuredInMatch, userSentOff, userSubbedOff]);


  // --- Snapshot anti-reroll -------------------------------------------------
  const buildSnapshot = (): LiveMatchSnapshot => {
    const state = useGameStore.getState();
    return {
      fixtureId: fixture.id,
      week: state.currentWeek,
      seasonYear: state.seasonYear,
      minute,
      homeScore,
      awayScore,
      scorers,
      comments: comments.slice(0, 30),
      effortLevel,
      tacticPosture,
      homeLineup,
      awayLineup,
      homeBenchIds: homeBench.map((p) => p.id),
      awayBenchIds: awayBench.map((p) => p.id),
      subsLeft,
      homeOffsides,
      awayOffsides,
      userRatingBonus: ratingBonusTotal,
      userRatingPenalty: ratingPenaltyTotal,
      userInjured: userInjuredInMatch,
      userSentOff,
      counters: { ...counters },
      isFinished,
    };
  };
  const buildSnapshotRef = useRef(buildSnapshot);
  useEffect(() => {
    buildSnapshotRef.current = buildSnapshot;
  });

  // Grava em eventos relevantes (placar, fim, lesão/expulsão) e ao sair da
  // página — não a cada minuto, para não comprimir o save inteiro no loop.
  useEffect(() => {
    if (!isOpen || finishedAppliedRef.current) return;
    if (minute === 0 && homeScore === 0 && awayScore === 0 && !isFinished) return;
    useGameStore.setState({ liveMatchSnapshot: buildSnapshotRef.current() });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, homeScore, awayScore, isFinished, userInjuredInMatch, userSentOff]);

  useEffect(() => {
    if (!isOpen) return;
    const persistOnLeave = () => {
      if (!finishedAppliedRef.current) {
        useGameStore.setState({ liveMatchSnapshot: buildSnapshotRef.current() });
      }
    };
    window.addEventListener('beforeunload', persistOnLeave);
    document.addEventListener('visibilitychange', persistOnLeave);
    return () => {
      window.removeEventListener('beforeunload', persistOnLeave);
      document.removeEventListener('visibilitychange', persistOnLeave);
    };
  }, [isOpen]);

  // --- Contadores de eventos ------------------------------------------------
  const updateCounters = (mutate: (c: MatchEventCounters) => void) =>
    setCounters((prev) => {
      const next = { ...prev };
      mutate(next);
      return next;
    });
  const registerShot = (isHome: boolean, onTarget: boolean) =>
    updateCounters((c) => {
      if (isHome) {
        c.shotsHome += 1;
        if (onTarget) c.shotsOnTargetHome += 1;
      } else {
        c.shotsAway += 1;
        if (onTarget) c.shotsOnTargetAway += 1;
      }
    });
  const registerFoul = (isHome: boolean) =>
    updateCounters((c) => {
      if (isHome) c.foulsHome += 1;
      else c.foulsAway += 1;
    });
  const registerCorner = (isHome: boolean) =>
    updateCounters((c) => {
      if (isHome) c.cornersHome += 1;
      else c.cornersAway += 1;
    });

  /** Gol do time indicado com autor ponderado (sem GK, sem usuário de graça). */
  const registerAutomaticGoal = (isHomeGoal: boolean, atMinute: number, commentPrefix?: string) => {
    const lineup = isHomeGoal ? homeLineupRef.current : awayLineupRef.current;
    const scorer = pickWeightedScorer(lineup) || lineup.find((p) => !p.isUser);
    if (!scorer) return;
    if (isHomeGoal) setHomeScore((v) => v + 1);
    else setAwayScore((v) => v + 1);
    registerShot(isHomeGoal, true);
    setScorers((prev) => [...prev, { playerId: scorer.id, name: scorer.name, minute: atMinute }]);
    const clubName = isHomeGoal ? homeClub.name : awayClub.name;
    setComments((c) => [
      {
        minute: atMinute,
        text: commentPrefix
          ? `${commentPrefix} ${scorer.name} (${clubName}) completa para o gol!`
          : `⚽ GOOOOOOL DO ${clubName.toUpperCase()}! ${scorer.name} finaliza no cantinho e corre para o abraço!`,
        type: 'goal' as const,
      },
      ...c,
    ]);
  };

  // Geração de Eventos e Gols durante a Simulação (postura e vermelho
  // entram no motor: quem ataca mais e converte mais depende deles)
  const generateRandomMatchEvent = (currentMin: number) => {
    const posture = postureRef.current;
    const userPlayers = (isUserHome ? homeLineupRef.current : awayLineupRef.current).length;
    const oppPlayers = (isUserHome ? awayLineupRef.current : homeLineupRef.current).length;
    const userAttacks = Math.random() < userAttackShare({ posture, isUserHome, userPlayers, oppPlayers });
    const isHomeAttacking = userAttacks ? isUserHome : !isUserHome;
    const attackingClub = isHomeAttacking ? homeClub : awayClub;
    const defendingClub = isHomeAttacking ? awayClub : homeClub;
    const attackingPlayers = isHomeAttacking ? homeLineupRef.current.length : awayLineupRef.current.length;

    if (!kickoffLockState(kickoffLockRef.current, performance.now()).locked) {
      ballPosRef.current.targetX = isHomeAttacking ? 220 + Math.random() * 60 : 30 + Math.random() * 60;
      ballPosRef.current.targetY = 30 + Math.random() * 90;
    }

    // Pênalti a favor (Onda B: alcançável na partida). Cobrador oficial
    // usuário cobra no minigame; senão o cobrador do time decide (76%).
    const userIsPenaltyTaker = Boolean(
      playerProfile && (playerProfile.isPenaltyTaker || userClub.penaltyTakerPlayerId === playerProfile.id),
    );
    // Pênalti é raro e só com o time do usuário atacando (antes: 7% por
    // evento, ~40% das partidas, mesmo defendendo).
    if (mode === 'player' && playerProfile && playerProfile.position !== 'GOL'
        && userAttacks && !userOutRef.current && Math.random() < 0.025) {
      registerFoul(!isUserHome);
      if (userIsPenaltyTaker) {
        setIsPlaying(false);
        setActiveMoment('penalty_minigame');
        setComments((c) => [
          { minute: currentMin, text: `🎯 PÊNALTI! Falta dentro da área e a bola está na marca da cal para ${userActorName}, cobrador oficial!`, type: 'chance' },
          ...c,
        ]);
      } else {
        const lineup = isUserHome ? homeLineupRef.current : awayLineupRef.current;
        const taker = lineup.find((pl) => pl.isPenalty) || lineup.find((pl) => !pl.isUser && pl.position === 'ATA');
        if (taker && Math.random() < 0.76) {
          if (isUserHome) setHomeScore((v) => v + 1);
          else setAwayScore((v) => v + 1);
          registerShot(isUserHome, true);
          setScorers((prev) => [...prev, { playerId: taker.id, name: taker.name, minute: currentMin }]);
          setComments((c) => [
            { minute: currentMin, text: `🎯⚽ PÊNALTI CONVERTIDO! ${taker.name} bate firme e guarda para o ${userClub.name}!`, type: 'goal' },
            ...c,
          ]);
        } else {
          registerShot(isUserHome, true);
          setComments((c) => [
            { minute: currentMin, text: `🎯🧤 PÊNALTI PERDIDO! ${taker?.name || 'O cobrador'} para no goleiro e a torcida lamenta!`, type: 'chance' },
            ...c,
          ]);
        }
      }
      return;
    }

    const category = pickLiveEventCategory(recentLiveEventsRef.current);
    recentLiveEventsRef.current = [...recentLiveEventsRef.current, category].slice(-4);
    if (category === 'buildup' || category === 'corner' || category === 'shot_wide') {
      if (category === 'corner') registerCorner(isHomeAttacking);
      if (category === 'shot_wide') registerShot(isHomeAttacking, false);
      const texts = {
        buildup: `Troca de passes do ${attackingClub.name} no meio-campo, procurando espaço na defesa do ${defendingClub.name}.`,
        corner: `Escanteio para o ${attackingClub.name}! A bola vai para a área e a zaga do ${defendingClub.name} afasta de cabeça.`,
        shot_wide: `Finalização do ${attackingClub.name} de fora da área... a bola passa tirando tinta da trave!`,
      } as const;
      setComments((c) => [{ minute: currentMin, text: texts[category], type: 'chance' as const }, ...c]);
      return;
    }
    if (category === 'chance') {
      // Lance perigoso: conversão depende da postura (retranca sofre -35%)
      const conversion = goalConversionChance({ posture, attackingIsUser: userAttacks, attackingPlayers });
      if (Math.random() < conversion) {
        registerAutomaticGoal(isHomeAttacking, currentMin);
      } else {
        registerShot(isHomeAttacking, true);
        registerCorner(isHomeAttacking);
        setComments((c) => [
          { minute: currentMin, text: `Perigo! Grande finalização do ${attackingClub.name}, mas o goleiro faz defesa espetacular espalmando para escanteio!`, type: 'chance' },
          ...c
        ]);
      }
    } else if (category === 'offside') {
      const isDisallowedGoal = Math.random() < 0.28;
      const attackers = (isHomeAttacking ? homeLineupRef.current : awayLineupRef.current).filter(p => ['ATA', 'PD', 'PE', 'MEI'].includes(p.position));
      const offsidePlayer = attackers[Math.floor(Math.random() * attackers.length)] || { name: 'Atacante' };

      if (isHomeAttacking) setHomeOffsides(v => v + 1);
      else setAwayOffsides(v => v + 1);

      if (isDisallowedGoal) {
        setVarReviewBanner(`🖥️ REVISÃO DO VAR: Gol do ${attackingClub.name} anulado por impedimento!`);
        setTimeout(() => setVarReviewBanner(null), 3500);
        setComments((c) => [
          { minute: currentMin, text: `🚩⚽ GOL ANULADO PELO VAR! ${offsidePlayer.name} (${attackingClub.name}) balançou a rede, mas o VAR traçou as linhas e confirmou impedimento milimétrico! Segue o jogo!`, type: 'card' },
          ...c
        ]);
      } else {
        setComments((c) => [
          { minute: currentMin, text: `🚩 IMPEDIMENTO! O assistente ergueu a bandeira! ${offsidePlayer.name} (${attackingClub.name}) estava adiantado na linha defensiva do ${defendingClub.name}!`, type: 'chance' },
          ...c
        ]);
      }
    } else if (category === 'foul') {
      // Falta dura: vermelho tira o jogador de campo de verdade
      registerFoul(isHomeAttacking);
      const lineup = isHomeAttacking ? homeLineupRef.current : awayLineupRef.current;
      const defenders = lineup.filter(p => ['ZAG', 'LD', 'LE', 'VOL'].includes(p.position));
      const foulPlayer = defenders[Math.floor(Math.random() * defenders.length)] || lineup[1];
      if (!foulPlayer) return;
      const yellows = (cardsRef.current[foulPlayer.id] || 0) + 1;
      cardsRef.current[foulPlayer.id] = yellows;
      const isRed = Math.random() < 0.08 || yellows >= 2;

      if (isRed) {
        const removeFromLineup = (list: typeof homeLineup) => list.filter((p) => p.id !== foulPlayer.id);
        if (isHomeAttacking) setHomeLineup(removeFromLineup);
        else setAwayLineup(removeFromLineup);
        if (foulPlayer.isUser) {
          setUserSentOff(true);
          addRatingPenalty(0.6);
        }
        setComments((c) => [
          { minute: currentMin, text: `🟥 EXPULSÃO! Cartão vermelho para ${foulPlayer.name} (${attackingClub.name})! O time jogará com ${lineup.length - 1} em campo!`, type: 'card' },
          ...c
        ]);
      } else {
        setComments((c) => [
          { minute: currentMin, text: `🟨 CARTÃO AMARELO! Falta tática de ${foulPlayer.name} (${attackingClub.name}) para interromper o contra-ataque perigoso!`, type: 'card' },
          ...c
        ]);
      }
    }
  };

  // Loop do Cronômetro da Partida
  useEffect(() => {
    if (!isOpen || !isPlaying || isFinished || activeMoment !== 'none') return;

    const timer = setInterval(() => {
      setMinute((prev) => {
        const nextMin = Math.min(90, prev + 1);

        // Posse ponderada no tempo conforme a postura vigente neste minuto
        const userPossession = POSTURE_EFFECTS[postureRef.current].possession;
        setCounters((prev) => ({
          ...prev,
          possessionHomeSum: prev.possessionHomeSum + (isUserHome ? userPossession : 100 - userPossession),
          possessionMinutes: prev.possessionMinutes + 1,
        }));

        // Momento decisivo conforme esforço (sem usuário lesionado/expulso/substituído)
        const triggerMinutes = momentMinutesForPosition(effortRef.current, playerProfile?.position);
        if (!simRestRef.current && mode === 'player' && !userOutRef.current && triggerMinutes.includes(nextMin)) {
          setIsPlaying(false);

          // Lesão: probabilidade por PARTIDA (2% esforço 2, 8% esforço 3),
          // rateada por momento. Só grava no perfil ao concluir/abandonar.
          if (Math.random() < injuryChancePerMoment(effortRef.current) * fatigueInjuryMultiplier(staminaAtMinute({ minute: nextMin, effort: effortRef.current, position: playerProfile?.position, startEnergy: playerProfile?.energy }))) {
            setUserInjuredInMatch(true);
            setComments((c) => [
              { minute: nextMin, text: `🏥 LESÃO MUSCULAR! A intensidade causou uma fisgada forte na coxa de ${userActorName}! O atleta sai de maca!`, type: 'card' },
              ...c,
            ]);
            setIsPlaying(true);
            return nextMin;
          }

          setActiveMoment('rpg_decision');
          setComments((c) => [
            { minute: nextMin, text: `🚨 OPORTUNIDADE DECISIVA! A bola chega limpa para ${userActorName}! Qual será a sua decisão?`, type: 'chance' },
            ...c,
          ]);
          return nextMin;
        }

        if (Math.random() < 0.08) {
          generateRandomMatchEvent(nextMin);
        } else if (nextMin % 10 === 0 && nextMin !== 45 && nextMin < 90) {
          setComments((c) => [
            { minute: nextMin, text: `⏱️ ${nextMin}' — jogo segue disputado no meio-campo, ${homeClub.name} ${prevScoreRef.current.home} x ${prevScoreRef.current.away} ${awayClub.name}.`, type: 'normal' as const },
            ...c,
          ]);
        }

        if (nextMin === 45 && prev === 44) {
          const captainNote = playerProfile?.isCaptain
            ? ` ©️ O Capitão ${userActorName} reúne os companheiros, inflama o vestiário e cobra reação!`
            : '';
          setComments((c) => [
            { minute: 45, text: `⏸️ Fim do primeiro tempo! Equipes descem para os vestiários.${captainNote}`, type: 'normal' },
            ...c
          ]);
          if (mode === 'manager' && !simRestRef.current) {
            setIsPlaying(false);
          }
        }

        if (nextMin >= 90) {
          setIsPlaying(false);
          setIsFinished(true);
          setComments((c) => [
            { minute: 90, text: 'APITA O ÁRBITRO! Fim de jogo emocionante!', type: 'normal' },
            ...c
          ]);
          return 90;
        }

        return nextMin;
      });
    }, simSpeed);

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isPlaying, isFinished, activeMoment, simSpeed, mode, momentResolved, userActorName]);


  // Executar Substituição de Jogador (Até 5 por jogo)
  const handleExecuteSubstitution = () => {
    if (!subOutPlayerId || !subInPlayerId || subsLeft <= 0) return;

    if (isUserHome) {
      const outIndex = homeLineup.findIndex(p => p.id === subOutPlayerId);
      const inPlayer = homeBench.find(p => p.id === subInPlayerId);

      if (outIndex !== -1 && inPlayer) {
        const outPlayer = homeLineup[outIndex];
        const newStarters = [...homeLineup];
        newStarters[outIndex] = {
          id: inPlayer.id,
          name: inPlayer.name,
          position: inPlayer.position,
          overall: inPlayer.overall,
          number: outPlayer.number,
          isUser: false,
          isCaptain: false,
          isPenalty: false,
          isFreeKick: false,
        };

        const newBench = homeBench.filter(p => p.id !== subInPlayerId);
        // Coloca o jogador substituído de volta no banco
        newBench.push({
          id: outPlayer.id,
          name: outPlayer.name,
          position: outPlayer.position as Position,
          overall: outPlayer.overall,
          potential: outPlayer.overall + 3,
          age: 24,
          marketValue: 1000000,
          wage: 15000,
          energy: 65,
          morale: 85,
          contractWeeks: 52,
          isYouth: isYouthMatch,
          attributes: DEFAULT_SUB_ATTRIBUTES,
        });

        setHomeLineup(newStarters);
        setHomeBench(newBench);
        if (outPlayer.isUser) setUserSubbedOff(true);
        setSubsLeft(s => s - 1);
        setComments(c => [
          {
            minute,
            text: `🔄 [${minute}'] SUBSTITUIÇÃO NO ${homeClub.name.toUpperCase()}: Sai ${outPlayer.name} (${outPlayer.position}) e entra ${inPlayer.name} (${inPlayer.position})!`,
            type: 'normal',
          },
          ...c,
        ]);
      }
    } else {
      const outIndex = awayLineup.findIndex(p => p.id === subOutPlayerId);
      const inPlayer = awayBench.find(p => p.id === subInPlayerId);

      if (outIndex !== -1 && inPlayer) {
        const outPlayer = awayLineup[outIndex];
        const newStarters = [...awayLineup];
        newStarters[outIndex] = {
          id: inPlayer.id,
          name: inPlayer.name,
          position: inPlayer.position,
          overall: inPlayer.overall,
          number: outPlayer.number,
          isUser: false,
          isCaptain: false,
          isPenalty: false,
          isFreeKick: false,
        };

        const newBench = awayBench.filter(p => p.id !== subInPlayerId);
        setAwayLineup(newStarters);
        setAwayBench(newBench);
        if (outPlayer.isUser) setUserSubbedOff(true);
        setSubsLeft(s => s - 1);
        setComments(c => [
          {
            minute,
            text: `🔄 [${minute}'] SUBSTITUIÇÃO NO ${awayClub.name.toUpperCase()}: Sai ${outPlayer.name} (${outPlayer.position}) e entra ${inPlayer.name} (${inPlayer.position})!`,
            type: 'normal',
          },
          ...c,
        ]);
      }
    }

    setSubOutPlayerId(null);
    setSubInPlayerId(null);
    setIsSubModalOpen(false);
    setIsPlaying(true);
  };

  // Animação 2D do Mini-Campo em Canvas2D Puro (60 FPS leve e fluido)
  useEffect(() => {
    if (!isOpen || viewTab !== 'radar' || activeMoment !== 'none') return;

    let animId: number;
    let tick = 0;
    let isMounted = true;
    const clock = new FrameClock();

    const renderField = (timestamp?: number) => {
      const dtScale = clock.tick(timestamp ?? performance.now());
      tick += dtScale;
      if (!isMounted) return;

      const canvas = canvasRef.current;
      if (!canvas) {
        // Se ainda não montou no DOM, tenta no próximo frame
        animId = requestAnimationFrame(renderField);
        return;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        animId = requestAnimationFrame(renderField);
        return;
      }

      const w = canvas.width || 320;
      const h = canvas.height || 150;

      // Gramado/clima VIP: escolha salva só vale com PRO (gate no consumo).
      const vipState = useGameStore.getState();
      const vip = resolveVipStadium(vipState.planTier, vipState.customPitchPattern, vipState.customWeather);
      ctx.fillStyle = vip.base;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = vip.stripe;
      if (vip.pattern === 'checkered') {
        for (let x = 0; x < w; x += 30) for (let y = 0; y < h; y += 30) {
          if (((x + y) / 30) % 2 === 0) ctx.fillRect(x, y, 30, 30);
        }
      } else if (vip.pattern === 'circles') {
        for (let r = 18; r < w; r += 36) {
          ctx.beginPath(); ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
          ctx.strokeStyle = vip.stripe; ctx.lineWidth = 10; ctx.stroke();
        }
      } else {
        for (let x = 0; x < w; x += 30) {
          if ((x / 30) % 2 === 0) ctx.fillRect(x, 0, 15, h);
        }
        if (vip.pattern === 'varzea') {
          ctx.fillStyle = 'rgba(120,72,20,0.55)';
          for (let i = 0; i < 14; i++) {
            const px = ((i * 67) % w), py = ((i * 41) % h);
            ctx.beginPath(); ctx.ellipse(px, py, 16, 7, i, 0, Math.PI * 2); ctx.fill();
          }
        }
        if (vip.pattern === 'futuristic') {
          ctx.strokeStyle = 'rgba(52,255,170,0.5)'; ctx.lineWidth = 1;
          for (let x = 0; x < w; x += 30) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
        }
      }
      // Clima VIP sobre o gramado (chuva/neve/vento animados pelo tick).
      if (vip.weather !== 'sunny') {
        ctx.strokeStyle = vip.weather === 'rainy' ? 'rgba(147,197,253,0.7)' : 'rgba(255,255,255,0.75)';
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 46; i++) {
          const speed = vip.weather === 'windy' ? 3.2 : 1.6;
          const px = ((i * 53 + tick * speed * (vip.weather === 'windy' ? 2 : 0.6)) % (w + 20)) - 10;
          const py = ((i * 37 + tick * speed) % (h + 12)) - 6;
          if (vip.weather === 'snowy') { ctx.beginPath(); ctx.arc(px, py, 1.6, 0, Math.PI * 2); ctx.fill(); }
          else { ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px - (vip.weather === 'windy' ? 12 : 3), py + (vip.weather === 'windy' ? 1 : 7)); ctx.stroke(); }
        }
      }

      // Linhas brancas do gramado
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(10, 10, w - 20, h - 20);

      // Linha de meio de campo e círculo central
      ctx.beginPath();
      ctx.moveTo(w / 2, 10);
      ctx.lineTo(w / 2, h - 10);
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 24, 0, Math.PI * 2);
      ctx.stroke();

      // Ponto central
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 2, 0, Math.PI * 2);
      ctx.fill();

      // Áreas dos gols
      ctx.strokeRect(10, (h - 60) / 2, 28, 60);
      ctx.strokeRect(w - 38, (h - 60) / 2, 28, 60);

      const reducedMotionCrowd = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      // Torcida instanciada nas cores dos clubes (faixas topo/fundo);
      // quantidade governada pela qualidade gráfica, Básico leve.
      {
        const quality = (() => { try { return localStorage.getItem('bnr_graphics_quality') || 'auto'; } catch { return 'auto'; } })();
        const crowdKey = `${quality}|${homeClub.primaryColor}|${awayClub.primaryColor}`;
        if (!crowdRef.current || crowdRef.current.key !== crowdKey) {
          crowdRef.current = {
            key: crowdKey,
            dots: crowdDots(
              quality,
              [homeClub.primaryColor || '#dc2626', homeClub.secondaryColor || '#ffffff'],
              [awayClub.primaryColor || '#1d4ed8', awayClub.secondaryColor || '#ffffff'],
            ),
          };
        }
        const band = MATCH_VISUAL_CONFIG.crowd.bandHeight;
        const dotSize = MATCH_VISUAL_CONFIG.crowd.dotSize;
        const excited = goalCutsceneState(goalCutsceneRef.current, performance.now()).active;
        for (const dot of crowdRef.current.dots) {
          const bounce = reducedMotionCrowd ? 0 : Math.abs(Math.sin(tick * (excited ? 0.35 : 0.12) + dot.phase)) * (excited ? 2.4 : 1);
          ctx.fillStyle = dot.color;
          ctx.fillRect(dot.u * w, 1 + dot.v * (band - 3) - bounce * 0.4, dotSize, dotSize);
          ctx.fillRect(dot.u * w, h - band + 1 + dot.v * (band - 3) - bounce * 0.4, dotSize, dotSize);
        }
      }

      // --- Os 22 em campo (lote movimento) ---------------------------------
      // Antes: pontinhos de 4,5px parados na formação. Agora: mini-jogadores
      // procedurais (zero download, Básico incluso) andando pro alvo tático —
      // bloco desloca com a bola, os mais próximos pressionam, ninguém
      // amontoa — com pernas/braços pela velocidade real de deslocamento.
      const homeBasePos = [
        { x: 24, y: 75, pos: 'GOL' },
        { x: 58, y: 24, pos: 'LD' },
        { x: 50, y: 56, pos: 'ZAG' },
        { x: 50, y: 94, pos: 'ZAG' },
        { x: 58, y: 126, pos: 'LE' },
        { x: 88, y: 75, pos: 'VOL' },
        { x: 112, y: 46, pos: 'MC' },
        { x: 112, y: 104, pos: 'MEI' },
        { x: 136, y: 32, pos: 'PD' },
        { x: 144, y: 75, pos: 'ATA' },
        { x: 136, y: 118, pos: 'PE' },
      ];
      const awayBasePos = homeBasePos.map((p) => ({ x: w - p.x, y: p.y, pos: p.pos }));

      const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      const now = performance.now();
      const lockState = kickoffLockState(kickoffLockRef.current, now);
      const dtSec = Math.min(0.05, dtScale / 60);

      // Bola primeiro: o alvo tático dos 22 depende de onde ela está.
      // Na trava de saída ela fica no centro até liberar (~1,2s).
      const ball = ballPosRef.current;
      if (lockState.locked) {
        ball.x = w / 2;
        ball.y = h / 2;
        ball.targetX = w / 2;
        ball.targetY = h / 2;
        ballTrailRef.current = [];
      } else {
        const ballDamp = dampFactor(ballDampForWeather(vip.weather), dtScale);
        ball.x += (ball.targetX - ball.x) * ballDamp;
        ball.y += (ball.targetY - ball.y) * ballDamp;
        ballTrailRef.current = pushBallTrail(ballTrailRef.current, ball);
      }
      const clampedX = Math.max(14, Math.min(w - 14, ball.x));
      const clampedY = Math.max(14, Math.min(h - 14, ball.y));
      const ballPos = { x: clampedX, y: clampedY };

      // Variantes por elenco (semente = id do jogador; gênero real do NPC
      // quando o elenco tem, mistura garantida quando não tem).
      const homeLineupNow = homeLineupRef.current;
      const awayLineupNow = awayLineupRef.current;
      const variantKey = `${homeLineupNow.map((p) => p.id).join(',')}|${awayLineupNow.map((p) => p.id).join(',')}`;
      if (!visualPlayersRef.current || visualPlayersRef.current.key !== variantKey) {
        const genderOf = (club: Club, id: string | undefined): VisualGender | undefined => {
          const roster = [...(club.roster || []), ...(club.youthRoster || [])];
          const found = roster.find((p) => p.id === id);
          return found?.gender === 'feminino' ? 'F' : found?.gender === 'masculino' ? 'M' : undefined;
        };
        const buildTeam = (
          lineup: typeof homeLineupNow,
          base: typeof homeBasePos,
          club: Club,
          isUserTeam: boolean,
          previous: VisualPlayerState[] | undefined,
        ): VisualPlayerState[] => {
          const variants = squadVariants(
            base.map((_, idx) => lineup[idx]?.id ?? `${club.id}-${idx}`),
            {
              kitPrimary: club.primaryColor || '#dc2626',
              kitSecondary: club.secondaryColor || '#ffffff',
              genders: base.map((_, idx) =>
                isUserTeam && mode === 'player' && idx === 10
                  ? visualInfoRef.current.userGender
                  : genderOf(club, lineup[idx]?.id),
              ),
            },
          );
          return base.map((p, idx) => ({
            pos: previous?.[idx]?.pos ?? { x: p.x, y: p.y },
            phase: previous?.[idx]?.phase ?? idx * 1.37,
            speed: 0,
            variant: variants[idx] as CharacterVariant,
          }));
        };
        visualPlayersRef.current = {
          key: variantKey,
          home: buildTeam(homeLineupNow, homeBasePos, homeClub, isUserHome, visualPlayersRef.current?.home),
          away: buildTeam(awayLineupNow, awayBasePos, awayClub, isUserAway, visualPlayersRef.current?.away),
        };
      }
      const visual = visualPlayersRef.current;

      // Alvos: na trava de saída todo mundo volta pra formação; liberada a
      // bola, bloco + pressão conforme a posição dela.
      const targetsFor = (base: typeof homeBasePos, defendGoalX: number) =>
        lockState.locked
          ? base.map((p) => ({ x: p.x, y: p.y }))
          : computeTacticalTargets(
              base.map((p, idx) => ({ base: { x: p.x, y: p.y }, isGoalkeeper: idx === 0 })),
              ballPos,
              { pitch: { w, h }, defendGoalX, nowMs: now },
            );
      const homeTargets = targetsFor(homeBasePos, 10);
      const awayTargets = targetsFor(awayBasePos, w - 10);

      const stepTeam = (team: VisualPlayerState[], targets: Vec[]) => {
        team.forEach((player, idx) => {
          const target = targets[idx] as Vec;
          const maxSpeed = idx === 0 ? MATCH_VISUAL_CONFIG.movement.goalkeeperMaxSpeed : MATCH_VISUAL_CONFIG.movement.outfieldMaxSpeed;
          const step = reducedMotion
            ? { pos: target, speed: 0 }
            : stepTowards(player.pos, target, maxSpeed, dtSec);
          player.pos = step.pos;
          player.speed = step.speed;
          player.phase = advanceStride(player.phase, Math.max(step.speed, 5), dtSec);
        });
      };
      stepTeam(visual.home, homeTargets);
      stepTeam(visual.away, awayTargets);

      // Troca pro mais perto da bola: anel claro marca quem está pressionando.
      const allPositions = [...visual.home.map((p) => p.pos), ...visual.away.map((p) => p.pos)];
      nearestRingRef.current = lockState.locked
        ? -1
        : pickControlledIndex(allPositions, ballPos, nearestRingRef.current);

      const drawTeam = (team: VisualPlayerState[], teamOffset: number, isUserTeam: boolean, flipChibi: boolean) => {
        // Ordena por Y pra quem está "atrás" não cobrir quem está na frente.
        const order = team.map((_, idx) => idx).sort((a, b) => (team[a] as VisualPlayerState).pos.y - (team[b] as VisualPlayerState).pos.y);
        for (const idx of order) {
          const player = team[idx] as VisualPlayerState;
          const { x: px, y: py } = player.pos;
          const isUserPlayer = isUserTeam && mode === 'player' && idx === 10;

          if (nearestRingRef.current === teamOffset + idx && !isUserPlayer) {
            ctx.strokeStyle = 'rgba(255,255,255,0.75)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.ellipse(px, py + 10, 8, 3, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          if (isUserPlayer && chibiPack) {
            // Sprite chibi do usuário quando o pacote existe (sem regressão
            // do golden); o mini-jogador procedural é o caminho do Básico.
            drawChibiSprite(ctx, chibiPack, { x: px, y: py + 14, height: 52, facing: 'goal', flip: flipChibi, ...chibiFrame(now, {}, 1.3) });
          } else {
            const swing = limbSwing(player.phase, Math.max(player.speed, 4), reducedMotion);
            drawMiniPlayer(ctx, px, py, player.variant, swing, isUserPlayer ? 1.3 : 1);
          }

          if (isUserPlayer) {
            // Anel pulsante no chão + nome curto + barra de fôlego.
            const pulse = reducedMotion ? 0 : Math.sin(now / 280) * 1.6;
            ctx.strokeStyle = '#facc15';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(px, py + (chibiPack ? 15 : 12), 10 + pulse, 3.6 + pulse * 0.35, 0, 0, Math.PI * 2);
            ctx.stroke();

            const label = shortPlayerName(visualInfoRef.current.userName);
            ctx.font = 'bold 8px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.lineWidth = 3;
            ctx.strokeStyle = 'rgba(0,0,0,0.75)';
            const labelY = py - (chibiPack ? 40 : 17);
            ctx.strokeText(label, px, labelY);
            ctx.fillStyle = '#fde68a';
            ctx.fillText(label, px, labelY);

            const stamina = staminaAtMinute({
              minute: visualInfoRef.current.minute,
              effort: visualInfoRef.current.effort,
              position: visualInfoRef.current.userPosition,
              startEnergy: visualInfoRef.current.userEnergy,
            });
            const barW = 24;
            const barY = py + (chibiPack ? 19 : 15.5);
            ctx.fillStyle = 'rgba(0,0,0,0.6)';
            ctx.fillRect(px - barW / 2, barY, barW, 3.6);
            ctx.fillStyle = stamina > 50 ? '#4ade80' : stamina > 25 ? '#facc15' : '#f87171';
            ctx.fillRect(px - barW / 2 + 0.6, barY + 0.6, (barW - 1.2) * Math.max(0, Math.min(100, stamina)) / 100, 2.4);
          }
        }
      };
      drawTeam(visual.home, 0, isUserHome, false);
      drawTeam(visual.away, 11, isUserAway, true);

      // Troca assistida: losango oco sobre o próximo jogador do time do
      // usuário (companheiro mais perto da bola, fora o próprio usuário).
      if (mode === 'player' && !lockState.locked) {
        const userTeam = isUserHome ? visual.home : visual.away;
        const nextIdx = nextControlledIndex(userTeam.map((pl) => pl.pos), ballPos, 10);
        const nextPlayer = nextIdx >= 0 ? userTeam[nextIdx] : undefined;
        if (nextPlayer) {
          const nx = nextPlayer.pos.x;
          const ny = nextPlayer.pos.y - 16;
          ctx.strokeStyle = 'rgba(125,211,252,0.95)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(nx, ny - 4);
          ctx.lineTo(nx + 4, ny);
          ctx.lineTo(nx, ny + 4);
          ctx.lineTo(nx - 4, ny);
          ctx.closePath();
          ctx.stroke();
        }
      }

      // Bola maior, contorno forte, brilho, sombra e rastro curto.
      ballTrailRef.current.forEach((pt, i) => {
        const alpha = ((i + 1) / Math.max(1, ballTrailRef.current.length)) * 0.35;
        ctx.fillStyle = `rgba(250,204,21,${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2 + alpha * 6, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.beginPath();
      ctx.ellipse(clampedX, clampedY + BALL_VISUAL.shadowOffsetY, BALL_VISUAL.radius * 0.95, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = BALL_VISUAL.fillColor;
      ctx.beginPath();
      ctx.arc(clampedX, clampedY, BALL_VISUAL.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = BALL_VISUAL.outlineColor;
      ctx.lineWidth = BALL_VISUAL.outlineWidth;
      ctx.stroke();
      ctx.fillStyle = BALL_VISUAL.outlineColor;
      ctx.beginPath();
      ctx.arc(clampedX, clampedY, 2.1, 0, Math.PI * 2);
      ctx.arc(clampedX - 3.8, clampedY - 2.6, 1.2, 0, Math.PI * 2);
      ctx.arc(clampedX + 3.8, clampedY - 2.6, 1.2, 0, Math.PI * 2);
      ctx.arc(clampedX - 3.4, clampedY + 3.2, 1.2, 0, Math.PI * 2);
      ctx.arc(clampedX + 3.4, clampedY + 3.2, 1.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(clampedX - 2.4, clampedY - 2.8, BALL_VISUAL.highlightRadius * 0.55, 0, Math.PI * 2);
      ctx.fill();

      // Aviso da trava de saída com barra de progresso.
      if (lockState.locked) {
        const pillW = 118;
        const pillX = w / 2 - pillW / 2;
        const pillY = 14;
        ctx.fillStyle = 'rgba(0,0,0,0.68)';
        ctx.beginPath();
        ctx.roundRect(pillX, pillY, pillW, 20, 10);
        ctx.fill();
        ctx.font = 'bold 10px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('Saída de bola', w / 2, pillY + 13.5);
        ctx.fillStyle = '#facc15';
        ctx.fillRect(pillX + 10, pillY + 16.5, (pillW - 20) * lockState.progress, 2);
      }

      // Cutscene curta de gol (não pausa o jogo; toque no campo pula).
      {
        const cutscene = goalCutsceneRef.current;
        const cutState = goalCutsceneState(cutscene, now);
        if (cutscene && cutState.active) {
          const fade = cutState.progress < 0.15
            ? cutState.progress / 0.15
            : cutState.progress > 0.8
              ? (1 - cutState.progress) / 0.2
              : 1;
          ctx.fillStyle = `rgba(0,0,0,${(0.45 * fade).toFixed(3)})`;
          ctx.fillRect(0, 0, w, h);
          ctx.textAlign = 'center';
          ctx.globalAlpha = fade;
          ctx.font = '900 30px system-ui, sans-serif';
          ctx.lineWidth = 5;
          ctx.strokeStyle = 'rgba(0,0,0,0.8)';
          ctx.strokeText('GOL!', w / 2, h / 2 - 4);
          ctx.fillStyle = '#facc15';
          ctx.fillText('GOL!', w / 2, h / 2 - 4);
          ctx.font = 'bold 11px system-ui, sans-serif';
          ctx.fillStyle = '#ffffff';
          const subtitle = cutscene.scorerName
            ? `${cutscene.scorerName} • ${cutscene.clubName}`
            : cutscene.clubName;
          ctx.strokeText(subtitle, w / 2, h / 2 + 14);
          ctx.fillText(subtitle, w / 2, h / 2 + 14);
          ctx.font = '9px system-ui, sans-serif';
          ctx.fillStyle = 'rgba(255,255,255,0.75)';
          ctx.fillText('toque no campo pra pular', w / 2, h / 2 + 28);
          ctx.globalAlpha = 1;
        }
      }
      animId = requestAnimationFrame(renderField);
    };

    renderField();

    return () => {
      isMounted = false;
      if (animId) cancelAnimationFrame(animId);
    };
  }, [isOpen, viewTab, activeMoment, homeClub, awayClub, isUserHome, isUserAway, mode, chibiPack]);

  // --- Resolução dos momentos decisivos -------------------------------------
  // Todo minigame alimenta a nota: ratingBonus soma, erro penaliza.
  const closeMoment = () => {
    setActiveMoment('none');
    setMomentResolved(true);
    setIsPlaying(true);
  };

  const handleScoreGoalMinigame = (ratingBonus: number) => {
    closeMoment();
    addRatingBonus(Math.max(0.2, ratingBonus || 0.4));
    if (isUserHome) setHomeScore((v) => v + 1);
    else setAwayScore((v) => v + 1);
    registerShot(isUserHome, true);
    const playerId = playerProfile?.id || 'player-user';
    setScorers((prev) => [...prev, { playerId, name: userActorName, minute }]);
    setComments((c) => [
      { minute, text: `⚽ GOLAÇOOOO! ${userActorName} converte o lance com maestria e incendeia o estádio!`, type: 'goal' },
      ...c
    ]);
    confetti({
      particleCount: 70,
      spread: 90,
      origin: { y: 0.6 },
      colors: ['#10b981', '#fbbf24', '#ffffff'],
    });
  };

  // Passe certo cria a chance; quem finaliza é o companheiro, conforme o OVR.
  const handleCompletePassMinigame = (assistBonus: number) => {
    closeMoment();
    const myLineup = isUserHome ? homeLineupRef.current : awayLineupRef.current;
    const forwards = myLineup.filter(
      (pl) => !pl.isUser && ['ATA', 'CA', 'PD', 'PE', 'MEI'].includes(pl.position)
    );
    const teammate = pickWeightedScorer(forwards.length ? forwards : myLineup);
    if (!teammate) return;
    registerShot(isUserHome, true);
    const finishChance = teammateFinishChance(teammate.overall);
    if (Math.random() < finishChance) {
      addRatingBonus(Math.max(0.2, assistBonus || 0.3));
      if (isUserHome) setHomeScore((v) => v + 1);
      else setAwayScore((v) => v + 1);
      const myId = playerProfile?.id || 'player-user';
      setScorers((prev) => [
        ...prev,
        {
          playerId: teammate.id,
          name: teammate.name,
          minute,
          assistPlayerId: myId,
          assistPlayerName: playerProfile?.nickname || playerProfile?.name || 'Craque',
        },
      ]);
      setComments((c) => [
        { minute, text: `⚽ GOL DEPOIS DE ASSISTÊNCIA GENIAL! ${userActorName} descolou um passe espetacular para ${teammate.name} guardar no fundo da rede!`, type: 'goal' },
        ...c
      ]);
    } else {
      // Criou a chance (bônus menor), mas o companheiro desperdiçou.
      addRatingBonus(0.15);
      setComments((c) => [
        { minute, text: `😱 QUE CHANCE! ${userActorName} deixou ${teammate.name} na cara do gol, mas ele mandou por cima! Passe certo não é gol garantido...`, type: 'chance' },
        ...c
      ]);
    }
  };

  const handleDribbleSuccessMinigame = (_dribbleType: string, ratingBonus: number) => {
    addRatingBonus(Math.max(0.15, ratingBonus || 0.25));
    setComments((c) => [
      {
        minute,
        text: `✨ DRIBLE DESCONCERTANTE! ${userActorName} limpou o lance com maestria e arrancou aplausos no estádio!`,
        type: 'chance'
      },
      ...c
    ]);
  };

  const handleAdvanceFromDribbleToShot = () => {
    setActiveMoment('inside_box_minigame');
    setComments((c) => [
      {
        minute,
        text: `🔥 DEIXOU O MARCADOR NA SAUDADE! ${userActorName} sai cara a cara com o goleiro para finalizar!`,
        type: 'chance',
      },
      ...c,
    ]);
  };

  const handleDefendSuccessMinigame = (ratingBonus: number) => {
    closeMoment();
    addRatingBonus(Math.max(0.25, ratingBonus || 0.35));
    setComments((c) => [
      { minute, text: `🛡️ CORTE PROVIDENCIAL! ${userActorName} desarma o contra-ataque adversário e salva o gol!`, type: 'chance' },
      ...c
    ]);
  };

  /** Falhar na defesa custa: adversário tem chance real de converter. */
  const applyDefensiveFail = (commentary?: string) => {
    addRatingPenalty(0.45);
    const oppIsHome = !isUserHome;
    registerShot(oppIsHome, true);
    const conceded = Math.random() < concededAfterDefensiveFailChance(oppOverallAvg, playerProfile?.overall || 60);
    if (conceded) {
      addRatingPenalty(0.35);
      registerAutomaticGoal(oppIsHome, minute, `⚽ GOL DO ${oppClub.name.toUpperCase()} APÓS FALHA NA MARCAÇÃO!`);
    } else {
      registerCorner(oppIsHome);
      setComments((c) => [
        { minute, text: commentary || `⚠️ ${userActorName} falhou na marcação e o ${oppClub.name} quase marcou — a bola saiu para escanteio!`, type: 'chance' },
        ...c
      ]);
    }
  };

  const handleDefendFailMinigame = () => {
    closeMoment();
    applyDefensiveFail();
  };

  const handleGoalkeeperResult = (result: { success: boolean; type: string; rating: number; commentary?: string }) => {
    closeMoment();
    const oppIsHome = !isUserHome;
    registerShot(oppIsHome, true);
    if (result.success) {
      addRatingBonus(Math.max(0.25, (result.rating - 7) * 0.3));
      if (result.type === 'punch') registerCorner(oppIsHome);
      setComments((c) => [
        { minute, text: result.commentary || `🧤 DEFESAÇA! ${userActorName} fecha o gol e salva o clube!`, type: 'chance' },
        ...c
      ]);
    } else {
      addRatingPenalty(0.6);
      registerAutomaticGoal(oppIsHome, minute, result.commentary || '⚽ GOL DO ADVERSÁRIO!');
    }
  };

  const handleDefenseResult = (result: { success: boolean; type: string; rating: number; cardRisk?: boolean; commentary?: string }) => {
    closeMoment();
    if (result.success) {
      addRatingBonus(Math.max(0.25, (result.rating - 7) * 0.3));
      setComments((c) => [
        { minute, text: result.commentary || `🛡️ DESARME LIMPO! ${userActorName} mata a jogada adversária com perfeição!`, type: 'chance' },
        ...c
      ]);
    } else {
      if (result.cardRisk) {
        registerFoul(isUserHome);
        const yellows = (cardsRef.current[playerProfile?.id || 'user'] || 0) + 1;
        cardsRef.current[playerProfile?.id || 'user'] = yellows;
        if (yellows >= 2 && playerProfile) {
          setUserSentOff(true);
          const removeUser = (list: typeof homeLineup) => list.filter((pl) => pl.id !== playerProfile.id);
          if (isUserHome) setHomeLineup(removeUser);
          else setAwayLineup(removeUser);
          setComments((c) => [
            { minute, text: `🟥 SEGUNDO AMARELO! ${userActorName} está expulso e o time joga com um a menos!`, type: 'card' },
            ...c
          ]);
        }
      }
      applyDefensiveFail(result.commentary);
    }
  };

  const handleDribbleFailMinigame = (reason: 'tackle' | 'foul') => {
    closeMoment();
    addRatingPenalty(reason === 'foul' ? 0.05 : 0.2);
    if (reason === 'foul') {
      registerFoul(!isUserHome);
      setComments((c) => [
        { minute, text: `⚠️ FALTA DURA! ${userActorName} sofreu entrada violenta após o drible! Falta perigosa!`, type: 'chance' },
        ...c
      ]);
    } else {
      setComments((c) => [
        { minute, text: `❌ Desarme preciso! O zagueiro adversário leu o drible de ${userActorName} e travou a bola.`, type: 'normal' },
        ...c
      ]);
    }
  };

  const handleMissMinigame = () => {
    closeMoment();
    addRatingPenalty(0.25);
    registerShot(isUserHome, false);
    setComments((c) => [
      { minute, text: `Inacreditável! ${userActorName} tentou o lance, mas a bola não entrou!`, type: 'chance' },
      ...c
    ]);
  };

  // Onda A: lance com física / continuidade / deslize. Seed = fixture+minuto
  // (anti-reroll: fechar e reabrir no mesmo minuto não sorteia de novo).
  const handleMomentPlayResult = (result: MomentPlayResult) => {
    if (result.goal) {
      handleScoreGoalMinigame(Math.max(0.45, result.ratingBonus));
    } else if (result.pass) {
      handleCompletePassMinigame(Math.max(0.3, result.ratingBonus));
    } else if (result.success) {
      closeMoment();
      addRatingBonus(Math.max(0.15, result.ratingBonus));
      setComments((c) => [
        { minute, text: `✨ ${result.label} ${userActorName} mantém a jogada viva (${result.points} pts).`, type: 'chance' },
        ...c,
      ]);
    } else {
      handleMissMinigame();
    }
  };

  /** Pular lance defensivo/de goleiro conta como falha (sem fuga do risco). */
  const handleSkipDefensiveMoment = () => {
    closeMoment();
    applyDefensiveFail(`⚠️ ${userActorName} não foi na bola e o ${oppClub.name} ficou com a chance!`);
  };

  const handlePhaserOffside = () => {
    closeMoment();
    addRatingPenalty(0.15);
    if (isUserHome) setHomeOffsides((v) => v + 1);
    else setAwayOffsides((v) => v + 1);
    setComments((c) => [
      { minute, text: `🚩 IMPEDIMENTO! ${userActorName} fez o passe, mas o companheiro estava além da linha defensiva!`, type: 'chance' },
      ...c
    ]);
  };

  // Notas de todos que entraram em campo (ruído determinístico por id,
  // para a prévia do MVP ser a mesma nota entregue no fim).
  const buildRatings = (): Record<string, number> => {
    const ratings: Record<string, number> = {};
    const noiseFromId = (id: string) => {
      let hash = 0;
      for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) % 997;
      return ((hash % 81) - 40) / 100;
    };
    const sides = [
      { lineup: homeLineup, goalsFor: homeScore, goalsAgainst: awayScore },
      { lineup: awayLineup, goalsFor: awayScore, goalsAgainst: homeScore },
    ];
    for (const side of sides) {
      for (const player of side.lineup) {
        if (mode === 'player' && playerProfile && player.id === playerProfile.id) continue;
        ratings[player.id] = computeNpcRating({
          id: player.id,
          position: player.position,
          goals: scorers.filter((sc) => sc.playerId === player.id).length,
          assists: scorers.filter((sc) => sc.assistPlayerId === player.id).length,
          teamWon: side.goalsFor > side.goalsAgainst,
          teamLost: side.goalsFor < side.goalsAgainst,
          cleanSheet: side.goalsAgainst === 0,
          goalsConceded: side.goalsAgainst,
          noise: noiseFromId(player.id),
        });
      }
    }
    // Quem saiu (expulso/substituído) e marcou também recebe nota.
    for (const scorer of scorers) {
      if (ratings[scorer.playerId] === undefined && scorer.playerId !== playerProfile?.id) {
        ratings[scorer.playerId] = computeNpcRating({
          id: scorer.playerId,
          position: 'ATA',
          goals: scorers.filter((sc) => sc.playerId === scorer.playerId).length,
          assists: scorers.filter((sc) => sc.assistPlayerId === scorer.playerId).length,
          teamWon: false,
          teamLost: false,
          cleanSheet: false,
          goalsConceded: 0,
          noise: noiseFromId(scorer.playerId),
        });
      }
    }
    if (mode === 'player' && playerProfile) {
      const goalsConceded = isUserHome ? awayScore : homeScore;
      ratings[playerProfile.id] = computeUserRating({
        goals: scorers.filter((sc) => sc.playerId === playerProfile.id).length,
        assists: scorers.filter((sc) => sc.assistPlayerId === playerProfile.id).length,
        ratingBonus: ratingBonusTotal,
        ratingPenalty: ratingPenaltyTotal,
        cleanSheet: goalsConceded === 0,
        goalsConceded,
        position: playerProfile.position,
        sentOff: userSentOff,
        injured: userInjuredInMatch,
      });
    }
    return ratings;
  };

  const matchStats = summarizeMatchStats(counters, homeScore, awayScore);
  const previewRatings = isFinished ? buildRatings() : {};
  const previewMvpId = isFinished ? pickMvp(previewRatings, scorers) : undefined;
  const previewMvpName =
    [...homeLineup, ...awayLineup].find((pl) => pl.id === previewMvpId)?.name ||
    scorers.find((sc) => sc.playerId === previewMvpId)?.name ||
    userActorName;

  /**
   * Concluir ou abandonar: o resultado atual conta (sem reroll), o esforço
   * cobra energia e a lesão, se houve, é gravada uma única vez.
   */
  const handleFinishMatchClick = () => {
    if (finishedAppliedRef.current) return;
    finishedAppliedRef.current = true;

    const ratings = buildRatings();
    const mvpPlayerId = pickMvp(ratings, scorers) || playerProfile?.id || homeLineup[0]?.id || 'mvp';

    if (mode === 'player' && playerProfile) {
      const energyCost = EFFORT_ENERGY_COST[effortLevel] + (userInjuredInMatch ? 20 : 0);
      useGameStore.setState((state) => ({
        liveMatchSnapshot: undefined,
        playerProfile: state.playerProfile
          ? {
              ...state.playerProfile,
              energy: Math.max(5, state.playerProfile.energy - energyCost),
              ...(userInjuredInMatch
                ? { isInjured: true, injuryWeeks: 2 + Math.floor(Math.random() * 3) }
                : {}),
            }
          : state.playerProfile,
      }));
    } else {
      useGameStore.setState({ liveMatchSnapshot: undefined });
    }

    onFinishMatch({
      fixtureId: fixture.id,
      homeScore,
      awayScore,
      scorers: scorers.map((sc) => ({
        playerId: sc.playerId,
        minute: sc.minute,
        assistPlayerId: sc.assistPlayerId,
        playerName: sc.name,
        assistPlayerName: sc.assistPlayerName,
      })),
      ratings,
      mvpPlayerId,
    });
    onClose();
  };

  useEffect(() => {
    dismissRef.current = () => {
      if (isFinished) handleFinishMatchClick();
      else onClose();
    };
  });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex overflow-y-auto p-3 sm:p-5 bg-black/90 backdrop-blur-md animate-in fade-in duration-200">
      <div className="m-auto bg-card text-foreground border border-emerald-500/40 rounded-3xl max-w-4xl w-full p-4 sm:p-7 shadow-2xl relative flex flex-col max-h-[95dvh] overflow-hidden">
        
        {/* Glow decorativo de estádio */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-28 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />

        {/* 1. Header do Placar ao Vivo */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-border/80 pb-3 sm:pb-4 mb-3">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping inline-block" />
              Ao Vivo • {fixture.competition === 'sub_20' ? 'Copa Sub-20' : fixture.competition === 'copa_brasil' ? 'Copa do Brasil' : `Série ${homeClub.division}`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
            {!isFinished && (
              <span className="grid grid-cols-3 gap-1 basis-full sm:basis-auto sm:flex sm:flex-none" role="group" aria-label="Modo da partida">
                {([
                  ['full', '▶ Inteira'],
                  ['moments', '⚡ Momentos'],
                  ['simulate', '⏩ Simular'],
                ] as const).map(([pref, label]) => (
                  <button
                    key={pref}
                    type="button"
                    aria-pressed={matchPlayPreference === pref}
                    onClick={() => {
                      setMatchPlayPreference(pref);
                      const simulating = pref === 'simulate';
                      setSimRest(simulating);
                      simRestRef.current = simulating;
                      // Simular no meio de um lance decisivo pula o lance
                      // (antes o relógio ficava preso na decisão).
                      if (simulating) setActiveMoment('none');
                      setSimSpeed(pref === 'full' ? 350 : pref === 'moments' ? 160 : 35);
                      setIsPlaying(true);
                      setComments((c) => [{ minute, text: pref === 'full' ? '▶️ Partida inteira, lance a lance.' : pref === 'moments' ? '⚡ Só momentos decisivos: relógio rápido, pausa nos lances.' : '⏩ Simulando o restante (sem lances decisivos)…', type: 'normal' as const }, ...c]);
                    }}
                    className={`min-h-11 py-1 px-1 sm:px-2.5 rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap cursor-pointer ${matchPlayPreference === pref ? 'bg-amber-500 text-zinc-950 font-black' : 'bg-secondary text-muted-foreground hover:text-foreground'}`}
                    title={pref === 'full' ? 'Jogar a partida inteira lance a lance' : pref === 'moments' ? 'Relógio rápido, pausa só nos momentos decisivos' : 'Simular até o apito final'}
                  >
                    {label}
                  </button>
                ))}
              </span>
            )}
            <button
              type="button"
              disabled={isFinished}
              onClick={() => setSimSpeed((s) => s === 350 ? 120 : 350)}
              className="min-h-11 py-1 px-2 sm:px-2.5 rounded-xl bg-secondary text-[11px] sm:text-xs font-bold text-muted-foreground enabled:hover:text-foreground flex items-center gap-1 shrink-0 whitespace-nowrap enabled:cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <FastForward className="w-3.5 h-3.5" />
              {simSpeed === 120 ? '2x Veloz' : '1x Normal'}
            </button>
            <button
              onClick={() => (isFinished ? handleFinishMatchClick() : setConfirmAbandon(true))}
              className="min-h-11 min-w-11 grid place-items-center rounded-full hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors shrink-0 cursor-pointer"
              title="Abandonar partida (o resultado atual conta)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {confirmAbandon && !isFinished && (
          <div className="mb-3 p-3 rounded-xl bg-rose-500/15 border-2 border-rose-500/50 text-rose-200 text-xs font-bold flex flex-col sm:flex-row items-center justify-between gap-2">
            <span>
              Abandonar aos {minute}&apos; com {homeScore} x {awayScore}? O resultado atual conta e a semana avança — não dá para rerolar a partida.
            </span>
            <span className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmAbandon(false)}
                className="py-1.5 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-white font-black cursor-pointer"
              >
                Continuar jogando
              </button>
              <button
                type="button"
                onClick={handleFinishMatchClick}
                className="py-1.5 px-3 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-black cursor-pointer"
              >
                Abandonar e contar resultado
              </button>
            </span>
          </div>
        )}

        {/* Banner de Revisão do VAR (Impedimento) */}
        {varReviewBanner && (
          <div className="mb-3 p-2.5 rounded-xl bg-amber-500/20 border-2 border-amber-500/50 text-amber-300 text-xs font-black flex items-center justify-center gap-2 animate-pulse shadow-lg">
            <span>{varReviewBanner}</span>
          </div>
        )}

        {/* 2. Placar Grande com Escudos e Cronômetro */}
        <div className="p-3 sm:p-6 rounded-2xl bg-secondary/40 border border-border grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4 mb-3">
          {/* Clube Mandante */}
          <div className="flex flex-col sm:flex-row items-center gap-1.5 sm:gap-4 min-w-0 text-center sm:text-left">
            <ClubBadge
              primaryColor={homeClub.primaryColor}
              secondaryColor={homeClub.secondaryColor}
              shortName={homeClub.shortName}
              size="lg"
            />
            <div className="min-w-0">
              <h3 className="font-display text-xs sm:text-lg font-black text-foreground leading-tight break-words line-clamp-2" title={homeClub.name}>
                {homeClub.name}
              </h3>
              <span className="text-[10px] text-muted-foreground uppercase font-bold">Mandante</span>
            </div>
          </div>

          {/* Placar Central e Minuto */}
          <div className="text-center px-1 sm:px-4 flex flex-col items-center shrink-0">
            <span className="font-mono text-xs sm:text-sm font-black text-emerald-400 bg-emerald-950/80 px-3 py-0.5 rounded-full border border-emerald-500/30 mb-1">
              {minute}&apos; {minute >= 90 ? 'FIM' : ''}
            </span>
            <div className="font-display text-2xl sm:text-5xl font-black tracking-wider text-foreground whitespace-nowrap">
              {homeScore} <span className="text-muted-foreground text-2xl sm:text-3xl">-</span> {awayScore}
            </div>
            <span className="hidden sm:block text-[10px] text-muted-foreground mt-0.5 max-w-[180px] truncate">{homeClub.stadiumName && /^est[áa]dio\b/i.test(homeClub.stadiumName) ? homeClub.stadiumName : `Estádio ${homeClub.stadiumName}`}</span>
          </div>

          {/* Clube Visitante */}
          <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-1.5 sm:gap-4 min-w-0 text-center sm:text-right">
            <div className="min-w-0">
              <h3 className="font-display text-xs sm:text-lg font-black text-foreground leading-tight break-words line-clamp-2" title={awayClub.name}>
                {awayClub.name}
              </h3>
              <span className="text-[10px] text-muted-foreground uppercase font-bold">Visitante</span>
            </div>
            <ClubBadge
              primaryColor={awayClub.primaryColor}
              secondaryColor={awayClub.secondaryColor}
              shortName={awayClub.shortName}
              size="lg"
            />
          </div>
        </div>

        {/* Faixa de Configurações da Partida: Esforço & Uniforme (some no FIM) */}
        {!isFinished && (
        <div className="mb-3 px-3 py-2 rounded-xl bg-zinc-900/60 border border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          {/* Seletor de Esforço do Atleta */}
          {mode === 'player' ? (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-zinc-400 font-bold text-[11px]">Nível de Esforço:</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setEffortLevel(1)}
                  className={`px-2.5 py-1 rounded-lg font-bold text-[10px] uppercase transition cursor-pointer ${
                    effortLevel === 1
                      ? 'bg-blue-600 text-white font-black shadow-sm'
                      : 'bg-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                  title="Cadenciado: -12 de energia, 1 momento decisivo, sem risco de lesão"
                >
                  🍃 1: Cadenciado
                </button>
                <button
                  type="button"
                  onClick={() => setEffortLevel(2)}
                  className={`px-2.5 py-1 rounded-lg font-bold text-[10px] uppercase transition cursor-pointer ${
                    effortLevel === 2
                      ? 'bg-emerald-500 text-zinc-950 font-black shadow-sm'
                      : 'bg-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                  title="Normal: -25 de energia, 2 momentos decisivos, 2% de lesão na partida"
                >
                  ⚽ 2: Normal
                </button>
                <button
                  type="button"
                  onClick={() => setEffortLevel(3)}
                  className={`px-2.5 py-1 rounded-lg font-bold text-[10px] uppercase transition cursor-pointer ${
                    effortLevel === 3
                      ? 'bg-rose-600 text-white font-black shadow-sm'
                      : 'bg-zinc-800 text-zinc-400 hover:text-white'
                  }`}
                  title="Sangue no Olho: -45 de energia, 4 momentos decisivos, 8% de lesão na partida"
                >
                  🔥 3: Sangue no Olho
                </button>
              </div>
            </div>
          ) : (
            <div className="text-zinc-400 text-[11px] font-bold">
              Comando da Prancheta: Substituições e posturas táticas ativas
            </div>
          )}

          {/* Seletor de Uniforme */}
          <div className="flex items-center gap-1.5 ml-auto">
            <span className="text-zinc-400 font-bold text-[11px]">Uniforme:</span>
            <button
              type="button"
              onClick={() => setUniformKit('home')}
              className={`px-2 py-0.5 rounded text-[10px] font-bold transition cursor-pointer ${
                uniformKit === 'home'
                  ? 'bg-emerald-500 text-zinc-950 font-black'
                  : 'bg-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              👕 Titular
            </button>
            <button
              type="button"
              onClick={() => setUniformKit('away')}
              className={`px-2 py-0.5 rounded text-[10px] font-bold transition cursor-pointer ${
                uniformKit === 'away'
                  ? 'bg-emerald-500 text-zinc-950 font-black'
                  : 'bg-zinc-800 text-zinc-400 hover:text-white'
              }`}
            >
              🎽 Reserva
            </button>
          </div>
        </div>
        )}

        {/* INTERVALO DO TREINADOR no topo (P0: pausa ficava abaixo da dobra,
            sem aviso; botões desencontrados pelo overlay da prancheta) */}
        {mode === 'manager' && minute === 45 && !isPlaying && !isFinished && (
          <div className="mb-3 p-3.5 rounded-2xl bg-amber-500/15 border-2 border-amber-500/40 space-y-2.5" role="alert">
            <h4 className="text-xs font-black text-amber-300">⏸️ INTERVALO: vestiário aberto!</h4>
            <p className="text-[11px] text-zinc-300">
              {halfTimeActionDone
                ? 'Ajuste aplicado! Time pronto pro 2º tempo.'
                : 'Preleção ou ajuste na prancheta antes do recomeço — ou inicia o 2º tempo direto.'}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setIsHalfTimeSpeechOpen(true)}
                className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black text-xs uppercase cursor-pointer min-h-[44px]">
                🎙️ Preleção de Intervalo
              </button>
              <button type="button" onClick={() => setIsHalfTimeBoardOpen(true)}
                className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs uppercase cursor-pointer min-h-[44px]">
                📋 Ajuste na Prancheta
              </button>
              <button type="button" onClick={() => setIsPlaying(true)}
                className="px-3 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs uppercase cursor-pointer min-h-[44px] ml-auto">
                ▶️ Iniciar 2º Tempo
              </button>
            </div>
          </div>
        )}

        {/* 3. Área Principal: Mini-campo 2D & Feed de Lances ou Minigame */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-4 overflow-y-auto md:overflow-hidden min-h-0 pr-1">
          
          {/* Coluna da Esquerda: Mini-Campo 2D & Controles de Treinador */}
          <div className="md:col-span-2 flex flex-col gap-3 relative">
            {activeMoment !== 'none' && !['moment_play', 'continuity_play', 'swipe_play'].includes(activeMoment) && (
              <ChibiCharacter
                action={chibiActionForMoment(activeMoment)}
                facing={chibiFacingForMoment(activeMoment)}
                className="pointer-events-none absolute bottom-1 left-1 z-20 h-24 w-12 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.55)]"
                label="Seu chibi no lance decisivo"
              />
            )}
            {/* Se estiver no Momento Decisivo: Abre a Decisão Tática ou o Minigame correspondente */}
            {activeMoment === 'rpg_decision' ? (
              <div className="flex-1 flex flex-col justify-center items-center p-6 bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950 rounded-2xl border-2 border-amber-500/50 shadow-2xl space-y-4 animate-in zoom-in-95 duration-200">
                <div className="text-center space-y-1">
                  <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 bg-amber-500/15 border border-amber-500/30 px-3 py-1 rounded-full">
                    ⚡ Decisão do Craque ({minute}&apos;) • Postura: {playerProfile?.tacticalStance === 'defend' ? '🛡️ Defender' : playerProfile?.tacticalStance === 'hold' ? '⚖️ Segurar' : '⚔️ Atacar'}
                  </span>
                  <h3 className="font-display text-xl sm:text-2xl font-black text-white mt-1">
                    A bola é sua, {userActorName}!
                  </h3>
                  <p className="text-xs text-zinc-300 max-w-md">
                    Lance decisivo em andamento! Escolha como intervir na jogada para influenciar o placar:
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 w-full max-w-xl">
                  {playerProfile?.position === 'GOL' ? (
                    <>
                      {/* Goleiro Opção 1: Defesa de Chute */}
                      <button
                        type="button"
                        onClick={() => setActiveMoment('goalkeeper_shot')}
                        className="p-3 rounded-xl bg-gradient-to-br from-emerald-950/80 to-zinc-900 border-2 border-emerald-500/40 hover:border-emerald-400 hover:scale-[1.02] transition flex flex-col items-center text-center gap-1.5 cursor-pointer shadow-lg group"
                      >
                        <span className="text-2xl p-1.5 rounded-xl bg-emerald-500/20 group-hover:scale-110 transition">🧤</span>
                        <div>
                          <h4 className="text-xs font-black text-white">Defender Chute</h4>
                          <p className="text-[10px] text-zinc-400">Fechar o ângulo</p>
                        </div>
                        <span className="text-[9px] font-black uppercase text-emerald-400 bg-emerald-500/20 px-2 py-0.2 rounded-full mt-auto">
                          Reflexo
                        </span>
                      </button>

                      {/* Goleiro Opção 2: Saída 1x1 */}
                      <button
                        type="button"
                        onClick={() => setActiveMoment('goalkeeper_rush')}
                        className="p-3 rounded-xl bg-gradient-to-br from-amber-950/80 to-zinc-900 border-2 border-amber-500/40 hover:border-amber-400 hover:scale-[1.02] transition flex flex-col items-center text-center gap-1.5 cursor-pointer shadow-lg group"
                      >
                        <span className="text-2xl p-1.5 rounded-xl bg-amber-500/20 group-hover:scale-110 transition">⚡</span>
                        <div>
                          <h4 className="text-xs font-black text-white">Saída 1x1</h4>
                          <p className="text-[10px] text-zinc-400">Abafar o atacante</p>
                        </div>
                        <span className="text-[9px] font-black uppercase text-amber-400 bg-amber-500/20 px-2 py-0.2 rounded-full mt-auto">
                          Coragem
                        </span>
                      </button>

                      {/* Goleiro Opção 3: Cruzamento / Bola Aérea */}
                      <button
                        type="button"
                        onClick={() => setActiveMoment('goalkeeper_cross')}
                        className="p-3 rounded-xl bg-gradient-to-br from-blue-950/80 to-zinc-900 border-2 border-blue-500/40 hover:border-blue-400 hover:scale-[1.02] transition flex flex-col items-center text-center gap-1.5 cursor-pointer shadow-lg group"
                      >
                        <span className="text-2xl p-1.5 rounded-xl bg-blue-500/20 group-hover:scale-110 transition">☁️</span>
                        <div>
                          <h4 className="text-xs font-black text-white">Cruzamento</h4>
                          <p className="text-[10px] text-zinc-400">Pegar ou espalmar</p>
                        </div>
                        <span className="text-[9px] font-black uppercase text-blue-400 bg-blue-500/20 px-2 py-0.2 rounded-full mt-auto">
                          Tempo de Bola
                        </span>
                      </button>

                      {/* Goleiro Opção 4: Reposição Longa */}
                      <button
                        type="button"
                        onClick={() => setActiveMoment('swipe_play')}
                        className="p-3 rounded-xl bg-gradient-to-br from-purple-950/80 to-zinc-900 border-2 border-purple-500/40 hover:border-purple-400 hover:scale-[1.02] transition flex flex-col items-center text-center gap-1.5 cursor-pointer shadow-lg group"
                      >
                        <span className="text-2xl p-1.5 rounded-xl bg-purple-500/20 group-hover:scale-110 transition">👟</span>
                        <div>
                          <h4 className="text-xs font-black text-white">Reposição Desenhada</h4>
                          <p className="text-[10px] text-zinc-400">Deslize e arme o contra-ataque</p>
                        </div>
                        <span className="text-[9px] font-black uppercase text-purple-400 bg-purple-500/20 px-2 py-0.2 rounded-full mt-auto">
                          Passe Longo
                        </span>
                      </button>
                    </>
                  ) : (['ZAG', 'LD', 'LE', 'VOL'].includes(playerProfile?.position || '') || playerProfile?.tacticalStance === 'defend') ? (
                    <>
                      {/* Defensor Opção 1: Desarme 1x1 */}
                      <button
                        type="button"
                        onClick={() => setActiveMoment('defense_tackle')}
                        className="p-3 rounded-xl bg-gradient-to-br from-emerald-950/80 to-zinc-900 border-2 border-emerald-500/40 hover:border-emerald-400 hover:scale-[1.02] transition flex flex-col items-center text-center gap-1.5 cursor-pointer shadow-lg group"
                      >
                        <span className="text-2xl p-1.5 rounded-xl bg-emerald-500/20 group-hover:scale-110 transition">🛡️</span>
                        <div>
                          <h4 className="text-xs font-black text-white">Desarme 1x1</h4>
                          <p className="text-[10px] text-zinc-400">Bote na bola</p>
                        </div>
                        <span className="text-[9px] font-black uppercase text-emerald-400 bg-emerald-500/20 px-2 py-0.2 rounded-full mt-auto">
                          Dividida
                        </span>
                      </button>

                      {/* Defensor Opção 2: Interceptação */}
                      <button
                        type="button"
                        onClick={() => setActiveMoment('defense_interception')}
                        className="p-3 rounded-xl bg-gradient-to-br from-blue-950/80 to-zinc-900 border-2 border-blue-500/40 hover:border-blue-400 hover:scale-[1.02] transition flex flex-col items-center text-center gap-1.5 cursor-pointer shadow-lg group"
                      >
                        <span className="text-2xl p-1.5 rounded-xl bg-blue-500/20 group-hover:scale-110 transition">⚡</span>
                        <div>
                          <h4 className="text-xs font-black text-white">Interceptação</h4>
                          <p className="text-[10px] text-zinc-400">Ler a linha de passe</p>
                        </div>
                        <span className="text-[9px] font-black uppercase text-blue-400 bg-blue-500/20 px-2 py-0.2 rounded-full mt-auto">
                          Posicionamento
                        </span>
                      </button>

                      {/* Defensor Opção 3: Duelo Aéreo */}
                      <button
                        type="button"
                        onClick={() => setActiveMoment('defense_aerial')}
                        className="p-3 rounded-xl bg-gradient-to-br from-amber-950/80 to-zinc-900 border-2 border-amber-500/40 hover:border-amber-400 hover:scale-[1.02] transition flex flex-col items-center text-center gap-1.5 cursor-pointer shadow-lg group"
                      >
                        <span className="text-2xl p-1.5 rounded-xl bg-amber-500/20 group-hover:scale-110 transition">✈️</span>
                        <div>
                          <h4 className="text-xs font-black text-white">Corte no Alto</h4>
                          <p className="text-[10px] text-zinc-400">Cabeceio defensivo</p>
                        </div>
                        <span className="text-[9px] font-black uppercase text-amber-400 bg-amber-500/20 px-2 py-0.2 rounded-full mt-auto">
                          Impulsão
                        </span>
                      </button>

                      {/* Defensor Opção 4: Subida / Chute Longo */}
                      <button
                        type="button"
                        onClick={() => setActiveMoment('continuity_play')}
                        className="p-3 rounded-xl bg-gradient-to-br from-rose-950/80 to-zinc-900 border-2 border-rose-500/40 hover:border-rose-400 hover:scale-[1.02] transition flex flex-col items-center text-center gap-1.5 cursor-pointer shadow-lg group"
                      >
                        <span className="text-2xl p-1.5 rounded-xl bg-rose-500/20 group-hover:scale-110 transition">🚀</span>
                        <div>
                          <h4 className="text-xs font-black text-white">Saída em Continuidade</h4>
                          <p className="text-[10px] text-zinc-400">Combo sem a bola resetar</p>
                        </div>
                        <span className="text-[9px] font-black uppercase text-rose-400 bg-rose-500/20 px-2 py-0.2 rounded-full mt-auto">
                          Apoio
                        </span>
                      </button>
                    </>
                  ) : (
                    <>
                      {/* Destaque Arena 2D Phaser (Chutar ou Tocar com Impedimento) */}
                      <button
                        type="button"
                        onClick={() => setActiveMoment('phaser_arena')}
                        className="col-span-2 sm:col-span-4 p-3 rounded-xl bg-gradient-to-r from-emerald-950 via-teal-950/90 to-cyan-950/80 border-2 border-emerald-400/70 hover:border-emerald-300 hover:scale-[1.01] transition flex items-center justify-between gap-3 cursor-pointer shadow-lg group"
                      >
                        <div className="flex items-center gap-3 text-left">
                          <span className="text-2xl p-2 rounded-xl bg-emerald-500/20 group-hover:scale-110 transition">🏟️</span>
                          <div>
                            <h4 className="text-xs sm:text-sm font-black text-white">Arena 2D Jogável (Phaser 3)</h4>
                            <p className="text-[10px] sm:text-xs text-emerald-200/80">
                              Chute direto ou toque para o parceiro respeitando a linha de impedimento
                            </p>
                          </div>
                        </div>
                        <span className="text-[9px] font-black uppercase text-zinc-950 bg-emerald-400 px-2.5 py-1 rounded-full shrink-0">
                          Jogar 2D
                        </span>
                      </button>

                      {/* Onda A: física / continuidade / deslize */}
                      <button
                        type="button"
                        onClick={() => setActiveMoment('moment_play')}
                        className="p-3 rounded-xl bg-gradient-to-br from-cyan-950/80 to-zinc-900 border-2 border-cyan-500/50 hover:border-cyan-300 hover:scale-[1.02] transition flex flex-col items-center text-center gap-1.5 cursor-pointer shadow-lg"
                      >
                        <span className="text-2xl p-1.5 rounded-xl bg-cyan-500/20">🎯</span>
                        <div>
                          <h4 className="text-xs font-black text-white">Chutes e Passes</h4>
                          <p className="text-[10px] text-zinc-400">18 tipos com física da bola</p>
                        </div>
                        <span className="text-[9px] font-black uppercase text-cyan-300 bg-cyan-500/20 px-2 py-0.2 rounded-full mt-auto">Física</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveMoment('continuity_play')}
                        className="p-3 rounded-xl bg-gradient-to-br from-amber-950/80 to-zinc-900 border-2 border-amber-500/50 hover:border-amber-300 hover:scale-[1.02] transition flex flex-col items-center text-center gap-1.5 cursor-pointer shadow-lg"
                      >
                        <span className="text-2xl p-1.5 rounded-xl bg-amber-500/20">🔁</span>
                        <div>
                          <h4 className="text-xs font-black text-white">Continuidade</h4>
                          <p className="text-[10px] text-zinc-400">Combo sem a bola resetar</p>
                        </div>
                        <span className="text-[9px] font-black uppercase text-amber-300 bg-amber-500/20 px-2 py-0.2 rounded-full mt-auto">Combo x3</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveMoment('swipe_play')}
                        className="p-3 rounded-xl bg-gradient-to-br from-fuchsia-950/80 to-zinc-900 border-2 border-fuchsia-500/50 hover:border-fuchsia-300 hover:scale-[1.02] transition flex flex-col items-center text-center gap-1.5 cursor-pointer shadow-lg"
                      >
                        <span className="text-2xl p-1.5 rounded-xl bg-fuchsia-500/20">👆</span>
                        <div>
                          <h4 className="text-xs font-black text-white">Deslize Contínuo</h4>
                          <p className="text-[10px] text-zinc-400">Desenhe a jogada com o dedo</p>
                        </div>
                        <span className="text-[9px] font-black uppercase text-fuchsia-300 bg-fuchsia-500/20 px-2 py-0.2 rounded-full mt-auto">Deslize</span>
                      </button>

                      {/* Pênalti: cobrador oficial cobra na marca da cal */}
                      {(playerProfile?.isPenaltyTaker || userClub.penaltyTakerPlayerId === playerProfile?.id) && (
                        <button
                          type="button"
                          onClick={() => setActiveMoment('penalty_minigame')}
                          className="p-3 rounded-xl bg-gradient-to-br from-yellow-950/80 to-zinc-900 border-2 border-yellow-500/60 hover:border-yellow-300 hover:scale-[1.02] transition flex flex-col items-center text-center gap-1.5 cursor-pointer shadow-lg group"
                        >
                          <span className="text-2xl p-1.5 rounded-xl bg-yellow-500/20 group-hover:scale-110 transition">🎯</span>
                          <div>
                            <h4 className="text-xs font-black text-white">Pênalti</h4>
                            <p className="text-[10px] text-zinc-400">Você é o cobrador oficial</p>
                          </div>
                          <span className="text-[9px] font-black uppercase text-yellow-300 bg-yellow-500/20 px-2 py-0.2 rounded-full mt-auto">
                            Marca da cal
                          </span>
                        </button>
                      )}

                      {/* Atacante Opção 1: Cara a cara no gol */}
                      <button
                        type="button"
                        onClick={() => setActiveMoment('inside_box_minigame')}
                        className="p-3 rounded-xl bg-gradient-to-br from-rose-950/80 to-zinc-900 border-2 border-rose-500/40 hover:border-rose-400 hover:scale-[1.02] transition flex flex-col items-center text-center gap-1.5 cursor-pointer shadow-lg group"
                      >
                        <span className="text-2xl p-1.5 rounded-xl bg-rose-500/20 group-hover:scale-110 transition">⚡</span>
                        <div>
                          <h4 className="text-xs font-black text-white">Cara a Cara</h4>
                          <p className="text-[10px] text-zinc-400">Na cara do gol</p>
                        </div>
                        <span className="text-[9px] font-black uppercase text-rose-400 bg-rose-500/20 px-2 py-0.2 rounded-full mt-auto">
                          Finalização
                        </span>
                      </button>

                      {/* Atacante Opção 2: Falta com Barreira ou Chute de Longe */}
                      <button
                        type="button"
                        onClick={() => setActiveMoment(Math.random() < 0.5 ? 'free_kick_minigame' : 'long_shot_minigame')}
                        className="p-3 rounded-xl bg-gradient-to-br from-amber-950/80 to-zinc-900 border-2 border-amber-500/40 hover:border-amber-400 hover:scale-[1.02] transition flex flex-col items-center text-center gap-1.5 cursor-pointer shadow-lg group"
                      >
                        <span className="text-2xl p-1.5 rounded-xl bg-amber-500/20 group-hover:scale-110 transition">🎯</span>
                        <div>
                          <h4 className="text-xs font-black text-white">Falta / Bomba</h4>
                          <p className="text-[10px] text-zinc-400">Bola com curva</p>
                        </div>
                        <span className="text-[9px] font-black uppercase text-amber-400 bg-amber-500/20 px-2 py-0.2 rounded-full mt-auto">
                          Efeito NSS
                        </span>
                      </button>

                      {/* Atacante Opção 3: Passe Enfiado ou Cabeceio */}
                      <button
                        type="button"
                        onClick={() => setActiveMoment(Math.random() < 0.4 ? 'header_minigame' : 'pass_minigame')}
                        className="p-3 rounded-xl bg-gradient-to-br from-emerald-950/80 to-zinc-900 border-2 border-emerald-500/40 hover:border-emerald-400 hover:scale-[1.02] transition flex flex-col items-center text-center gap-1.5 cursor-pointer shadow-lg group"
                      >
                        <span className="text-2xl p-1.5 rounded-xl bg-emerald-500/20 group-hover:scale-110 transition">👟</span>
                        <div>
                          <h4 className="text-xs font-black text-white">Passe / Cabeceio</h4>
                          <p className="text-[10px] text-zinc-400">Assistência genial</p>
                        </div>
                        <span className="text-[9px] font-black uppercase text-emerald-400 bg-emerald-500/20 px-2 py-0.2 rounded-full mt-auto">
                          Visão
                        </span>
                      </button>

                      {/* Atacante Opção 4: Drible 1x1 */}
                      <button
                        type="button"
                        onClick={() => setActiveMoment('dribble_minigame')}
                        className="p-3 rounded-xl bg-gradient-to-br from-blue-950/80 to-zinc-900 border-2 border-blue-500/40 hover:border-blue-400 hover:scale-[1.02] transition flex flex-col items-center text-center gap-1.5 cursor-pointer shadow-lg group"
                      >
                        <span className="text-2xl p-1.5 rounded-xl bg-blue-500/20 group-hover:scale-110 transition">
                          🕺
                        </span>
                        <div>
                          <h4 className="text-xs font-black text-white">
                            Drible no 1x1
                          </h4>
                          <p className="text-[10px] text-zinc-400">
                            Finta e caneta
                          </p>
                        </div>
                        <span className="text-[9px] font-black uppercase text-blue-400 bg-blue-500/20 px-2 py-0.2 rounded-full mt-auto">
                          Habilidade
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            ) : activeMoment === 'phaser_arena' ? (
              <div className="flex-1 min-h-0 flex flex-col items-center justify-start overflow-y-auto py-1">
                <PhaserPitchMinigame
                  mode="match_clutch"
                  title="Lance Decisivo — Arena 2D"
                  divisionOverride={matchDivision}
                  opponentOverall={oppOverallAvg}
                  onGoal={(viaPass) => (viaPass ? handleCompletePassMinigame(0.4) : handleScoreGoalMinigame(0.4))}
                  onMiss={handleMissMinigame}
                  onOffside={handlePhaserOffside}
                  onClose={handleMissMinigame}
                  matchInfo={{
                    minute,
                    oppClubName: isUserHome ? awayClub.name : homeClub.name,
                    currentScore: `${homeScore} x ${awayScore}`,
                  }}
                />
              </div>
            ) : activeMoment === 'moment_play' || activeMoment === 'continuity_play' || activeMoment === 'swipe_play' ? (
              <div className="flex-1 min-h-0 overflow-y-auto py-1">
                <MomentPlayMinigame
                  mode="match_clutch"
                  initialPlayMode={activeMoment === 'continuity_play' ? 'continuity' : activeMoment === 'swipe_play' ? 'swipe' : 'moment'}
                  seed={`${fixture.id}-min-${minute}`}
                  attributes={{ ...(playerProfile?.attributes ?? {}), overall: playerProfile?.overall }}
                  opponentOverall={oppOverallAvg}
                  homeColor={userClub.primaryColor}
                  awayColor={oppClub.primaryColor}
                  playerInitials={String(playerProfile?.jerseyNumber || 10)}
                  onResult={handleMomentPlayResult}
                  onClose={handleMissMinigame}
                />
              </div>
            ) : activeMoment === 'free_kick_minigame' ? (
              <div className="flex-1 flex flex-col justify-center">
                <NSSFreeKickMinigame
                  mode="match_clutch"
                  divisionOverride={matchDivision}
                  opponentOverall={oppOverallAvg}
                  onScoreGoal={handleScoreGoalMinigame}
                  onMiss={handleMissMinigame}
                  matchInfo={{
                    minute,
                    oppClubName: isUserHome ? awayClub.name : homeClub.name,
                    currentScore: `${homeScore} x ${awayScore}`,
                  }}
                />
              </div>
            ) : activeMoment === 'long_shot_minigame' ? (
              <div className="flex-1 flex flex-col justify-center">
                <NSSLongShotMinigame
                  divisionOverride={matchDivision}
                  opponentOverall={oppOverallAvg}
                  onScoreGoal={handleScoreGoalMinigame}
                  onMiss={handleMissMinigame}
                  matchInfo={{
                    minute,
                    oppClubName: isUserHome ? awayClub.name : homeClub.name,
                    currentScore: `${homeScore} x ${awayScore}`,
                  }}
                />
              </div>
            ) : activeMoment === 'header_minigame' ? (
              <div className="flex-1 flex flex-col justify-center">
                <NSSHeaderMinigame
                  divisionOverride={matchDivision}
                  opponentOverall={oppOverallAvg}
                  onScoreGoal={handleScoreGoalMinigame}
                  onMiss={handleMissMinigame}
                  matchInfo={{
                    minute,
                    oppClubName: isUserHome ? awayClub.name : homeClub.name,
                    currentScore: `${homeScore} x ${awayScore}`,
                  }}
                />
              </div>
            ) : activeMoment === 'inside_box_minigame' ? (
              <div className="flex-1 flex flex-col justify-center">
                <NSSInsideBoxMinigame
                  divisionOverride={matchDivision}
                  opponentOverall={oppOverallAvg}
                  onScoreGoal={handleScoreGoalMinigame}
                  onMiss={handleMissMinigame}
                  matchInfo={{
                    minute,
                    oppClubName: isUserHome ? awayClub.name : homeClub.name,
                    currentScore: `${homeScore} x ${awayScore}`,
                  }}
                />
              </div>
            ) : activeMoment === 'defense_minigame' ? (
              <div className="flex-1 flex flex-col justify-center">
                <NSSDefenseMinigame
                  divisionOverride={matchDivision}
                  opponentOverall={oppOverallAvg}
                  onDefendSuccess={handleDefendSuccessMinigame}
                  onDefendFail={handleDefendFailMinigame}
                  matchInfo={{
                    minute,
                    oppClubName: isUserHome ? awayClub.name : homeClub.name,
                    currentScore: `${homeScore} x ${awayScore}`,
                  }}
                />
              </div>
            ) : activeMoment === 'penalty_minigame' ? (
              <div className="flex-1 flex flex-col justify-center">
                <NSSPenaltyMinigame
                  mode="match_clutch"
                  divisionOverride={matchDivision}
                  opponentOverall={oppOverallAvg}
                  onScoreGoal={handleScoreGoalMinigame}
                  onMiss={handleMissMinigame}
                  matchInfo={{
                    minute,
                    oppClubName: isUserHome ? awayClub.name : homeClub.name,
                    currentScore: `${homeScore} x ${awayScore}`,
                  }}
                />
              </div>
            ) : activeMoment === 'pass_minigame' ? (
              <div className="flex-1 flex flex-col justify-center">
                <NSSPassMinigame
                  mode="match_clutch"
                  divisionOverride={matchDivision}
                  opponentOverall={oppOverallAvg}
                  onCompletePass={handleCompletePassMinigame}
                  onInterception={handleMissMinigame}
                  teammateName="Atacante"
                />
              </div>
            ) : activeMoment === 'dribble_minigame' ? (
              <div className="flex-1 flex flex-col justify-center">
                <DribbleMinigame
                  mode="match_clutch"
                  divisionOverride={matchDivision}
                  opponentOverall={oppOverallAvg}
                  onDribbleSuccess={handleDribbleSuccessMinigame}
                  onDribbleFail={handleDribbleFailMinigame}
                  onAdvanceToShot={handleAdvanceFromDribbleToShot}
                  defenderName={isUserHome ? (awayClub.roster?.[2]?.name || 'Zagueiro Central') : (homeClub.roster?.[2]?.name || 'Zagueiro Central')}
                  defenderRating={isUserHome ? (awayClub.roster?.[2]?.overall || 72) : (homeClub.roster?.[2]?.overall || 72)}
                />
              </div>
            ) : activeMoment === 'goalkeeper_shot' || activeMoment === 'goalkeeper_rush' || activeMoment === 'goalkeeper_cross' ? (
              <div className="flex-1 flex flex-col justify-center">
                <GoalkeeperMinigame
                  variant={activeMoment === 'goalkeeper_shot' ? 'shot_save' : activeMoment === 'goalkeeper_rush' ? 'rush_1v1' : 'cross_catch'}
                  divisionOverride={matchDivision}
                  opponentOverall={oppOverallAvg}
                  playerName={userActorName}
                  playerReflexes={playerProfile?.attributes?.elasticity || playerProfile?.attributes?.gkReflexes || 75}
                  playerPositioning={playerProfile?.attributes?.positioning || 75}
                  onResult={handleGoalkeeperResult}
                  onCancel={handleSkipDefensiveMoment}
                />
              </div>
            ) : activeMoment === 'defense_tackle' || activeMoment === 'defense_interception' || activeMoment === 'defense_aerial' ? (
              <div className="flex-1 flex flex-col justify-center">
                <DefenseMinigame
                  variant={activeMoment === 'defense_tackle' ? 'tackle_1v1' : activeMoment === 'defense_interception' ? 'interception' : 'aerial_duel'}
                  divisionOverride={matchDivision}
                  opponentOverall={oppOverallAvg}
                  playerName={userActorName}
                  playerTackling={playerProfile?.attributes?.tackling || 75}
                  playerHeading={playerProfile?.attributes?.heading || 75}
                  playerJumping={playerProfile?.attributes?.jumping || 75}
                  playerPositioning={playerProfile?.attributes?.positioning || 75}
                  onResult={handleDefenseResult}
                  onCancel={handleSkipDefensiveMoment}
                />
              </div>
            ) : (
              <div className="flex-1 flex flex-col justify-between bg-emerald-950/40 rounded-2xl border border-emerald-900/50 p-3 relative overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-400 font-bold mb-2">
                  <div className="flex items-center gap-1 bg-black/40 p-0.5 rounded-xl border border-emerald-800/80">
                    <button
                      type="button"
                      onClick={() => setViewTab('radar')}
                      className={`px-2.5 py-1 rounded-lg text-[10px] uppercase font-black transition-colors cursor-pointer ${
                        viewTab === 'radar' ? 'bg-emerald-500 text-zinc-950 shadow-sm' : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      ⚽ Radar 2D
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewTab('lineups')}
                      className={`px-2.5 py-1 rounded-lg text-[10px] uppercase font-black transition-colors cursor-pointer ${
                        viewTab === 'lineups' ? 'bg-emerald-500 text-zinc-950 shadow-sm' : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      👥 Escalações (11x11)
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-[11px] font-mono text-emerald-300">
                      Posse: {matchStats.possessionHome}% x {100 - matchStats.possessionHome}%
                    </span>
                    <span className="text-zinc-600">·</span>
                    <span className="text-[11px] font-mono text-amber-400 font-bold flex items-center gap-1">
                      <span>🚩 Impedimentos:</span>
                      <span>{homeOffsides} x {awayOffsides}</span>
                    </span>
                  </div>
                </div>

                {/* Badges de Habilidades Épicas Ativas */}
                {mode === 'player' && playerProfile?.unlockedEpicSkills && playerProfile.unlockedEpicSkills.length > 0 && (
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
                    {playerProfile.unlockedEpicSkills.map((sk) => (
                      <span 
                        key={sk}
                        className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 shrink-0 flex items-center gap-1 shadow-sm"
                      >
                        <Sparkles className="w-2.5 h-2.5 text-purple-400" />
                        {sk === 'epic_trivela' ? 'Trivela Fatal' :
                         sk === 'epic_canhota_fogo' ? 'Canhota de Fogo' :
                         sk === 'epic_aura_ouro' ? 'Aura The Best' :
                         sk === 'epic_teleguiado' ? 'Passe Teleguiado' :
                         sk === 'epic_frieza' ? 'Frieza Glacial' : 'Segundo Pulmão'}
                      </span>
                    ))}
                  </div>
                )}

                {/* VISÃO 1: Canvas 2D do Campo com os 22 Jogadores */}
                {viewTab === 'radar' ? (
                  <div className="flex-1 flex flex-col items-center justify-center relative">
                    {mode === 'manager' && (
                      <ChibiCharacter
                        action={isFinished ? 'comemoracao' : isPlaying ? 'corrida' : 'respiracao'}
                        className="pointer-events-none absolute bottom-5 left-1 z-10 h-20 w-10 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.55)]"
                        label="Seu chibi treinador à beira do campo"
                      />
                    )}
                    <canvas
                      ref={canvasRef}
                      onClick={() => {
                        if (goalCutsceneRef.current) {
                          goalCutsceneRef.current = skipGoalCutscene(goalCutsceneRef.current);
                        }
                      }}
                      width={320}
                      height={150}
                      className="w-full max-w-[340px] h-[140px] rounded-xl border border-emerald-800 shadow-md"
                    />
                    <span className="text-[10px] text-emerald-400/80 font-bold mt-1">
                      🟢 {11 - (isUserHome && userSentOff ? 1 : 0)} {homeClub.shortName} x {11 - (!isUserHome && userSentOff ? 1 : 0)} {awayClub.shortName} • Anel dourado = você
                    </span>
                  </div>
                ) : (
                  /* VISÃO 2: Escalações Titulares 11x11 */
                  <div className="flex-1 grid grid-cols-2 gap-2 overflow-y-auto max-h-[170px] pr-1 py-1">
                    {/* 11 Titulares Mandante */}
                    <div className="space-y-1">
                      <span className="text-[10px] font-black uppercase text-emerald-400 block border-b border-emerald-900/60 pb-0.5">
                        {homeClub.shortName} (Titulares)
                      </span>
                      {homeLineup.map((p) => (
                        <div
                          key={p.id}
                          className={`flex items-center justify-between px-1.5 py-0.5 rounded text-[10px] ${
                            p.isUser ? 'bg-emerald-500/20 text-emerald-300 font-black border border-emerald-500/50' : 'text-zinc-300 hover:bg-secondary/40'
                          }`}
                        >
                          <span className="font-mono text-muted-foreground mr-1">#{p.number}</span>
                          <span className="truncate flex-1 font-semibold">{p.name}</span>
                          {p.isCaptain && <span className="ml-1 text-[8px] bg-amber-400 text-zinc-950 px-1 rounded font-black" title="Capitão">C</span>}
                          {p.isPenalty && <span className="ml-0.5 text-[9px]" title="Cobrador de Pênaltis">🎯</span>}
                          {p.isFreeKick && <span className="ml-0.5 text-[9px]" title="Cobrador de Faltas">☄️</span>}
                          <span className="text-muted-foreground ml-1 font-mono">{p.position}</span>
                          {p.isUser && <span className="ml-1 text-[8px] bg-emerald-500 text-zinc-950 px-1 rounded font-black">VOCÊ</span>}
                        </div>
                      ))}
                    </div>

                    {/* 11 Titulares Visitante */}
                    <div className="space-y-1 border-l border-emerald-900/40 pl-2">
                      <span className="text-[10px] font-black uppercase text-blue-400 block border-b border-emerald-900/60 pb-0.5">
                        {awayClub.shortName} (Titulares)
                      </span>
                      {awayLineup.map((p) => (
                        <div
                          key={p.id}
                          className={`flex items-center justify-between px-1.5 py-0.5 rounded text-[10px] ${
                            p.isUser ? 'bg-emerald-500/20 text-emerald-300 font-black border border-emerald-500/50' : 'text-zinc-300 hover:bg-secondary/40'
                          }`}
                        >
                          <span className="font-mono text-muted-foreground mr-1">#{p.number}</span>
                          <span className="truncate flex-1 font-semibold">{p.name}</span>
                          {p.isCaptain && <span className="ml-1 text-[8px] bg-amber-400 text-zinc-950 px-1 rounded font-black" title="Capitão">C</span>}
                          {p.isPenalty && <span className="ml-0.5 text-[9px]" title="Cobrador de Pênaltis">🎯</span>}
                          {p.isFreeKick && <span className="ml-0.5 text-[9px]" title="Cobrador de Faltas">☄️</span>}
                          <span className="text-muted-foreground ml-1 font-mono">{p.position}</span>
                          {p.isUser && <span className="ml-1 text-[8px] bg-emerald-500 text-zinc-950 px-1 rounded font-black">VOCÊ</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Controles de Estratégia Tática em Tempo Real */}
                <div className="pt-2 border-t border-emerald-900/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <span className="text-muted-foreground font-semibold text-[11px]">
                    {mode === 'manager' ? 'Estratégia do Treinador:' : 'Instrução Tática do Jogador:'}
                  </span>
                  
                  <div className="flex items-center gap-1 flex-wrap">
                    <button
                      type="button"
                      disabled={isFinished}
                      onClick={() => setTacticPosture('defensive')}
                      className={`px-2 py-1 rounded-lg font-bold text-[10px] uppercase enabled:cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                        tacticPosture === 'defensive' ? 'bg-amber-500 text-zinc-950 font-black shadow-sm' : 'bg-secondary text-muted-foreground enabled:hover:text-foreground'
                      }`}
                      title="Linha de 5: -35% de gols sofridos e -30% de chances criadas"
                    >
                      🛡️ Retranca
                    </button>

                    <button
                      type="button"
                      disabled={isFinished}
                      onClick={() => setTacticPosture('counter')}
                      className={`px-2 py-1 rounded-lg font-bold text-[10px] uppercase enabled:cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                        tacticPosture === 'counter' ? 'bg-blue-600 text-white font-black shadow-sm' : 'bg-secondary text-muted-foreground enabled:hover:text-foreground'
                      }`}
                      title="Contra-ataque: +10% de chances criadas e -15% de gols sofridos"
                    >
                      🎯 Contra-Ataque
                    </button>

                    <button
                      type="button"
                      disabled={isFinished}
                      onClick={() => setTacticPosture('balanced')}
                      className={`px-2 py-1 rounded-lg font-bold text-[10px] uppercase enabled:cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                        tacticPosture === 'balanced' ? 'bg-emerald-500 text-zinc-950 font-black shadow-sm' : 'bg-secondary text-muted-foreground enabled:hover:text-foreground'
                      }`}
                      title="Transições normais equilibradas"
                    >
                      ⚖️ Equilibrado
                    </button>

                    <button
                      type="button"
                      disabled={isFinished}
                      onClick={() => setTacticPosture('possession')}
                      className={`px-2 py-1 rounded-lg font-bold text-[10px] uppercase enabled:cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                        tacticPosture === 'possession' ? 'bg-purple-600 text-white font-black shadow-sm' : 'bg-secondary text-muted-foreground enabled:hover:text-foreground'
                      }`}
                      title="Posse: 68% de posse, +5% de chances criadas e -20% de gols sofridos"
                    >
                      🪄 Posse / Tiki-Taka
                    </button>

                    <button
                      type="button"
                      disabled={isFinished}
                      onClick={() => setTacticPosture('attacking')}
                      className={`px-2 py-1 rounded-lg font-bold text-[10px] uppercase enabled:cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
                        tacticPosture === 'attacking' ? 'bg-rose-500 text-zinc-950 font-black shadow-sm' : 'bg-secondary text-muted-foreground enabled:hover:text-foreground'
                      }`}
                      title="Pressão total: +35% de chances criadas, mas +25% de gols sofridos"
                    >
                      ⚡ Pressão Total
                    </button>

                    {/* Botão Oficial de Substituição Durante a Partida (Até 5 por jogo) */}
                    <button
                      onClick={() => {
                        setIsPlaying(false);
                        setIsSubModalOpen(true);
                      }}
                      disabled={subsLeft <= 0 || isFinished}
                      className={`px-2.5 py-1 rounded-lg font-black text-[10px] uppercase cursor-pointer transition-all flex items-center gap-1 ml-auto ${
                        subsLeft > 0 && !isFinished 
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md active:scale-95' 
                          : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                      }`}
                      title="Fazer substituição de atleta no jogo"
                    >
                      🔄 Substituir ({subsLeft})
                    </button>
                  </div>
                </div>

              </div>
            )}
          </div>

          {/* Coluna da Direita: Feed de Lances e Comentários Minuto a Minuto */}
          <div className="p-4 rounded-2xl bg-secondary/50 border border-border flex flex-col justify-between overflow-hidden">
            <div className="flex items-center justify-between border-b border-border pb-2 mb-2">
              <span className="text-xs font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-emerald-500" />
                Transmissão Ao Vivo
              </span>
              <span className="text-[10px] text-muted-foreground font-semibold">Rádio & TV</span>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 no-scrollbar max-h-[220px]">
              {comments.map((comm, idx) => (
                <div
                  key={idx}
                  className={`p-2.5 rounded-xl text-xs leading-relaxed transition-all ${
                    comm.type === 'goal'
                      ? 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 font-bold'
                      : comm.type === 'chance'
                      ? 'bg-amber-500/15 border border-amber-500/30 text-amber-300 font-semibold'
                      : comm.type === 'card'
                      ? 'bg-rose-500/15 border border-rose-500/30 text-rose-300'
                      : 'bg-card/70 border border-border text-foreground'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-0.5">
                    <span className="font-mono text-[10px] font-bold text-muted-foreground">
                      {comm.minute}&apos;
                    </span>
                    {comm.type === 'goal' && <span className="text-emerald-400">⚽ Gol!</span>}
                    {comm.type === 'chance' && <span className="text-amber-400">⚠️ Lance Perigoso</span>}
                    {comm.type === 'card' && (
                      <span className="text-xs font-black">
                        {comm.text.includes('🟥') ? '🟥 Expulsão' : '🟨 Cartão'}
                      </span>
                    )}
                  </div>
                  <p>{comm.text}</p>
                </div>
              ))}
            </div>

            {/* Ações de Fim de Jogo & Estatísticas Detalhadas */}
            {isFinished ? (
              <div className="pt-3 border-t border-border mt-2 space-y-2.5">
                {/* Painel de Estatísticas Finais da Partida */}
                <div className="p-3 rounded-xl bg-zinc-950/90 border border-zinc-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between border-b border-zinc-800 pb-1.5">
                    <span className="font-bold text-white uppercase text-[10px] tracking-wider">
                      📊 Estatísticas do Jogo
                    </span>
                    <span className="text-[10px] text-emerald-400 font-bold">
                      Craque da Partida: {previewMvpName} ⭐ ({previewMvpId ? previewRatings[previewMvpId]?.toFixed(1) : '-'})
                    </span>
                  </div>

                  {/* Posse de bola */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-zinc-300 font-semibold">
                      <span>{homeClub.shortName} {matchStats.possessionHome}%</span>
                      <span className="text-zinc-500">Posse de Bola</span>
                      <span>{100 - matchStats.possessionHome}% {awayClub.shortName}</span>
                    </div>
                    <div className="h-1.5 w-full bg-zinc-800 rounded-full overflow-hidden flex">
                      <div className="h-full bg-emerald-500" style={{ width: `${matchStats.possessionHome}%` }} />
                      <div className="h-full bg-blue-500" style={{ width: `${100 - matchStats.possessionHome}%` }} />
                    </div>
                  </div>

                  {/* Chutes totais e no gol */}
                  <div className="grid grid-cols-3 text-center text-[11px] pt-1 border-t border-zinc-800/60">
                    <span className="font-bold text-zinc-200">{matchStats.shotsHome} ({matchStats.shotsOnTargetHome})</span>
                    <span className="text-zinc-500">Finalizações</span>
                    <span className="font-bold text-zinc-200">{matchStats.shotsAway} ({matchStats.shotsOnTargetAway})</span>
                  </div>

                  {/* Passes certos */}
                  <div className="grid grid-cols-3 text-center text-[11px]">
                    <span className="font-bold text-zinc-200">{matchStats.passesAccHome}%</span>
                    <span className="text-zinc-500">Passes Certos</span>
                    <span className="font-bold text-zinc-200">{matchStats.passesAccAway}%</span>
                  </div>

                  {/* Faltas */}
                  <div className="grid grid-cols-3 text-center text-[11px]">
                    <span className="font-bold text-zinc-200">{matchStats.foulsHome}</span>
                    <span className="text-zinc-500">Faltas</span>
                    <span className="font-bold text-zinc-200">{matchStats.foulsAway}</span>
                  </div>

                  {/* Escanteios e Impedimentos */}
                  <div className="grid grid-cols-3 text-center text-[11px]">
                    <span className="font-bold text-zinc-200">{matchStats.cornersHome} / {homeOffsides}</span>
                    <span className="text-zinc-500">Escanteios / Imp.</span>
                    <span className="font-bold text-zinc-200">{matchStats.cornersAway} / {awayOffsides}</span>
                  </div>
                </div>

              </div>
            ) : (
              <div className="pt-2 border-t border-border mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                <span>{isPlaying ? 'Partida em andamento...' : 'Partida pausada para lance'}</span>
                {mode === 'player' && playerProfile && (
                  <span className="flex items-center gap-2 font-bold text-emerald-400">
                    <span>Fôlego: {staminaAtMinute({ minute, effort: effortLevel, position: playerProfile.position, startEnergy: playerProfile.energy })}%</span>
                    <span className="w-20 h-2 rounded-full bg-zinc-800 overflow-hidden inline-block">
                      <span
                        className="block h-full bg-emerald-500 transition-all"
                        style={{ width: `${staminaAtMinute({ minute, effort: effortLevel, position: playerProfile.position, startEnergy: playerProfile.energy })}%` }}
                      />
                    </span>
                    <span className="text-muted-foreground font-semibold">energia {playerProfile.energy}% · esforço cobra -{EFFORT_ENERGY_COST[effortLevel]} no fim</span>
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* P0 21/12: concluir SEMPRE visível no FIM (antes ficava abaixo da
            dobra na coluna do feed = softlock no aparelho). */}
        {isFinished && (
          <div className="pt-3 mt-1 border-t border-border shrink-0">
            <button
              type="button"
              onClick={handleFinishMatchClick}
              className="w-full py-3.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 transition-transform active:scale-95 cursor-pointer min-h-[52px]"
            >
              <CheckCircle2 className="w-5 h-5" />
              Concluir e Ver Súmula da Rodada
            </button>
          </div>
        )}

        {/* Banner de Revisão do VAR (Impedimento) */}
        {varReviewBanner && (
          <div className="mb-3 p-2.5 rounded-xl bg-amber-500/20 border-2 border-amber-500/50 text-amber-300 text-xs font-black flex items-center justify-center gap-2 animate-pulse shadow-lg">
            <span>{varReviewBanner}</span>
          </div>
        )}

        {/* MODAL SOBREPOSTO DE SUBSTITUIÇÃO DURANTE A PARTIDA */}
        {isSubModalOpen && (
          <div className="absolute inset-0 z-40 bg-zinc-950/95 backdrop-blur-md rounded-3xl p-4 sm:p-6 flex flex-col justify-between animate-in fade-in zoom-in-95 duration-150">
            <div>
              <div className="flex items-center justify-between border-b border-border/80 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-black">
                    🔄
                  </div>
                  <div>
                    <h3 className="font-display text-base sm:text-lg font-black text-foreground">
                      Substituição Tática • {userClub.name}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      {subsLeft} alterações restantes nesta partida. Escolha quem sai e quem entra.
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setIsSubModalOpen(false);
                    setIsPlaying(true);
                  }}
                  className="p-1.5 rounded-full hover:bg-secondary text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-h-[50vh] overflow-y-auto pr-1">
                {/* 1. Escolha quem SAI (Titulares) */}
                <div className="p-3 rounded-2xl bg-secondary/40 border border-border space-y-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-rose-400 block border-b border-border pb-1">
                    1. Selecione o Titular que vai SAIR:
                  </span>
                  <div className="space-y-1.5">
                    {(isUserHome ? homeLineup : awayLineup).map((player) => {
                      const isSelected = subOutPlayerId === player.id;
                      return (
                        <button
                          key={player.id}
                          type="button"
                          onClick={() => setSubOutPlayerId(player.id)}
                          className={`w-full p-2 rounded-xl text-left text-xs transition-all flex items-center justify-between cursor-pointer border ${
                            isSelected
                              ? 'bg-rose-500/20 border-rose-500 text-rose-300 font-bold'
                              : 'bg-card/70 border-border hover:bg-secondary text-foreground'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <span className="font-mono text-muted-foreground">#{player.number}</span>
                            <span className="truncate">{player.name}</span>
                            {player.isUser && <span className="text-[8px] bg-emerald-500 text-zinc-950 px-1 rounded font-black">VOCÊ</span>}
                          </div>
                          <span className="font-mono text-[10px] bg-secondary px-1.5 py-0.5 rounded font-black text-emerald-400">
                            {player.position} • {player.overall} OVR
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Escolha quem ENTRA (Reservas) */}
                <div className="p-3 rounded-2xl bg-secondary/40 border border-border space-y-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400 block border-b border-border pb-1">
                    2. Selecione o Reserva que vai ENTRAR:
                  </span>
                  <div className="space-y-1.5">
                    {(isUserHome ? homeBench : awayBench).map((player) => {
                      const isSelected = subInPlayerId === player.id;
                      return (
                        <button
                          key={player.id}
                          type="button"
                          onClick={() => setSubInPlayerId(player.id)}
                          className={`w-full p-2 rounded-xl text-left text-xs transition-all flex items-center justify-between cursor-pointer border ${
                            isSelected
                              ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 font-bold'
                              : 'bg-card/70 border-border hover:bg-secondary text-foreground'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <span className="truncate">{player.name}</span>
                          </div>
                          <span className="font-mono text-[10px] bg-secondary px-1.5 py-0.5 rounded font-black text-emerald-400">
                            {player.position} • {player.overall} OVR
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Ação de Confirmação da Troca */}
            <div className="pt-3 border-t border-border mt-3 flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground font-medium">
                {subOutPlayerId && subInPlayerId 
                  ? 'Pronto para confirmar a alteração no time!' 
                  : 'Selecione 1 titular e 1 reserva para realizar a troca.'}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsSubModalOpen(false);
                    setIsPlaying(true);
                  }}
                  className="py-2 px-3.5 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground font-bold text-xs cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleExecuteSubstitution}
                  disabled={!subOutPlayerId || !subInPlayerId}
                  className={`py-2 px-4 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer shadow-md ${
                    subOutPlayerId && subInPlayerId
                      ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-emerald-500/20 active:scale-95'
                      : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Confirmar Substituição
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MINIJOGOS DE INTERVALO DO TREINADOR */}
        <TacticalBoardMinigame
          isOpen={isHalfTimeBoardOpen}
          onClose={() => setIsHalfTimeBoardOpen(false)}
          onCompleted={(res) => {
            setIsHalfTimeBoardOpen(false);
            setHalfTimeActionDone(true);
            setComments((c) => [
              { minute: 45, text: `📋 Ajuste na Prancheta executado com sucesso! O elenco volta para o 2º tempo com entrosamento refinado (+${res.entrosamentoBonus}% de entrosamento)!`, type: 'chance' },
              ...c,
            ]);
          }}
        />

        <ManagerSpeechMinigame
          isOpen={isHalfTimeSpeechOpen}
          isHalfTime={true}
          onClose={() => setIsHalfTimeSpeechOpen(false)}
          onCompleted={(res) => {
            setIsHalfTimeSpeechOpen(false);
            setHalfTimeActionDone(true);
            setComments((c) => [
              { minute: 45, text: `🎙️ Discurso de Vestiário eletrizante! Os jogadores voltam com sangue nos olhos para a virada (+${res.moraleGain} de moral)!`, type: 'chance' },
              ...c,
            ]);
          }}
        />

      </div>
    </div>
  );
}