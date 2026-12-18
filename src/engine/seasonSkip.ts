// ==============================================================================
// BOLA NA REDE: CARREIRA - SIMULAR TEMPORADA / ANO INTEIRO (src/engine/seasonSkip.ts)
// Lógica pura do resumo "informações daquele ano": captura um retrato antes,
// compara com o estado no fim da temporada (antes da virada) e com o estado
// já no ano novo. A simulação em si reaproveita advanceWeek/simulateWeekMatches
// na store — aqui nada simula partida, só resume o que aconteceu.
// ==============================================================================

import {
  Division,
  GameState,
  PlayerAttributes,
  YearSummary,
} from '@/types/game';
import { DIVISION_COMPETITION } from '@/data/divisionTabs';

/** Última semana do calendário anual (a virada acontece ao avançar dela). */
export const SEASON_LAST_WEEK = 48;

export interface SeasonSnapshot {
  year: number;
  week: number;
  mode: 'player' | 'manager';
  clubId?: string;
  clubName: string;
  division?: Division;
  isYouthTeam: boolean;
  trophiesCount: number;
  player?: {
    name: string;
    matches: number;
    goals: number;
    assists: number;
    yellowCards: number;
    redCards: number;
    overall: number;
    age: number;
    bankBalance: number;
    attributes: PlayerAttributes;
  };
  manager?: {
    name: string;
    matches: number;
    wins: number;
    draws: number;
    losses: number;
    boardConfidence: number;
  };
}

const ATTRIBUTE_LABELS: Record<string, string> = {
  pace: 'Velocidade',
  dribbling: 'Drible',
  tackling: 'Desarme',
  defending: 'Defesa',
  attacking: 'Ataque',
  finishing: 'Finalização',
  passing: 'Passe',
  positioning: 'Posicionamento',
  heading: 'Cabeceio',
  crossing: 'Cruzamento',
  shooting: 'Chute',
  jumping: 'Salto',
  playmaker: 'Visão de jogo',
  elasticity: 'Elasticidade',
};

/** Semanas que faltam para fechar o ano a partir da semana atual. */
export function weeksRemainingInSeason(currentWeek: number): number {
  return Math.max(0, SEASON_LAST_WEEK - currentWeek + 1);
}

export function captureSeasonSnapshot(state: GameState): SeasonSnapshot {
  const profile = state.mode === 'player' ? state.playerProfile : state.managerProfile;
  const club = profile ? state.clubs[profile.clubId] : undefined;
  return {
    year: state.seasonYear,
    week: state.currentWeek,
    mode: state.mode,
    clubId: profile?.clubId,
    clubName: club?.name || 'Seu clube',
    division: club?.division,
    isYouthTeam: state.mode === 'player' ? Boolean(state.playerProfile?.isYouthTeam) : false,
    trophiesCount: state.trophies?.length || 0,
    player: state.playerProfile
      ? {
          name: state.playerProfile.nickname || state.playerProfile.name,
          matches: (state.playerProfile.careerStats?.matchesPlayed || 0) + (state.playerProfile.stats.matchesPlayed || 0),
          goals: (state.playerProfile.careerStats?.goals || 0) + (state.playerProfile.stats.goals || 0),
          assists: (state.playerProfile.careerStats?.assists || 0) + (state.playerProfile.stats.assists || 0),
          yellowCards: (state.playerProfile.careerStats?.yellowCards || 0) + (state.playerProfile.stats.yellowCards || 0),
          redCards: (state.playerProfile.careerStats?.redCards || 0) + (state.playerProfile.stats.redCards || 0),
          overall: state.playerProfile.overall,
          age: state.playerProfile.age,
          bankBalance: state.playerProfile.bankBalance || 0,
          attributes: { ...state.playerProfile.attributes },
        }
      : undefined,
    manager: state.managerProfile
      ? {
          name: state.managerProfile.name,
          matches: (state.managerProfile.careerStats?.matchesPlayed || 0) + (state.managerProfile.stats.matchesPlayed || 0),
          wins: (state.managerProfile.careerStats?.wins || 0) + (state.managerProfile.stats.wins || 0),
          draws: (state.managerProfile.careerStats?.draws || 0) + (state.managerProfile.stats.draws || 0),
          losses: (state.managerProfile.careerStats?.losses || 0) + (state.managerProfile.stats.losses || 0),
          boardConfidence: state.managerProfile.boardConfidence,
        }
      : undefined,
  };
}

