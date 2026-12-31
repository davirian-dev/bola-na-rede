'use client';

import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { useGameStore } from '@/store/gameStore';
import { NSSPenaltyMinigame } from '@/components/game/NSSPenaltyMinigame';
import { ClubBadge } from '@/components/game/ClubBadge';
import { ChibiCharacter } from '@/components/game/ChibiCharacter';
import { sound } from '@/lib/soundEffects';
import { 
  Swords, 
  Shield, 
  Zap, 
  Trophy, 
  RotateCcw, 
  Flame, 
  CheckCircle2, 
  XCircle, 
  Search, 
  Users, 
  Sparkles,
  ArrowRight,
  Crown,
  Share2
} from 'lucide-react';

interface OpponentData {
  id: string;
  name: string;
  clubName: string;
  clubShortName: string;
  primaryColor: string;
  secondaryColor: string;
  overall: number;
  elo: number;
  division: string;
  avatarIcon: string;
}

function pickRandomOppSide(): 'left' | 'center' | 'right' {
  const oppSides = ['left', 'center', 'right'] as const;
  return oppSides[Math.floor(Math.random() * oppSides.length)];
}

const OPPONENT_POOL: OpponentData[] = [
  {
    id: 'opp-1',
    name: 'Lucas "Muralha" Silva',
    clubName: 'Flamengo',
    clubShortName: 'FLA',
    primaryColor: '#c8102e',
    secondaryColor: '#000000',
    overall: 78,
    elo: 1240,
    division: 'Prata',
    avatarIcon: '⚡',
  },
  {
    id: 'opp-2',
    name: 'Gabriel "Fenômeno" Santos',
    clubName: 'Palmeiras',
    clubShortName: 'PAL',
    primaryColor: '#006437',
    secondaryColor: '#ffffff',
    overall: 82,
    elo: 1390,
    division: 'Ouro',
    avatarIcon: '🎯',
  },
  {
    id: 'opp-3',
    name: 'Matheus "Canhota de Ouro"',
    clubName: 'Corinthians',
    clubShortName: 'COR',
    primaryColor: '#ffffff',
    secondaryColor: '#000000',
    overall: 75,
    elo: 1180,
    division: 'Prata',
    avatarIcon: '🔥',
  },
  {
    id: 'opp-4',
    name: 'Arthur Antunes (Craque)',
    clubName: 'São Paulo',
    clubShortName: 'SAO',
    primaryColor: '#e11d48',
    secondaryColor: '#000000',
    overall: 85,
    elo: 1520,
    division: 'Diamante',
    avatarIcon: '👑',
  },
  {
    id: 'opp-5',
    name: 'Rodrigo "Raio" Costa',
    clubName: 'Santos',
    clubShortName: 'SAN',
    primaryColor: '#ffffff',
    secondaryColor: '#000000',
    overall: 79,
    elo: 1290,
    division: 'Prata',
    avatarIcon: '⚽',
  },
  {
    id: 'opp-6',
    name: 'Thiago "Frieza" Ribeiro',
    clubName: 'Grêmio',
    clubShortName: 'GRE',
    primaryColor: '#0d85c8',
    secondaryColor: '#000000',
    overall: 77,
    elo: 1210,
    division: 'Prata',
    avatarIcon: '❄️',
  },
  { id: 'opp-7', name: 'Enzo "Foguete" Almeida', clubName: 'Bahia', clubShortName: 'BAH', primaryColor: '#005ca9', secondaryColor: '#ffffff', overall: 72, elo: 1050, division: 'Bronze', avatarIcon: '🚀' },
  { id: 'opp-8', name: 'Rafael "Paredão" Lima', clubName: 'Vitória', clubShortName: 'VIT', primaryColor: '#e30613', secondaryColor: '#000000', overall: 70, elo: 980, division: 'Bronze', avatarIcon: '🧱' },
  { id: 'opp-9', name: 'Caio "Maestro" Ferreira', clubName: 'Atlético-MG', clubShortName: 'CAM', primaryColor: '#000000', secondaryColor: '#ffffff', overall: 80, elo: 1320, division: 'Ouro', avatarIcon: '🎩' },
  { id: 'opp-10', name: 'Pedro "Artilheiro" Rocha', clubName: 'Botafogo', clubShortName: 'BOT', primaryColor: '#000000', secondaryColor: '#ffffff', overall: 81, elo: 1410, division: 'Ouro', avatarIcon: '⚽' },
  { id: 'opp-11', name: 'João "Trovão" Mendes', clubName: 'Internacional', clubShortName: 'INT', primaryColor: '#e30613', secondaryColor: '#ffffff', overall: 76, elo: 1160, division: 'Prata', avatarIcon: '⛈️' },
  { id: 'opp-12', name: 'Felipe "Gênio" Duarte', clubName: 'Cruzeiro', clubShortName: 'CRU', primaryColor: '#003399', secondaryColor: '#ffffff', overall: 83, elo: 1480, division: 'Diamante', avatarIcon: '💎' },
  { id: 'opp-13', name: 'Bruno "Tanque" Vieira', clubName: 'Fortaleza', clubShortName: 'FOR', primaryColor: '#003399', secondaryColor: '#e30613', overall: 74, elo: 1110, division: 'Prata', avatarIcon: '🦁' },
  { id: 'opp-14', name: 'André "Lenda" Barros', clubName: 'Vasco', clubShortName: 'VAS', primaryColor: '#000000', secondaryColor: '#ffffff', overall: 86, elo: 1600, division: 'Diamante', avatarIcon: '👑' },
];

