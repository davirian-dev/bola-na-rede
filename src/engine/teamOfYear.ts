// ==============================================================================
// BOLA NA REDE: CARREIRA - TIME DO ANO + RANKINGS POR ESTATÍSTICA
// 11 melhores por posição pelo desempenho da temporada (gols/assistências/
// notas reais dos fixtures + estatísticas da posição), banco, técnico,
// histórico por ano e rankings de artilharia/assistências/desarmes/defesas/
// passes-chave/interceptações/clean sheets/duelos. Usuário pode entrar:
// a pontuação dele usa o pacote da posição (goleiro compete por defesas).
// ==============================================================================

import { CompetitionType, Division, GameState, Player, Position } from '@/types/game';
import { competitionAwardWeight } from '@/engine/awardsEngine';
import { DIVISION_COMPETITION } from '@/data/divisionTabs';
import {
  accumulatePositionStats,
  emptyPositionStats,
  packFor,
  positionAwardScore,
  PositionSeasonStats,
} from '@/engine/positionPacks';
import { normalizeRole } from '@/engine/positionEngine';

export interface SeasonPlayerLine {
  playerId: string;
  name: string;
  clubId: string;
  clubName: string;
  clubShortName: string;
  clubPrimaryColor: string;
  position: Position;
  overall: number;
  isUser: boolean;
  stats: PositionSeasonStats;
  averageRating: number;
  /** Nota média ponderada pelo peso da competição de cada jogo. */
  weightedRating: number;
  /** Jogos com nota registrada no período. */
  ratingMatches: number;
  /** Peso médio das competições jogadas (Série D 0,45 … Champions 1,10). */
  competitionWeight: number;
  division?: Division;
  /** Pontuação de desempenho na posição, já ponderada pelo peso da liga. */
  score: number;
}

export interface TeamOfYearSlot extends SeasonPlayerLine {
  slot: string;      // GOL, LD, ZAG...
  x: number;         // 0–100 no campo (largura)
  y: number;         // 0–100 no campo (altura; 0 = ataque)
}

export interface TeamOfYear {
  year: number;
  formation: string;
  /** Escopo: 'mundial' (ano), 'mes' ou divisão da liga. */
  scope?: string;
  scopeLabel?: string;
  /** Peso do escopo na hierarquia de prêmios (liga menor = peso menor). */
  weight?: number;
  xi: TeamOfYearSlot[];
  bench: SeasonPlayerLine[];
  coach: { name: string; clubName: string; isUser: boolean };
  userInXi: boolean;
  userInBench: boolean;
}

export type StatRankingKey =
  | 'goals' | 'assists' | 'tackles' | 'saves' | 'keyPasses'
  | 'interceptions' | 'cleanSheets' | 'aerialDuels' | 'dribbles' | 'chancesCreated';

export const STAT_RANKINGS: { key: StatRankingKey; label: string; icon: string }[] = [
  { key: 'goals', label: 'Artilharia', icon: '⚽' },
  { key: 'assists', label: 'Assistências', icon: '👟' },
  { key: 'saves', label: 'Defesas (goleiros)', icon: '🧤' },
  { key: 'tackles', label: 'Desarmes', icon: '🛡️' },
  { key: 'interceptions', label: 'Interceptações', icon: '🧲' },
  { key: 'cleanSheets', label: 'Clean sheets', icon: '🧱' },
  { key: 'keyPasses', label: 'Passes-chave', icon: '🔑' },
  { key: 'chancesCreated', label: 'Chances criadas', icon: '🪄' },
  { key: 'dribbles', label: 'Dribles certos', icon: '💨' },
  { key: 'aerialDuels', label: 'Duelos aéreos', icon: '🦅' },
];

/** Formação do Time do Ano: 4-3-3 com coordenadas de campo (y=0 ataque). */
export const TOTY_FORMATION: { slot: Position; x: number; y: number }[] = [
  { slot: 'GOL', x: 50, y: 92 },
  { slot: 'LD', x: 82, y: 74 },
  { slot: 'ZAG', x: 62, y: 78 },
  { slot: 'ZAG', x: 38, y: 78 },
  { slot: 'LE', x: 18, y: 74 },
  { slot: 'VOL', x: 50, y: 58 },
  { slot: 'MC', x: 68, y: 46 },
  { slot: 'MEI', x: 32, y: 46 },
  { slot: 'PD', x: 84, y: 22 },
  { slot: 'ATA', x: 50, y: 14 },
  { slot: 'PE', x: 16, y: 22 },
];