function userStandings(state: GameState, before: SeasonSnapshot) {
  if (before.isYouthTeam && state.sub20Tournament?.standings?.length) {
    return state.sub20Tournament.standings;
  }
  const division = before.division;
  if (division && state.leagues?.[division]?.standings?.length) {
    return state.leagues[division].standings;
  }
  return [];
}

/**
 * Monta o resumo do ano.
 * - `before`: retrato de quando o jogador apertou o botão.
 * - `preEnd`: estado com a temporada completa, ANTES da virada de ano
 *   (tabela final, artilharia e fixtures do ano ainda estão nele).
 *   Se parou no meio, é o estado atual.
 * - `after`: estado já no ano novo (troféus, prêmios, divisão nova).
 *   Se parou no meio, igual ao `preEnd`.
 */
export function buildYearSummary(params: {
  before: SeasonSnapshot;
  preEnd: GameState;
  after: GameState;
  weeksSimulated: number;
  matchesSimulated: number;
  completedSeason: boolean;
}): YearSummary {
  const { before, preEnd, after, weeksSimulated, matchesSimulated, completedSeason } = params;

  const standings = userStandings(preEnd, before);
  const positionIdx = before.clubId
    ? standings.findIndex((s) => s.clubId === before.clubId)
    : -1;
  const row = positionIdx >= 0 ? standings[positionIdx] : undefined;
  const clubAfter = before.clubId ? after.clubs[before.clubId] : undefined;

  const seasonSummary = completedSeason ? after.lastSeasonSummary : undefined;
  const promotedNames = seasonSummary
    ? Object.values(seasonSummary.promoted || {}).flat()
    : [];
  const relegatedNames = seasonSummary
    ? Object.values(seasonSummary.relegated || {}).flat()
    : [];

  let outcome: string | undefined;
  if (completedSeason && positionIdx === 0) outcome = 'Campeão da sua liga 🏆';
  else if (completedSeason && promotedNames.includes(before.clubName)) outcome = 'Acesso garantido ⬆️';
  else if (completedSeason && relegatedNames.includes(before.clubName)) outcome = 'Rebaixado ⬇️';
  else if (completedSeason) outcome = 'Permaneceu na divisão';
  else outcome = 'Temporada em andamento (simulação interrompida)';

  // Nota média do ano: só as partidas simuladas neste pulo.
  let averageRating: number | undefined;
  if (before.mode === 'player' && after.playerProfile) {
    const ratings = (preEnd.allFixtures || [])
      .filter((f) => f.isPlayed && f.week >= before.week)
      .map((f) => f.ratings?.[after.playerProfile!.id])
      .filter((r): r is number => typeof r === 'number');
    if (ratings.length > 0) {
      averageRating = Number(
        (ratings.reduce((acc, r) => acc + r, 0) / ratings.length).toFixed(1),
      );
    }
  }

  const player: YearSummary['player'] =
    before.player && after.playerProfile
      ? {
          name: before.player.name,
          matches: Math.max(0, ((after.playerProfile.careerStats?.matchesPlayed || 0) + (after.playerProfile.stats.matchesPlayed || 0)) - before.player.matches),
          goals: Math.max(0, ((after.playerProfile.careerStats?.goals || 0) + (after.playerProfile.stats.goals || 0)) - before.player.goals),
          assists: Math.max(0, ((after.playerProfile.careerStats?.assists || 0) + (after.playerProfile.stats.assists || 0)) - before.player.assists),
          yellowCards: Math.max(0, ((after.playerProfile.careerStats?.yellowCards || 0) + (after.playerProfile.stats.yellowCards || 0)) - before.player.yellowCards),
          redCards: Math.max(0, ((after.playerProfile.careerStats?.redCards || 0) + (after.playerProfile.stats.redCards || 0)) - before.player.redCards),
          averageRating,
          overallBefore: before.player.overall,
          overallAfter: after.playerProfile.overall,
          ageBefore: before.player.age,
          ageAfter: after.playerProfile.age,
          bankDelta: (after.playerProfile.bankBalance || 0) - before.player.bankBalance,
          promotedToSenior: before.isYouthTeam && !after.playerProfile.isYouthTeam,
          squadStatus: after.playerProfile.squadStatus,
          attributeDeltas: Object.keys(ATTRIBUTE_LABELS)
            .map((key) => ({
              key,
              label: ATTRIBUTE_LABELS[key],
              delta:
                ((after.playerProfile!.attributes as unknown as Record<string, number>)[key] || 0) -
                ((before.player!.attributes as unknown as Record<string, number>)[key] || 0),
            }))
            .filter((d) => d.delta !== 0)
            .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
            .slice(0, 6),
        }
      : undefined;

  const manager: YearSummary['manager'] =
    before.manager && after.managerProfile
      ? {
          name: before.manager.name,
          matches: Math.max(0, ((after.managerProfile.careerStats?.matchesPlayed || 0) + (after.managerProfile.stats.matchesPlayed || 0)) - before.manager.matches),
          wins: Math.max(0, ((after.managerProfile.careerStats?.wins || 0) + (after.managerProfile.stats.wins || 0)) - before.manager.wins),
          draws: Math.max(0, ((after.managerProfile.careerStats?.draws || 0) + (after.managerProfile.stats.draws || 0)) - before.manager.draws),
          losses: Math.max(0, ((after.managerProfile.careerStats?.losses || 0) + (after.managerProfile.stats.losses || 0)) - before.manager.losses),
          boardConfidenceBefore: before.manager.boardConfidence,
          boardConfidenceAfter: after.managerProfile.boardConfidence,
        }
      : undefined;

  const trophiesWon = (after.trophies || [])
    .slice(before.trophiesCount)
    .map((t) => t.title);

  const awardsOfYear = completedSeason
    ? (after.seasonAwardsHistory || []).find((a) => a.year === before.year)
    : undefined;
  let userWonAward: string | undefined;
  if (awardsOfYear?.worldBest[0]?.isUser) userWonAward = 'Melhor do Mundo 🏆';
  else if (awardsOfYear?.bestManager[0]?.isUser) userWonAward = 'Melhor Técnico do Ano 🏆';
  else if (awardsOfYear?.bestYouth[0]?.isUser) userWonAward = 'Revelação da Base ⭐';

  const competition = before.isYouthTeam
    ? 'sub_20'
    : before.division
      ? DIVISION_COMPETITION[before.division]
      : 'serie_a';
  const topScorers = (preEnd.topScorers?.[competition] || [])
    .slice(0, 5)
    .map((s) => ({
      playerName: s.playerName,
      clubName: s.clubName,
      goals: s.goals,
      assists: s.assists,
    }));

  return {
    year: before.year,
    nextYear: completedSeason ? after.seasonYear : undefined,
    fromWeek: before.week,
    toWeek: completedSeason ? SEASON_LAST_WEEK : preEnd.currentWeek,
    weeksSimulated,
    matchesSimulated,
    completedSeason,
    mode: before.mode,
    club: {
      id: before.clubId,
      name: before.clubName,
      divisionBefore: before.division,
      divisionAfter: clubAfter?.division || before.division,
      position: positionIdx >= 0 ? positionIdx + 1 : undefined,
      points: row?.points,
      wins: row?.wins,
      draws: row?.draws,
      losses: row?.losses,
      goalsFor: row?.goalsFor,
      goalsAgainst: row?.goalsAgainst,
      outcome,
    },
    player,
    manager,
    trophiesWon,
    champions: seasonSummary?.champions,
    promoted: seasonSummary?.promoted,
    relegated: seasonSummary?.relegated,
    awards: awardsOfYear
      ? {
          worldBest: awardsOfYear.worldBest[0]?.name,
          bestManager: awardsOfYear.bestManager[0]?.name,
          bestYouth: awardsOfYear.bestYouth[0]?.name,
          userWonAward,
        }
      : undefined,
    topScorers,
    transferOffer: after.pendingTransferOffer
      ? `${after.pendingTransferOffer.fromClubName} fez uma proposta por você`
      : undefined,
  };
}
