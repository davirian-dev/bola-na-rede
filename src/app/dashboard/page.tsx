'use client';

import { missionBelongsToMode } from '@/engine/missionEngine';
import React, { useState, useEffect, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { useGameStore } from '@/store/gameStore';
import { CustomUserMatchResult, TrainingFocus } from '@/types/game';
import { useIsMounted } from '@/hooks/useIsMounted';
import { useModalDismiss } from '@/hooks/useModalDismiss';
import { AppHeader } from '@/components/layout/AppHeader';
import { DesktopSidebar } from '@/components/layout/DesktopSidebar';
import { MobileBottomNav } from '@/components/layout/MobileBottomNav';
import { PortasPresets } from '@/components/layout/PortasPresets';
import { GuestBanner } from '@/components/layout/GuestBanner';
import { ClubBadge } from '@/components/game/ClubBadge';
import { OverallBadge } from '@/components/game/OverallBadge';
import type { DefenseVariant } from '@/components/match/DefenseMinigame';
import type { GoalkeeperVariant } from '@/components/match/GoalkeeperMinigame';
import PhaserPitchMinigame from '@/components/match/PhaserPitchMinigameLazy';
import { lazyComponent } from '@/components/lazyComponent';
import { evaluateAllRoleMerits, ROLE_ICON, ROLE_LABEL, TeamRoleKind } from '@/engine/roleMerit';
import { coachSignatureLabel } from '@/engine/coachImpact';

// Pesados e sob demanda: fora do JS inicial do dashboard (celular fraco).
const LiveMatchModal = lazyComponent(() => import('@/components/game/LiveMatchModal').then((m) => ({ default: m.LiveMatchModal })), 'partida ao vivo');
const MomentPlayMinigame = lazyComponent(() => import('@/components/game/MomentPlayMinigame').then((m) => ({ default: m.MomentPlayMinigame })), 'lance decisivo');
const FreestyleMinigame = lazyComponent(() => import('@/components/game/FreestyleMinigame').then((m) => ({ default: m.FreestyleMinigame })), 'freestyle');
const NSSPenaltyMinigame = lazyComponent(() => import('@/components/game/NSSPenaltyMinigame').then((m) => ({ default: m.NSSPenaltyMinigame })), 'pênalti');
const NSSFreeKickMinigame = lazyComponent(() => import('@/components/game/NSSFreeKickMinigame').then((m) => ({ default: m.NSSFreeKickMinigame })), 'falta');
const NSSLongShotMinigame = lazyComponent(() => import('@/components/game/NSSLongShotMinigame').then((m) => ({ default: m.NSSLongShotMinigame })), 'bomba de longe');
const NSSInsideBoxMinigame = lazyComponent(() => import('@/components/game/NSSInsideBoxMinigame').then((m) => ({ default: m.NSSInsideBoxMinigame })), 'cara a cara');
const NSSHeaderMinigame = lazyComponent(() => import('@/components/game/NSSHeaderMinigame').then((m) => ({ default: m.NSSHeaderMinigame })), 'cabeceio');
const NSSDefenseMinigame = lazyComponent(() => import('@/components/game/NSSDefenseMinigame').then((m) => ({ default: m.NSSDefenseMinigame })), 'desarme');
const NSSPassMinigame = lazyComponent(() => import('@/components/game/NSSPassMinigame').then((m) => ({ default: m.NSSPassMinigame })), 'passe');
const DribbleMinigame = lazyComponent(() => import('@/components/match/DribbleMinigame').then((m) => ({ default: m.DribbleMinigame })), 'drible 1v1');
const DefenseMinigame = lazyComponent(() => import('@/components/match/DefenseMinigame').then((m) => ({ default: m.DefenseMinigame })), 'defesa pro');
const GoalkeeperMinigame = lazyComponent(() => import('@/components/match/GoalkeeperMinigame').then((m) => ({ default: m.GoalkeeperMinigame })), 'goleiro pro');
const AvatarCreatorModal = lazyComponent(() => import('@/components/game/AvatarCreatorModal').then((m) => ({ default: m.AvatarCreatorModal })), 'editor de avatar');
const CareerCardGenerator = lazyComponent(() => import('@/components/share/CareerCardGenerator').then((m) => ({ default: m.CareerCardGenerator })), 'card de carreira');
// Modais sob demanda: chunk só baixa na primeira abertura (gate no JSX).
const ControversyModal = lazyComponent(() => import('@/components/game/ControversyModal').then((m) => ({ default: m.ControversyModal })), 'coletiva');
const RoundResultModal = lazyComponent(() => import('@/components/game/RoundResultModal').then((m) => ({ default: m.RoundResultModal })), 'resultado da rodada');
const TransferOfferModal = lazyComponent(() => import('@/components/game/TransferOfferModal').then((m) => ({ default: m.TransferOfferModal })), 'proposta de transferência');
const NSSPlayerShopModal = lazyComponent(() => import('@/components/game/NSSPlayerShopModal').then((m) => ({ default: m.NSSPlayerShopModal })), 'loja do atleta');
const CareerShareCardModal = lazyComponent(() => import('@/components/game/CareerShareCardModal').then((m) => ({ default: m.CareerShareCardModal })), 'cartinha da carreira');
const TorcidaFeedModal = lazyComponent(() => import('@/components/game/TorcidaFeedModal').then((m) => ({ default: m.TorcidaFeedModal })), 'rede da torcida');
const AchievementsModal = lazyComponent(() => import('@/components/game/AchievementsModal').then((m) => ({ default: m.AchievementsModal })), 'conquistas');
const NationalTeamModal = lazyComponent(() => import('@/components/game/NationalTeamModal').then((m) => ({ default: m.NationalTeamModal })), 'seleção');
const DilemmaModal = lazyComponent(() => import('@/components/game/DilemmaModal').then((m) => ({ default: m.DilemmaModal })), 'dilema');
const TrophyRoomModal = lazyComponent(() => import('@/components/game/TrophyRoomModal').then((m) => ({ default: m.TrophyRoomModal })), 'sala de troféus');
const VIPStadiumWeatherModal = lazyComponent(() => import('@/components/game/VIPStadiumWeatherModal').then((m) => ({ default: m.VIPStadiumWeatherModal })), 'estádio VIP');
const TacticsBoard = lazyComponent(() => import('@/components/game/TacticsBoard').then((m) => ({ default: m.TacticsBoard })), 'prancheta tática', true);
const RetirementLegacy = lazyComponent(() => import('@/components/game/RetirementLegacy').then((m) => ({ default: m.RetirementLegacy })), 'legado', true);
const ManagerRosterModal = lazyComponent(() => import('@/components/manager/ManagerRosterModal').then((m) => ({ default: m.ManagerRosterModal })), 'elenco do treinador');
const ManagerTacticsModal = lazyComponent(() => import('@/components/manager/ManagerTacticsModal').then((m) => ({ default: m.ManagerTacticsModal })), 'táticas do treinador');
const ManagerTrainingModal = lazyComponent(() => import('@/components/manager/ManagerTrainingModal').then((m) => ({ default: m.ManagerTrainingModal })), 'treino do treinador');
const ManagerTransferModal = lazyComponent(() => import('@/components/manager/ManagerTransferModal').then((m) => ({ default: m.ManagerTransferModal })), 'mercado do treinador');
const ManagerFinancesModal = lazyComponent(() => import('@/components/manager/ManagerFinancesModal').then((m) => ({ default: m.ManagerFinancesModal })), 'finanças do treinador');
const ManagerCareerModal = lazyComponent(() => import('@/components/manager/ManagerCareerModal').then((m) => ({ default: m.ManagerCareerModal })), 'carreira do treinador');
const ManagerDeepModal = lazyComponent(() => import('@/components/manager/ManagerDeepModal').then((m) => ({ default: m.ManagerDeepModal })), 'gestão do treinador');
const TacticalBoardMinigame = lazyComponent(() => import('@/components/manager/TacticalBoardMinigame').then((m) => ({ default: m.TacticalBoardMinigame })), 'prancheta');
const ManagerSpeechMinigame = lazyComponent(() => import('@/components/manager/ManagerSpeechMinigame').then((m) => ({ default: m.ManagerSpeechMinigame })), 'preleção');
import { SaveBackupPanel } from '@/components/game/SaveBackupPanel';
import { CorruptSaveRecovery } from '@/components/game/CorruptSaveRecovery';
import { inspectMainSave } from '@/store/saveFile';
import { SimulateSeasonButton, SimulateUntilDecisionButton, YearSummaryModal } from '@/components/game/SeasonSkip';
import { CareerStoryPanel, InterviewModal } from '@/components/game/CareerStoryPanel';
import { AvatarDisplay } from '@/components/game/AvatarDisplay';
import { Chibi3D } from '@/components/game/Chibi3D';
import { QuickTutorial } from '@/components/onboarding/QuickTutorial';
import { canClaimReward, dailyObjective, dailyReward, dayKey, nextReturnLoop, objectiveDone, type ObjectiveBaseline, type ReturnLoopState } from '@/lib/returnLoop';
import { playWhistle, playKick, playGoal } from '@/lib/soundEffects';
import { LIFESTYLE_CATALOG } from '@/data/lifestyleSeed';
import { DIVISION_LABEL, COMPETITION_LABEL } from '@/data/divisionTabs';
import { calculateCareerScore } from '@/engine/scoringEngine';
import { findNextUserFixture } from '@/engine/calendar';
import { formatCurrency } from '@/lib/calculations';
import { getPlayStyleGoldById } from '@/data/playStylesSeed';
import { getManagerPlayStyleGoldById } from '@/data/managerPlayStylesSeed';
import { getBootById } from '@/data/boots';
import { getBallById } from '@/data/balls';
import { NRG_DRINKS_CATALOG } from '@/data/nssCatalogSeed';
import { EPIC_SKILLS_CATALOG } from '@/data/epicSkillsSeed';
import { NRGType, Position } from '@/types/game';
import { PerformanceIndicator } from '@/components/game/PerformanceIndicator';
import { TRAINABLE_POSITIONS, calculatePositionPenalty } from '@/engine/positionEngine';
import { PositionPackDashboard } from '@/components/game/PositionPackPanel';
import PlayerStatsPanel from '@/components/game/PlayerStatsPanel';
import { buildTrophyCollection, collectionTotal } from '@/engine/trophyCollection';
import { 
  Play, 
  FastForward, 
  Activity, 
  Smile, 
  Flame, 
  Calendar, 
  Users, 
  Trophy, 
  TrendingUp, 
  Database, 
  Sparkles, 
  Coins, 
  Newspaper, 
  ChevronRight, 
  Target, 
  Zap, 
  CheckCircle2, 
  ArrowUpRight,
  Award,
  Mic,
  MessageSquareQuote,
  BarChart3,
  ShoppingBag,
  Briefcase,
  Star,
  Info,
  Swords,
  Globe
} from 'lucide-react';
import confetti from 'canvas-confetti';

const TRAINING_TABS = [
                  { id: 'arena2d', label: '🎯 Treino de chute' },
                  { id: 'penalty', label: '🎯 Pênalti' },
                  { id: 'free_kick', label: '🎯 Falta' },
                  { id: 'long_shot', label: '💥 Bomba 26m' },
                  { id: 'inside_box', label: '⚡ Cara a Cara' },
                  { id: 'header', label: '👤 Cabeceio' },
                  { id: 'pass', label: '👟 Passe' },
                  { id: 'dribble', label: '🕺 Drible 1v1' },
                  { id: 'nss_defense', label: '🛡️ Desarme NSS' },
                  { id: 'defense_pro', label: '🛡️ Defesa Pro' },
                  { id: 'goalkeeper_pro', label: '🧤 Goleiro Pro' },
                  { id: 'moment_play', label: '🎯 Chutes/Passes Física' },
                  { id: 'continuity_play', label: '🔁 Continuidade' },
                  { id: 'swipe_play', label: '👆 Deslize' },
                  { id: 'freestyle', label: '🏖️ Freestyle' },
];

export default function DashboardPage() {
  const router = useRouter();
  const mode = useGameStore((s) => s.mode);
  const playerProfile = useGameStore((s) => s.playerProfile);
  const managerProfile = useGameStore((s) => s.managerProfile);
  const clubs = useGameStore((s) => s.clubs);
  const leagues = useGameStore((s) => s.leagues);
  const sub20Tournament = useGameStore((s) => s.sub20Tournament);
  const allFixtures = useGameStore((s) => s.allFixtures);
  const seasonYear = useGameStore((s) => s.seasonYear);
  const currentWeek = useGameStore((s) => s.currentWeek);
  const newsFeed = useGameStore((s) => s.newsFeed);
  const advanceWeek = useGameStore((s) => s.advanceWeek);
  const advanceToNextMatchWeek = useGameStore((s) => s.advanceToNextMatchWeek);
  const roundResultModalOpen = useGameStore((s) => s.roundResultModalOpen);
  const setRoundResultModalOpen = useGameStore((s) => s.setRoundResultModalOpen);
  const initDatabaseIfEmpty = useGameStore((s) => s.initDatabaseIfEmpty);
  const setTrainingFocus = useGameStore((s) => s.setTrainingFocus);
  const promotionModalOpen = useGameStore((s) => s.promotionModalOpen);
  const closePromotionModal = useGameStore((s) => s.closePromotionModal);
  const seasonSummaryModalOpen = useGameStore((s) => s.seasonSummaryModalOpen);
  const closeSeasonSummaryModal = useGameStore((s) => s.closeSeasonSummaryModal);
  const lastSeasonSummary = useGameStore((s) => s.lastSeasonSummary);
  const pendingControversy = useGameStore((s) => s.pendingControversy);
  const triggerRandomControversy = useGameStore((s) => s.triggerRandomControversy);
  const pendingTransferOffer = useGameStore((s) => s.pendingTransferOffer);
  const triggerTransferOffer = useGameStore((s) => s.triggerTransferOffer);
  const requestRescission = useGameStore((s) => s.requestRescission);
  const [confirmRescission, setConfirmRescission] = useState(false);
  const buyLifestyleAsset = useGameStore((s) => s.buyLifestyleAsset);
  const drinkEnergyCan = useGameStore((s) => s.drinkEnergyCan);
  const applyMinigameResult = useGameStore((s) => s.applyMinigameResult);
  const applyFreestyleResult = useGameStore((s) => s.applyFreestyleResult);
  const setCelebration = useGameStore((s) => s.setCelebration);
  const updateFreestyleProfile = useGameStore((s) => s.updateFreestyleProfile);
  const togglePlayerTacticalRole = useGameStore((s) => s.togglePlayerTacticalRole);
  const pendingDilemma = useGameStore((s) => s.pendingDilemma);
  const dismissDilemma = useGameStore((s) => s.dismissDilemma);
  const holdLockerRoomMeeting = useGameStore((s) => s.holdLockerRoomMeeting);
  const equippedBallId = useGameStore((s) => s.equippedBallId);
  const flashMissionsRaw = useGameStore((s) => s.flashMissions);
  const flashMissions = flashMissionsRaw?.filter((m) => missionBelongsToMode(m, mode));
  const onFireStreak = useGameStore((s) => s.onFireStreak);
  const specialMatchEvent = useGameStore((s) => s.specialMatchEvent);
  const seasonRivalry = useGameStore((s) => s.seasonRivalry);
  const tieredAchievements = useGameStore((s) => s.tieredAchievements);
  const setTrainingSecondaryPosition = useGameStore((s) => s.setTrainingSecondaryPosition);
  const switchMainPosition = useGameStore((s) => s.switchMainPosition);
  const matchPlayPreference = useGameStore((s) => s.matchPlayPreference ?? 'full');
  const setMatchPlayPreference = useGameStore((s) => s.setMatchPlayPreference);
  const languageMode = useGameStore((s) => (s.languageMode === 'sem-palavrao' ? 'sem-palavrao' : 'completa'));
  const setLanguageMode = useGameStore((s) => s.setLanguageMode);
  const trophies = useGameStore((s) => s.trophies);

  const mounted = useIsMounted();
  // Continuar de onde parou: aba lembrada no aparelho (sem hydration mismatch).
  const [tabOverride, setTabOverride] = useState<'overview' | 'roster' | 'table' | 'life' | null>(null);
  const savedTab = useSyncExternalStore(
    (onChange) => {
      window.addEventListener('storage', onChange);
      return () => window.removeEventListener('storage', onChange);
    },
    () => {
      try {
        const saved = localStorage.getItem('bnr_dashboard_tab');
        return saved === 'roster' || saved === 'life' ? saved : 'overview';
      } catch { return 'overview'; }
    },
    () => 'overview' as const,
  );
  const activeTab = tabOverride ?? savedTab;
  useEffect(() => {
    const aplicarHash = () => {
      const h = window.location.hash;
      if (h === '#elenco') setTabOverride('roster');
      else if (h === '#gestao') setTabOverride('life');
      else if (h === '' || h === '#') setTabOverride('overview');
    };
    aplicarHash();
    window.addEventListener('hashchange', aplicarHash);
    return () => window.removeEventListener('hashchange', aplicarHash);
  }, []);
  const setActiveTab = (tab: 'overview' | 'roster' | 'table' | 'life') => {
    setTabOverride(tab);
    try { localStorage.setItem('bnr_dashboard_tab', tab); } catch { /* sem storage, segue */ }
  };
  const [advancing, setAdvancing] = useState(false);
  // Painel numa tela só (Davi 24/12): resto escondido atrás do Mais no celular.
  const [painelMais, setPainelMais] = useState(false);
  // Menu dentro do bloco (Davi 24/12): aperta e aparece sem rolar a página.
  const [menuAberto, setMenuAberto] = useState(false);
  const [meetingToast, setMeetingToast] = useState<{ message: string; success: boolean } | null>(null);
  const [isControversyModalOpen, setIsControversyModalOpen] = useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferDismissedKey, setTransferDismissedKey] = useState<string | null>(null);
  const [isLiveMatchOpen, setIsLiveMatchOpen] = useState(false);
  const [isShopModalOpen, setIsShopModalOpen] = useState(false);
  const [isTrainingModalOpen, setIsTrainingModalOpen] = useState(false);
  const [trainingType, setTrainingType] = useState<
    | 'arena2d'
    | 'penalty'
    | 'free_kick'
    | 'long_shot'
    | 'inside_box'
    | 'header'
    | 'pass'
    | 'dribble'
    | 'nss_defense'
    | 'defense_pro'
    | 'goalkeeper_pro'
    | 'moment_play'
    | 'continuity_play'
    | 'swipe_play'
    | 'freestyle'
  >('arena2d');
  const [activeDefensePro, setActiveDefensePro] = useState<DefenseVariant | null>(null);
  const [activeGkPro, setActiveGkPro] = useState<GoalkeeperVariant | null>(null);
  const [nrgToast, setNrgToast] = useState<string | null>(null);
  const [roleToast, setRoleToast] = useState<string | null>(null);
  const [lifestyleFeedback, setLifestyleFeedback] = useState<{ message: string; success: boolean } | null>(null);
  const [transferFeedback, setTransferFeedback] = useState<string | null>(null);
  const [trainingFeedback, setTrainingFeedback] = useState<string | null>(null);
  const initRanRef = React.useRef(false);
  const freestyleOpenedRef = React.useRef(false);
  const firstPlayOpenedRef = React.useRef(false);
  const [returnLoop, setReturnLoop] = useState<ReturnLoopState>({ day: '', streak: 1 });
  const returnStreak = returnLoop.streak;
  const [isFirstPlay, setIsFirstPlay] = useState(false);
  const closeTraining = () => { setIsTrainingModalOpen(false); setIsFirstPlay(false); };

  // Recompensa do objetivo de hoje: só com objetivo cumprido, 1x/dia no
  // aparelho (relê o localStorage pra travar duplo clique/aba e troca de slot).
  const rewardToday = dailyReward(returnStreak);
  const objectiveSnapshot: ObjectiveBaseline | null = playerProfile ? {
    profileKey: `${playerProfile.name}|${playerProfile.clubId}`,
    seasonYear,
    week: currentWeek,
    matchesPlayed: playerProfile.stats?.matchesPlayed ?? 0,
    trainingGainsThisWeek: playerProfile.trainingGainsWeek === currentWeek
      && playerProfile.trainingGainsSeasonYear === seasonYear
      ? (playerProfile.trainingGainsThisWeek || 0) : 0,
  } : null;
  const objectiveFulfilled = Boolean(playerProfile && !playerProfile.retired && objectiveSnapshot
    && objectiveDone(returnLoop.baseline, objectiveSnapshot));
  const rewardClaimedToday = returnLoop.claimedDay === dayKey(new Date());
  const claimDailyReward = () => {
    try {
      const raw = localStorage.getItem('bnr_return_loop');
      const stored = raw ? (JSON.parse(raw) as ReturnLoopState) : returnLoop;
      if (!canClaimReward(stored, new Date(), objectiveFulfilled)) return;
      const reward = dailyReward(stored.streak);
      useGameStore.setState((state) => state.playerProfile ? {
        playerProfile: {
          ...state.playerProfile,
          bankBalance: (state.playerProfile.bankBalance || 0) + reward.money,
          money: (state.playerProfile.bankBalance || 0) + reward.money,
          morale: Math.min(100, (state.playerProfile.morale ?? 50) + reward.morale),
          energy: Math.min(100, (state.playerProfile.energy ?? 50) + reward.energy),
        },
      } : state);
      const next = { ...stored, claimedDay: dayKey(new Date()) };
      localStorage.setItem('bnr_return_loop', JSON.stringify(next));
      setReturnLoop(next);
    } catch { /* recompensa nunca trava o jogo */ }
  };

  // Treino em minigame: limite semanal de ganhos, sem gol de carreira.
  const handleTrainingResult = (params: Parameters<typeof applyMinigameResult>[0]) => {
    const res = applyMinigameResult(params);
    setTrainingFeedback(res.message);
  };

  // Novos Modais da Expansão
  const [isShareCardOpen, setIsShareCardOpen] = useState(false);
  const [isTorcidaFeedOpen, setIsTorcidaFeedOpen] = useState(false);
  const [isAchievementsOpen, setIsAchievementsOpen] = useState(false);
  const [isNationalTeamOpen, setIsNationalTeamOpen] = useState(false);
  const [isAvatarCreatorOpen, setIsAvatarCreatorOpen] = useState(false);
  const [isTrophyRoomOpen, setIsTrophyRoomOpen] = useState(false);

  // Modais de Gestão do Modo Treinador (6 Telas Completas)
  const [isManagerRosterOpen, setIsManagerRosterOpen] = useState(false);
  const [isManagerTacticsOpen, setIsManagerTacticsOpen] = useState(false);
  const [isManagerTrainingOpen, setIsManagerTrainingOpen] = useState(false);
  const [isManagerTransferMarketOpen, setIsManagerTransferMarketOpen] = useState(false);
  const [isManagerFinancesOpen, setIsManagerFinancesOpen] = useState(false);
  const [isManagerCareerOpen, setIsManagerCareerOpen] = useState(false);
  const [isManagerDeepOpen, setIsManagerDeepOpen] = useState(false);
  const [isTacticalBoardOpen, setIsTacticalBoardOpen] = useState(false);
  const [isManagerSpeechOpen, setIsManagerSpeechOpen] = useState(false);
  const [isStadiumModalOpen, setIsStadiumModalOpen] = useState(false);
  const [isCardGeneratorOpen, setIsCardGeneratorOpen] = useState(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);

  // Fila de modais inline: Escape/voltar fecham só o topo (ver lib/modalStack).
  useModalDismiss(Boolean(promotionModalOpen), closePromotionModal);
  useModalDismiss(Boolean(seasonSummaryModalOpen && lastSeasonSummary), closeSeasonSummaryModal);
  useModalDismiss(isTrainingModalOpen, () => closeTraining());

  useEffect(() => {
    if (!mounted) return;
    
    // Save é comprimido (LZ:): JSON.parse aqui sempre falhava e ainda
    // custava. Existência da chave basta; hidratação manda no perfil.
    const hasStoredSave = typeof window !== 'undefined'
      && Boolean(localStorage.getItem('bola-na-rede-storage'));

    const saveCorrupt = hasStoredSave && inspectMainSave(localStorage).status === 'corrupt';
    const isHydrated = useGameStore.persist.hasHydrated();
    if (!playerProfile && !managerProfile && (!hasStoredSave || (isHydrated && !saveCorrupt))) {
      router.push('/jogar');
    } else if (!saveCorrupt && !initRanRef.current) {
      // initDatabaseIfEmpty varre 466 elencos (~0,6s): uma vez por visita,
      // não a cada troca de perfil.
      initRanRef.current = true;
      initDatabaseIfEmpty();
    }
    // Voltar amanhã: sequência de dias neste aparelho (sem push fingido).
    // Foto do dia prova objetivo cumprido pra recompensa 1x/dia anti-farm.
    try {
      const raw = localStorage.getItem('bnr_return_loop');
      const prev = raw ? (JSON.parse(raw) as ReturnLoopState) : null;
      const next = nextReturnLoop(prev, new Date());
      if (playerProfile && !playerProfile.retired && next.claimedDay !== next.day) {
        const snap: ObjectiveBaseline = {
          profileKey: `${playerProfile.name}|${playerProfile.clubId}`,
          seasonYear,
          week: currentWeek,
          matchesPlayed: playerProfile.stats?.matchesPlayed ?? 0,
          trainingGainsThisWeek: playerProfile.trainingGainsWeek === currentWeek
            && playerProfile.trainingGainsSeasonYear === seasonYear
            ? (playerProfile.trainingGainsThisWeek || 0) : 0,
        };
        if (!next.baseline || next.baseline.profileKey !== snap.profileKey || next.baseline.seasonYear !== seasonYear) {
          next.baseline = snap;
        }
      }
      localStorage.setItem('bnr_return_loop', JSON.stringify(next));
      queueMicrotask(() => setReturnLoop(next));
    } catch { /* sequência é enfeite: nunca trava o jogo */ }

    // Primeiro minuto: /dashboard?primeiro=1 abre direto o lance decisivo.
    if (typeof window !== 'undefined'
      && new URLSearchParams(window.location.search).get('primeiro') === '1'
      && !firstPlayOpenedRef.current) {
      firstPlayOpenedRef.current = true;
      setIsFirstPlay(true);
      setTrainingType('moment_play');
      setIsTrainingModalOpen(true);
      window.history.replaceState(null, '', '/dashboard');
    }

    // Freestyle rápido da tela de entrada: /dashboard?treino=freestyle
    if (typeof window !== 'undefined'
      && new URLSearchParams(window.location.search).get('treino') === 'freestyle'
      && !freestyleOpenedRef.current) {
      freestyleOpenedRef.current = true;
      setTrainingType('freestyle');
      setIsTrainingModalOpen(true);
    }
  }, [mounted, playerProfile, managerProfile, router, initDatabaseIfEmpty, seasonYear, currentWeek]);

  // Dispara confetes se for promovido
  useEffect(() => {
    if (promotionModalOpen) {
      confetti({
        particleCount: 60,
        spread: 80,
        origin: { y: 0.6 },
        colors: ['#10b981', '#fbbf24', '#ffffff'],
      });
    }
  }, [promotionModalOpen]);

  if (!mounted || (!playerProfile && !managerProfile)) {
    // P0 21/12: save corrompido = tela de recuperação, não carregando infinito.
    if (mounted && inspectMainSave(localStorage).status === 'corrupt') {
      return <CorruptSaveRecovery />;
    }
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-muted-foreground font-semibold">Carregando carreira...</p>
        </div>
      </div>
    );
  }

  const activeClubId = mode === 'player' ? playerProfile?.clubId : managerProfile?.clubId;
  const currentClub = activeClubId ? clubs[activeClubId] : null;

  // Próxima partida DO USUÁRIO (semana atual ou a próxima do clube);
  // nunca mostra confronto de outro clube quando o dele folga na rodada.
  const isYouth = mode === 'player' && playerProfile?.isYouthTeam;
  const nextFixture = findNextUserFixture(allFixtures, activeClubId, Boolean(isYouth), currentWeek);

  const homeClub = nextFixture ? clubs[nextFixture.homeClubId] : currentClub;
  const awayClub = nextFixture ? clubs[nextFixture.awayClubId] : currentClub;

  // Verificação de Clássico / Rivalidade Histórica
  const isDerby = Boolean(
    (homeClub?.rivalClubIds && awayClub?.id && homeClub.rivalClubIds.includes(awayClub.id)) ||
    (awayClub?.rivalClubIds && homeClub?.id && awayClub.rivalClubIds.includes(homeClub.id))
  );
  const derbyName = homeClub?.derbyName || awayClub?.derbyName || 'Super Clássico das Multidões';

  const handleDrinkNrg = (type?: NRGType) => {
    const res = drinkEnergyCan(type);
    playKick();
    setNrgToast(res.message);
    setTimeout(() => setNrgToast(null), 3500);
  };

  const handleToggleRole = (role: 'captain' | 'penalty' | 'freekick' | 'corner') => {
    const res = togglePlayerTacticalRole(role);
    playKick();
    setRoleToast(res.message);
    setTimeout(() => setRoleToast(null), 3500);
  };

  const handleFinishLiveMatch = (matchResult?: CustomUserMatchResult) => {
    setIsLiveMatchOpen(false);
    playWhistle();
    advanceWeek(matchResult);
    setRoundResultModalOpen(true);
    confetti({
      particleCount: 50,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#10b981', '#fbbf24', '#ffffff'],
    });
  };

  const handleAdvanceWeek = () => {
    playKick();
    setAdvancing(true);
    advanceWeek();
    if (currentWeek <= 48) setRoundResultModalOpen(true);
    confetti({
      particleCount: 20,
      spread: 50,
      origin: { y: 0.85 },
      colors: ['#10b981', '#fbbf24'],
    });
    setTimeout(() => {
      setAdvancing(false);
    }, 350);
  };

  // Como jogar a partida: inteira / só momentos / simular (preferência salva)
  const hasMatchThisWeek = Boolean(nextFixture && nextFixture.week === currentWeek && !nextFixture.isPlayed);
  const handlePlayMatch = (forceLive?: boolean | React.MouseEvent) => {
    if (!hasMatchThisWeek) {
      // Folga (Série D tem dezenas): um toque atravessa as semanas vazias
      // até a semana do jogo — para se chegar proposta/decisão no caminho.
      playKick();
      const res = advanceToNextMatchWeek();
      setTransferFeedback(res.message);
      return;
    }
    if (forceLive !== true && matchPlayPreference === 'simulate') {
      handleAdvanceWeek();
      return;
    }
    playWhistle();
    setIsLiveMatchOpen(true);
  };

  const trainingOptions: { id: TrainingFocus; label: string; desc: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'finishing', label: 'Finalização & Frieza', desc: '+Chute e Compostura', icon: Target },
    { id: 'pace', label: 'Velocidade & Drible', desc: '+Ritmo e Controle', icon: Zap },
    { id: 'passing', label: 'Passe & Visão', desc: '+Passe e Assistências', icon: Sparkles },
    { id: 'defending', label: 'Combate Defensivo', desc: '+Desarme e Físico', icon: Trophy },
    { id: 'physical', label: 'Resistência & Força', desc: '+Físico e Corrida', icon: Activity },
    { id: 'rest', label: 'Descanso Regenerativo', desc: '+40 de Energia', icon: Smile },
  ];

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-background text-foreground flex flex-col">
      <GuestBanner />
      <AppHeader />

      <div className="flex-1 flex overflow-hidden min-w-0 w-full max-w-full">
        <DesktopSidebar />

        <main className="flex-1 min-w-0 overflow-y-auto px-3 sm:px-4 lg:px-8 pt-3 pb-20 md:py-8 md:pb-8 max-w-6xl mx-auto w-full space-y-3 md:space-y-5">
          {mode === 'player' && playerProfile?.retired && <RetirementLegacy />}
          {mode === 'player' && playerProfile?.isFreeAgent && !playerProfile?.retired && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border-2 border-amber-500/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="font-display text-sm font-black text-amber-400">Você está sem clube (agente livre)</h4>
                <p className="text-xs text-muted-foreground mt-0.5">Sem salário e sem jogo até assinar. Vantagem: agente livre assina a qualquer momento, mesmo fora da janela. Sonde propostas no Mercado da Bola.</p>
              </div>
              <button type="button" onClick={() => { const res = triggerTransferOffer(); setTransferFeedback(res.message); if (res.success) setIsTransferModalOpen(true); }} className="shrink-0 py-2 px-4 rounded-xl bg-amber-500 text-zinc-950 text-xs font-black uppercase tracking-wide cursor-pointer min-h-11">
                Sondar propostas
              </button>
            </div>
          )}
          {mode === 'manager' && managerProfile?.dismissed && (
            <div className="p-4 rounded-2xl bg-red-500/10 border-2 border-red-500/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="font-display text-sm font-black text-red-400">Você foi demitido</h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {managerProfile.dismissedReason || 'A diretoria decidiu trocar o comando técnico.'}
                </p>
              </div>
              <Link
                href="/jogar"
                className="shrink-0 py-2 px-4 rounded-xl bg-red-500 text-white text-xs font-black uppercase tracking-wide text-center"
              >
                Nova carreira
              </Link>
            </div>
          )}
          {mode === 'manager' && !managerProfile?.dismissed && managerProfile?.boardWarning && (
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/50">
              <h4 className="font-display text-sm font-black text-amber-400">Ultimato da diretoria</h4>
              <p className="text-xs text-muted-foreground mt-0.5">{managerProfile.boardWarning}</p>
            </div>
          )}
          {transferFeedback && (
            <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 text-xs font-bold text-emerald-300 flex items-center justify-between gap-2">
              <span>{transferFeedback}</span>
              <button type="button" onClick={() => setTransferFeedback(null)} aria-label="Fechar aviso" className="min-w-11 min-h-11 font-black cursor-pointer">✕</button>
            </div>
          )}
          {/* BLOCO ÚNICO (Davi 24/12): confronto + status + Liga/Habilidades/Vida +
              letreiro + objetivo + menu que abre DENTRO do bloco, sem rolar a página.
              No desktop o bloco some (md:contents) e o painel completo segue igual. */}
          <section aria-label="Painel da carreira" className="bnr-card border-emerald-500/50 p-2.5 space-y-2 shadow-lg shadow-emerald-950/30 md:contents">
          {/* CTA JOGAR no topo (mobile): próximo confronto sem rolar a tela */}
          <div className="md:hidden space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                {currentWeek > 48 ? 'Fim da temporada' : `Semana ${currentWeek} de 48 • ${seasonYear}`}
              </span>
              <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                Próximo jogo
              </span>
            </div>
            <p className="font-display text-base font-black text-foreground leading-tight truncate">
              {homeClub?.name || currentClub?.name || 'Seu clube'}
              <span className="text-emerald-400 mx-1.5">×</span>
              {awayClub?.name || 'Adversário'}
            </p>
            <div className="h-1.5 rounded-full bg-secondary overflow-hidden" role="progressbar" aria-label="Progresso da temporada" aria-valuemin={0} aria-valuemax={48} aria-valuenow={Math.min(48, currentWeek)}>
              <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-amber-400" style={{ width: `${Math.min(100, (currentWeek / 48) * 100)}%` }} />
            </div>
            {currentWeek > 48 ? (
              <button
                type="button"
                onClick={handleAdvanceWeek}
                disabled={advancing}
                className="w-full min-h-12 py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-transform active:scale-95 shadow-lg cursor-pointer disabled:opacity-50"
              >
                <Trophy className="w-5 h-5" />
                Encerrar temporada e ver campeões
              </button>
            ) : (
              <>
              <button
                type="button"
                onClick={handlePlayMatch}
                className="w-full min-h-12 py-2.5 px-4 rounded-xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-emerald-500 text-zinc-950 font-black text-base uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/30 transition-transform active:scale-95 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" aria-hidden />
                {!hasMatchThisWeek ? (nextFixture ? `⏩ IR ATÉ O JOGO (semana ${nextFixture.week})` : 'FOLGA — AVANÇAR SEMANA') : matchPlayPreference === 'simulate' ? 'SIMULAR PARTIDA' : matchPlayPreference === 'moments' ? 'JOGAR MOMENTOS' : 'JOGAR PARTIDA INTEIRA'}
                <ChevronRight className="w-5 h-5 stroke-[3]" />
              </button>
              <div className={`${menuAberto ? 'hidden' : 'grid'} grid-cols-3 gap-1.5`} role="group" aria-label="Como jogar a partida">
                {([['full', 'Inteira'], ['moments', 'Momentos'], ['simulate', 'Simular']] as const).map(([pref, label]) => (
                  <button
                    key={pref}
                    type="button"
                    aria-pressed={matchPlayPreference === pref}
                    onClick={() => setMatchPlayPreference(pref)}
                    className={`min-h-10 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${matchPlayPreference === pref ? 'bg-emerald-500 text-zinc-950 font-black' : 'bg-secondary text-muted-foreground'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {painelMais && (
              <p className="hidden text-[11px] text-muted-foreground text-center">
                {matchPlayPreference === 'full' ? 'Partida completa lance a lance, com lances decisivos da tua posição.' : matchPlayPreference === 'moments' ? 'Relógio rápido e pausa só nos momentos decisivos.' : 'Simula a partida e avança a semana.'} Dá pra trocar no meio do jogo.
              </p>
              )}
              {painelMais && (
              <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Linguagem dos diálogos">
                {([['completa', 'Resenha completa'], ['sem-palavrao', 'Sem palavrão']] as const).map(([mode, label]) => (
                  <button key={mode} type="button" aria-pressed={languageMode === mode} onClick={() => setLanguageMode(mode)}
                    className={`min-h-11 py-2 rounded-xl text-xs font-bold cursor-pointer ${languageMode === mode ? 'bg-emerald-500 text-zinc-950 font-black' : 'bg-secondary text-muted-foreground'}`}>
                    {label}
                  </button>
                ))}
              </div>
              )}
              </>
            )}
          </div>

          {/* Essencial estilo clássico de carreira (inspiração adaptada, identidade Bola):
              status em barras + Liga/Habilidades/Vida grandes + letreiro de notícias.
              Só celular; no desktop o painel completo já mostra tudo. */}
          <div className="md:hidden space-y-2 border-t border-border/60 pt-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-base font-black truncate">
                {mode === 'player' ? playerProfile?.name : managerProfile?.name}
                <span className="ml-2 text-xs font-bold text-muted-foreground">
                  {mode === 'player' ? playerProfile?.age : managerProfile?.age} anos
                </span>
              </p>
              <span className="bnr-chip shrink-0" aria-label={mode === 'player' ? 'Energia' : 'Confiança da diretoria'}>
                ❤️ {mode === 'player' ? Math.round(playerProfile?.energy ?? 0) : Math.round(managerProfile?.boardConfidence ?? 0)}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([
                [mode === 'player' ? 'Habilidades' : 'Diretoria', mode === 'player' ? (playerProfile?.overall ?? 0) : (managerProfile?.boardConfidence ?? 0), 'bg-emerald-500'],
                [mode === 'player' ? 'Felicidade' : 'Torcida', mode === 'player' ? (playerProfile?.morale ?? 0) : (managerProfile?.fansConfidence ?? 0), 'bg-amber-400'],
                [mode === 'player' ? 'Estilo de Vida' : 'Elenco', mode === 'player'
                  ? Math.min(100, (playerProfile?.lifestyleAssets?.length ?? 0) * 12 + (playerProfile?.relationshipFamily ?? 0) / 2)
                  : (managerProfile?.squadMorale ?? managerProfile?.entrosamento ?? 0), 'bg-sky-400'],
              ] as const).map(([label, value, color]) => (
                <div key={label}>
                  <div className="flex justify-between text-[10px] font-black uppercase tracking-wide">
                    <span className="truncate">{label}</span>
                    <span>{Math.round(value)}</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-secondary overflow-hidden" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)}>
                    <div className={`h-full rounded-full ${color}`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
                  </div>
                </div>
              ))}
            </div>
            {!menuAberto && (<>
            <div className="grid grid-cols-3 gap-1.5">
              <Link href="/competicoes" className="min-h-12 rounded-xl bg-emerald-500 text-zinc-950 font-black text-sm flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform">
                <Trophy className="w-5 h-5" aria-hidden /> Liga
              </Link>
              {mode === 'player' ? (<>
              <button type="button" onClick={() => { setTrainingType('penalty'); setIsTrainingModalOpen(true); }}
                className="min-h-12 rounded-xl bg-emerald-500 text-zinc-950 font-black text-sm flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform cursor-pointer">
                <Target className="w-5 h-5" aria-hidden /> Habilidades
              </button>
              <button type="button" onClick={() => { setActiveTab('life'); setPainelMais(true); setMenuAberto(false); }}
                className="min-h-12 rounded-xl bg-emerald-500 text-zinc-950 font-black text-sm flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform cursor-pointer">
                <Users className="w-5 h-5" aria-hidden /> Vida
              </button>
              </>) : (<>
              <Link href="/transferencias" className="min-h-12 rounded-xl bg-emerald-500 text-zinc-950 font-black text-sm flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform">
                <Target className="w-5 h-5" aria-hidden /> Mercado
              </Link>
              <button type="button" onClick={() => { setActiveTab('roster'); setPainelMais(true); setMenuAberto(false); }} className="min-h-12 rounded-xl bg-emerald-500 text-zinc-950 font-black text-sm flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform cursor-pointer">
                <Users className="w-5 h-5" aria-hidden /> Elenco
              </button>
              </>)}
            </div>
            <Link href="/noticias" className="block overflow-hidden rounded-lg bg-zinc-950/60 border border-border py-1.5" aria-label="Notícias da carreira">
              <span className="bnr-ticker-track text-[11px] font-bold text-amber-300">
                {[0, 1].map((i) => (
                  <span key={i} className="pr-8">
                    {(newsFeed[0]?.headline || 'A resenha da rodada tá no Jornal do Bola') + '  •  ' + (newsFeed[1]?.headline || 'Treina, joga e sobe da Série D pra Europa') + '  •  '}
                  </span>
                ))}
              </span>
            </Link>
            </>)}
          </div>

          {/* Voltar amanhã: objetivo curto de hoje + sequência + compartilhar */}
          <div className={`${menuAberto ? 'hidden md:flex' : 'flex'} flex-wrap items-center gap-2 border-t border-border/60 pt-2 md:border md:border-amber-500/40 md:rounded-[1.25rem] md:bg-card md:p-3`}>
            <span className="hidden md:grid place-items-center w-10 h-10 shrink-0 rounded-2xl bg-amber-500/15 text-lg" aria-hidden>🎯</span>
            <div className="flex-1 min-w-[210px]">
              <p className="text-[10px] font-black uppercase tracking-widest text-amber-400">
                Objetivo de hoje{returnStreak > 1 ? ` • ${returnStreak} dias seguidos 🔥` : ''}
              </p>
              <p className="text-[13px] md:text-sm font-bold leading-snug">
                {dailyObjective({
                  hasMatchThisWeek,
                  opponentName: nextFixture ? (nextFixture.homeClubId === activeClubId ? awayClub?.name : homeClub?.name) : null,
                  currentWeek,
                  trainingGainsLeft: playerProfile && playerProfile.trainingGainsWeek === currentWeek && playerProfile.trainingGainsSeasonYear === seasonYear
                    ? Math.max(0, 3 - (playerProfile.trainingGainsThisWeek || 0))
                    : 3,
                  retired: Boolean(playerProfile?.retired),
                  mode: mode === 'manager' ? 'manager' : 'player',
                })}
              </p>
              {playerProfile && !playerProfile.retired && (rewardClaimedToday ? (
                <p className="text-[11px] font-black text-emerald-400">✅ Recompensa de hoje resgatada. Amanhã tem outra — sequência maior, recompensa maior.</p>
              ) : objectiveFulfilled ? (
                <button
                  type="button"
                  onClick={claimDailyReward}
                  className="mt-1 min-h-10 px-3 rounded-xl bg-amber-400 text-zinc-950 font-black text-xs cursor-pointer transition-transform active:scale-95"
                >
                  🎁 Resgatar: +R$ {rewardToday.money} • +{rewardToday.morale} moral • +{rewardToday.energy} energia
                </button>
              ) : (
                <p className="hidden md:block text-[11px] text-muted-foreground font-semibold">
                  Cumpre o objetivo (jogar ou treinar hoje) e resgata +R$ {rewardToday.money}, +{rewardToday.morale} moral e +{rewardToday.energy} energia — 1x por dia.
                </p>
              ))}
              <p className="hidden md:block text-[11px] text-muted-foreground font-semibold">Amanhã tem rodada nova. Instala o app pra voltar em 1 toque — sem spam.</p>
            </div>
            <button
              type="button"
              onClick={() => setIsShareCardOpen(true)}
              className="hidden md:block flex-1 min-w-[170px] min-h-11 px-2.5 rounded-xl bg-[#25D366] text-zinc-950 font-black text-[11px] leading-tight cursor-pointer transition-transform active:scale-95"
            >
              Compartilhar carreira
            </button>
          </div>

          {/* Menu tocável DENTRO do bloco: Jogar/Treinar/Resenha, presets e busca
              aparecem aqui dentro (rolagem só interna da lista), página não rola. */}
          <button
            type="button"
            aria-expanded={menuAberto}
            onClick={() => setMenuAberto((v) => !v)}
            className="md:hidden w-full min-h-11 rounded-2xl bg-secondary text-foreground font-black text-sm cursor-pointer flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
          >
            {menuAberto ? 'Fechar menu ▴' : '☰ Menu — Jogar, Treinar, Resenha'}
          </button>
          {menuAberto && (
            <div className="md:hidden space-y-2">
              <PortasPresets embutido />
              <button
                type="button"
                aria-expanded={painelMais}
                onClick={() => { setPainelMais((v) => !v); setMenuAberto(false); }}
                className="w-full min-h-11 rounded-2xl bg-secondary/70 text-foreground font-black text-[13px] cursor-pointer active:scale-[0.98] transition-transform"
              >
                {painelMais ? 'Fechar painel completo ▴' : 'Painel completo — ficha, vida, tabelas ▾'}
              </button>
            </div>
          )}
          </section>
          <div className={painelMais ? 'block space-y-5' : 'hidden md:block md:space-y-5'}>
          {/* Essencial desktop: 3 portas + presets (mobile fica no menu do bloco) */}
          <div className="hidden md:block"><PortasPresets /></div>

          {/* Navegação Rápida de Abas do Dashboard */}
          <div className="bnr-scroll-row items-center border-b border-border text-[13px] font-bold max-w-full" aria-label="Abas do painel (deslize para ver mais)">
            <button
              onClick={() => setActiveTab('overview')}
              className={`min-h-11 py-2 px-3.5 rounded-full transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                activeTab === 'overview'
                  ? 'bg-emerald-500/15 text-emerald-500 font-extrabold border border-emerald-500/30'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Activity className="w-3.5 h-3.5" />
              Visão Geral
            </button>
            <button
              onClick={() => setActiveTab('roster')}
              className={`min-h-11 py-2 px-3.5 rounded-full transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                activeTab === 'roster'
                  ? 'bg-emerald-500/15 text-emerald-500 font-extrabold border border-emerald-500/30'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              {mode === 'player' ? 'Minha Ficha & Elenco' : 'Gestão do Elenco'}
            </button>
            <Link
              href="/competicoes"
              className="min-h-11 py-2 px-3.5 rounded-full text-muted-foreground hover:text-foreground flex items-center gap-1.5 shrink-0"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              Tabelas & Ligas
              <ArrowUpRight className="w-3 h-3 opacity-60" />
            </Link>
            <Link
              href="/ranking"
              className="min-h-11 py-2 px-3.5 rounded-full text-amber-500 hover:text-amber-400 font-bold flex items-center gap-1.5 shrink-0"
            >
              <Award className="w-3.5 h-3.5" />
              Rankings & Premiações
              <ArrowUpRight className="w-3 h-3 opacity-60" />
            </Link>
            <button
              onClick={() => setActiveTab('life')}
              className={`min-h-11 py-2 px-3.5 rounded-full transition-all cursor-pointer flex items-center gap-1.5 shrink-0 ${
                activeTab === 'life'
                  ? 'bg-emerald-500/15 text-emerald-500 font-extrabold border border-emerald-500/30'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              {mode === 'player' ? 'Fora de Campo (Vida)' : 'Diretoria & Finanças'}
            </button>
          </div>

          {/* ============================================================ */}
          {/* ABA 1: VISÃO GERAL */}
          {/* ============================================================ */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {mode === 'player' && (
                <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs font-semibold">
                  👨‍👦 <strong>Legado:</strong> ao aposentar, teu filho pode assumir a carreira com teu sobrenome — ou tu viras técnico. A dinastia acumula gols e títulos por geração.
                </div>
              )}
              {/* Banner de Proposta de Transferência (Mercado da Bola) */}
              {pendingTransferOffer && (
                <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-500/20 via-emerald-500/10 to-amber-500/10 border border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md animate-in fade-in">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl animate-bounce">💼</span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-500 text-zinc-950 px-2 py-0.5 rounded">
                          Mercado da Bola Oficial
                        </span>
                        <h4 className="font-display text-sm sm:text-base font-black text-foreground">
                          Proposta Oficial de Contratação do {pendingTransferOffer.fromClubName}!
                        </h4>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        Salário oferecido de {formatCurrency(pendingTransferOffer.weeklyWageOffer)}/semana + Luvas de {formatCurrency(pendingTransferOffer.signingBonus)}.
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => setIsTransferModalOpen(true)}
                    className="py-2 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs shrink-0 cursor-pointer shadow-md transition-transform active:scale-95"
                  >
                    Analisar Proposta →
                  </button>
                </div>
              )}

              {/* Banner de Status: EM CHAMAS 🔥 */}
              {onFireStreak?.isOnFire && (
                <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-rose-500/25 via-amber-500/20 to-orange-500/15 border-2 border-rose-500/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg animate-in fade-in">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl animate-pulse">🔥</span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider bg-rose-500 text-white px-2 py-0.5 rounded shadow-sm">
                          Modo On Fire • {onFireStreak.currentStreak} Jogos em Alta
                        </span>
                        <span className="text-xs font-mono font-bold text-amber-300">
                          {mode === 'player' ? '+2 em Todos os Atributos' : 'Elenco e torcida em alta'}
                        </span>
                      </div>
                      <h4 className="font-display text-sm sm:text-base font-black text-white mt-0.5">
                        {mode === 'player' ? 'Você está impossível dentro das quatro linhas!' : 'Seu time está impossível: sequência de vitórias!'}
                      </h4>
                      <p className="text-xs text-zinc-200 mt-0.5">
                        {mode === 'player' ? 'A imprensa e a torcida estão em êxtase com sua sequência. Mantenha nota acima de 7.0 para continuar Em Chamas!' : 'A imprensa e a torcida estão em êxtase. Continue vencendo para manter a sequência!'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-3 py-1.5 rounded-xl bg-zinc-950/80 border border-amber-500/40 text-amber-300 font-mono text-xs font-black">
                      🔥 Sequência viva
                    </span>
                  </div>
                </div>
              )}

              {/* Banner de Evento Especial da Rodada (Plot Twist) */}
              {specialMatchEvent && (
                <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-indigo-500/20 via-purple-500/15 to-card border border-indigo-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md animate-in fade-in">
                  <div className="flex items-center gap-3">
                    <span className="text-3xl">
                      {specialMatchEvent.type === 'scout_attendance' ? '🕵️' :
                       specialMatchEvent.type === 'high_stakes_derby' ? '🏟️' :
                       specialMatchEvent.type === 'board_double_bonus' ? '💰' : '⭐'}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider bg-indigo-500 text-white px-2 py-0.5 rounded">
                          {specialMatchEvent.badge}
                        </span>
                        <h4 className="font-display text-sm sm:text-base font-black text-foreground">
                          {specialMatchEvent.title}
                        </h4>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {specialMatchEvent.description}
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0">
                    <span className="px-3 py-1 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-bold">
                      {specialMatchEvent.tagline}
                    </span>
                  </div>
                </div>
              )}

              {/* Onda C: história da carreira (escada, relações, objetivo) */}
              <CareerStoryPanel />

              {/* Card Destaque: Perfil do Personagem */}
              <div className="w-full max-w-full p-4 sm:p-6 rounded-2xl bg-gradient-to-br from-card via-card to-emerald-950/20 border border-border shadow-md relative overflow-hidden">
                <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-10 pointer-events-none">
                  <Image
                    src="/images/field-pattern.svg"
                    alt="Campo de Futebol"
                    fill
                    sizes="33vw"
                    className="object-cover"
                  />
                </div>

                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6 min-w-0">
                  {/* Identidade com Avatar SVG e Escudos */}
                  <div className="flex flex-wrap items-center gap-3 sm:gap-4 min-w-0 w-full">
                    {/* Avatar Gráfico Personalizável */}
                    <div className="relative shrink-0" title="Arraste pra girar; toque no lápis pra personalizar">
                      <Chibi3D
                        avatar={mode === 'player' ? playerProfile?.avatar : managerProfile?.avatar}
                        age={mode === 'player' ? playerProfile?.age : managerProfile?.age}
                        name={mode === 'player' ? playerProfile?.name : managerProfile?.name}
                        number={playerProfile?.jerseyNumber || 10}
                        kitColor={(mode === 'player' ? playerProfile?.avatar?.kitColor : managerProfile?.avatar?.kitColor) || currentClub?.primaryColor}
                        scene={mode === 'manager' ? 'terno' : 'campo'}
                        move={mode === 'manager' ? '' : 'conducao'}
                        className="h-36 w-28 rounded-2xl ring-2 ring-emerald-500/50 shadow-lg"
                        fallback={(
                          <AvatarDisplay preferChibi
                            avatar={mode === 'player' ? playerProfile?.avatar : managerProfile?.avatar}
                            age={mode === 'player' ? playerProfile?.age : managerProfile?.age}
                            size="md" className="ring-2 ring-emerald-500/50 rounded-full shadow-lg" />
                        )}
                      />
                      <button type="button" aria-label="Personalizar boneco 3D"
                        onClick={() => setIsAvatarCreatorOpen(true)}
                        className="absolute -bottom-2 -right-2 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500 text-sm shadow-lg cursor-pointer">
                        ✏️
                      </button>
                    </div>

                    {mode === 'player' && playerProfile && (
                      <OverallBadge overall={playerProfile.overall} size="lg" showLabel />
                    )}

                    {currentClub && (
                      <ClubBadge
                        primaryColor={currentClub.primaryColor}
                        secondaryColor={currentClub.secondaryColor}
                        shortName={currentClub.shortName}
                        size="lg"
                      />
                    )}

                    <div className="min-w-0 flex-1 basis-44">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <h2 className="font-display text-xl min-[400px]:text-2xl sm:text-3xl font-black text-foreground break-words">
                          {mode === 'player' ? playerProfile?.name : managerProfile?.name}
                        </h2>
                        {mode === 'player' && playerProfile && (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {/* Titularidade Dinâmica baseada em Confiança do Técnico (coachTrust) */}
                            {(() => {
                              const trust = playerProfile.coachTrust ?? playerProfile.relationshipManager ?? 60;
                              const isBenched = playerProfile.isBenched || trust < 35;
                              const isCaptain = playerProfile.isCaptain || trust >= 80;

                              if (playerProfile.isYouthTeam) {
                                return (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border bg-amber-500/15 border-amber-500/30 text-amber-400">
                                    Reserves / Sub-20
                                  </span>
                                );
                              }

                              if (isBenched) {
                                return (
                                  <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border bg-rose-500/15 border-rose-500/30 text-rose-400 animate-pulse">
                                    🔴 Reserva (Barrado pelo Técnico)
                                  </span>
                                );
                              }

                              if (isCaptain) {
                                return (
                                  <span className="px-2 py-0.5 rounded-md bg-amber-400 text-zinc-950 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 shadow-sm">
                                    <span>©️</span>
                                    <span>Capitão Titular</span>
                                  </span>
                                );
                              }

                              return (
                                <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border bg-emerald-500/15 border-emerald-500/30 text-emerald-400">
                                  🟢 Titular Absoluto
                                </span>
                              );
                            })()}

                            {/* Badge 2: Match Fit (NSS Condição Física) */}
                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider border ${
                              playerProfile.energy >= 70
                                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                                : playerProfile.energy >= 40
                                ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                                : 'bg-rose-500/15 border-rose-500/30 text-rose-400 animate-pulse'
                            }`}>
                              {playerProfile.energy >= 70 ? '✓ Match Fit' : playerProfile.energy >= 40 ? '⚠️ Cansado' : '🚨 Exausto'}
                            </span>

                            {/* Badge 3: Star Rating (NSS) */}
                            <span className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-amber-400 text-[10px] font-black flex items-center gap-1">
                              <span>⭐</span>
                              <span>{(playerProfile.overall / 18).toFixed(1)}</span>
                            </span>

                            {/* Badge 4: Chuteira Equipada */}
                            {(() => {
                              const b = getBootById(playerProfile.equippedBootId || 'classic_black');
                              return b ? (
                                <button
                                  type="button"
                                  onClick={() => setIsShopModalOpen(true)}
                                  className="px-2 py-0.5 rounded-md bg-secondary border border-border text-foreground hover:border-emerald-500/40 text-[10px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
                                  title="Clique para gerenciar chuteiras na Loja"
                                >
                                  {b.image ? (
                                    <img src={b.image} alt={b.name} loading="lazy" decoding="async" className="w-4 h-3 object-contain shrink-0" />
                                  ) : (
                                    <span>{b.icon}</span>
                                  )}
                                  <span>{b.name}</span>
                                </button>
                              ) : null;
                            })()}

                            {/* Badge 5: Cobrador de Pênalti */}
                            {playerProfile.isPenaltyTaker && (
                              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                                <span>🎯</span>
                                <span>Pênaltis</span>
                              </span>
                            )}

                            {/* Badge 6: Cobrador de Falta */}
                            {playerProfile.isFreeKickTaker && (
                              <span className="px-2 py-0.5 rounded-md bg-sky-500/20 text-sky-400 border border-sky-500/40 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                                <span>☄️</span>
                                <span>Faltas</span>
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <p className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                        <span>{currentClub?.name}</span>
                        <span>•</span>
                        <span>{currentClub ? DIVISION_LABEL[currentClub.division] : ''}</span>
                        <span>•</span>
                        <span>
                          {mode === 'player' 
                            ? `${playerProfile?.age} anos • ${playerProfile?.position} (${playerProfile?.style})` 
                            : `${managerProfile?.age} anos • Formação ${managerProfile?.formation}`}
                        </span>
                      </p>

                      {mode === 'player' && playerProfile && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-2">
                          <span className="px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 text-[11px] font-extrabold flex items-center gap-1">
                            🏟️ {playerProfile.stats?.matchesPlayed || 0} jogos
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 text-[11px] font-extrabold flex items-center gap-1">
                            ⚽ {playerProfile.stats?.goals || 0} gols
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-blue-500/15 text-blue-400 border border-blue-500/30 text-[11px] font-extrabold flex items-center gap-1">
                            👟 {playerProfile.stats?.assists || 0} assists
                          </span>
                          <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/30 text-[11px] font-extrabold flex items-center gap-1">
                            ⭐ {(playerProfile.stats?.averageRating || 6.0).toFixed(1)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Barras de Status Oficiais do Atleta (4 Relacionamentos + Energia + Salário) */}
                  {mode === 'player' && playerProfile && (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 pt-3 md:pt-0 border-t md:border-t-0 border-border">
                      {/* 1. Torcida */}
                      <div className="text-center p-2 rounded-xl bg-secondary/50 border border-border">
                        <div className="flex items-center justify-center gap-1 text-[11px] font-black text-blue-400 mb-1">
                          <Users className="w-3 h-3" />
                          <span>{playerProfile.fanApproval ?? playerProfile.relationshipFans ?? 75}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-500 rounded-full transition-all"
                            style={{ width: `${playerProfile.fanApproval ?? playerProfile.relationshipFans ?? 75}%` }}
                          />
                        </div>
                        <span className="text-[9px] text-muted-foreground block mt-1 uppercase font-bold">
                          Torcida
                        </span>
                      </div>

                      {/* 2. Técnico */}
                      <div className="text-center p-2 rounded-xl bg-secondary/50 border border-border">
                        <div className="flex items-center justify-center gap-1 text-[11px] font-black text-emerald-400 mb-1">
                          <Target className="w-3 h-3" />
                          <span>{playerProfile.coachTrust ?? playerProfile.relationshipManager ?? 80}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full transition-all"
                            style={{ width: `${playerProfile.coachTrust ?? playerProfile.relationshipManager ?? 80}%` }}
                          />
                        </div>
                        <span className="text-[9px] text-muted-foreground block mt-1 uppercase font-bold truncate" title={currentClub?.coachName ? `${currentClub.coachName} · OVR ${currentClub.coachRating ?? '—'}${currentClub.coachStyle ? ` · ${currentClub.coachStyle}` : ''}${coachSignatureLabel(currentClub.coachName, currentClub.coachRating, currentClub.coachStyle) ? ` · ${coachSignatureLabel(currentClub.coachName, currentClub.coachRating, currentClub.coachStyle)}` : ''}` : 'Técnico'}>
                          {currentClub?.coachName ? `${currentClub.coachName.split(' ').slice(-1)[0]} · ${currentClub.coachRating ?? ''}` : 'Técnico'}
                        </span>
                      </div>

                      {/* 3. Elenco / Vestiário */}
                      <div className="text-center p-2 rounded-xl bg-secondary/50 border border-border">
                        <div className="flex items-center justify-center gap-1 text-[11px] font-black text-amber-400 mb-1">
                          <Flame className="w-3 h-3" />
                          <span>{playerProfile.squadChemistry ?? 65}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-amber-500 rounded-full transition-all"
                            style={{ width: `${playerProfile.squadChemistry ?? 65}%` }}
                          />
                        </div>
                        <span className="text-[9px] text-muted-foreground block mt-1 uppercase font-bold">
                          Elenco
                        </span>
                      </div>

                      {/* 4. Família / Pessoal */}
                      <div className="text-center p-2 rounded-xl bg-secondary/50 border border-border">
                        <div className="flex items-center justify-center gap-1 text-[11px] font-black text-rose-400 mb-1">
                          <Star className="w-3 h-3 fill-rose-400 text-rose-400" />
                          <span>{playerProfile.familyHappiness ?? playerProfile.relationshipFamily ?? 60}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-rose-500 rounded-full transition-all"
                            style={{ width: `${playerProfile.familyHappiness ?? playerProfile.relationshipFamily ?? 60}%` }}
                          />
                        </div>
                        <span className="text-[9px] text-muted-foreground block mt-1 uppercase font-bold">
                          Família
                        </span>
                      </div>

                      {/* 5. Energia */}
                      <div className="text-center p-2 rounded-xl bg-secondary/50 border border-border">
                        <div className="flex items-center justify-center gap-1 text-[11px] font-black text-emerald-400 mb-1">
                          <Activity className="w-3 h-3" />
                          <span>{playerProfile.energy}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full transition-all"
                            style={{ width: `${playerProfile.energy}%` }}
                          />
                        </div>
                        <span className="text-[9px] text-muted-foreground block mt-1 uppercase font-bold">
                          Energia
                        </span>
                      </div>

                      {/* 6. Salário Semanal */}
                      <div className="text-center p-2 rounded-xl bg-secondary/50 border border-border">
                        <div className="flex items-center justify-center gap-1 text-[11px] font-black text-foreground mb-1">
                          <Coins className="w-3 h-3 text-emerald-500" />
                          <span>{formatCurrency(playerProfile.weeklyWage)}</span>
                        </div>
                        <span className="text-[9px] text-muted-foreground block mt-2.5 uppercase font-bold">
                          Salário/sem
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Barras de Relacionamento do Treinador */}
                  {mode === 'manager' && managerProfile && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 md:pt-0 border-t md:border-t-0 border-border">
                      {/* 1. Torcida */}
                      <div className="text-center p-2 rounded-xl bg-secondary/50 border border-border">
                        <div className="flex items-center justify-center gap-1 text-xs font-black text-blue-400 mb-1">
                          <Users className="w-3.5 h-3.5" />
                          <span>{managerProfile.fanApproval ?? managerProfile.fansConfidence ?? 65}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-500 rounded-full transition-all"
                            style={{ width: `${managerProfile.fanApproval ?? managerProfile.fansConfidence ?? 65}%` }}
                          />
                        </div>
                        <span className="text-[9px] text-muted-foreground block mt-1 uppercase font-bold">
                          Torcida
                        </span>
                      </div>

                      {/* 2. Diretoria */}
                      <div className="text-center p-2 rounded-xl bg-secondary/50 border border-border">
                        <div className="flex items-center justify-center gap-1 text-xs font-black text-emerald-400 mb-1">
                          <Target className="w-3.5 h-3.5" />
                          <span>{managerProfile.boardTrust ?? managerProfile.boardConfidence ?? 70}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full transition-all"
                            style={{ width: `${managerProfile.boardTrust ?? managerProfile.boardConfidence ?? 70}%` }}
                          />
                        </div>
                        <span className="text-[9px] text-muted-foreground block mt-1 uppercase font-bold">
                          Diretoria
                        </span>
                      </div>

                      {/* 3. Vestiário / Moral */}
                      <div className="text-center p-2 rounded-xl bg-secondary/50 border border-border">
                        <div className="flex items-center justify-center gap-1 text-xs font-black text-amber-400 mb-1">
                          <Flame className="w-3.5 h-3.5 text-amber-400" />
                          <span>{managerProfile.squadMorale ?? 65}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-amber-500 rounded-full transition-all"
                            style={{ width: `${managerProfile.squadMorale ?? 65}%` }}
                          />
                        </div>
                        <span className="text-[9px] text-muted-foreground block mt-1 uppercase font-bold">
                          Moral Vestiário
                        </span>
                      </div>

                      {/* 4. Imprensa */}
                      <div className="text-center p-2 rounded-xl bg-secondary/50 border border-border">
                        <div className="flex items-center justify-center gap-1 text-xs font-black text-purple-400 mb-1">
                          <Star className="w-3.5 h-3.5 fill-purple-400" />
                          <span>{managerProfile.mediaReputation ?? managerProfile.reputation ?? 60}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-purple-500 rounded-full transition-all"
                            style={{ width: `${managerProfile.mediaReputation ?? managerProfile.reputation ?? 60}%` }}
                          />
                        </div>
                        <span className="text-[9px] text-muted-foreground block mt-1 uppercase font-bold">
                          Imprensa / Mídia
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* CENTRAL DE COMANDOS DO TREINADOR (6 TELAS OFICIAIS + MINIJOGOS) */}
              {mode === 'manager' && managerProfile && (
                <div className="p-4 sm:p-5 rounded-3xl bg-zinc-950/80 border-2 border-emerald-500/40 shadow-xl space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-emerald-400 font-black text-sm">📋 GESTÃO DO CLUBE</span>
                      <span className="text-[11px] text-zinc-400">· Painel Oficial do Treinador</span>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* MasterStyle de Ouro Ativo */}
                      {(() => {
                        const goldStyle = getManagerPlayStyleGoldById(managerProfile.goldPlayStyle || 'mastermind_gold');
                        return goldStyle ? (
                          <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-300 font-black text-xs shadow-sm">
                            <span>{goldStyle.icon}</span>
                            <span>{goldStyle.name}</span>
                          </div>
                        ) : null;
                      })()}
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-bold">
                        Formação: {managerProfile.formation || '4-3-3'}
                      </span>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 font-bold">
                        Entrosamento: {managerProfile.entrosamento ?? 65}%
                      </span>
                    </div>
                  </div>

                  {/* 2 MINIJOGOS INTERATIVOS OFICIAIS DO TREINADOR */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-2xl bg-gradient-to-r from-emerald-950/40 via-zinc-900/60 to-amber-950/40 border border-emerald-500/30">
                    <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/80 border border-emerald-500/30">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-xl shrink-0">
                          📋
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h4 className="text-xs font-black text-white">Prancheta Tática</h4>
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-400">Minijogo</span>
                          </div>
                          <p className="text-[11px] text-zinc-400">Desenhe triangulações e ganhe +10% de entrosamento</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsTacticalBoardOpen(true)}
                        className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs uppercase tracking-wider transition cursor-pointer shrink-0 ml-2 shadow-sm"
                      >
                        Treinar Jogada
                      </button>
                    </div>

                    <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-900/80 border border-amber-500/30">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-xl shrink-0">
                          🎙️
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h4 className="text-xs font-black text-white">Preleção de Vestiário</h4>
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-400">Minijogo</span>
                          </div>
                          <p className="text-[11px] text-zinc-400">Acerte o tom motivacional e ganhe +20 de moral</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsManagerSpeechOpen(true)}
                        className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-black text-xs uppercase tracking-wider transition cursor-pointer shrink-0 ml-2 shadow-sm"
                      >
                        Fazer Preleção
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
                    <button
                      onClick={() => setIsManagerRosterOpen(true)}
                      className="flex flex-col items-center justify-center p-3 rounded-xl bg-zinc-900/80 hover:bg-zinc-800/80 border border-zinc-800 hover:border-emerald-500/50 transition group cursor-pointer"
                    >
                      <span className="text-xl mb-1 group-hover:scale-110 transition-transform">👥</span>
                      <span className="text-xs font-black text-white group-hover:text-emerald-400 transition">Elenco</span>
                      <span className="text-[10px] text-zinc-400">Titulares & Banco</span>
                    </button>

                    <button
                      onClick={() => setIsManagerTacticsOpen(true)}
                      className="flex flex-col items-center justify-center p-3 rounded-xl bg-zinc-900/80 hover:bg-zinc-800/80 border border-zinc-800 hover:border-emerald-500/50 transition group cursor-pointer"
                    >
                      <span className="text-xl mb-1 group-hover:scale-110 transition-transform">⚽</span>
                      <span className="text-xs font-black text-white group-hover:text-emerald-400 transition">Tática</span>
                      <span className="text-[10px] text-zinc-400">Campinho & Postura</span>
                    </button>

                    <button
                      onClick={() => setIsManagerTrainingOpen(true)}
                      className="flex flex-col items-center justify-center p-3 rounded-xl bg-zinc-900/80 hover:bg-zinc-800/80 border border-zinc-800 hover:border-emerald-500/50 transition group cursor-pointer"
                    >
                      <span className="text-xl mb-1 group-hover:scale-110 transition-transform">🏋️</span>
                      <span className="text-xs font-black text-white group-hover:text-emerald-400 transition">Treino</span>
                      <span className="text-[10px] text-zinc-400">CT & Individual</span>
                    </button>

                    <button
                      onClick={() => setIsManagerTransferMarketOpen(true)}
                      className="flex flex-col items-center justify-center p-3 rounded-xl bg-zinc-900/80 hover:bg-zinc-800/80 border border-zinc-800 hover:border-emerald-500/50 transition group cursor-pointer"
                    >
                      <span className="text-xl mb-1 group-hover:scale-110 transition-transform">🔎</span>
                      <span className="text-xs font-black text-white group-hover:text-emerald-400 transition">Mercado</span>
                      <span className="text-[10px] text-zinc-400">Olheiros & Compras</span>
                    </button>

                    <button
                      onClick={() => setIsManagerFinancesOpen(true)}
                      className="flex flex-col items-center justify-center p-3 rounded-xl bg-zinc-900/80 hover:bg-zinc-800/80 border border-zinc-800 hover:border-emerald-500/50 transition group cursor-pointer"
                    >
                      <span className="text-xl mb-1 group-hover:scale-110 transition-transform">💰</span>
                      <span className="text-xs font-black text-white group-hover:text-emerald-400 transition">Finanças</span>
                      <span className="text-[10px] text-zinc-400">Estádio & Diretoria</span>
                    </button>

                    <button
                      onClick={() => setIsManagerCareerOpen(true)}
                      className="flex flex-col items-center justify-center p-3 rounded-xl bg-zinc-900/80 hover:bg-zinc-800/80 border border-zinc-800 hover:border-emerald-500/50 transition group cursor-pointer"
                    >
                      <span className="text-xl mb-1 group-hover:scale-110 transition-transform">📜</span>
                      <span className="text-xs font-black text-white group-hover:text-emerald-400 transition">Carreira</span>
                      <span className="text-[10px] text-zinc-400">Ficha & Troféus</span>
                    </button>
                  </div>

                  <button
                    onClick={() => setIsManagerDeepOpen(true)}
                    className="mt-2.5 w-full flex items-center justify-center gap-2 p-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 transition cursor-pointer"
                  >
                    <span className="text-xl">🧑‍🏫</span>
                    <span className="text-xs font-black text-emerald-300">Treinador Completo</span>
                    <span className="text-[10px] text-zinc-400">Treino semanal • Coletiva • Base/Olheiro • Estádio/CT</span>
                  </button>

                  {/* Ações Especiais de Vestiário & Bola Oficial */}
                  <div className="pt-2 border-t border-zinc-800 flex flex-wrap items-center justify-between gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        const res = holdLockerRoomMeeting();
                        setMeetingToast({ message: res.message, success: res.success });
                        setTimeout(() => setMeetingToast(null), 3500);
                      }}
                      className="py-2 px-3.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <span>🗣️</span>
                      <span>Reunião de Vestiário (+15 Moral)</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-zinc-400">Bola da Partida:</span>
                      {(() => {
                        const ball = getBallById(equippedBallId || 'classic_capotao');
                        return (
                          <button
                            type="button"
                            onClick={() => setIsShopModalOpen(true)}
                            className="py-1 px-2.5 rounded-lg bg-zinc-900 border border-zinc-700 hover:border-emerald-500/50 text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer transition-colors"
                          >
                            {ball?.image ? (
                              <img src={ball.image} alt={ball.name} loading="lazy" decoding="async" className="w-4 h-4 object-contain shrink-0" />
                            ) : (
                              <span>{ball?.icon || '⚽'}</span>
                            )}
                            <span>{ball?.name || 'Capotão'}</span>
                            <span className="text-[10px] text-emerald-400">({ball?.rarity || 'Comum'})</span>
                          </button>
                        );
                      })()}
                    </div>
                  </div>
                </div>
              )}

              {/* FEEDBACK DE REUNIÃO DE VESTIÁRIO */}
              {meetingToast && (
                <div className={`p-3.5 rounded-2xl border text-xs font-black flex items-center justify-center gap-2 animate-in zoom-in-95 duration-200 shadow-lg ${
                  meetingToast.success 
                    ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400 shadow-emerald-500/10' 
                    : 'bg-rose-500/20 border-rose-500/40 text-rose-400 shadow-rose-500/10'
                }`}>
                  <Users className="w-4 h-4" />
                  <span>{meetingToast.message}</span>
                </div>
              )}

              {/* FEEDBACK AO CONSUMIR ENERGÉTICO NRG */}
              {nrgToast && (
                <div className="p-3.5 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-xs font-black flex items-center justify-center gap-2 animate-in zoom-in-95 duration-200 shadow-lg shadow-emerald-500/10">
                  <Zap className="w-4 h-4 text-emerald-400 fill-current animate-bounce" />
                  <span>{nrgToast}</span>
                </div>
              )}

              {/* FEEDBACK DE FUNÇÃO TÁTICA ASSUMIDA */}
              {roleToast && (
                <div className="p-3.5 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-black flex items-center justify-center gap-2 animate-in zoom-in-95 duration-200 shadow-lg shadow-amber-500/10">
                  <Sparkles className="w-4 h-4 text-amber-400 animate-spin" />
                  <span>{roleToast}</span>
                </div>
              )}

              {/* CARD DE GESTÃO DO ATLETA ESTILO NEW STAR SOCCER (NSS) */}
              {mode === 'player' && playerProfile && (
                <div className="p-5 sm:p-6 rounded-3xl bg-card border-2 border-emerald-500/30 shadow-xl space-y-4 relative overflow-hidden">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/80 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xl font-black">
                        ⚡
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                            Vida de Atleta • Fora de Campo
                          </span>
                          <span className="text-xs text-amber-400 flex items-center">
                            {'★'.repeat(Math.min(5, Math.max(1, Math.round(playerProfile.overall / 18))))}
                            <span className="text-muted-foreground ml-1 text-[11px] font-mono">
                              ({(playerProfile.overall / 18).toFixed(1)} estrelas)
                            </span>
                          </span>
                        </div>
                        <h3 className="font-display text-lg font-black text-foreground">
                          Painel de Equipamentos, Energia & Staff
                        </h3>
                      </div>
                    </div>

                    {/* Botões Rápidos da Loja, Arena Online e Treino */}
                    <div className="flex items-center gap-2">
                      <Link
                        href="/online"
                        className="py-2 px-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 hover:from-emerald-400 hover:to-emerald-300 text-zinc-950 font-black text-xs flex items-center gap-1.5 transition-transform active:scale-95 cursor-pointer shadow-md shadow-emerald-500/25"
                      >
                        <Swords className="w-3.5 h-3.5 fill-current" />
                        Arena X1
                      </Link>

                      <button
                        type="button"
                        onClick={() => setIsShopModalOpen(true)}
                        className="py-2 px-3.5 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        Loja do Atleta
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setTrainingType('penalty');
                          setIsTrainingModalOpen(true);
                        }}
                        className="py-2 px-3.5 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-foreground font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Target className="w-3.5 h-3.5 text-emerald-400" />
                        Minigames
                      </button>
                    </div>
                  </div>

                  {/* SEÇÃO 1: PAINEL DE NRG DRINKS (4 LATINHAS DO NEW STAR SOCCER) */}
                  <div className="bg-secondary/40 p-4 rounded-2xl border border-border space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xl">🥤</span>
                        <div>
                          <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 block">
                            NRG Drinks • Estoque de Energia (NSS)
                          </span>
                          <span className="text-xs text-muted-foreground">
                            Latinhas de recuperação física rápida para as partidas
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setIsShopModalOpen(true)}
                        className="py-1 px-2.5 rounded-lg bg-card border border-border text-[11px] font-black text-foreground hover:border-emerald-500 hover:text-emerald-400 transition-colors cursor-pointer"
                      >
                        + Comprar Latinhas
                      </button>
                    </div>

                    {/* Grade das 4 Latinhas Clássicas */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {NRG_DRINKS_CATALOG.map((drink) => {
                        const inv = playerProfile.nrgInventory || { 
                          classic: playerProfile.energyDrinksCount || 0, 
                          power: 0, 
                          focus: 0, 
                          gold: 0 
                        };
                        const stock = inv[drink.id] || 0;
                        const isMax = playerProfile.energy >= 100;

                        return (
                          <div 
                            key={drink.id}
                            className={`p-3 rounded-xl border flex flex-col justify-between gap-2 transition-all ${
                              stock > 0 
                                ? 'bg-card border-border shadow-sm' 
                                : 'bg-secondary/40 border-border/60 opacity-65'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <div className={`w-7 h-7 rounded-lg bg-gradient-to-br ${drink.bgGradient} text-white flex items-center justify-center text-sm shadow-sm`}>
                                  {drink.icon}
                                </div>
                                <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded border ${drink.badgeColor}`}>
                                  {drink.colorName}
                                </span>
                              </div>
                              <span className="font-mono text-xs font-black text-foreground whitespace-nowrap shrink-0">
                                {stock} {stock === 1 ? 'lata' : 'latas'}
                              </span>
                            </div>

                            <div>
                              <span className="text-xs font-bold text-foreground block truncate">
                                {drink.name}
                              </span>
                              <span className="text-[10px] text-emerald-400 font-semibold block">
                                +{drink.energyBonus}% NRG
                              </span>
                            </div>

                            <button
                              type="button"
                              disabled={stock <= 0 || isMax}
                              onClick={() => handleDrinkNrg(drink.id)}
                              className={`w-full py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center justify-center gap-1 ${
                                stock > 0 && !isMax
                                  ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-sm active:scale-95'
                                  : 'bg-secondary text-muted-foreground opacity-40 cursor-not-allowed'
                              }`}
                            >
                              <Zap className="w-3 h-3 fill-current" />
                              {isMax ? 'Cheio' : stock > 0 ? 'Beber' : 'Sem Estoque'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* SEÇÃO 2: CHUTEIRAS COM BÔNUS DE ATRIBUTOS E DESGASTE (NSS) */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {/* Card de Chuteira Equipada */}
                    <div 
                      onClick={() => setIsShopModalOpen(true)}
                      className="p-4 rounded-2xl bg-secondary/50 hover:bg-secondary border border-border transition-all cursor-pointer flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-2xl">👟</span>
                          <div>
                            <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground block">
                              Chuteira Equipada • Boots (NSS)
                            </span>
                            <h4 className="font-display text-sm font-black text-foreground">
                              {playerProfile.activeBoot ? playerProfile.activeBoot.name : 'Chuteira Gasta'}
                            </h4>
                          </div>
                        </div>

                        {playerProfile.activeBoot && (
                          <span 
                            className="w-4 h-4 rounded-full border border-white/40 shadow-inner" 
                            style={{ backgroundColor: playerProfile.activeBoot.color || '#18181b' }}
                            title="Cor da chuteira"
                          />
                        )}
                      </div>

                      {/* Barras de Atributos da Chuteira */}
                      {playerProfile.activeBoot ? (
                        <div className="grid grid-cols-3 gap-2 bg-card/70 p-2 rounded-xl border border-border text-center">
                          <div>
                            <span className="text-[9px] text-muted-foreground uppercase font-bold block">Ritmo</span>
                            <span className="font-mono text-xs font-black text-emerald-400">
                              +{playerProfile.activeBoot.bonus.pace || 0}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] text-muted-foreground uppercase font-bold block">Força</span>
                            <span className="font-mono text-xs font-black text-emerald-400">
                              +{playerProfile.activeBoot.bonus.shooting || playerProfile.activeBoot.bonus.power || 0}
                            </span>
                          </div>
                          <div>
                            <span className="text-[9px] text-muted-foreground uppercase font-bold block">Técnica</span>
                            <span className="font-mono text-xs font-black text-emerald-400">
                              +{playerProfile.activeBoot.bonus.passing || playerProfile.activeBoot.bonus.technique || 0}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          Nenhuma chuteira equipada. Compre um par na loja para ativar os bônus.
                        </p>
                      )}

                      {/* Durabilidade Restante */}
                      <div className="pt-2 border-t border-border flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          {playerProfile.activeBoot 
                            ? `${playerProfile.activeBoot.matchesRemaining} partidas restantes`
                            : '0 partidas'}
                        </span>
                        <span className="text-emerald-400 font-bold hover:underline">
                          Trocar / Comprar ➔
                        </span>
                      </div>
                    </div>

                    {/* Card de Pessoal & Staff */}
                    <div 
                      onClick={() => setIsShopModalOpen(true)}
                      className="p-4 rounded-2xl bg-secondary/50 hover:bg-secondary border border-border transition-all cursor-pointer flex flex-col justify-between gap-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Users className="w-5 h-5 text-sky-400" />
                          <div>
                            <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground block">
                              Staff & Equipe Pessoal
                            </span>
                            <h4 className="font-display text-sm font-black text-foreground">
                              {playerProfile.staff?.agent ? playerProfile.staff.agent.name : 'Sem Agente Contratado'}
                            </h4>
                          </div>
                        </div>
                        <span className="text-xs text-sky-400 font-bold">Ver Equipe</span>
                      </div>

                      <div className="space-y-1.5 text-xs text-muted-foreground bg-card/70 p-2.5 rounded-xl border border-border">
                        <div className="flex items-center justify-between">
                          <span>Empresário:</span>
                          <strong className="text-foreground">{playerProfile.staff?.agent ? '✓ Ativo' : 'Não'}</strong>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Fisioterapeuta:</span>
                          <strong className="text-foreground">{playerProfile.staff?.physio ? '✓ Ativo' : 'Não'}</strong>
                        </div>
                        <div className="flex items-center justify-between">
                          <span>Assessora de Imprensa:</span>
                          <strong className="text-foreground">{playerProfile.staff?.press ? '✓ Ativo' : 'Não'}</strong>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-border flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          {playerProfile.staff?.physio ? 'Recuperação física acelerada' : 'Contrate para evitar lesões'}
                        </span>
                        <span className="text-sky-400 font-bold hover:underline">
                          Gerenciar ➔
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* CARD DE COLETIVA DE IMPRENSA / POLÊMICA HISTÓRICA */}
              {pendingControversy ? (
                <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-rose-500/15 via-rose-500/5 to-amber-500/10 border-2 border-rose-500/50 shadow-xl relative overflow-hidden animate-in fade-in duration-300">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-rose-500 text-zinc-950 flex items-center justify-center shrink-0 shadow-lg shadow-rose-500/30 animate-pulse">
                        <Mic className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-rose-500 text-zinc-950">
                            🔴 Coletiva Urgente
                          </span>
                          <span className="text-xs text-rose-400 font-bold">
                            {pendingControversy.title}
                          </span>
                        </div>
                        <p className="text-xs sm:text-sm font-semibold text-foreground italic max-w-xl">
                          “{pendingControversy.reporterQuestion.replace(/^["'“”]+|["'“”]+$/g, '').trim()}”
                        </p>
                        <span className="text-[11px] text-muted-foreground block mt-1">
                          {pendingControversy.realLifeInspiration}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => setIsControversyModalOpen(true)}
                      className="py-3 px-6 rounded-2xl bg-rose-500 hover:bg-rose-400 text-zinc-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-rose-500/20 transition-transform active:scale-95 cursor-pointer whitespace-nowrap"
                    >
                      <Mic className="w-4 h-4" />
                      Responder aos Repórteres
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-2xl bg-secondary/50 border border-border flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Mic className="w-4 h-4 text-emerald-500" />
                    <span>Nenhuma coletiva pendente nesta semana. A imprensa está calma nos bastidores.</span>
                  </div>
                  <button
                    onClick={() => {
                      triggerRandomControversy();
                      setIsControversyModalOpen(true);
                    }}
                    className="py-1.5 px-3 rounded-xl bg-card hover:bg-secondary border border-border text-foreground font-bold text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  >
                    <Flame className="w-3.5 h-3.5 text-rose-500" />
                    Simular Coletiva Polêmica
                  </button>
                </div>
              )}

              {/* FOCO DE TREINO SEMANAL (MODO JOGADOR) */}
              {mode === 'player' && playerProfile && (
                <div className="p-5 rounded-2xl bg-card border border-border shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-black uppercase tracking-wider text-emerald-500 flex items-center gap-1.5">
                        <Target className="w-4 h-4" />
                        Foco de Treino da Semana
                      </span>
                      <p className="text-[11px] text-muted-foreground">
                        Defina qual fundamento seu atleta priorizará nas sessões de treinamento semanais.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
                    {trainingOptions.map((opt) => {
                      const Icon = opt.icon;
                      const isSelected = (playerProfile.trainingFocus || 'finishing') === opt.id;

                      return (
                        <button
                          key={opt.id}
                          onClick={() => setTrainingFocus(opt.id)}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-1.5 ${
                            isSelected
                              ? 'border-emerald-500 bg-emerald-500/15 shadow-sm'
                              : 'border-border bg-secondary/50 hover:bg-secondary'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <Icon className={`w-4 h-4 ${isSelected ? 'text-emerald-500' : 'text-muted-foreground'}`} />
                            {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
                          </div>
                          <div>
                            <span className="font-bold text-foreground block text-[11px] leading-tight">
                              {opt.label}
                            </span>
                            <span className="text-[10px] text-muted-foreground block mt-0.5">
                              {opt.desc}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* SISTEMA DE RETENÇÃO: MISSÕES RELÂMPAGO & DUELO DA TEMPORADA */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 1. Missões Relâmpago Pré-Jogo */}
                <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-card via-card to-emerald-950/20 border border-emerald-500/30 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3 border-b border-border/60 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="p-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
                          <Target className="w-4 h-4" />
                        </span>
                        <div>
                          <h4 className="font-display text-sm font-black text-foreground">
                            Missões Relâmpago Pré-Jogo
                          </h4>
                          <span className="text-[10px] text-muted-foreground block">
                            Objetivos táticos para cumprir nesta partida
                          </span>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono font-black uppercase text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                        2 Missões Ativas
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {flashMissions && flashMissions.length > 0 ? (
                        flashMissions.map((m) => (
                          <div 
                            key={m.id}
                            className="p-2.5 rounded-xl bg-secondary/50 border border-border/80 flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="text-xl shrink-0">{m.icon}</span>
                              <div className="min-w-0">
                                <span className="text-xs font-bold text-foreground block truncate">
                                  {m.title}
                                </span>
                                <span className="text-[10px] text-muted-foreground block truncate">
                                  {m.description}
                                </span>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="text-[10px] font-black font-mono text-emerald-400 block">
                                +{formatCurrency(m.rewardMoney)}
                              </span>
                              <span className="text-[9px] font-semibold text-amber-400 block">
                                +{m.rewardXP} XP {m.rewardMorale ? `• +${m.rewardMorale} Moral` : ''}
                              </span>
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-muted-foreground italic">
                          Missões da rodada serão sorteadas na próxima semana.
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 pt-2 border-t border-border/50 flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>💡 Cumprir missões acelera a evolução do Overall.</span>
                    <button
                      type="button"
                      onClick={() => setIsAchievementsOpen(true)}
                      className="text-emerald-400 hover:underline font-bold text-[10px]"
                    >
                      Ver Todas Conquistas →
                    </button>
                  </div>
                </div>

                {/* 2. Duelo da Temporada ⚔️ (Rivalidade Direta) */}
                <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-br from-card via-card to-amber-950/20 border border-amber-500/30 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3 border-b border-border/60 pb-2">
                      <div className="flex items-center gap-2">
                        <span className="p-1.5 rounded-lg bg-amber-500/15 border border-amber-500/30 text-amber-400">
                          <Swords className="w-4 h-4" />
                        </span>
                        <div>
                          <h4 className="font-display text-sm font-black text-foreground">
                            Duelo da Temporada ⚔️
                          </h4>
                          <span className="text-[10px] text-muted-foreground block">
                            Rivalidade direta pelo topo da {currentClub?.division || 'Divisão'}
                          </span>
                        </div>
                      </div>
                      <span className="text-[10px] font-mono font-black uppercase text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                        {seasonRivalry?.rivalClubName || 'Rival'}
                      </span>
                    </div>

                    {seasonRivalry ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs bg-secondary/40 p-2 rounded-xl border border-border">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-foreground">
                              {mode === 'player' ? (playerProfile?.nickname || playerProfile?.name || 'Você') : (managerProfile?.name || 'Seu Time')}
                            </span>
                          </div>
                          <span className="font-black text-amber-400 text-xs uppercase tracking-wider">X</span>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-zinc-300">
                              {seasonRivalry.rivalName}
                            </span>
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-center text-xs">
                          <div className="p-2 rounded-xl bg-secondary/30 border border-border">
                            <span className="text-[10px] text-muted-foreground block uppercase font-bold">
                              {mode === 'player' ? 'Gols' : 'Vitórias'}
                            </span>
                            <div className="flex items-center justify-center gap-2 font-mono font-black mt-0.5">
                              <span className="text-emerald-400">{mode === 'player' ? seasonRivalry.stats.userGoals : seasonRivalry.stats.userWins}</span>
                              <span className="text-muted-foreground">:</span>
                              <span className="text-rose-400">{mode === 'player' ? seasonRivalry.stats.rivalGoals : seasonRivalry.stats.rivalWins}</span>
                            </div>
                          </div>

                          <div className="p-2 rounded-xl bg-secondary/30 border border-border">
                            <span className="text-[10px] text-muted-foreground block uppercase font-bold">
                              {mode === 'player' ? 'Assists' : 'Jogos'}
                            </span>
                            <div className="flex items-center justify-center gap-2 font-mono font-black mt-0.5">
                              <span className="text-emerald-400">{mode === 'player' ? seasonRivalry.stats.userAssists : seasonRivalry.stats.matchesPlayed}</span>
                              <span className="text-muted-foreground">:</span>
                              <span className="text-rose-400">{mode === 'player' ? seasonRivalry.stats.rivalAssists : seasonRivalry.stats.matchesPlayed}</span>
                            </div>
                          </div>

                          <div className="p-2 rounded-xl bg-secondary/30 border border-border">
                            <span className="text-[10px] text-muted-foreground block uppercase font-bold">
                              Nota Média
                            </span>
                            <div className="flex items-center justify-center gap-2 font-mono font-black mt-0.5">
                              <span className="text-emerald-400">{seasonRivalry.stats.userAverageRating.toFixed(1)}</span>
                              <span className="text-muted-foreground">:</span>
                              <span className="text-rose-400">{seasonRivalry.stats.rivalAverageRating.toFixed(1)}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground italic">
                        Rivalidade será estabelecida na primeira rodada.
                      </p>
                    )}
                  </div>

                  <div className="mt-3 pt-2 border-t border-border/50 text-[11px] text-muted-foreground">
                    <span>🏆 Supere seu rival até o fim do ano para ganhar reputação e bônus da torcida.</span>
                  </div>
                </div>
              </div>

              {/* Grid 2 Colunas: Próxima Partida & Ações Rápidas */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Coluna 1 & 2: Próxima Partida */}
                <div className="md:col-span-2 p-5 rounded-2xl bg-card border border-border shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs font-black uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-emerald-500" />
                        {currentWeek > 48 ? 'Temporada encerrada' : `Próxima Partida • Rodada ${nextFixture?.week ?? currentWeek} de 48`}
                      </span>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-secondary text-emerald-500">
                        {(nextFixture && COMPETITION_LABEL[nextFixture.competition]) || (currentClub ? DIVISION_LABEL[currentClub.division] : '')}
                      </span>
                    </div>

                    {/* Faixa de Clássico / Rivalidade */}
                    {isDerby && (
                      <div className="mb-3 py-2 px-3 rounded-xl bg-gradient-to-r from-red-600/25 via-amber-500/25 to-red-600/25 border border-red-500/40 text-center flex items-center justify-center gap-2 animate-pulse">
                        <Flame className="w-4 h-4 text-red-500" />
                        <span className="font-display text-xs font-black uppercase tracking-wider text-red-400">
                          🔥 {derbyName} • Clássico Decisivo (Moral da Torcida x2)
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Confronto */}
                  <div className="flex items-center justify-around py-4">
                    {/* Mandante */}
                    <div className="flex flex-col items-center text-center gap-2">
                      <ClubBadge
                        primaryColor={homeClub?.primaryColor || '#10b981'}
                        secondaryColor={homeClub?.secondaryColor || '#ffffff'}
                        shortName={homeClub?.shortName || 'CAS'}
                        size="lg"
                      />
                      <div>
                        <span className="font-display text-base font-bold text-foreground block max-w-[120px] truncate">
                          {homeClub?.name}
                        </span>
                        <span className="text-[10px] text-muted-foreground">Mandante</span>
                      </div>
                    </div>

                    <div className="text-center px-4">
                      <span className="font-display text-3xl font-black text-muted-foreground">
                        VS
                      </span>
                      <span className="text-[11px] font-semibold text-emerald-500 block mt-1">
                        {homeClub?.stadiumName && /^est[áa]dio\b/i.test(homeClub.stadiumName) ? homeClub.stadiumName : `Estádio ${homeClub?.stadiumName || ''}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsStadiumModalOpen(true)}
                        className="mt-1.5 px-2.5 py-0.5 rounded-full bg-secondary hover:bg-secondary/80 border border-border text-[9px] font-black text-amber-400 hover:text-amber-300 transition inline-flex items-center gap-1 cursor-pointer shadow-sm"
                      >
                        <span>🏟️</span> Gramado & Clima VIP
                      </button>
                    </div>

                    {/* Visitante */}
                    <div className="flex flex-col items-center text-center gap-2">
                      <ClubBadge
                        primaryColor={awayClub?.primaryColor || '#0284c7'}
                        secondaryColor={awayClub?.secondaryColor || '#ffffff'}
                        shortName={awayClub?.shortName || 'VIS'}
                        size="lg"
                      />
                      <div>
                        <span className="font-display text-base font-bold text-foreground block max-w-[120px] truncate">
                          {awayClub?.name}
                        </span>
                        <span className="text-[10px] text-muted-foreground">Visitante</span>
                      </div>
                    </div>
                  </div>

                  {/* Seus Companheiros de Equipe Titulares */}
                  {currentClub && (
                    <div className="p-3 rounded-xl bg-secondary/40 border border-border mt-1 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold text-muted-foreground">
                        <span className="flex items-center gap-1.5 text-foreground">
                          <Users className="w-3.5 h-3.5 text-emerald-400" />
                          {mode === 'player' ? 'Seus Companheiros Titulares no Time' : 'Escalação Titular do seu Clube'}
                        </span>
                        <span className="text-[10px] text-muted-foreground font-mono">Formação {managerProfile?.formation || currentClub.tactics?.formation || '4-3-3'}</span>
                      </div>
                      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
                        {((isYouth ? currentClub.youthRoster : currentClub.roster) || []).slice(0, 11).map((teammate, idx) => {
                          const isUser = mode === 'player' && !!playerProfile?.id && teammate.id === playerProfile.id;
                          return (
                            <div
                              key={teammate.id}
                              className={`px-2 py-1 rounded-lg border text-[10px] shrink-0 flex items-center gap-1 ${
                                isUser 
                                  ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300 font-black' 
                                  : 'bg-card/70 border-border text-foreground font-semibold'
                              }`}
                            >
                              <span className="text-muted-foreground font-mono">#{idx + 1}</span>
                              <span className="truncate max-w-[80px]">{isUser ? (playerProfile?.nickname || 'VOCÊ') : teammate.name.split(' ')[0]}</span>
                              <span className="text-[9px] text-emerald-400 font-mono">({isUser ? (playerProfile?.position || teammate.position) : teammate.position})</span>
                              {isUser && <span className="text-[8px] bg-emerald-500 text-zinc-950 px-1 rounded font-black">VOCÊ</span>}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Botões de Ação da Partida (Ao Vivo x Simulação Rápida) */}
                  <div className="pt-4 border-t border-border mt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span className="text-xs text-muted-foreground">
                      {mode === 'player' && playerProfile?.isYouthTeam
                        ? 'Você está escalado no time Sub-20 nesta rodada.'
                        : 'Elenco principal pronto para o confronto.'}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {currentWeek > 48 ? (
                        <button
                          type="button"
                          onClick={handleAdvanceWeek}
                          disabled={advancing}
                          className="py-2.5 px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-xs uppercase tracking-wider flex items-center gap-2 transition-transform active:scale-95 shadow-lg cursor-pointer disabled:opacity-50"
                        >
                          <Trophy className="w-4 h-4" />
                          Encerrar temporada e ver campeões
                        </button>
                      ) : (<>
                      <button
                        type="button"
                        onClick={() => handlePlayMatch(true)}
                        className="py-2.5 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs uppercase tracking-wider flex items-center gap-2 transition-transform active:scale-95 shadow-lg shadow-emerald-500/25 cursor-pointer"
                      >
                        <Play className="w-4 h-4 fill-current" />
                        {hasMatchThisWeek ? 'Jogar Partida (Ao Vivo)' : nextFixture ? `⏩ Ir até o jogo (semana ${nextFixture.week})` : 'Folga — avançar semana'}
                      </button>

                      <button
                        type="button"
                        onClick={handleAdvanceWeek}
                        disabled={advancing}
                        className="py-2.5 px-4 rounded-xl bg-secondary hover:bg-secondary/80 border border-border text-foreground font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <FastForward className="w-3.5 h-3.5" />
                        {advancing ? 'Simulando...' : 'Simulação Rápida'}
                      </button>

                      <SimulateUntilDecisionButton />
                      <SimulateSeasonButton />
                      </>)}
                    </div>
                  </div>
                </div>

                {/* Coluna 3: Atalhos Rápidos */}
                <div className="p-5 rounded-2xl bg-card border border-border shadow-sm flex flex-col justify-between space-y-3">
                  <span className="text-xs font-black uppercase tracking-wider text-muted-foreground">
                    Menu Central
                  </span>

                  <div className="space-y-2">
                    {/* 1. Cartinha PNG para Viralizar */}
                    <button
                      onClick={() => setIsCardGeneratorOpen(true)}
                      className="w-full p-2.5 rounded-xl bg-gradient-to-r from-emerald-500/15 to-emerald-400/10 hover:from-emerald-500/25 hover:to-emerald-400/20 text-emerald-400 text-xs font-black flex items-center justify-between transition-colors border border-emerald-500/30 cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-emerald-400" />
                        Card de Carreira (Stories & Feed)
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-emerald-400" />
                    </button>

                    {/* Tutorial Rápido */}
                    <button
                      onClick={() => setIsTutorialOpen(true)}
                      className="w-full p-2.5 rounded-xl bg-zinc-800/60 hover:bg-zinc-800 text-zinc-300 text-xs font-bold flex items-center justify-between transition-colors border border-zinc-700/60 cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <span>📖</span>
                        Como Jogar (Guia Rápido)
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
                    </button>

                    {/* 2. Rede Social da Torcida */}
                    <button
                      onClick={() => setIsTorcidaFeedOpen(true)}
                      className="w-full p-2.5 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground text-xs font-bold flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <MessageSquareQuote className="w-4 h-4 text-sky-400" />
                        Rede Social da Torcida
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                    </button>

                    {/* 3. Hall da Fama & Conquistas */}
                    <button
                      onClick={() => setIsAchievementsOpen(true)}
                      className="w-full p-2.5 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground text-xs font-bold flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Award className="w-4 h-4 text-purple-400" />
                        Hall da Fama & Badges
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                    </button>

                    {/* 4. Seleção Brasileira */}
                    <button
                      onClick={() => setIsNationalTeamOpen(true)}
                      className="w-full p-2.5 rounded-xl bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-500 dark:text-yellow-400 text-xs font-bold flex items-center justify-between transition-colors border border-yellow-500/20 cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <span className="text-sm">🇧🇷</span>
                        Seleção Brasileira (Amarelinha)
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-yellow-500" />
                    </button>

                    {/* 5. Modo Desafios */}
                    <Link
                      href="/desafios"
                      className="w-full p-2.5 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground text-xs font-bold flex items-center justify-between transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <Flame className="w-4 h-4 text-rose-500" />
                        Modo Desafios (Cenários)
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                    </Link>

                    <Link
                      href="/competicoes"
                      className="w-full p-2.5 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground text-xs font-bold flex items-center justify-between transition-colors"
                    >
                      <span className="flex items-center gap-2">
                        <Trophy className="w-4 h-4 text-amber-500" />
                        Tabelas & Copa do Brasil
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                    </Link>

                    <Link
                      href="/ranking"
                      className="w-full p-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 dark:text-amber-400 text-xs font-bold flex items-center justify-between transition-colors border border-amber-500/20"
                    >
                      <span className="flex items-center gap-2">
                        <Award className="w-4 h-4 text-amber-500" />
                        Rankings & Premiações
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-amber-500" />
                    </Link>

                    <button
                      onClick={() => {
                        if (pendingTransferOffer) {
                          setIsTransferModalOpen(true);
                          return;
                        }
                        const res = triggerTransferOffer();
                        if (res.success) {
                          setTransferFeedback(null);
                          setIsTransferModalOpen(true);
                        } else {
                          setTransferFeedback(res.message);
                        }
                      }}
                      className="w-full p-2.5 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground text-xs font-bold flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Briefcase className="w-4 h-4 text-emerald-500" />
                        Mercado da Bola {pendingTransferOffer ? '🔴 (1 Proposta)' : '(Sondar)'}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                    </button>
                    {transferFeedback && (
                      <p className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] font-semibold text-amber-500">
                        {transferFeedback}
                      </p>
                    )}
                    {mode === 'player' && playerProfile && !playerProfile.isFreeAgent && !confirmRescission && (
                      <button type="button" onClick={() => setConfirmRescission(true)} className="w-full p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs font-bold flex items-center justify-between cursor-pointer min-h-11">
                        <span>✂️ Pedir rescisão e sair do clube</span><ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {mode === 'player' && confirmRescission && (
                      <div className="p-3 rounded-xl bg-rose-500/10 border-2 border-rose-500/50 space-y-2">
                        <p className="text-[11px] font-semibold text-rose-300">Rescindir paga multa (metade dos salários restantes; base sem multa), derruba moral/relação com diretoria e torcida e te deixa agente livre, sem salário até assinar com outro clube. Confirmar?</p>
                        <div className="flex gap-2">
                          <button type="button" onClick={() => setConfirmRescission(false)} className="flex-1 py-2 rounded-lg bg-secondary text-xs font-bold cursor-pointer min-h-11">Voltar</button>
                          <button type="button" onClick={() => { const res = requestRescission(); setTransferFeedback(res.message); setConfirmRescission(false); }} className="flex-1 py-2 rounded-lg bg-rose-600 text-white text-xs font-black cursor-pointer min-h-11">Rescindir</button>
                        </div>
                      </div>
                    )}

                    <button
                      onClick={() => setActiveTab('roster')}
                      className="w-full p-2.5 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground text-xs font-bold flex items-center justify-between transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-2">
                        <Users className="w-4 h-4 text-sky-400" />
                        Ficha Técnica de Atributos
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
                    </button>
                  </div>

                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-500 font-semibold leading-relaxed">
                    ⚽ <strong>Fase 2 Ativa:</strong> Calendário de 48 semanas, Copa do Brasil, Copinha Sub-20 e evolução contínua funcionando.
                  </div>
                </div>
              </div>

              {/* Bloco: Feed das 3 Últimas Notícias */}
              <div className="p-5 rounded-2xl bg-card border border-border shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-black text-foreground flex items-center gap-2">
                    <Newspaper className="w-4 h-4 text-emerald-500" />
                    Últimas Manchetes da Semana
                  </h3>
                  <Link
                    href="/noticias"
                    className="text-xs font-bold text-emerald-500 hover:underline flex items-center gap-0.5"
                  >
                    Ver Diário Completo
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>

                <div className="divide-y divide-border">
                  {newsFeed.slice(0, 3).map((news) => (
                    <div key={news.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3 group">
                      <div className="relative w-20 h-16 rounded-xl overflow-hidden bg-zinc-950 shrink-0 border border-border">
                        <Image
                          src={news.imageUrl || (news.category === 'drama' ? '/images/news/coletiva.webp' : '/images/news/estadio.webp')}
                          alt={news.headline}
                          fill
                          sizes="80px"
                          loading="lazy"
                          decoding="async"
                          className="object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-500">
                            {news.portalName || news.category}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            Semana {news.week} • {news.seasonYear}
                          </span>
                        </div>
                        <h4 className="text-xs sm:text-sm font-bold text-foreground leading-snug truncate group-hover:text-emerald-400 transition-colors">
                          {news.headline}
                        </h4>
                        <p className="text-[11px] text-muted-foreground leading-relaxed line-clamp-1">
                          {news.body}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ============================================================ */}
          {/* ABA 2: ELENCO & ATRIBUTOS */}
          {/* ============================================================ */}
          {activeTab === 'roster' && (
            <div className="space-y-6">
              {/* Prancheta Tática & Gestão dos 11 Titulares vs Reservas */}
              <TacticsBoard />

              {mode === 'player' && playerProfile && (
                <div className="p-6 rounded-3xl bg-card border border-border shadow-sm space-y-5">
                  {/* Cabeçalho do Card */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/80 pb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 bg-emerald-500/15 px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                          Ficha Oficial do Craque
                        </span>
                        <span className="text-xs text-muted-foreground font-semibold">
                          Camisa #{playerProfile.jerseyNumber || 10} • {playerProfile.preferredFoot === 'right' ? 'Destro' : playerProfile.preferredFoot === 'left' ? 'Canhoto' : 'Ambidestro (5★)'}
                        </span>
                      </div>
                      <h3 className="font-display text-2xl font-black text-foreground mt-1">
                        14 Atributos de Jogo & Habilidade de Ouro
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Evolução balanceada por treinos, desempenho em campo e bônus da Habilidade de Ouro.
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <OverallBadge overall={playerProfile.overall} size="lg" showLabel />
                    </div>
                  </div>

                  {/* Card da Habilidade de Ouro (PlayStyle Gold Ativo) */}
                  {(() => {
                    const activePlayStyle = getPlayStyleGoldById(playerProfile.goldPlayStyle || 'rapid_gold');
                    if (!activePlayStyle) return null;

                    return (
                      <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-amber-500/5 to-transparent border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
                        <div className="flex items-center gap-3">
                          <span className="text-3xl p-2.5 rounded-2xl bg-card border border-amber-500/30 shadow-md">
                            {activePlayStyle.icon}
                          </span>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-black uppercase text-amber-500 tracking-wider">
                                PlayStyle de Ouro Ativo
                              </span>
                              <span className="text-[10px] font-mono font-black text-amber-400 bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-500/30">
                                +{formatCurrency(activePlayStyle.value)}
                              </span>
                            </div>
                            <h4 className="font-display text-base font-black text-foreground">
                              {activePlayStyle.name}
                            </h4>
                            <p className="text-xs text-muted-foreground leading-snug mt-0.5">
                              {activePlayStyle.tagline} • {activePlayStyle.description}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 flex-wrap sm:flex-col sm:items-end shrink-0">
                          <span className="text-[9px] font-black uppercase text-emerald-400">
                            Bônus Aplicado:
                          </span>
                          <div className="flex items-center gap-1 flex-wrap">
                            {Object.entries(activePlayStyle.initialBoost).map(([k, val]) => (
                              <span
                                key={k}
                                className="text-[10px] font-mono font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-1.5 py-0.5 rounded shadow-sm"
                              >
                                +{val} {k === 'pace' ? 'Velocidade' :
                                       k === 'dribbling' ? 'Drible' :
                                       k === 'finishing' ? 'Finalização' :
                                       k === 'shooting' ? 'Chute' :
                                       k === 'passing' ? 'Passe' :
                                       k === 'playmaker' ? 'Armador' :
                                       k === 'tackling' ? 'Desarme' :
                                       k === 'defending' ? 'Defesa' :
                                       k === 'crossing' ? 'Cruzamento' :
                                       k === 'heading' ? 'Cabeceio' :
                                       k === 'jumping' ? 'Salto' :
                                       k === 'elasticity' ? 'Elasticidade' :
                                       k === 'attacking' ? 'Ataque' :
                                       k === 'positioning' ? 'Posicionamento' : k}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {/* Diagnóstico Tático: Pontos Positivos e Negativos da Combinação Posição x Pé */}
                  <div className="p-4 rounded-2xl bg-secondary/40 border border-border space-y-2">
                    <div className="flex items-center justify-between border-b border-border/80 pb-1.5">
                      <span className="text-xs font-black uppercase tracking-wider text-foreground flex items-center gap-1.5">
                        <Target className="w-3.5 h-3.5 text-emerald-400" />
                        Diagnóstico Tático: {playerProfile.position} • {playerProfile.preferredFoot === 'right' ? 'Destro' : playerProfile.preferredFoot === 'left' ? 'Canhoto' : 'Ambidestro (5★)'}
                      </span>
                      <span className="text-[10px] text-muted-foreground font-semibold">
                        {playerProfile.tacticalRoleBonus || 'Função em Campo'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {/* Vantagens / Pontos Positivos */}
                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 space-y-1">
                        <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" />
                          {playerProfile.preferredFoot === 'both' ? '👑 Benefício Total PRO (Zero Pontos Negativos)' : 'Pontos Positivos (+)'}
                        </span>
                        <ul className="space-y-1 text-xs text-emerald-300 font-medium leading-snug">
                          {playerProfile.tacticalPros && playerProfile.tacticalPros.length > 0 ? (
                            playerProfile.tacticalPros.map((pro, idx) => (
                              <li key={idx}>• {pro}</li>
                            ))
                          ) : (
                            <li>• Pé dominante alinhado com as rotinas táticas da posição.</li>
                          )}
                        </ul>
                      </div>

                      {/* Pontos Negativos */}
                      {playerProfile.preferredFoot === 'both' ? (
                        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-center">
                          <span className="text-xs font-bold text-amber-400">
                            ⭐ Recurso PRO Ambidestro: Chuta, corta e cruza com a mesma precisão em ambos os lados!
                          </span>
                        </div>
                      ) : (
                        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 space-y-1">
                          <span className="text-[10px] font-black uppercase tracking-wider text-rose-400 flex items-center gap-1">
                            <Info className="w-3 h-3" />
                            Pontos Negativos da Combinação (-)
                          </span>
                          <ul className="space-y-1 text-xs text-rose-300 font-medium leading-snug">
                            {playerProfile.tacticalCons && playerProfile.tacticalCons.length > 0 ? (
                              playerProfile.tacticalCons.map((con, idx) => (
                                <li key={idx}>• {con}</li>
                              ))
                            ) : (
                              <li>• Uso limitado da perna ruim em bolas de primeira na linha lateral.</li>
                            )}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Grid Completo dos 14 Atributos Requeridos com Bônus da Chuteira Equipada */}
                  {(() => {
                    const activeBoot = getBootById(playerProfile.equippedBootId || 'classic_black');
                    const bootBonus = activeBoot?.bonusAttributes || {};
                    const extraBootBonus = bootBonus as Partial<Record<string, number>>;

                    const attributesList = [
                      { name: 'Velocidade', val: playerProfile.attributes.pace, bonus: bootBonus.pace || 0, icon: '⚡', highlight: playerProfile.position === 'PE' || playerProfile.position === 'PD' },
                      { name: 'Drible', val: playerProfile.attributes.dribbling, bonus: bootBonus.dribbling || 0, icon: '⚽', highlight: playerProfile.position === 'PE' || playerProfile.position === 'PD' },
                      { name: 'Desarme', val: playerProfile.attributes.tackling ?? playerProfile.attributes.defending, bonus: bootBonus.defending || 0, icon: '🛡️', highlight: playerProfile.position === 'ZAG' || playerProfile.position === 'VOL' },
                      { name: 'Defesa', val: playerProfile.attributes.defending, bonus: bootBonus.defending || 0, icon: '🧱', highlight: playerProfile.position === 'ZAG' || playerProfile.position === 'VOL' },
                      { name: 'Ataque', val: playerProfile.attributes.attacking ?? playerProfile.attributes.shooting, bonus: (bootBonus.finishing || 0) + (extraBootBonus.shotPower || bootBonus.shooting || 0), icon: '⚔️', highlight: playerProfile.position === 'ATA' },
                      { name: 'Finalização', val: playerProfile.attributes.finishing ?? playerProfile.attributes.shooting, bonus: bootBonus.finishing || 0, icon: '🎯', highlight: playerProfile.position === 'ATA' || playerProfile.position === 'PE' || playerProfile.position === 'PD' },
                      { name: 'Passe', val: playerProfile.attributes.passing, bonus: bootBonus.passing || 0, icon: '👟', highlight: playerProfile.position === 'MC' || playerProfile.position === 'MEI' },
                      { name: 'Posicionamento', val: playerProfile.attributes.positioning ?? 50, bonus: bootBonus.positioning || 0, icon: '📍', highlight: playerProfile.position === 'ATA' || playerProfile.position === 'GOL' },
                      { name: 'Cabeceio', val: playerProfile.attributes.heading ?? playerProfile.attributes.physical ?? 50, bonus: bootBonus.physical || 0, icon: '👤', highlight: playerProfile.position === 'ATA' || playerProfile.position === 'ZAG' },
                      { name: 'Cruzamento', val: playerProfile.attributes.crossing ?? playerProfile.attributes.passing, bonus: bootBonus.passing || 0, icon: '↗️', highlight: playerProfile.position === 'PE' || playerProfile.position === 'PD' || playerProfile.position === 'LE' || playerProfile.position === 'LD' },
                      { name: 'Chute', val: playerProfile.attributes.shooting, bonus: extraBootBonus.shotPower || bootBonus.shooting || 0, icon: '🚀', highlight: playerProfile.position === 'ATA' || playerProfile.position === 'MEI' },
                      { name: 'Salto', val: playerProfile.attributes.jumping ?? playerProfile.attributes.physical ?? 50, bonus: bootBonus.physical || 0, icon: '🦘', highlight: playerProfile.position === 'ZAG' || playerProfile.position === 'GOL' },
                      { name: 'Armador', val: playerProfile.attributes.playmaker ?? playerProfile.attributes.vision ?? 50, bonus: bootBonus.vision || 0, icon: '🪄', highlight: playerProfile.position === 'MEI' || playerProfile.position === 'MC' },
                      { 
                        name: 'Elasticidade', 
                        val: playerProfile.attributes.elasticity ?? playerProfile.attributes.gkReflexes ?? 50, 
                        bonus: bootBonus.positioning || 0,
                        icon: '🧤', 
                        highlight: playerProfile.position === 'GOL',
                        isGK: true 
                      },
                    ];

                    return (
                      <div>
                        <div className="flex items-center justify-between mb-2.5">
                          <span className="text-[11px] font-black uppercase text-muted-foreground tracking-wider block">
                            Tabela de Atributos Oficiais (Escala 0 a 99)
                          </span>
                          {activeBoot && (
                            <button
                              type="button"
                              onClick={() => setIsShopModalOpen(true)}
                              className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 cursor-pointer bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/30 transition-colors"
                            >
                              <span>{activeBoot.icon} Chuteira:</span>
                              <strong className="text-white">{activeBoot.name}</strong>
                              <span className="text-[10px] text-emerald-300">({activeBoot.rarity})</span>
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
                          {attributesList.map((attr) => (
                            <div
                              key={attr.name}
                              className={`p-3 rounded-2xl border flex flex-col justify-between gap-1 transition-all ${
                                attr.isGK && playerProfile.position === 'GOL'
                                  ? 'bg-amber-500/20 border-amber-500 text-amber-300 shadow-md ring-1 ring-amber-500/50'
                                  : attr.highlight
                                  ? 'bg-emerald-500/15 border-emerald-500/40 text-foreground'
                                  : 'bg-secondary/60 border-border text-foreground hover:bg-secondary'
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="text-sm">{attr.icon}</span>
                                <div className="flex items-baseline gap-1">
                                  <span className="font-mono text-base font-black text-foreground">
                                    {attr.val + (attr.bonus || 0)}
                                  </span>
                                  {attr.bonus > 0 && (
                                    <span className="font-mono text-[10px] font-black text-emerald-400">
                                      (+{attr.bonus})
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div>
                                <span className="text-[11px] font-bold text-muted-foreground block truncate">
                                  {attr.name}
                                </span>
                                {attr.isGK && (
                                  <span className="text-[9px] uppercase font-black text-amber-400 block -mt-0.5">
                                    Goleiro
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  {/* FUNÇÕES TÁTICAS POR MÉRITO: capitão e batedores se ganham */}
                  {currentClub && (() => {
                    const merits = evaluateAllRoleMerits(currentClub, playerProfile);
                    const cards: { role: TeamRoleKind; toggle: 'captain' | 'penalty' | 'freekick' | 'corner'; desc: string }[] = [
                      { role: 'captain', toggle: 'captain', desc: 'Braçadeira e preleção. Exige confiança alta do técnico, rodagem e liderança acima do capitão atual.' },
                      { role: 'penalty', toggle: 'penalty', desc: 'Pênalti a favor é teu. Exige finalização/chute acima do batedor atual e confiança do técnico.' },
                      { role: 'freeKick', toggle: 'freekick', desc: 'Falta direta na entrada da área é tua. Exige chute/cruzamento acima do cobrador atual.' },
                      { role: 'corner', toggle: 'corner', desc: 'Escanteio é teu. Exige cruzamento/passe acima do cobrador atual.' },
                    ];
                    return (
                      <div className="p-5 rounded-2xl bg-secondary/50 border border-border space-y-4">
                        <div className="border-b border-border/80 pb-3">
                          <span className="text-xs font-black uppercase tracking-wider text-amber-400">
                            👑 Funções de Campo — ganha por mérito
                          </span>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            Atributo da função + desempenho + confiança do técnico, disputando com o dono atual.
                            Atingiu, o técnico entrega na revisão da semana.
                          </p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                          {cards.map(({ role, toggle, desc }) => {
                            const merit = merits[role];
                            const owner = merit.stage === 'dono';
                            return (
                              <div key={role} className={`p-4 rounded-2xl border flex flex-col justify-between gap-3 ${owner ? 'bg-amber-500/15 border-amber-500/50' : 'bg-card border-border'}`}>
                                <div className="flex items-start justify-between gap-2">
                                  <h4 className="font-display text-sm font-black text-foreground">
                                    {ROLE_ICON[role]} {ROLE_LABEL[role]}
                                  </h4>
                                  <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${owner ? 'bg-amber-400 text-zinc-950 border-amber-300' : merit.stage === 'pronto' ? 'bg-emerald-500 text-zinc-950 border-emerald-400' : 'bg-secondary text-muted-foreground border-border'}`}>
                                    {owner ? '✓ Teu' : merit.stage === 'pronto' ? 'Mérito atingido' : merit.stage === 'disputando' ? 'Disputando' : 'Longe'}
                                  </span>
                                </div>
                                <p className="text-xs text-muted-foreground leading-relaxed">{desc}</p>
                                <div>
                                  <div className="flex justify-between text-[11px] font-bold text-muted-foreground">
                                    <span>Teu mérito {merit.score}</span>
                                    <span>{owner ? 'Dono atual: você' : `Dono: ${merit.incumbentName || '—'} (${merit.incumbentScore})`}</span>
                                  </div>
                                  <div className="h-2 rounded-full bg-secondary overflow-hidden mt-1" role="progressbar" aria-valuenow={merit.progress} aria-valuemin={0} aria-valuemax={100} aria-label={`Progresso ${ROLE_LABEL[role]}`}>
                                    <div className={`h-full rounded-full ${owner || merit.stage === 'pronto' ? 'bg-emerald-400' : 'bg-amber-400'}`} style={{ width: `${merit.progress}%` }} />
                                  </div>
                                  {!owner && merit.missing.length > 0 && (
                                    <p className="text-[11px] text-muted-foreground mt-1.5">Falta: {merit.missing.join(' · ')}</p>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  disabled={!owner && !merit.eligible}
                                  onClick={() => handleToggleRole(toggle)}
                                  className={`w-full py-2 px-3 rounded-xl text-xs font-black transition-all shadow-sm ${owner ? 'bg-amber-400 hover:bg-amber-300 text-zinc-950 cursor-pointer active:scale-95' : merit.eligible ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 cursor-pointer active:scale-95' : 'bg-secondary text-muted-foreground border border-border opacity-60 cursor-not-allowed'}`}
                                >
                                  {owner ? 'Dispensar papel' : merit.eligible ? `Assumir por mérito (${merit.progress}%)` : `Progresso ${merit.progress}% — joga e treina pra subir`}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}

                  {/* SEÇÃO DE HABILIDADES ÉPICAS DESBLOQUEADAS */}
                  <div className="p-5 rounded-2xl bg-card border border-border space-y-4">
                    <div className="flex items-center justify-between border-b border-border/80 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-base">🏆</span>
                          <h4 className="font-display text-base font-black text-foreground">
                            Habilidades Épicas da Carreira
                          </h4>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          Desbloqueadas por mérito esportivo, artilharias, títulos e liderança
                        </span>
                      </div>
                      <span className="font-mono text-xs font-black text-emerald-400 bg-emerald-500/15 px-2.5 py-1 rounded-xl border border-emerald-500/30">
                        {playerProfile.unlockedEpicSkills?.length || 0} / {EPIC_SKILLS_CATALOG.length} Desbloqueadas
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {EPIC_SKILLS_CATALOG.map((skill) => {
                        const isUnlocked = Boolean(playerProfile.unlockedEpicSkills?.includes(skill.id));
                        return (
                          <div
                            key={skill.id}
                            className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 transition-all ${
                              isUnlocked
                                ? 'bg-emerald-500/10 border-emerald-500/40 shadow-sm'
                                : 'bg-secondary/30 border-border opacity-70'
                            }`}
                          >
                            <div>
                              <div className="flex items-center justify-between mb-1.5">
                                <span className="text-2xl">{skill.icon}</span>
                                <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${
                                  isUnlocked
                                    ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                                    : 'bg-secondary text-muted-foreground border-border'
                                }`}>
                                  {isUnlocked ? '✓ Desbloqueada' : '🔒 Bloqueada'}
                                </span>
                              </div>
                              <h5 className="font-display text-xs font-black text-foreground">
                                {skill.name}
                              </h5>
                              <p className="text-[11px] text-muted-foreground leading-snug mt-1">
                                {skill.description}
                              </p>
                            </div>

                            <div className="pt-2 border-t border-border/70 text-[10px]">
                              <span className="text-muted-foreground block font-bold">
                                {isUnlocked ? 'Efeito Ativo:' : 'Como desbloquear:'}
                              </span>
                              <span className={isUnlocked ? 'text-emerald-400 font-semibold' : 'text-amber-400/90'}>
                                {isUnlocked ? skill.inGameEffect : skill.unlockCondition}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* SEÇÃO DE VERSATILIDADE POSICIONAL & TREINO DE POSIÇÃO SECUNDÁRIA */}
                  <div className="p-5 rounded-2xl bg-gradient-to-br from-card via-card to-cyan-950/20 border border-cyan-500/30 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border/80 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="p-1.5 rounded-lg bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
                            🔄
                          </span>
                          <h4 className="font-display text-base font-black text-foreground">
                            Versatilidade Tática & Posição Secundária
                          </h4>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          Aprenda novas posições para poder ser escalado em múltiplos setores sem penalidade de Overall.
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono font-black uppercase text-cyan-400 bg-cyan-500/10 px-2.5 py-1 rounded-xl border border-cyan-500/30">
                          Posição Natural: {playerProfile.position}
                        </span>
                      </div>
                    </div>

                    <PositionPackDashboard profile={playerProfile} onSwitch={switchMainPosition} />
                    <PlayerStatsPanel />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Lado Esquerdo: Posições Dominadas e Posição em Treino */}
                      <div className="space-y-3">
                        <div>
                          <span className="text-xs font-bold text-foreground block mb-1.5">
                            Posições Dominadas (100% Eficiência)
                          </span>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-3 py-1 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-black">
                              ★ {playerProfile.position} (Origem)
                            </span>
                            {playerProfile.secondaryPositions && playerProfile.secondaryPositions.length > 0 ? (
                              playerProfile.secondaryPositions.map((pos) => (
                                <span 
                                  key={pos}
                                  className="px-3 py-1 rounded-xl bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 text-xs font-black"
                                >
                                  ✓ {pos} (Secundária)
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-muted-foreground italic">
                                Nenhuma posição secundária dominada ainda.
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Posição Atualmente em Treinamento */}
                        <div className="p-3.5 rounded-xl bg-secondary/50 border border-border">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-xs font-bold text-foreground">
                              Treinamento Atual de Posição
                            </span>
                            {playerProfile.trainingPosition ? (
                              <span className="text-xs font-mono font-black text-cyan-400">
                                {playerProfile.positionAdaptability?.[playerProfile.trainingPosition] || 0}% Adaptado
                              </span>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                Inativo
                              </span>
                            )}
                          </div>

                          {playerProfile.trainingPosition ? (
                            <div className="space-y-2">
                              <div className="w-full h-2.5 bg-secondary rounded-full overflow-hidden border border-border">
                                <div 
                                  className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 rounded-full transition-all duration-500"
                                  style={{ width: `${playerProfile.positionAdaptability?.[playerProfile.trainingPosition] || 0}%` }}
                                />
                              </div>
                              <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                                <span>Treinando para ser <strong>{playerProfile.trainingPosition}</strong> (+15% a 25%/semana)</span>
                                <button
                                  type="button"
                                  onClick={() => setTrainingSecondaryPosition(null)}
                                  className="text-rose-400 hover:underline font-bold text-[10px]"
                                >
                                  Cancelar Treino
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p className="text-[11px] text-muted-foreground">
                              Selecione uma posição ao lado para seu atleta começar a treinar nesta semana.
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Lado Direito: Seletor de Nova Posição para Treinar */}
                      <div className="p-3.5 rounded-xl bg-secondary/40 border border-border space-y-2.5">
                        <span className="text-xs font-bold text-foreground block">
                          Iniciar Treino de Nova Posição:
                        </span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {TRAINABLE_POSITIONS
                            .filter(tp => tp.id !== playerProfile.position && !playerProfile.secondaryPositions?.includes(tp.id))
                            .map((tp) => {
                              const isCurrentTraining = playerProfile.trainingPosition === tp.id;
                              const currentProgress = playerProfile.positionAdaptability?.[tp.id] || 0;

                              return (
                                <button
                                  key={tp.id}
                                  type="button"
                                  onClick={() => setTrainingSecondaryPosition(tp.id)}
                                  className={`p-2 rounded-xl border text-center transition-all cursor-pointer ${
                                    isCurrentTraining
                                      ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 shadow-sm'
                                      : 'bg-card border-border hover:border-cyan-500/40 text-foreground'
                                  }`}
                                >
                                  <span className="font-mono font-black text-xs block">
                                    {tp.id}
                                  </span>
                                  <span className="text-[9px] text-muted-foreground block truncate">
                                    {tp.sector}
                                  </span>
                                  {currentProgress > 0 && (
                                    <span className="text-[9px] text-cyan-400 font-mono font-bold block mt-0.5">
                                      {currentProgress}%
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                        </div>
                        <p className="text-[10px] text-muted-foreground leading-snug">
                          ⚠️ Jogadores escalados fora de suas posições naturais ou secundárias sofrem de <strong>-4 a -16 de penalidade no Overall</strong> durante as partidas.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Lista do Elenco */}
              {currentClub && (
                <div className="p-6 rounded-2xl bg-card border border-border shadow-sm space-y-4">
                  <h3 className="font-display text-xl font-black text-foreground">
                    Elenco {isYouth ? 'da Base Sub-20' : 'Profissional'} ({isYouth ? currentClub.youthRoster.length : currentClub.roster.length} Atletas)
                  </h3>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-border text-muted-foreground font-bold uppercase tracking-wider">
                        <tr>
                          <th className="py-2.5 px-3">OVR</th>
                          <th className="py-2.5 px-3">Nome</th>
                          <th className="py-2.5 px-3">Pos</th>
                          <th className="py-2.5 px-3">Idade</th>
                          <th className="py-2.5 px-3">Valor de Mercado</th>
                          <th className="py-2.5 px-3">Salário</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {(isYouth ? currentClub.youthRoster : currentClub.roster).map((player) => (
                          <tr key={player.id} className="hover:bg-secondary/40 transition-colors">
                            <td className="py-2.5 px-3">
                              <OverallBadge overall={player.overall} size="sm" />
                            </td>
                            <td className="py-2.5 px-3 font-bold text-foreground">
                              <div className="flex items-center gap-2">
                                <PerformanceIndicator 
                                  rating={player.morale >= 85 ? 7.6 : player.energy < 60 ? 5.8 : 6.8} 
                                  morale={player.morale} 
                                  energy={player.energy} 
                                />
                                <span>{player.name}</span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 font-mono font-bold text-emerald-500">
                              {player.position}
                            </td>
                            <td className="py-2.5 px-3 text-muted-foreground">
                              {player.age} anos
                            </td>
                            <td className="py-2.5 px-3 font-mono">
                              {formatCurrency(player.marketValue)}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-muted-foreground">
                              {formatCurrency(player.wage)}/sem
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ============================================================ */}
          {/* ABA 4: FORA DE CAMPO (VIDA, PATRIMÔNIO & PONTUAÇÃO) */}
          {/* ============================================================ */}
          {activeTab === 'life' && (
            <div className="space-y-6">
              {/* Alerta de Feedback de Compra */}
              {lifestyleFeedback && (
                <div className={`p-4 rounded-2xl text-xs font-bold flex items-center justify-between gap-3 animate-in fade-in duration-200 ${
                  lifestyleFeedback.success
                    ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-400'
                    : 'bg-rose-500/15 border border-rose-500/30 text-rose-400'
                }`}>
                  <span>{lifestyleFeedback.message}</span>
                  <button
                    onClick={() => setLifestyleFeedback(null)}
                    className="underline text-[10px] cursor-pointer"
                  >
                    Fechar
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Relações & Reputação */}
                <div className="p-6 rounded-3xl bg-card border border-border shadow-sm space-y-4">
                  <h3 className="font-display text-xl font-black text-foreground flex items-center gap-2">
                    <Flame className="w-5 h-5 text-amber-500" />
                    Relações & Reputação
                  </h3>

                  {mode === 'player' && playerProfile ? (
                    <div className="space-y-4 pt-2">
                      <div>
                        <div className="flex justify-between text-xs font-bold mb-1">
                          <span>Relação com o Técnico</span>
                          <span className="text-emerald-500">{playerProfile.relationshipManager}%</span>
                        </div>
                        <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${playerProfile.relationshipManager}%` }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-xs font-bold mb-1">
                          <span>Carinho da Torcida</span>
                          <span className="text-amber-500">{playerProfile.relationshipFans}%</span>
                        </div>
                        <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-amber-500 rounded-full"
                            style={{ width: `${playerProfile.relationshipFans}%` }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-xs font-bold mb-1">
                          <span>Apoio da Família</span>
                          <span className="text-sky-400">{playerProfile.relationshipFamily}%</span>
                        </div>
                        <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-sky-400 rounded-full"
                            style={{ width: `${playerProfile.relationshipFamily}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-4 pt-2">
                      <div>
                        <div className="flex justify-between text-xs font-bold mb-1">
                          <span>Confiança da Diretoria</span>
                          <span className="text-emerald-500">{managerProfile?.boardConfidence}%</span>
                        </div>
                        <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${managerProfile?.boardConfidence}%` }}
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between text-xs font-bold mb-1">
                          <span>Apoio da Torcida</span>
                          <span className="text-amber-500">{managerProfile?.fansConfidence}%</span>
                        </div>
                        <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
                          <div
                            className="h-full bg-amber-500 rounded-full"
                            style={{ width: `${managerProfile?.fansConfidence}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Card do Hall da Fama e Pontuação */}
                <div className="p-6 rounded-3xl bg-gradient-to-br from-card to-amber-950/20 border border-amber-500/30 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-black uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
                        <Trophy className="w-4 h-4" />
                        Hall da Fama & Pontuação
                      </span>
                      <span className="text-xs font-bold text-muted-foreground">
                        {calculateCareerScore({ mode, playerProfile, managerProfile, trophies } as never).rankTitle}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-2 mt-3">
                      <span className="font-display text-4xl font-black text-amber-400">
                        {calculateCareerScore({ mode, playerProfile, managerProfile, trophies } as never).totalPoints}
                      </span>
                      <span className="text-xs text-muted-foreground uppercase font-bold">
                        Pontos Acumulados
                      </span>
                    </div>

                    <p className="text-xs text-muted-foreground mt-2 leading-relaxed">
                      Sua pontuação é atualizada a cada título, artilharia e conquista de patrimônio pessoal.
                    </p>
                  </div>

                    <div className="flex flex-col sm:flex-row gap-2 mt-4">
                      <button
                        type="button"
                        onClick={() => setIsTrophyRoomOpen(true)}
                        className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-zinc-950 font-black text-xs flex items-center justify-center gap-2 transition-transform active:scale-95 cursor-pointer shadow-md shadow-amber-500/20"
                      >
                        <Trophy className="w-4 h-4" />
                        🏛️ Sala de Troféus Oficial
                      </button>

                      <Link
                        href="/pontuacao"
                        className="py-2.5 px-4 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer border border-border"
                      >
                        <BarChart3 className="w-4 h-4" />
                        Tabela de Pontos
                      </Link>
                    </div>
                </div>
              </div>

              {/* LOJA DE PATRIMÔNIO & BENS (VIDA DE BOLEIRO) */}
              {mode === 'player' && (
                <div className="p-6 rounded-3xl bg-card border border-border shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3">
                    <div>
                      <h3 className="font-display text-xl font-black text-foreground flex items-center gap-2">
                        <ShoppingBag className="w-5 h-5 text-emerald-500" />
                        Patrimônio & Vida de Boleiro
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        Use o dinheiro do seu salário para conquistar bens e acumular pontos preciosos no Hall da Fama.
                      </p>
                    </div>

                    <div className="flex items-center gap-2 bg-secondary px-3.5 py-1.5 rounded-xl border border-border">
                      <Coins className="w-4 h-4 text-emerald-500" />
                      <span className="text-xs text-muted-foreground">Saldo Bancário:</span>
                      <span className="font-mono text-sm font-black text-emerald-500">
                        {formatCurrency(playerProfile?.bankBalance || 0)}
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
                    {LIFESTYLE_CATALOG.map((item) => {
                      const userAssets = playerProfile?.lifestyleAssets || [];
                      const isOwned = userAssets.includes(item.name) || userAssets.includes(item.id);
                      const canAfford = (playerProfile?.bankBalance || 0) >= item.price;

                      return (
                        <div
                          key={item.id}
                          className={`p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                            isOwned
                              ? 'border-emerald-500/50 bg-emerald-500/5'
                              : 'border-border bg-secondary/40 hover:border-emerald-500/30'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between mb-2">
                              <span className="text-2xl">{item.icon}</span>
                              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30">
                                +{item.hallOfFamePoints} pts
                              </span>
                            </div>

                            <h4 className="font-display text-base font-black text-foreground mb-1">
                              {item.name}
                            </h4>
                            <p className="text-[11px] text-muted-foreground leading-relaxed mb-3">
                              {item.desc}
                            </p>
                          </div>

                          <div className="pt-3 border-t border-border/80 flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-black text-foreground">
                              {formatCurrency(item.price)}
                            </span>

                            {isOwned ? (
                              <span className="text-[11px] font-black text-emerald-500 flex items-center gap-1">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Adquirido
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={!canAfford}
                                onClick={() => {
                                  const res = buyLifestyleAsset(item.id);
                                  setLifestyleFeedback(res);
                                }}
                                className={`py-1.5 px-3 rounded-xl text-xs font-black transition-all cursor-pointer ${
                                  canAfford
                                    ? 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-sm'
                                    : 'bg-secondary text-muted-foreground opacity-50 cursor-not-allowed'
                                }`}
                              >
                                {canAfford ? 'Comprar' : 'Sem Saldo'}
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Backup da carreira: exportar/importar save em JSON */}
          <SaveBackupPanel />

          {/* ============================================================ */}
          {/* BARRA DE NAVEGAÇÃO & AÇÃO RÁPIDA ESTILO NEW STAR SOCCER      */}
          {/* (Liga, Habilidades, Vida e Grande Botão JOGAR - Imagem 1 & 2) */}
          {/* ============================================================ */}
          <div className="sticky bottom-20 md:bottom-6 z-30 max-w-xl mx-auto px-2 mt-6">
            <div className="bg-card/95 backdrop-blur-md border-2 border-emerald-500/60 rounded-2xl p-2 shadow-2xl shadow-emerald-950/40 flex items-center justify-between gap-1.5 sm:gap-3">
              {/* 1. Liga (Tabelas) */}
              <Link
                href="/competicoes"
                className="flex-1 py-2 px-1.5 rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer text-muted-foreground hover:text-foreground hover:bg-secondary/60"
              >
                <Trophy className="w-4 h-4 mb-0.5" />
                <span className="text-[10px] uppercase font-bold tracking-wider">Liga</span>
              </Link>

              {/* 2. Habilidades (Minigames) */}
              <button
                type="button"
                onClick={() => {
                  if (mode === 'player') { setTrainingType('penalty'); setIsTrainingModalOpen(true); }
                  else setActiveTab('roster');
                }}
                className="flex-1 py-2 px-1.5 rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer text-muted-foreground hover:text-foreground hover:bg-secondary/60"
              >
                <Target className="w-4 h-4 mb-0.5 text-emerald-400" />
                <span className="text-[10px] uppercase font-bold tracking-wider">{mode === 'player' ? 'Habilidades' : 'Elenco'}</span>
              </button>

              {/* 3. Vida (Lifestyle / Bens) */}
              <button
                type="button"
                onClick={() => setActiveTab(mode === 'player' ? 'life' : 'overview')}
                className={`flex-1 py-2 px-1.5 rounded-xl flex flex-col items-center justify-center transition-all cursor-pointer ${
                  activeTab === 'life' 
                    ? 'bg-emerald-500/20 text-emerald-400 font-black border border-emerald-500/40' 
                    : 'text-muted-foreground hover:text-foreground hover:bg-secondary/60'
                }`}
              >
                <Users className="w-4 h-4 mb-0.5 text-sky-400" />
                <span className="text-[10px] uppercase font-bold tracking-wider">{mode === 'player' ? 'Vida' : 'Diretoria'}</span>
              </button>

              {/* 4. O Grande Botão JOGAR com a Bola Verde do New Star Soccer */}
              <button
                type="button"
                onClick={handlePlayMatch}
                className="py-2.5 px-4 sm:px-6 rounded-xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-emerald-500 hover:from-emerald-400 hover:to-emerald-300 text-zinc-950 font-black text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-emerald-500/30 transition-all active:scale-95 cursor-pointer animate-pulse shrink-0"
              >
                <span className="text-base">⚽</span>
                <span>JOGAR</span>
                <ChevronRight className="w-4 h-4 stroke-[3]" />
              </button>
            </div>
          </div>
          </div>
        </main>
      </div>

      {/* ============================================================ */}
      {/* MODAL 1: PROMOÇÃO AO PROFISSIONAL */}
      {/* ============================================================ */}
      {promotionModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border-2 border-emerald-500 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl text-center space-y-4 animate-in fade-in zoom-in duration-300">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 text-emerald-500 flex items-center justify-center mx-auto border border-emerald-500/40">
              <Sparkles className="w-8 h-8" />
            </div>

            <div>
              <span className="text-xs font-black uppercase tracking-widest text-emerald-500">
                Momento Histórico
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-black text-foreground mt-1">
                PROMOVIDO AO TIME PRINCIPAL!
              </h2>
            </div>

            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
              Parabéns, <strong>{playerProfile?.name}</strong>! Seu desempenho espetacular na base garantiu seu primeiro contrato profissional no <strong>{currentClub?.name}</strong> para disputar a Série D!
            </p>

            <div className="p-3 rounded-xl bg-secondary/80 border border-border text-xs font-semibold text-emerald-500">
              💰 Novo Salário Semanal: R$ 3.500,00 • Status: Profissional Série D
            </div>

            <button
              onClick={closePromotionModal}
              className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-sm tracking-wide transition-all cursor-pointer shadow-lg"
            >
              Assinar Contrato & Estrear no Profissional
            </button>
          </div>
        </div>
      )}

      {/* Resumo do ano simulado de uma vez (informações daquele ano) */}
      <YearSummaryModal />

      {/* ============================================================ */}
      {/* MODAL 2: VIRADA DE TEMPORADA */}
      {/* ============================================================ */}
      {seasonSummaryModalOpen && lastSeasonSummary && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card border-2 border-amber-500 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl text-center space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="w-16 h-16 rounded-2xl bg-amber-500/20 text-amber-500 flex items-center justify-center mx-auto border border-amber-500/40">
              <Trophy className="w-8 h-8" />
            </div>

            <div>
              <span className="text-xs font-black uppercase tracking-widest text-amber-500">
                Término do Calendário Anual
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-black text-foreground mt-1">
                RESUMO DA TEMPORADA {lastSeasonSummary.year}
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-2 text-left text-xs">
              <div className="p-3 rounded-xl bg-secondary border border-border">
                <span className="text-[10px] text-muted-foreground uppercase font-bold block">Série A</span>
                <span className="font-bold text-foreground">{lastSeasonSummary.champions.serieA}</span>
              </div>
              <div className="p-3 rounded-xl bg-secondary border border-border">
                <span className="text-[10px] text-muted-foreground uppercase font-bold block">Copa do Brasil</span>
                <span className="font-bold text-foreground">{lastSeasonSummary.champions.copa}</span>
              </div>
              <div className="p-3 rounded-xl bg-secondary border border-border">
                <span className="text-[10px] text-muted-foreground uppercase font-bold block">Série B</span>
                <span className="font-bold text-foreground">{lastSeasonSummary.champions.serieB}</span>
              </div>
              <div className="p-3 rounded-xl bg-secondary border border-border">
                <span className="text-[10px] text-muted-foreground uppercase font-bold block">Série C</span>
                <span className="font-bold text-foreground">{lastSeasonSummary.champions.serieC}</span>
              </div>
              <div className="p-3 rounded-xl bg-secondary border border-border">
                <span className="text-[10px] text-muted-foreground uppercase font-bold block">Série D</span>
                <span className="font-bold text-foreground">{lastSeasonSummary.champions.serieD}</span>
              </div>
              {lastSeasonSummary.champions.libertadores && (
                <div className="p-3 rounded-xl bg-secondary border border-border">
                  <span className="text-[10px] text-muted-foreground uppercase font-bold block">Libertadores</span>
                  <span className="font-bold text-foreground">{lastSeasonSummary.champions.libertadores}</span>
                </div>
              )}
              {lastSeasonSummary.champions.championsLeague && (
                <div className="p-3 rounded-xl bg-secondary border border-border">
                  <span className="text-[10px] text-muted-foreground uppercase font-bold block">Champions League</span>
                  <span className="font-bold text-foreground">{lastSeasonSummary.champions.championsLeague}</span>
                </div>
              )}
              {lastSeasonSummary.champions.selecoes && (
                <div className="p-3 rounded-xl bg-secondary border border-border">
                  <span className="text-[10px] text-muted-foreground uppercase font-bold block">Mundial de Seleções</span>
                  <span className="font-bold text-foreground">{lastSeasonSummary.champions.selecoes}</span>
                </div>
              )}
            </div>

            <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-500 font-semibold text-left">
              ✅ Acesso e rebaixamento processados automaticamente. Todos os atletas envelheceram +1 ano e o calendário da nova temporada foi gerado!
            </div>

            <button
              onClick={closeSeasonSummaryModal}
              className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-sm tracking-wide transition-all cursor-pointer shadow-lg"
            >
              Iniciar Temporada {lastSeasonSummary.year + 1}
            </button>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* MODAL 3: PARTIDA AO VIVO (FASE 3) */}
      {/* ============================================================ */}
      {isLiveMatchOpen && nextFixture && homeClub && awayClub && (
        <LiveMatchModal
          isOpen={isLiveMatchOpen}
          onClose={() => setIsLiveMatchOpen(false)}
          fixture={nextFixture}
          homeClub={homeClub}
          awayClub={awayClub}
          onFinishMatch={handleFinishLiveMatch}
        />
      )}

      {/* ============================================================ */}
      {/* MODAL 4: LOJA DO ATLETA (NEW STAR SOCCER) */}
      {/* ============================================================ */}
      {isShopModalOpen && (
      <NSSPlayerShopModal
        isOpen={isShopModalOpen}
        onClose={() => setIsShopModalOpen(false)}
      />
      )}

      {/* ============================================================ */}
      {/* MODAL 5: MINIGAMES LIVRES DE TREINO (NSS) */}
      {/* ============================================================ */}
      {isTrainingModalOpen && (
        <div className={`fixed inset-0 z-50 flex p-2 sm:p-3 bg-black/85 backdrop-blur-md animate-in fade-in duration-200 ${trainingType === 'freestyle' ? 'overflow-hidden' : 'overflow-y-auto'}`}>
          <div className={trainingType === 'freestyle'
            ? 'm-auto bg-card border border-emerald-500/40 rounded-3xl w-full max-w-7xl h-[calc(100dvh-1rem)] sm:h-[calc(100dvh-1.5rem)] lg:h-auto lg:max-h-[calc(100dvh-1.5rem)] overflow-hidden p-3 sm:p-4 shadow-2xl relative flex flex-col lg:grid lg:grid-cols-[270px_minmax(0,1fr)] lg:gap-4'
            : 'm-auto bg-card border border-emerald-500/40 rounded-3xl max-w-2xl w-full max-h-[92dvh] overflow-y-auto p-4 sm:p-6 shadow-2xl relative space-y-4'}>
            <div className={trainingType === 'freestyle'
              ? 'flex flex-col gap-2 border-b border-border pb-2 lg:border-b-0 lg:border-r lg:pb-0 lg:pr-4 lg:min-h-0 shrink-0'
              : 'flex flex-col gap-3 border-b border-border pb-3'}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xl lg:hidden">⚽</span>
                  <div>
                    <h3 className="font-display text-base sm:text-lg font-black text-foreground">
                      {isFirstPlay ? 'Teu primeiro lance 🎯' : 'Centro de Treinamento • Todos os Minigames'}
                    </h3>
                    <span className="hidden sm:block text-[10px] text-muted-foreground uppercase font-bold leading-snug">
                      {isFirstPlay ? 'Arraste pra mirar, solte pra executar. Depois disso a carreira é tua.' : `Pratique os ${TRAINING_TABS.length} fundamentos (inclui freestyle na praia): até 3 ganhos de atributo por semana (treino não conta gol/assistência de carreira)`}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => closeTraining()}
                  className="p-1.5 rounded-full hover:bg-secondary text-muted-foreground hover:text-foreground text-xs cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {trainingFeedback && (
              <p className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-semibold text-emerald-400">
                {trainingFeedback}
              </p>
            )}
            {!isFirstPlay && (
            <div className={trainingType === 'freestyle'
              ? 'flex items-center gap-1.5 overflow-x-auto pb-1 lg:gap-1 lg:flex-col lg:items-stretch lg:overflow-x-hidden lg:overflow-y-auto lg:min-h-0 lg:pb-0'
              : 'flex flex-wrap items-center gap-1.5'}>
                {TRAINING_TABS.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setTrainingType(tab.id as typeof trainingType)}
                    className={`shrink-0 lg:shrink min-h-[40px] lg:min-h-[27px] px-2.5 py-1.5 lg:py-1 rounded-xl text-[11px] font-bold lg:text-left transition-all cursor-pointer ${
                      trainingType === tab.id
                        ? 'bg-emerald-500 text-zinc-950 font-black shadow-sm'
                        : 'bg-secondary text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setIsTacticalBoardOpen(true)}
                  className="shrink-0 lg:shrink min-h-[40px] lg:min-h-[27px] px-2.5 py-1.5 lg:py-1 rounded-xl text-[11px] font-bold lg:text-left bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/25 transition-all cursor-pointer"
                >
                  📋 Prancheta
                </button>
                <button
                  type="button"
                  onClick={() => setIsManagerSpeechOpen(true)}
                  className="shrink-0 lg:shrink min-h-[40px] lg:min-h-[27px] px-2.5 py-1.5 lg:py-1 rounded-xl text-[11px] font-bold lg:text-left bg-amber-500/15 text-amber-300 border border-amber-500/30 hover:bg-amber-500/25 transition-all cursor-pointer"
                >
                  🎙️ Preleção
                </button>
              </div>
            )}
            </div>

            {trainingType === 'arena2d' ? (
              <div className="flex justify-center">
                <PhaserPitchMinigame
                  mode="training"
                  title="Treino de chute"
                  onGoal={(viaPass) =>
                    handleTrainingResult({
                      goalsScored: viaPass ? 0 : 1,
                      assistsProvided: viaPass ? 1 : 0,
                      ratingBonus: 0.4,
                      trainingSkill: viaPass ? 'passing' : 'shooting',
                    })
                  }
                  onClose={() => closeTraining()}
                />
              </div>
            ) : trainingType === 'moment_play' || trainingType === 'continuity_play' || trainingType === 'swipe_play' ? (
              <MomentPlayMinigame
                mode="training"
                initialPlayMode={trainingType === 'continuity_play' ? 'continuity' : trainingType === 'swipe_play' ? 'swipe' : 'moment'}
                seed={`treino-${seasonYear}-${currentWeek}`}
                attributes={{ ...(playerProfile?.attributes ?? {}), overall: playerProfile?.overall }}
                opponentOverall={70}
                homeColor={currentClub?.primaryColor || '#10b981'}
                playerInitials={String(playerProfile?.jerseyNumber || 10)}
                onResult={(res) =>
                  res.success &&
                  handleTrainingResult({
                    goalsScored: res.goal ? 1 : 0,
                    assistsProvided: res.pass ? 1 : 0,
                    ratingBonus: Math.max(0.2, res.ratingBonus),
                    trainingSkill: res.pass ? 'passing' : 'shooting',
                  })
                }
                onClose={() => closeTraining()}
              />
            ) : trainingType === 'freestyle' ? (
              <div className="flex-1 min-h-0 overflow-y-auto lg:overflow-visible -mr-1 pr-1 lg:mr-0 lg:pr-0">
              <FreestyleMinigame
                seed={`freestyle-${seasonYear}-${currentWeek}`}
                attributes={{ ...(playerProfile?.attributes ?? {}), overall: playerProfile?.overall }}
                homeColor={currentClub?.primaryColor || '#10b981'}
                playerInitials={String(playerProfile?.jerseyNumber || 10)}
                shells={playerProfile?.freestyle?.shells ?? 0}
                celebrationId={playerProfile?.freestyle?.celebrationId}
                playerName={playerProfile?.name}
                onSelectCelebration={(id) => setTrainingFeedback(setCelebration(id).message)}
                customization={playerProfile?.freestyle?.customization}
                lifestyle={playerProfile?.freestyle?.lifestyle ?? []}
                tournamentTitles={playerProfile?.freestyle?.tournamentTitles ?? 0}
                trophyCount={collectionTotal(buildTrophyCollection(useGameStore.getState() as never))}
                lifeReputation={playerProfile?.freestyle?.lifeReputation ?? 0}
                careerRisk={playerProfile?.freestyle?.careerRisk ?? 0}
                onUpdateProfile={(patch) => updateFreestyleProfile(patch as never)}
                bestScore={playerProfile?.freestyle?.bestScore ?? 0}
                onResult={(res) => {
                  const applied = applyFreestyleResult(res);
                  setTrainingFeedback(applied.message);
                }}
                onClose={() => closeTraining()}
              />
              </div>
            ) : trainingType === 'penalty' ? (
              <NSSPenaltyMinigame
                mode="training"
                onScoreGoal={() => handleTrainingResult({ goalsScored: 1, ratingBonus: 0.3, trainingSkill: 'shooting' })}
                onClose={() => closeTraining()}
              />
            ) : trainingType === 'free_kick' ? (
              <NSSFreeKickMinigame
                mode="training"
                onScoreGoal={() => handleTrainingResult({ goalsScored: 1, ratingBonus: 0.5, trainingSkill: 'shooting' })}
                onClose={() => closeTraining()}
              />
            ) : trainingType === 'long_shot' ? (
              <NSSLongShotMinigame
                onScoreGoal={() => handleTrainingResult({ goalsScored: 1, ratingBonus: 0.4, trainingSkill: 'shooting' })}
                onClose={() => closeTraining()}
              />
            ) : trainingType === 'inside_box' ? (
              <NSSInsideBoxMinigame
                onScoreGoal={() => handleTrainingResult({ goalsScored: 1, ratingBonus: 0.4, trainingSkill: 'shooting' })}
                onClose={() => closeTraining()}
              />
            ) : trainingType === 'header' ? (
              <NSSHeaderMinigame
                onScoreGoal={() => handleTrainingResult({ goalsScored: 1, ratingBonus: 0.4, trainingSkill: 'shooting' })}
                onClose={() => closeTraining()}
              />
            ) : trainingType === 'pass' ? (
              <NSSPassMinigame
                mode="training"
                onCompletePass={() => handleTrainingResult({ goalsScored: 0, assistsProvided: 1, ratingBonus: 0.2, trainingSkill: 'passing' })}
                onClose={() => closeTraining()}
              />
            ) : trainingType === 'dribble' ? (
              <DribbleMinigame
                mode="training"
                onDribbleSuccess={(_type, bonus) => handleTrainingResult({ goalsScored: 0, ratingBonus: bonus, trainingSkill: 'dribbling' })}
                onClose={() => closeTraining()}
              />
            ) : trainingType === 'nss_defense' ? (
              <NSSDefenseMinigame
                onDefendSuccess={(bonus) => handleTrainingResult({ goalsScored: 0, ratingBonus: bonus, trainingSkill: 'physical' })}
                onClose={() => closeTraining()}
              />
            ) : trainingType === 'defense_pro' ? (
              <div className="p-4 rounded-2xl bg-secondary/40 border border-border text-center space-y-3">
                <h4 className="font-display text-base font-black text-foreground">🛡️ Treino Defensivo Pro</h4>
                <p className="text-xs text-muted-foreground">Escolha qual fundamento defensivo deseja treinar agora:</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveDefensePro('tackle_1v1')}
                    className="py-3 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs cursor-pointer"
                  >
                    ⚡ Desarme 1x1
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveDefensePro('interception')}
                    className="py-3 px-3 rounded-xl bg-blue-500 hover:bg-blue-400 text-white font-black text-xs cursor-pointer"
                  >
                    👁️ Interceptação
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveDefensePro('aerial_duel')}
                    className="py-3 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-xs cursor-pointer"
                  >
                    ✈️ Duelo Aéreo
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-secondary/40 border border-border text-center space-y-3">
                <h4 className="font-display text-base font-black text-foreground">🧤 Treino de Goleiro Pro</h4>
                <p className="text-xs text-muted-foreground">Escolha o tipo de defesa para praticar:</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveGkPro('shot_save')}
                    className="py-3 px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs cursor-pointer"
                  >
                    🥅 Defesa de Chute
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveGkPro('rush_1v1')}
                    className="py-3 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-black text-xs cursor-pointer"
                  >
                    ⚡ Saída 1x1
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveGkPro('cross_catch')}
                    className="py-3 px-3 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-zinc-950 font-black text-xs cursor-pointer"
                  >
                    ☁️ Cruzamento
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {activeDefensePro && (
        <DefenseMinigame
          variant={activeDefensePro}
          playerName={playerProfile?.nickname || playerProfile?.name || 'Craque'}
          playerTackling={playerProfile?.attributes?.tackling || 75}
          playerHeading={playerProfile?.attributes?.heading || 75}
          playerJumping={playerProfile?.attributes?.jumping || 75}
          playerPositioning={playerProfile?.attributes?.positioning || 75}
          onResult={(res) => {
            setActiveDefensePro(null);
            if (res.success) {
              handleTrainingResult({ goalsScored: 0, ratingBonus: 0.35, trainingSkill: 'physical' });
            }
          }}
          onCancel={() => setActiveDefensePro(null)}
        />
      )}

      {activeGkPro && (
        <GoalkeeperMinigame
          variant={activeGkPro}
          playerName={playerProfile?.nickname || playerProfile?.name || 'Goleiro'}
          playerReflexes={playerProfile?.attributes?.gkReflexes || playerProfile?.attributes?.elasticity || 75}
          playerPositioning={playerProfile?.attributes?.positioning || 75}
          onResult={(res) => {
            setActiveGkPro(null);
            if (res.success) {
              handleTrainingResult({ goalsScored: 0, ratingBonus: 0.4, trainingSkill: 'physical' });
            }
          }}
          onCancel={() => setActiveGkPro(null)}
        />
      )}

      {/* Modal de Resultados da Rodada (Simulação Rápida / Pós-Jogo) */}
      {roundResultModalOpen && (
      <RoundResultModal
        isOpen={!!roundResultModalOpen}
        onClose={() => setRoundResultModalOpen(false)}
        onOpenControversy={() => {
          setRoundResultModalOpen(false);
          setIsControversyModalOpen(true);
        }}
      />
      )}

      {/* Modal de Proposta de Transferência (Mercado da Bola) */}
      {(isTransferModalOpen || (!!pendingTransferOffer && transferDismissedKey !== `${pendingTransferOffer.fromClubId}-${pendingTransferOffer.weeklyWageOffer}`)) && (
      <TransferOfferModal
        isOpen={isTransferModalOpen || (!!pendingTransferOffer && transferDismissedKey !== `${pendingTransferOffer.fromClubId}-${pendingTransferOffer.weeklyWageOffer}`)}
        onClose={() => { setIsTransferModalOpen(false); if (pendingTransferOffer) setTransferDismissedKey(`${pendingTransferOffer.fromClubId}-${pendingTransferOffer.weeklyWageOffer}`); }}
      />
      )}

      {/* Modal de Coletiva Polêmica */}
      {isControversyModalOpen && (
      <ControversyModal 
        isOpen={isControversyModalOpen} 
        onClose={() => setIsControversyModalOpen(false)} 
      />
      )}

      {/* ============================================================ */}
      {/* MODAL 6: CARTINHA DA CARREIRA (PNG INSTAGRAM/WHATSAPP) */}
      {/* ============================================================ */}
      {isShareCardOpen && (
      <CareerShareCardModal
        isOpen={isShareCardOpen}
        onClose={() => setIsShareCardOpen(false)}
      />
      )}

      {/* ============================================================ */}
      {/* MODAL 7: REDE SOCIAL DA TORCIDA (TWITTER/COMENTÁRIOS) */}
      {/* ============================================================ */}
      {isTorcidaFeedOpen && (
      <TorcidaFeedModal
        isOpen={isTorcidaFeedOpen}
        onClose={() => setIsTorcidaFeedOpen(false)}
      />
      )}

      {/* ============================================================ */}
      {/* MODAL 8: HALL DA FAMA & CONQUISTAS (BADGES BRASFOOT) */}
      {/* ============================================================ */}
      {isAchievementsOpen && (
      <AchievementsModal
        isOpen={isAchievementsOpen}
        onClose={() => setIsAchievementsOpen(false)}
      />
      )}

      {/* ============================================================ */}
      {/* MODAL 9: SELEÇÃO BRASILEIRA (CONVOCAÇÃO & AMARELINHA) */}
      {/* ============================================================ */}
      {isNationalTeamOpen && (
      <NationalTeamModal
        isOpen={isNationalTeamOpen}
        onClose={() => setIsNationalTeamOpen(false)}
        tier={mode === 'player' && playerProfile?.isYouthTeam ? 'sub_20' : 'senior'}
      />
      )}

      {/* ============================================================ */}
      {/* MODAL 10: EDITOR DE AVATAR (VISUAL DO JOGADOR/TREINADOR) */}
      {/* ============================================================ */}
      {isAvatarCreatorOpen && (
      <AvatarCreatorModal
        isOpen={isAvatarCreatorOpen}
        onClose={() => setIsAvatarCreatorOpen(false)}
        initialAvatar={mode === 'player' ? playerProfile?.avatar : managerProfile?.avatar}
      />
      )}

      {/* ============================================================ */}
      {/* MODAIS DO MODO TREINADOR (6 TELAS OFICIAIS COMPLETAS) */}
      {/* ============================================================ */}
      {isManagerRosterOpen && (
      <ManagerRosterModal
        isOpen={isManagerRosterOpen}
        onClose={() => setIsManagerRosterOpen(false)}
      />
      )}

      {isManagerTacticsOpen && (
      <ManagerTacticsModal
        isOpen={isManagerTacticsOpen}
        onClose={() => setIsManagerTacticsOpen(false)}
      />
      )}

      {isManagerTrainingOpen && (
      <ManagerTrainingModal
        isOpen={isManagerTrainingOpen}
        onClose={() => setIsManagerTrainingOpen(false)}
      />
      )}

      {isManagerTransferMarketOpen && (
      <ManagerTransferModal
        isOpen={isManagerTransferMarketOpen}
        onClose={() => setIsManagerTransferMarketOpen(false)}
      />
      )}

      {isManagerFinancesOpen && (
      <ManagerFinancesModal
        isOpen={isManagerFinancesOpen}
        onClose={() => setIsManagerFinancesOpen(false)}
      />
      )}

      {isManagerCareerOpen && (
      <ManagerCareerModal
        isOpen={isManagerCareerOpen}
        onClose={() => setIsManagerCareerOpen(false)}
      />
      )}

      {isManagerDeepOpen && (
      <ManagerDeepModal
        isOpen={isManagerDeepOpen}
        onClose={() => setIsManagerDeepOpen(false)}
      />
      )}

      {/* ============================================================ */}
      {/* MINIJOGOS OFICIAIS DO TREINADOR: PRANCHETA E PRELEÇÃO        */}
      {/* ============================================================ */}
      {isTacticalBoardOpen && (
      <TacticalBoardMinigame
        isOpen={isTacticalBoardOpen}
        onClose={() => setIsTacticalBoardOpen(false)}
      />
      )}

      {isManagerSpeechOpen && (
      <ManagerSpeechMinigame
        isOpen={isManagerSpeechOpen}
        onClose={() => setIsManagerSpeechOpen(false)}
      />
      )}

      {/* ============================================================ */}
      {/* MODAL 11: DILEMAS, COLETIVAS E ENTREVISTAS COM CONSEQUÊNCIAS */}
      {/* ============================================================ */}
      <InterviewModal />
      {pendingDilemma && (
      <DilemmaModal
        isOpen={!!pendingDilemma}
        dilemma={pendingDilemma}
        onClose={dismissDilemma}
      />
      )}

      {/* ============================================================ */}
      {/* MODAL 12: SALA DE TROFÉUS & RANKING HISTÓRICO DE CAMPEÕES */}
      {/* ============================================================ */}
      {isTrophyRoomOpen && (
      <TrophyRoomModal
        isOpen={isTrophyRoomOpen}
        onClose={() => setIsTrophyRoomOpen(false)}
      />
      )}

      {/* ============================================================ */}
      {/* MODAL 13: PERSONALIZAÇÃO DE ESTÁDIO & CLIMA VIP (PRO)        */}
      {/* ============================================================ */}
      {isStadiumModalOpen && (
      <VIPStadiumWeatherModal
        isOpen={isStadiumModalOpen}
        onClose={() => setIsStadiumModalOpen(false)}
      />
      )}

      {/* Tutorial Inicial Rápido de 60 Segundos */}
      <QuickTutorial
        forceOpen={isTutorialOpen}
        suppressAutoOpen={isFirstPlay}
        onClose={() => setIsTutorialOpen(false)}
      />

      {/* Gerador de Card Viral de Carreira */}
      {isCardGeneratorOpen && (
        <CareerCardGenerator
          playerName={playerProfile?.name || managerProfile?.name || 'Craque'}
          clubName={clubs[activeClubId || '']?.name || 'Clube'}
          position={playerProfile?.position || 'TEC'}
          overall={playerProfile?.overall || 75}
          seasonYear={seasonYear}
          stats={{
            matches: playerProfile?.stats?.matchesPlayed || managerProfile?.stats?.matchesPlayed || 0,
            goals: playerProfile?.stats?.goals || 0,
            assists: playerProfile?.stats?.assists || 0,
            rating: playerProfile?.stats?.averageRating || 7.0,
          }}
          onClose={() => setIsCardGeneratorOpen(false)}
        />
      )}

      <MobileBottomNav />
    </div>
  );
}
