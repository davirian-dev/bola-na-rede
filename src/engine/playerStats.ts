// ==============================================================================
// BOLA NA REDE: CARREIRA - ESTATÍSTICAS DO NOSSO JOGADOR
// Temporada/carreira/clube/seleção/competição: jogos, minutos estimados,
// gols, assistências, desarmes, defesas, passes-chave, nota, MVP, cartões e
// lesão — com gráfico de evolução do overall e comparação com a posição na liga.
// ==============================================================================

import { GameState } from '@/types/game';
import { emptyPositionStats, packFor, PositionSeasonStats } from '@/engine/positionPacks';
import { seasonPlayerLines } from '@/engine/teamOfYear';

export interface CompetitionLine {
  competition: string;
  label: string;
  matches: number;
  goals: number;
  assists: number;
  averageRating: number;
  mvps: number;
}

export interface PlayerStatsSummary {
  season: {
    matches: number;
    minutesEstimate: number;
    goals: number;
    assists: number;
    averageRating: number;
    mvps: number;
    yellowCards: number;
    redCards: number;
    positionStats: PositionSeasonStats;
  };
  career: {
    matches: number;
    goals: number;
    assists: number;
    cleanSheets: number;
    averageRating: number;
    titles: number;
  };
  club: { name: string; matches: number; goals: number; assists: number };
  nationalTeam: { caps: number; goals: number; assists: number; trophies: string[]; calledUp: boolean };
  byCompetition: CompetitionLine[];
  injury: { injured: boolean; weeks: number };
  evolution: { label: string; overall: number }[];
  positionComparison: {
    positionLabel: string;
    rank: number;
    total: number;
    percentile: number;
    leaderName: string;
    leaderScore: number;
    userScore: number;
  } | null;
}

const COMPETITION_LABEL: Record<string, string> = {
  serie_a: 'Brasileirão Série A', serie_b: 'Brasileirão Série B',
  serie_c: 'Brasileirão Série C', serie_d: 'Brasileirão Série D',
  sub_20: 'Sub-20 / Copinha', copa_brasil: 'Copa do Brasil', estadual: 'Estadual',
  champions_league: 'Liga dos Campeões (Europa)', libertadores: 'Copa Continental da América',
  selecoes: 'Mundial de Seleções',
};

export function buildPlayerStats(state: GameState): PlayerStatsSummary | null {
  const profile = state.playerProfile;
  if (!profile) return null;

  const byCompetitionMap = new Map<string, CompetitionLine & { ratingSum: number; ratingCount: number }>();
  let mvps = 0;
  let seasonMatches = 0;

  for (const fixture of state.allFixtures || []) {
    if (!fixture.isPlayed) continue;
    const played = fixture.ratings?.[profile.id] !== undefined
      || (fixture.scorers || []).some((g) => g.playerId === profile.id || g.assistPlayerId === profile.id)
      || fixture.mvpPlayerId === profile.id;
    const userClubPlayed = fixture.homeClubId === profile.clubId || fixture.awayClubId === profile.clubId;
    if (!played && !userClubPlayed) continue;
    // Conta jogo do usuário quando há registro dele ou do clube dele na base/profissional.
    const isUserMatch = played || (userClubPlayed && (profile.isYouthTeam ? fixture.isYouth || fixture.competition === 'sub_20' : !fixture.isYouth));
    if (!isUserMatch) continue;
    seasonMatches += 1;
    if (fixture.mvpPlayerId === profile.id) mvps += 1;

    const key = fixture.competition;
    let line = byCompetitionMap.get(key);
    if (!line) {
      line = {
        competition: key, label: COMPETITION_LABEL[key] || key,
        matches: 0, goals: 0, assists: 0, averageRating: 0, mvps: 0,
        ratingSum: 0, ratingCount: 0,
      };
      byCompetitionMap.set(key, line);
    }
    line.matches += 1;
    line.goals += (fixture.scorers || []).filter((g) => g.playerId === profile.id).length;
    line.assists += (fixture.scorers || []).filter((g) => g.assistPlayerId === profile.id).length;
    if (fixture.mvpPlayerId === profile.id) line.mvps += 1;
    const rating = fixture.ratings?.[profile.id];
    if (rating !== undefined) {
      line.ratingSum += rating;
      line.ratingCount += 1;
    }
  }

  const byCompetition = [...byCompetitionMap.values()]
    .map(({ ratingSum, ratingCount, ...line }) => ({
      ...line,
      averageRating: ratingCount > 0 ? Number((ratingSum / ratingCount).toFixed(2)) : 0,
    }))
    .sort((a, b) => b.matches - a.matches);

  const positionStats = { ...emptyPositionStats(), ...(profile.positionStats || {}) };
  const matches = Math.max(profile.stats.matchesPlayed, seasonMatches, positionStats.matches);
  // Minutos: estimativa honesta (titular ~85min, reserva ~35min) — rotulada na tela.
  const minutesPerMatch = profile.squadStatus === 'reserve' ? 35 : 85;

  const titles = Object.values(profile.titles || {}).reduce((sum, n) => sum + (n || 0), 0)
    + (state.trophies || []).length;

  // Evolução: histórico gravado semana a semana; save antigo mostra só o atual.
  const history = profile.overallHistory || [];
  const evolution = history.length > 0
    ? history.map((h) => ({ label: `${h.seasonYear} S${h.week}`, overall: h.overall }))
    : [{ label: `${state.seasonYear} S${state.currentWeek}`, overall: profile.overall }];

  // Comparação com a posição na liga (mesma pontuação do Time do Ano).
  let positionComparison: PlayerStatsSummary['positionComparison'] = null;
  try {
    const lines = seasonPlayerLines(state).filter((l) => l.position === profile.position);
    lines.sort((a, b) => b.score - a.score);
    const idx = lines.findIndex((l) => l.isUser);
    if (idx >= 0 && lines.length > 1) {
      positionComparison = {
        positionLabel: packFor(profile.position).label,
        rank: idx + 1,
        total: lines.length,
        percentile: Math.round(((lines.length - idx) / lines.length) * 100),
        leaderName: lines[0].name,
        leaderScore: lines[0].score,
        userScore: lines[idx].score,
      };
    }
  } catch {
    positionComparison = null;
  }

  return {
    season: {
      matches,
      minutesEstimate: matches * minutesPerMatch,
      goals: profile.stats.goals,
      assists: profile.stats.assists,
      averageRating: profile.stats.averageRating,
      mvps,
      yellowCards: profile.stats.yellowCards || 0,
      redCards: profile.stats.redCards || 0,
      positionStats,
    },
    career: {
      matches: profile.stats.matchesPlayed,
      goals: profile.stats.goals,
      assists: profile.stats.assists,
      cleanSheets: profile.stats.cleanSheets || 0,
      averageRating: profile.stats.averageRating,
      titles,
    },
    club: {
      name: state.clubs[profile.clubId]?.name || 'Seu clube',
      matches,
      goals: profile.stats.goals,
      assists: profile.stats.assists,
    },
    nationalTeam: {
      caps: profile.nationalTeam?.caps || 0,
      goals: profile.nationalTeam?.goals || 0,
      assists: profile.nationalTeam?.assists || 0,
      trophies: profile.nationalTeam?.trophies || [],
      calledUp: !!profile.nationalTeam?.isCurrentlyCalledUp,
    },
    byCompetition,
    injury: { injured: !!profile.isInjured, weeks: profile.injuryWeeks || 0 },
    evolution,
    positionComparison,
  };
}