interface Agg {
  goals: number;
  assists: number;
  weightedGoals: number;
  weightedAssists: number;
  ratingSum: number;
  ratingCount: number;
  weightedRatingSum: number;
  weightSum: number;
  clubCleanSheets: number;
  clubMatches: number;
  clubGoalsAgainst: number;
}

export interface PlayerLinesOptions {
  weekFrom?: number;
  weekTo?: number;
  competitions?: CompetitionType[];
  divisions?: Division[];
}

/**
 * Linhas de temporada de todos os jogadores de clubes (sem seleções):
 * gols/assistências/notas vêm dos fixtures jogados; estatísticas da posição
 * (desarmes, defesas…) são derivadas deterministicamente por jogo do clube,
 * e as do usuário são as reais acumuladas no perfil.
 */
export function seasonPlayerLines(state: GameState): SeasonPlayerLine[] {
  return playerLinesFor(state);
}

/**
 * Linhas de um recorte (mês, liga, ano): a nota de CADA jogo entra ponderada
 * pelo peso da competição — nota 8 na Champions alimenta mais o mundial que
 * nota 8 na Série D, e a mesma nota alimenta mês, liga e ano ao mesmo tempo.
 */
export function playerLinesFor(state: GameState, options: PlayerLinesOptions = {}): SeasonPlayerLine[] {
  const agg = new Map<string, Agg>();
  const clubAgg = new Map<string, Agg>();
  const blank = (): Agg => ({ goals: 0, assists: 0, weightedGoals: 0, weightedAssists: 0, ratingSum: 0, ratingCount: 0, weightedRatingSum: 0, weightSum: 0, clubCleanSheets: 0, clubMatches: 0, clubGoalsAgainst: 0 });
  const get = (map: Map<string, Agg>, id: string) => {
    let a = map.get(id);
    if (!a) { a = blank(); map.set(id, a); }
    return a;
  };
  const compFilter = options.competitions ? new Set(options.competitions) : null;

  for (const fixture of state.allFixtures || []) {
    if (!fixture.isPlayed || fixture.isYouth) continue;
    if (options.weekFrom !== undefined && fixture.week < options.weekFrom) continue;
    if (options.weekTo !== undefined && fixture.week > options.weekTo) continue;
    if (compFilter && !compFilter.has(fixture.competition)) continue;
    const weight = competitionAwardWeight(fixture.competition);
    for (const goal of fixture.scorers || []) {
      const scorer = get(agg, goal.playerId);
      scorer.goals += 1;
      scorer.weightedGoals += weight;
      if (goal.assistPlayerId) {
        const assist = get(agg, goal.assistPlayerId);
        assist.assists += 1;
        assist.weightedAssists += weight;
      }
    }
    for (const [playerId, rating] of Object.entries(fixture.ratings || {})) {
      const a = get(agg, playerId);
      a.ratingSum += rating;
      a.ratingCount += 1;
      a.weightedRatingSum += rating * weight;
      a.weightSum += weight;
    }
    const home = get(clubAgg, fixture.homeClubId);
    const away = get(clubAgg, fixture.awayClubId);
    home.clubMatches += 1; away.clubMatches += 1;
    home.clubGoalsAgainst += fixture.awayGoals || 0;
    away.clubGoalsAgainst += fixture.homeGoals || 0;
    if ((fixture.awayGoals || 0) === 0) home.clubCleanSheets += 1;
    if ((fixture.homeGoals || 0) === 0) away.clubCleanSheets += 1;
  }

  const lines: SeasonPlayerLine[] = [];
  const userId = state.playerProfile?.id;
  const fullSeason = options.weekFrom === undefined && options.weekTo === undefined && !compFilter;
  const divisionFilter = options.divisions ? new Set(options.divisions) : null;

  for (const club of Object.values(state.clubs || {})) {
    if (club.isNationalTeam) continue;
    if (divisionFilter && !divisionFilter.has(club.division)) continue;
    const ca = clubAgg.get(club.id) || blank();
    for (const player of club.roster || []) {
      lines.push(lineFor(state, player, club, agg.get(player.id), ca, player.id === userId, fullSeason));
    }
  }

  // Usuário na base ou fora do elenco profissional também entra na disputa.
  if (state.playerProfile && !lines.some((l) => l.playerId === userId)) {
    const p = state.playerProfile;
    const club = state.clubs[p.clubId];
    const asPlayer: Player = {
      id: p.id, name: p.name, nickname: p.nickname, age: p.age, position: p.position,
      attributes: p.attributes, overall: p.overall, potential: p.potential,
      energy: p.energy, morale: p.morale, marketValue: 0, wage: p.weeklyWage,
      contractWeeks: 52, isYouth: p.isYouthTeam, jerseyNumber: p.jerseyNumber,
    };
    if (!divisionFilter || (club && divisionFilter.has(club.division))) {
      lines.push(lineFor(state, asPlayer, club || { id: p.clubId, name: 'Seu clube', shortName: '—', primaryColor: '#16a34a' } as never, agg.get(p.id), clubAgg.get(p.clubId) || blank(), true, fullSeason));
    }
  }

  return lines;
}