/** Rolagem do lance (fora do render): true = goleiro não espalmou. */
function rollSave(saveChance: number): boolean {
  return Math.random() > saveChance;
}

export function OnlinePvPArena() {
  const mode = useGameStore((s) => s.mode);
  const playerProfile = useGameStore((s) => s.playerProfile);
  const managerProfile = useGameStore((s) => s.managerProfile);
  const clubs = useGameStore((s) => s.clubs);
  const onlineStats = useGameStore((s) => s.onlineStats) || {
    elo: 1200,
    division: 'Prata',
    wins: 0,
    losses: 0,
    draws: 0,
  };
  const recordOnlineMatchResult = useGameStore((s) => s.recordOnlineMatchResult);

  // Estados do Matchmaking e Duelo
  type ArenaState = 'idle' | 'searching' | 'match_found' | 'in_match' | 'match_result';
  const [arenaState, setArenaState] = useState<ArenaState>('idle');
  const [matchType, setMatchType] = useState<'penalties' | 'tactical'>('penalties');
  const [currentOpponent, setCurrentOpponent] = useState<OpponentData | null>(null);

  // Estados do Duelo de Pênaltis Online (5 cobranças)
  // round: 0 a 4 (cada rodada tem chute do usuário e chute do rival)
  const [currentRound, setCurrentRound] = useState<number>(0);
  const [turn, setTurn] = useState<'user_shooting' | 'user_goalkeeping'>('user_shooting');
  const [userScoreBoard, setUserScoreBoard] = useState<('goal' | 'miss' | 'pending')[]>(['pending', 'pending', 'pending', 'pending', 'pending']);
  const [oppScoreBoard, setOppScoreBoard] = useState<('goal' | 'miss' | 'pending')[]>(['pending', 'pending', 'pending', 'pending', 'pending']);
  const [lastEventText, setLastEventText] = useState<string>('Prepare-se para cobrar o 1º pênalti!');
  const [keeperChoice, setKeeperChoice] = useState<'left' | 'center' | 'right' | null>(null);
  const [keeperDefending, setKeeperDefending] = useState<boolean>(false);
  const [matchResultData, setMatchResultData] = useState<{
    result: 'win' | 'loss' | 'draw';
    userGoals: number;
    oppGoals: number;
    eloChange: number;
    newElo: number;
    reward: number;
    morale: number;
    boardConfidence: number;
    fanApproval: number;
    trainingMessage: string;
  } | null>(null);
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const scheduleTimeout = (fn: () => void, ms: number) => {
    const id = setTimeout(fn, ms);
    timeoutsRef.current.push(id);
    return id;
  };

  useEffect(() => {
    return () => {
      timeoutsRef.current.forEach((id) => clearTimeout(id));
      timeoutsRef.current = [];
    };
  }, []);

  // Dados do usuário
  const userActorName = mode === 'player' 
    ? (playerProfile?.name || 'Seu Atleta') 
    : (managerProfile?.name || 'Seu Treinador');
  const userClub = mode === 'player' 
    ? (playerProfile?.clubId ? clubs[playerProfile.clubId] : clubs['fla'])
    : (managerProfile?.clubId ? clubs[managerProfile.clubId] : clubs['pal']);
  const userRating = mode === 'player' ? (playerProfile?.overall || 65) : 75;

  const [inputLocked, setInputLocked] = useState(false);
  const startMatch = (opp: OpponentData) => {
    // Trava curta de entrada: double-tap no "Jogar Outro X1" não cobra a 1ª bola.
    setInputLocked(true);
    scheduleTimeout(() => setInputLocked(false), 900);
    setCurrentOpponent(opp);
    setCurrentRound(0);
    setTurn('user_shooting');
    setUserScoreBoard(['pending', 'pending', 'pending', 'pending', 'pending']);
    setOppScoreBoard(['pending', 'pending', 'pending', 'pending', 'pending']);
    setLastEventText(`⚔️ Duelo Iniciado! Você cobra a 1ª bola parada contra ${opp.name}!`);
    setMatchResultData(null);
    setArenaState('in_match');
  };

  const lastOpponentNameRef = React.useRef<string>('');

  const startLockRef = React.useRef(false);
  const handleStartSearch = (type: 'penalties' | 'tactical') => {
    // Double-tap no replay: o 2º toque atravessava e consumia a 1ª cobrança.
    if (startLockRef.current) return;
    startLockRef.current = true;
    scheduleTimeout(() => { startLockRef.current = false; }, 900);
    setMatchType(type);
    sound.playWhistle();
    // Rival da CPU na hora, perto do Elo e sem repetir o anterior:
    // nada de espera encenada fingindo pareamento online.
    const meuElo = onlineStats.elo || 1200;
    const proximos = [...OPPONENT_POOL]
      .sort((a, b) => Math.abs(a.elo - meuElo) - Math.abs(b.elo - meuElo))
      .slice(0, 4)
      .filter((o) => o.name !== lastOpponentNameRef.current);
    const pool = proximos.length ? proximos : OPPONENT_POOL;
    const opponent = pool[Math.floor(Math.random() * pool.length)];
    lastOpponentNameRef.current = opponent.name;
    startMatch(opponent);
  };

  // 1. Quando o usuário chuta no minigame (sucesso)
  const handleUserScoreGoal = () => {
    const updatedUser = [...userScoreBoard];
    updatedUser[currentRound] = 'goal';
    setUserScoreBoard(updatedUser);
    setLastEventText(`⚽ GOLAÇO! Você converteu a cobrança com categoria no ângulo!`);

    scheduleTimeout(() => {
      // Passa a vez para o rival chutar (usuário no gol)
      setTurn('user_goalkeeping');
      setKeeperChoice(null);
      setKeeperDefending(false);
      setLastEventText(`🧤 Sua vez no gol! ${currentOpponent?.name} vai cobrar. Escolha um canto para pular!`);
    }, 1200);
  };

  // 2. Quando o usuário erra o chute
  const handleUserMissGoal = () => {
    const updatedUser = [...userScoreBoard];
    updatedUser[currentRound] = 'miss';
    setUserScoreBoard(updatedUser);
    setLastEventText(`❌ PERDEU! O goleiro adversário defendeu a cobrança!`);

    scheduleTimeout(() => {
      setTurn('user_goalkeeping');
      setKeeperChoice(null);
      setKeeperDefending(false);
      setLastEventText(`🧤 Sua vez no gol! ${currentOpponent?.name} vai cobrar. Escolha um canto para pular!`);
    }, 1200);
  };

  // 3. Quando o adversário cobra e o usuário escolhe o canto do pulo
  const handleKeeperDive = (side: 'left' | 'center' | 'right') => {
    if (keeperDefending) return;
    setKeeperChoice(side);
    setKeeperDefending(true);

    // O adversário chuta em um lado
    const oppSide = pickRandomOppSide();
    // Rival forte bate melhor: mesmo acertando o canto, nem sempre espalma.
    const saveChance = Math.max(0.55, Math.min(0.9, 0.85 - ((currentOpponent?.overall ?? 75) - 70) * 0.02));
    const oppScores = oppSide !== side || rollSave(saveChance);

    scheduleTimeout(() => {
      const updatedOpp = [...oppScoreBoard];
      if (oppScores) {
        updatedOpp[currentRound] = 'goal';
        setOppScoreBoard(updatedOpp);
        setLastEventText(
          oppSide === side
            ? `⚽ GOL DO ADVERSÁRIO! Acertou o canto, mas a batida de ${currentOpponent?.name} foi forte demais!`
            : `⚽ GOL DO ADVERSÁRIO! ${currentOpponent?.name} bateu no canto oposto!`,
        );
        sound.playKick();
      } else {
        updatedOpp[currentRound] = 'miss';
        setOppScoreBoard(updatedOpp);
        setLastEventText(`🧤 DEFESAAAAÇA! Você acertou o canto e espalmou a cobrança de ${currentOpponent?.name}!`);
        sound.playWoodwork();
      }

      // Verifica se encerrou o duelo ou passa para a próxima rodada
      scheduleTimeout(() => {
        if (currentRound >= 4) {
          // Fim do Duelo!
          finalizeMatch(userScoreBoard, updatedOpp);
        } else {
          setCurrentRound((r) => r + 1);
          setTurn('user_shooting');
          setKeeperDefending(false);
          setKeeperChoice(null);
          setLastEventText(`Rodada ${currentRound + 2} de 5 • Sua vez de bater a bola parada!`);
        }
      }, 1500);
    }, 800);
  };

  // Finalização do Duelo Online
  const finalizeMatch = (
    userBoard: ('goal' | 'miss' | 'pending')[], 
    oppBoard: ('goal' | 'miss' | 'pending')[]
  ) => {
    const userGoals = userBoard.filter((b) => b === 'goal').length;
    const oppGoals = oppBoard.filter((b) => b === 'goal').length;

    let result: 'win' | 'loss' | 'draw' = 'draw';
    if (userGoals > oppGoals) result = 'win';
    else if (userGoals < oppGoals) result = 'loss';

    const oppName = currentOpponent?.name || 'Rival Online';
    const oppClubName = currentOpponent?.clubName || 'Clube Rival';
    const scoreStr = `${userGoals} x ${oppGoals}`;

    const { eloChange, newElo, reward, morale, boardConfidence, fanApproval, trainingMessage } = recordOnlineMatchResult(result, oppName, oppClubName, scoreStr, currentOpponent?.elo);

    if (result === 'win') {
      confetti({ particleCount: 120, spread: 80, origin: { y: 0.5 } });
      sound.playGoal();
    } else {
      sound.playWhistle();
    }

    setMatchResultData({
      result,
      userGoals,
      oppGoals,
      eloChange,
      newElo,
      reward,
      morale,
      boardConfidence,
      fanApproval,
      trainingMessage,
    });
    setArenaState('match_result');
  };

  return (
    <div className="space-y-6">
      {/* 1. TELA IDLE: ESCOLHA DO MODO DE DUELO */}
      {arenaState === 'idle' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Card 1: Duelo de Bolas Paradas & Pênaltis X1 */}
          <div className="p-4 sm:p-6 rounded-3xl bg-gradient-to-br from-card via-card to-emerald-950/20 border-2 border-emerald-500/40 shadow-xl flex flex-col justify-between space-y-4 hover:border-emerald-500 transition-all">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                  <Zap className="w-3 h-3" />
                  X1 contra a CPU
                </span>
                <span className="text-xs font-black text-amber-400 flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5" />
                  Até +32 ELO por Vitória
                </span>
              </div>

              <div className="flex items-end gap-2">
                <ChibiCharacter action="chute" className="h-24 w-12 shrink-0 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]" label="Seu chibi pronto pro X1" />
                <h3 className="font-display text-xl sm:text-2xl font-black text-foreground">
                  Duelo de Bola Parada (X1 contra a CPU)
                </h3>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Disputa de 5 cobranças alternadas. Use mira, força e o <strong>novo ponto de impacto com efeito na bola</strong> contra rivais da CPU com Elo — ranking local, sem PvP online por enquanto.
              </p>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => handleStartSearch('penalties')}
                className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-400 hover:from-emerald-400 hover:to-emerald-300 text-zinc-950 font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/25 transition-transform active:scale-95 cursor-pointer"
              >
                <Swords className="w-4 h-4 fill-current" />
                Jogar X1 contra a CPU
              </button>
            </div>
          </div>

          {/* Card 2: Duelo Tático de Elencos (11x11) */}
          <div className="p-4 sm:p-6 rounded-3xl bg-gradient-to-br from-card via-card to-blue-950/20 border border-border shadow-xl flex flex-col justify-between space-y-4 hover:border-blue-500/40 transition-all">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full bg-blue-500/15 text-blue-400 border border-blue-500/30 flex items-center gap-1">
                  <Users className="w-3 h-3" />
                  Simulação Tática
                </span>
                <span className="text-xs font-bold text-muted-foreground">
                  Seu elenco vs CPU
                </span>
              </div>

              <h3 className="font-display text-xl sm:text-2xl font-black text-foreground">
                Amistoso Tático de Clubes
              </h3>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Coloque sua escalação tática, entrosamento e os 11 titulares do seu clube para enfrentar elencos da CPU montados pelo jogo.
              </p>
            </div>

            <div className="pt-2">
              <button
                type="button"
                disabled
                aria-disabled="true"
                className="w-full py-3.5 px-6 rounded-2xl bg-secondary/50 text-muted-foreground font-black text-sm uppercase tracking-wider flex items-center justify-center gap-2 border border-border opacity-70 cursor-not-allowed"
              >
                <Users className="w-4 h-4" />
                Amistoso 11x11 (Em breve)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. TELA DE ADVERSÁRIO ENCONTRADO */}
      {arenaState === 'match_found' && currentOpponent && (
        <div className="p-6 sm:p-10 rounded-3xl bg-card border-2 border-emerald-500 shadow-2xl text-center space-y-6 max-w-xl mx-auto animate-in zoom-in-95 duration-200">
          <span className="text-xs font-black uppercase tracking-widest px-3 py-1 rounded-full bg-emerald-500 text-zinc-950 inline-block shadow-md">
            ADVERSÁRIO ENCONTRADO! ⚽
          </span>

          {/* Versus Visual */}
          <div className="flex items-center justify-between gap-4 py-4 border-y border-border">
            {/* Você */}
            <div className="flex-1 text-center space-y-1">
              <div className="w-16 h-20 mx-auto rounded-2xl bg-emerald-500/20 border border-emerald-500/40 flex items-end justify-center overflow-hidden shadow-md">
                <ChibiCharacter action="corrida" className="h-20 w-10 object-contain" label="Seu chibi" />
              </div>
              <h4 className="font-display font-black text-sm text-foreground truncate">{userActorName}</h4>
              <span className="text-[11px] text-muted-foreground block truncate">{userClub?.name}</span>
              <span className="text-[10px] font-mono text-emerald-400 font-bold">ELO {onlineStats.elo}</span>
            </div>

            {/* VS */}
            <div className="w-12 h-12 rounded-full bg-secondary text-foreground font-display font-black text-sm flex items-center justify-center shrink-0 border border-border shadow-inner">
              VS
            </div>

            {/* Adversário */}
            <div className="flex-1 text-center space-y-1">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-2xl shadow-md">
                {currentOpponent.avatarIcon}
              </div>
              <h4 className="font-display font-black text-sm text-foreground truncate">{currentOpponent.name}</h4>
              <span className="text-[11px] text-muted-foreground block truncate">{currentOpponent.clubName}</span>
              <span className="text-[10px] font-mono text-rose-400 font-bold">ELO {currentOpponent.elo}</span>
            </div>
          </div>

          <p className="text-xs font-semibold text-emerald-400 animate-pulse">
            Carregando gramado e bolas paradas...
          </p>
        </div>
      )}

      {/* 4. PARTIDA AO VIVO: DUELO DE PÊNALTIS (5 COBRANÇAS) */}
      {arenaState === 'in_match' && currentOpponent && (
        <div className="space-y-4">
          {/* Placar Oficial de Pênaltis estilo Copa do Mundo */}
          <div className="p-4 sm:p-5 rounded-2xl bg-card border-2 border-emerald-500/40 shadow-xl flex flex-col space-y-3">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-2.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase text-emerald-400">
                  Arena X1 (CPU) • Rodada {currentRound + 1} de 5
                </span>
              </div>
              <span className="text-xs font-mono font-bold text-muted-foreground">
                {turn === 'user_shooting' ? '🎯 SEU TURNO DE CHUTAR' : '🧤 SEU TURNO NO GOL'}
              </span>
            </div>

            {/* Linha das Cobranças */}
            <div className="grid grid-cols-2 gap-4">
              {/* Você */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-foreground truncate">{userActorName} (Você)</span>
                  <span className="text-emerald-400 font-black font-mono">
                    {userScoreBoard.filter((b) => b === 'goal').length}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {userScoreBoard.map((st, idx) => (
                    <div
                      key={idx}
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border ${
                        st === 'goal'
                          ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                          : st === 'miss'
                          ? 'bg-rose-500 text-white border-rose-400'
                          : 'bg-zinc-800 text-zinc-500 border-zinc-700'
                      }`}
                    >
                      {st === 'goal' ? '✓' : st === 'miss' ? '✕' : idx + 1}
                    </div>
                  ))}
                </div>
              </div>

              {/* Adversário */}
              <div className="space-y-1.5 border-l border-border pl-4">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-foreground truncate">{currentOpponent.name}</span>
                  <span className="text-rose-400 font-black font-mono">
                    {oppScoreBoard.filter((b) => b === 'goal').length}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {oppScoreBoard.map((st, idx) => (
                    <div
                      key={idx}
                      className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold border ${
                        st === 'goal'
                          ? 'bg-emerald-500 text-zinc-950 border-emerald-400'
                          : st === 'miss'
                          ? 'bg-rose-500 text-white border-rose-400'
                          : 'bg-zinc-800 text-zinc-500 border-zinc-700'
                      }`}
                    >
                      {st === 'goal' ? '✓' : st === 'miss' ? '✕' : idx + 1}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Texto de Narração do Último Lance */}
            <div className="px-3 py-1.5 rounded-xl bg-secondary/60 text-xs font-semibold text-center text-foreground">
              {lastEventText}
            </div>
          </div>

          {/* TURNO 1: VOCÊ CHUTA (Minijogo com Ponto de Impacto na Bola) */}
          {turn === 'user_shooting' && (
            <div className={`relative ${inputLocked ? 'pointer-events-none' : ''}`}>
              <ChibiCharacter action="chute" facing="goal" className="pointer-events-none absolute bottom-1 left-1 z-20 h-28 w-14 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.55)]" label="Seu chibi de costas cobrando o pênalti" />
              <NSSPenaltyMinigame
              mode="match_clutch"
              opponentOverall={currentOpponent.overall}
              matchInfo={{
                minute: currentRound + 1,
                oppClubName: currentOpponent.name,
                currentScore: `${userScoreBoard.filter((b) => b === 'goal').length} x ${oppScoreBoard.filter((b) => b === 'goal').length}`,
              }}
              onScoreGoal={handleUserScoreGoal}
                onMiss={handleUserMissGoal}
              />
            </div>
          )}

          {/* TURNO 2: VOCÊ NO GOL (Escolha o canto para pular) */}
          {turn === 'user_goalkeeping' && (
            <div className="p-6 rounded-3xl bg-card border-2 border-blue-500/40 shadow-xl space-y-5 text-center max-w-lg mx-auto">
              <div className="space-y-1">
                <span className="text-[10px] font-black uppercase tracking-widest text-blue-400 block">
                  Defesa de Pênalti • Rodada {currentRound + 1}
                </span>
                  <ChibiCharacter action="equilibrio" className="mx-auto h-28 w-14 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]" label="Seu chibi no gol" />
                <h3 className="font-display text-xl font-black text-foreground">
                  {currentOpponent.name} na Marca da Cal!
                </h3>
                <p className="text-xs text-muted-foreground">
                  O adversário está ajeitando a bola. Escolha o canto para onde o seu goleiro vai se atirar!
                </p>
              </div>

              {/* Botões dos 3 Cantos do Gol */}
              <div className="grid grid-cols-3 gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={keeperDefending}
                  onClick={() => handleKeeperDive('left')}
                  className={`py-6 px-3 rounded-2xl font-black text-xs uppercase flex flex-col items-center justify-center gap-2 border transition-all cursor-pointer ${
                    keeperChoice === 'left'
                      ? 'bg-blue-500 text-white border-blue-400 shadow-lg shadow-blue-500/30'
                      : 'bg-secondary hover:bg-secondary/80 text-foreground border-border'
                  }`}
                >
                  <span className="text-2xl">🧤⬅️</span>
                  <span>Canto Esquerdo</span>
                </button>

                <button
                  type="button"
                  disabled={keeperDefending}
                  onClick={() => handleKeeperDive('center')}
                  className={`py-6 px-3 rounded-2xl font-black text-xs uppercase flex flex-col items-center justify-center gap-2 border transition-all cursor-pointer ${
                    keeperChoice === 'center'
                      ? 'bg-blue-500 text-white border-blue-400 shadow-lg shadow-blue-500/30'
                      : 'bg-secondary hover:bg-secondary/80 text-foreground border-border'
                  }`}
                >
                  <span className="text-2xl">🧤⬆️</span>
                  <span>Ficar no Meio</span>
                </button>

                <button
                  type="button"
                  disabled={keeperDefending}
                  onClick={() => handleKeeperDive('right')}
                  className={`py-6 px-3 rounded-2xl font-black text-xs uppercase flex flex-col items-center justify-center gap-2 border transition-all cursor-pointer ${
                    keeperChoice === 'right'
                      ? 'bg-blue-500 text-white border-blue-400 shadow-lg shadow-blue-500/30'
                      : 'bg-secondary hover:bg-secondary/80 text-foreground border-border'
                  }`}
                >
                  <span className="text-2xl">➡️🧤</span>
                  <span>Canto Direito</span>
                </button>
              </div>

              {keeperDefending && (
                <p className="text-xs font-bold text-blue-400 animate-pulse">
                  O batedor correu para a bola...
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* 5. TELA DE RESULTADO DO DUELO */}
      {arenaState === 'match_result' && matchResultData && currentOpponent && (
        <div className="p-8 sm:p-10 rounded-3xl bg-card border-2 border-emerald-500/50 shadow-2xl text-center space-y-6 max-w-lg mx-auto animate-in zoom-in-95 duration-200">
          <div className="space-y-2">
            <span className={`text-xs font-black uppercase tracking-widest px-3 py-1 rounded-full ${
              matchResultData.result === 'win'
                ? 'bg-emerald-500 text-zinc-950'
                : matchResultData.result === 'loss'
                ? 'bg-rose-500 text-white'
                : 'bg-amber-500 text-zinc-950'
            }`}>
              {matchResultData.result === 'win' ? 'VITÓRIA ÉPICA! 🏆' : matchResultData.result === 'loss' ? 'DERROTA NO X1 ❌' : 'EMPATE! ⚖️'}
            </span>

            <ChibiCharacter action={matchResultData.result === 'win' ? 'comemoracao' : 'respiracao'} className="mx-auto h-32 w-16 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.45)]" label="Seu chibi no fim do duelo" />
            <h3 className="font-display text-3xl font-black text-foreground">
              {matchResultData.userGoals} x {matchResultData.oppGoals}
            </h3>

            <p className="text-xs text-muted-foreground">
              {matchResultData.result === 'win' 
                ? `Você superou ${currentOpponent.name} com maestria nas cobranças decisivas!`
                : matchResultData.result === 'draw'
                ? `Duelo equilibrado! Tudo igual contra ${currentOpponent.name} nas penalidades.`
                : `Foi por pouco! ${currentOpponent.name} levou a melhor nos pênaltis.`}
            </p>
          </div>

          {/* Recompensas & Variação de ELO */}
          <div className="p-4 rounded-2xl bg-secondary/60 border border-border grid grid-cols-2 gap-3 text-left">
            <div>
              <span className="text-[10px] text-muted-foreground uppercase font-black block">Pontos de ELO</span>
              <span className={`font-mono font-black text-base sm:text-lg ${matchResultData.eloChange > 0 ? 'text-emerald-400' : matchResultData.eloChange < 0 ? 'text-rose-400' : 'text-muted-foreground'}`}>
                {matchResultData.eloChange > 0 ? `+${matchResultData.eloChange}` : matchResultData.eloChange} Pts
              </span>
              <span className="text-[10px] text-muted-foreground block">Novo ELO: {matchResultData.newElo}</span>
            </div>

            <div>
              <span className="text-[10px] text-muted-foreground uppercase font-black block">Premiação do Duelo</span>
              <span className="font-mono font-black text-base sm:text-lg text-amber-400">
                {matchResultData.reward > 0 ? `+R$ ${matchResultData.reward.toLocaleString('pt-BR')}` : 'R$ 0'}
              </span>
              <span className="text-[10px] text-muted-foreground block">
                {mode === 'manager'
                  ? `Confiança diretoria +${matchResultData.boardConfidence} · torcida +${matchResultData.fanApproval}${matchResultData.result === 'win' && matchResultData.reward === 0 ? ' · teto semanal de premiação atingido' : ''}`
                  : `Moral: +${matchResultData.morale}${matchResultData.result === 'win' && matchResultData.reward === 0 ? ' · teto semanal de premiação atingido' : ''}${matchResultData.trainingMessage ? ` · ${matchResultData.trainingMessage}` : ''}`}
              </span>
            </div>
          </div>

          {/* Botões de Ação */}
          <div className="flex flex-col sm:flex-row items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => handleStartSearch('penalties')}
              className="w-full py-3 px-6 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-md transition-transform active:scale-95 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Jogar Outro X1
            </button>

            <button
              type="button"
              onClick={() => setArenaState('idle')}
              className="w-full py-3 px-6 rounded-xl bg-secondary hover:bg-secondary/80 text-foreground font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
            >
              Voltar ao Lobby
            </button>
          </div>
        </div>
      )}
    </div>
  );
}