function lineFor(
  state: GameState,
  player: Player,
  club: { id: string; name: string; shortName: string; primaryColor: string; division?: Division },
  a: Agg | undefined,
  ca: Agg,
  isUser: boolean,
  fullSeason: boolean,
): SeasonPlayerLine {
  const clubId = club.id;
  const clubName = club.name;
  const clubShortName = club.shortName;
  const clubPrimaryColor = club.primaryColor;
  const goals = a?.goals || 0;
  const assists = a?.assists || 0;
  const averageRating = a && a.ratingCount > 0
    ? Number((a.ratingSum / a.ratingCount).toFixed(2))
    : 6.0;
  const matches = Math.max(a?.ratingCount || 0, goals > 0 || assists > 0 ? 1 : 0);

  const weightedRating = a && a.weightSum > 0
    ? Number((a.weightedRatingSum / a.weightSum).toFixed(2))
    : averageRating;
  const competitionWeight = a && a.ratingCount > 0
    ? Number((a.weightSum / a.ratingCount).toFixed(3))
    : competitionAwardWeight(DIVISION_COMPETITION[club.division as Division] || 'serie_d');

  let stats: PositionSeasonStats;
  if (isUser && fullSeason && state.playerProfile?.positionStats) {
    stats = { ...emptyPositionStats(), ...state.playerProfile.positionStats };
    stats.goals = Math.max(stats.goals, state.playerProfile.stats.goals);
    stats.assists = Math.max(stats.assists, state.playerProfile.stats.assists);
    stats.cleanSheets = Math.max(stats.cleanSheets, state.playerProfile.stats.cleanSheets || 0);
    stats.matches = Math.max(stats.matches, state.playerProfile.stats.matchesPlayed);
  } else {
    // NPC: estatísticas da posição derivadas dos jogos do clube (determinístico).
    stats = emptyPositionStats();
    const clubMatches = ca.clubMatches;
    if (clubMatches > 0) {
      const perMatch = accumulatePositionStats(undefined, {
        position: player.position,
        rating: averageRating,
        goals: 0,
        assists: 0,
        oppGoals: Math.round(ca.clubGoalsAgainst / clubMatches),
        attributes: player.attributes,
      });
      const scale = (v: number) => Math.round(v * clubMatches);
      stats = {
        saves: scale(perMatch.saves),
        cleanSheets: ca.clubCleanSheets,
        tackles: scale(perMatch.tackles),
        interceptions: scale(perMatch.interceptions),
        aerialDuels: scale(perMatch.aerialDuels),
        keyPasses: scale(perMatch.keyPasses) + assists,
        crosses: scale(perMatch.crosses) + assists,
        dribbles: scale(perMatch.dribbles),
        chancesCreated: scale(perMatch.chancesCreated) + assists,
        shotsOnTarget: scale(perMatch.shotsOnTarget) + goals,
        goals,
        assists,
        matches: clubMatches,
      };
    } else {
      stats.goals = goals;
      stats.assists = assists;
      stats.matches = matches;
    }
  }

  const profileLike = {
    stats: {
      matchesPlayed: stats.matches,
      goals: stats.goals,
      assists: stats.assists,
      cleanSheets: stats.cleanSheets,
      yellowCards: 0,
      redCards: 0,
      averageRating: weightedRating,
    },
    overall: player.overall,
    reputation: isUser ? state.playerProfile?.reputation || 50 : 50,
  };
  // Score com gols/assistências ponderados pela competição onde saíram.
  const weightedStats = {
    ...stats,
    goals: Math.max(a ? a.weightedGoals : 0, isUser && fullSeason ? stats.goals * competitionWeight : 0),
    assists: Math.max(a ? a.weightedAssists : 0, isUser && fullSeason ? stats.assists * competitionWeight : 0),
  };
  const { score } = positionAwardScore(player.position, weightedStats, profileLike);
  // Sem jogos no recorte, overall × peso da liga segura a vaga sem inflar
  // liga menor acima da elite.
  const finalScore = stats.matches > 0
    ? Math.round(score * (0.55 + 0.45 * competitionWeight))
    : Math.round(player.overall * 1.2 * competitionWeight);

  return {
    playerId: player.id,
    name: player.nickname || player.name,
    clubId,
    clubName,
    clubShortName,
    clubPrimaryColor,
    position: player.position,
    overall: player.overall,
    isUser,
    stats,
    averageRating,
    weightedRating,
    ratingMatches: a?.ratingCount || 0,
    competitionWeight,
    division: club.division,
    score: finalScore,
  };
}

/** Ranking de uma estatística (top N), usuário marcado. */
export function statRanking(lines: SeasonPlayerLine[], key: StatRankingKey, limit = 10): SeasonPlayerLine[] {
  return [...lines]
    .filter((l) => l.stats[key] > 0)
    .sort((a, b) => b.stats[key] - a.stats[key] || b.score - a.score)
    .slice(0, limit);
}

/**
 * Time do Ano: melhor por vaga da formação pelo desempenho da temporada,
 * banco com o próximo melhor de cada setor e técnico do clube campeão/
 * melhor campanha (ou o usuário, no modo treinador campeão).
 */
export function buildTeamOfYear(
  state: GameState,
  options?: { year?: number; coachName?: string; coachClubName?: string; lines?: SeasonPlayerLine[]; scope?: string; scopeLabel?: string; weight?: number },
): TeamOfYear {
  const lines = options?.lines || seasonPlayerLines(state);
  const byPosition = new Map<Position, SeasonPlayerLine[]>();
  for (const line of lines) {
    const list = byPosition.get(line.position) || [];
    list.push(line);
    byPosition.set(line.position, list);
  }
  for (const list of byPosition.values()) list.sort((a, b) => b.score - a.score);

  const used = new Set<string>();
  const xi: TeamOfYearSlot[] = [];
  for (const slotDef of TOTY_FORMATION) {
    const candidates = byPosition.get(slotDef.slot) || [];
    let pick = candidates.find((c) => !used.has(c.playerId));
    if (!pick) {
      // Sem jogador da posição: melhor do mesmo grupo ainda livre.
      const group = packFor(slotDef.slot).group;
      pick = [...lines]
        .filter((l) => !used.has(l.playerId) && packFor(l.position).group === group)
        .sort((a, b) => b.score - a.score)[0]
        || [...lines].filter((l) => !used.has(l.playerId)).sort((a, b) => b.score - a.score)[0];
    }
    if (!pick) continue;
    used.add(pick.playerId);
    xi.push({ ...pick, slot: slotDef.slot, x: slotDef.x, y: slotDef.y });
  }

  // Banco: próximo melhor de cada setor (goleiro, defesa, lateral, volante,
  // meia, ponta, atacante) que não entrou no XI.
  const benchGroups: Position[] = ['GOL', 'ZAG', 'LD', 'VOL', 'MEI', 'PD', 'ATA'];
  const bench: SeasonPlayerLine[] = [];
  for (const pos of benchGroups) {
    const pick = (byPosition.get(pos) || []).find((c) => !used.has(c.playerId));
    if (pick) {
      used.add(pick.playerId);
      bench.push(pick);
    }
  }

  // Técnico: nome passado (campeão/melhor técnico) ou clube com mais
  // jogadores no XI; no modo treinador, o usuário comanda se for o campeão.
  let coach = {
    name: options?.coachName || '',
    clubName: options?.coachClubName || '',
    isUser: false,
  };
  if (!coach.name) {
    const counts = new Map<string, number>();
    for (const slot of xi) counts.set(slot.clubId, (counts.get(slot.clubId) || 0) + 1);
    const topClubId = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];
    const topClub = topClubId ? state.clubs[topClubId] : undefined;
    const userIsManager = state.mode === 'manager' && state.managerProfile?.clubId === topClubId;
    coach = {
      name: userIsManager
        ? state.managerProfile?.name || 'Você'
        : topClub?.coachName || `Técnico do ${topClub?.name || 'campeão'}`,
      clubName: topClub?.name || '',
      isUser: !!userIsManager,
    };
  } else if (state.mode === 'manager' && state.managerProfile && coach.name === state.managerProfile.name) {
    coach.isUser = true;
  }

  return {
    year: options?.year || state.seasonYear,
    formation: '4-3-3',
    scope: options?.scope || 'mundial',
    scopeLabel: options?.scopeLabel || 'Time do Ano (mundial)',
    weight: options?.weight ?? 1.1,
    xi,
    bench,
    coach,
    userInXi: xi.some((s) => s.isUser),
    userInBench: bench.some((s) => s.isUser),
  };
}

/** Texto pronto pra compartilhar o Time do Ano (WhatsApp/Web Share). */
export function teamOfYearShareText(toty: TeamOfYear, gameUrl: string): string {
  const lines = [`🏆 Time do Ano ${toty.year} no Bola na Rede (${toty.formation})`];
  const order: Position[] = ['GOL', 'LD', 'ZAG', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'ATA', 'PE'];
  for (const pos of order) {
    const players = toty.xi.filter((s) => normalizeRole(s.slot) === pos);
    for (const p of players) {
      lines.push(`${pos}: ${p.name} (${p.clubShortName})${p.isUser ? ' ⭐ EU' : ''}`);
    }
  }
  lines.push(`Banco: ${toty.bench.map((b) => `${b.name} (${b.position})`).join(', ')}`);
  lines.push(`Técnico: ${toty.coach.name}${toty.coach.clubName ? ` (${toty.coach.clubName})` : ''}`);
  if (toty.userInXi) lines.push('⭐ Entrei no Time do Ano!');
  lines.push(`Joga também, sem cadastro: ${gameUrl}`);
  return lines.join('\n');
}

/** Hierarquia de prêmios: do mundial ao estadual/mês, com o peso de cada um. */
export const AWARD_HIERARCHY: { tier: number; label: string; weight: number; examples: string }[] = [
  { tier: 1, label: 'Mundial', weight: 1.1, examples: 'Melhor do Mundo · Time do Ano mundial · Copa do Mundo' },
  { tier: 2, label: 'Continental', weight: 1.1, examples: 'Champions · Libertadores' },
  { tier: 3, label: 'Liga elite / Série A', weight: 0.92, examples: 'Premier, La Liga, Brasileirão A' },
  { tier: 4, label: 'Copa nacional', weight: 0.9, examples: 'Copa do Brasil' },
  { tier: 5, label: 'Série B / ligas 2', weight: 0.78, examples: 'Brasileirão B, Championship' },
  { tier: 6, label: 'Série C', weight: 0.62, examples: 'Brasileirão C' },
  { tier: 7, label: 'Série D', weight: 0.45, examples: 'Brasileirão D' },
  { tier: 8, label: 'Estadual / mês', weight: 0.35, examples: 'Baiano, Paulistão · Time do Mês' },
];

const MONTH_NAMES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

/** Mês da temporada (bloco de 4 semanas) de uma semana. */
export function monthOfWeek(week: number): { index: number; label: string; weekFrom: number; weekTo: number } {
  const index = Math.min(11, Math.max(0, Math.floor(((week || 1) - 1) / 4)));
  return { index, label: MONTH_NAMES[index], weekFrom: index * 4 + 1, weekTo: index * 4 + 4 };
}

/** Time do Mês: notas/gols só do bloco de 4 semanas do mês. */
export function buildTeamOfMonth(state: GameState, week?: number): TeamOfYear {
  const month = monthOfWeek(week ?? state.currentWeek ?? 1);
  const lines = playerLinesFor(state, { weekFrom: month.weekFrom, weekTo: month.weekTo });
  return buildTeamOfYear(state, {
    lines,
    scope: 'mes',
    scopeLabel: `Time do Mês · ${month.label}`,
    weight: 0.35,
  });
}

/**
 * Time do Ano de uma liga: só jogos daquela competição, só clubes dela.
 * Peso menor que o mundial e menor quanto menor a liga (D < C < B < A).
 */
export function buildLeagueTeamOfYear(state: GameState, division: Division): TeamOfYear {
  const competition = DIVISION_COMPETITION[division];
  const lines = playerLinesFor(state, { competitions: [competition], divisions: [division] });
  return buildTeamOfYear(state, {
    lines,
    scope: division,
    scopeLabel: `Time do Ano da liga`,
    weight: competitionAwardWeight(competition),
  });
}

/** Melhores do ano geral: score ponderado (nota de cada jogo × peso da competição). */
export function bestOfYearOverall(lines: SeasonPlayerLine[], limit = 10): SeasonPlayerLine[] {
  return [...lines]
    .filter((l) => l.ratingMatches > 0 || l.stats.goals > 0)
    .sort((a, b) => b.score - a.score || b.weightedRating - a.weightedRating)
    .slice(0, limit);
}
