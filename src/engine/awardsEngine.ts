// ==============================================================================
// BOLA NA REDE: CARREIRA - AWARDS & CLUB RANKINGS ENGINE (src/engine/awardsEngine.ts)
// Melhor do Mundo, Melhor Técnico, Ranking Nacional de Clubes & Habilidades Épicas
// ==============================================================================

import { 
  GameState, 
  SeasonAwards, 
  AwardCandidate, 
  ClubRankingItem, 
  Club
} from '@/types/game';
import { packFor, positionAwardScore } from '@/engine/positionPacks';

/**
 * Pontos atribuídos no Ranking Nacional de Clubes estilo Brasfoot / CBF
 */
export const CLUB_RANKING_POINTS = {
  serieA: { champion: 100, runnerUp: 60, top4: 40 },
  copaDoBrasil: { champion: 80, runnerUp: 45, semi: 25 },
  serieB: { champion: 50, runnerUp: 30, top4: 20 },
  serieC: { champion: 30, runnerUp: 18, top4: 12 },
  serieD: { champion: 20, runnerUp: 12, top4: 8 },
  sub20: { champion: 25, runnerUp: 15 },
};

export interface SeasonScorerAggregate {
  playerId: string; name: string; clubId: string; clubName: string;
  goals: number; assists: number; matches: number; isUser: boolean;
  /** Gols ponderados pelo peso da competição (Série D/estadual < elite). */
  weightedGoals: number; weightedAssists: number;
}

/** Peso da competição nos prêmios: gol na elite vale mais que na Série D. */
export function competitionAwardWeight(competition: string): number {
  switch (competition) {
    case 'champions_league': case 'libertadores': return 1.1;
    case 'premier_league': case 'la_liga': case 'serie_a_ita': case 'bundesliga':
    case 'ligue_1': case 'primeira_liga_pt': case 'eredivisie_nl': return 1.0;
    case 'serie_a': case 'argentina_primera': case 'liga_mx': case 'mls': case 'saudi_pro': return 0.92;
    case 'copa_brasil': return 0.9;
    case 'serie_b': case 'championship': case 'segunda_division': case 'serie_b_ita':
    case 'bundesliga_2': case 'ligue_2': return 0.78;
    case 'serie_c': return 0.62;
    case 'serie_d': return 0.45;
    case 'estadual': return 0.35;
    default: return 0.7;
  }
}

/**
 * Artilharia da temporada de clube (Chuteira de Ouro): soma todas as
 * competições de clube sênior. Seleção e Sub-20 ficam fora — Copa pesa na
 * Bola de Ouro e nas consequências, não infla a Chuteira.
 */
export function aggregateSeasonScorers(state: GameState): SeasonScorerAggregate[] {
  const byId = new Map<string, SeasonScorerAggregate>();
  const clubName = (id: string) => state.clubs?.[id]?.name || id;
  const ensure = (playerId: string, name: string, clubId: string) => {
    let cur = byId.get(playerId);
    if (!cur) {
      cur = { playerId, name, clubId, clubName: clubName(clubId), goals: 0, assists: 0, matches: 0, weightedGoals: 0, weightedAssists: 0,
        isUser: playerId === state.playerProfile?.id };
      byId.set(playerId, cur);
    }
    return cur;
  };
  // Fonte da verdade: fixtures jogadas. topScorers guarda só top 20 por
  // competição e matches nunca incrementava — Chuteira saía com "38 gols
  // em 2 jogos" e quem caía do top 20 perdia gols da soma.
  for (const fixture of state.allFixtures || []) {
    if (!fixture.isPlayed || fixture.competition === 'selecoes' || fixture.competition === 'sub_20') continue;
    const appeared = new Set<string>(Object.keys(fixture.ratings || {}));
    for (const scorer of fixture.scorers || []) {
      const cur = ensure(scorer.playerId, scorer.playerName, scorer.clubId);
      cur.goals += 1; cur.weightedGoals += competitionAwardWeight(fixture.competition);
      cur.clubId = scorer.clubId; cur.clubName = clubName(scorer.clubId);
      appeared.add(scorer.playerId);
      if (scorer.assistPlayerId) {
        const assist = ensure(scorer.assistPlayerId, scorer.assistPlayerName || 'Jogador', scorer.clubId);
        assist.assists += 1; assist.weightedAssists += competitionAwardWeight(fixture.competition);
        appeared.add(scorer.assistPlayerId);
      }
    }
    for (const playerId of appeared) {
      const cur = byId.get(playerId);
      if (cur) cur.matches += 1;
    }
  }
  // Save antigo sem fixtures detalhadas: cai pro topScorers como antes.
  if (!byId.size) {
    for (const [competition, scorers] of Object.entries(state.topScorers || {})) {
      if (competition === 'selecoes' || competition === 'sub_20') continue;
      for (const scorer of scorers || []) {
        const cur = ensure(scorer.playerId, scorer.playerName, scorer.clubId);
        cur.goals += scorer.goals || 0; cur.assists += scorer.assists || 0;
        cur.weightedGoals += (scorer.goals || 0) * competitionAwardWeight(competition);
        cur.weightedAssists += (scorer.assists || 0) * competitionAwardWeight(competition);
        cur.matches += scorer.matches || 0; cur.clubName = scorer.clubName;
      }
    }
  }
  const profile = state.mode === 'player' ? state.playerProfile : undefined;
  if (profile && !profile.isYouthTeam) {
    const cur = byId.get(profile.id);
    byId.set(profile.id, {
      playerId: profile.id, name: profile.name, clubId: profile.clubId,
      clubName: state.clubs[profile.clubId]?.name || cur?.clubName || 'Clube',
      goals: Math.max(cur?.goals || 0, profile.stats.goals || 0),
      assists: Math.max(cur?.assists || 0, profile.stats.assists || 0),
      weightedGoals: Math.max(cur?.weightedGoals || 0, (profile.stats.goals || 0) * 0.7),
      weightedAssists: Math.max(cur?.weightedAssists || 0, (profile.stats.assists || 0) * 0.7),
      matches: Math.max(cur?.matches || 0, profile.stats.matchesPlayed || 0),
      isUser: true,
    });
  }
  const senior = state.playerProfile?.isYouthTeam
    ? [...byId.values()].filter((s) => !s.isUser)
    : [...byId.values()];
  return senior.sort((a, b) =>
    b.weightedGoals - a.weightedGoals || b.weightedAssists - a.weightedAssists
    || b.goals - a.goals || a.matches - b.matches || a.name.localeCompare(b.name));
}

export interface AwardConsequences {
  reputation: number; morale: number; bankBonus: number;
  wageMultiplier: number; signaturePoints: number; labels: string[];
}

/**
 * O que prêmio/Copa/convocação mudam de verdade na virada: fama (reputação,
 * que alimenta salário justo, sondagem e assinatura), moral, bônus no banco,
 * multiplicador salarial (com teto) e pontos permanentes de assinatura.
 */
export function awardConsequences(input: {
  worldBestRank?: number; goldenBootRank?: number;
  calledUpSenior?: boolean; wonWorldCup?: boolean; weeklyWage?: number;
}): AwardConsequences {
  const wage = Math.max(0, input.weeklyWage || 0);
  const out: AwardConsequences = {
    reputation: 0, morale: 0, bankBonus: 0, wageMultiplier: 1, signaturePoints: 0, labels: [],
  };
  const add = (label: string, rep: number, morale: number, bonus: number, mult: number, sig: number) => {
    out.labels.push(label); out.reputation += rep; out.morale += morale;
    out.bankBonus += bonus; out.wageMultiplier *= mult; out.signaturePoints += sig;
  };
  if (input.worldBestRank === 1) add('Melhor do Mundo (Bola de Ouro)', 12, 12, Math.max(250000, wage * 8), 1.25, 35);
  else if (input.worldBestRank === 2) add('2º Melhor do Mundo', 6, 6, Math.max(100000, wage * 4), 1.10, 15);
  else if (input.worldBestRank === 3) add('3º Melhor do Mundo', 4, 4, Math.max(60000, wage * 2), 1.05, 8);
  if (input.goldenBootRank === 1) add('Chuteira de Ouro', 8, 8, Math.max(150000, wage * 6), 1.15, 20);
  else if (input.goldenBootRank === 2) add('Vice-artilheiro da temporada', 3, 3, Math.max(50000, wage * 2), 1.05, 6);
  else if (input.goldenBootRank === 3) add('3º artilheiro da temporada', 2, 2, Math.max(30000, wage), 1.03, 3);
  if (input.wonWorldCup) add('Campeão do Mundial de Seleções', 15, 15, Math.max(500000, wage * 12), 1.30, 40);
  else if (input.calledUpSenior) add('Convocado pra seleção principal', 3, 3, Math.max(30000, wage * 2), 1.05, 5);
  out.bankBonus = Math.min(2000000, Math.round(out.bankBonus));
  out.wageMultiplier = Math.min(1.6, Math.round(out.wageMultiplier * 100) / 100);
  return out;
}

/**
 * Calcula a premiação de Melhor do Mundo e Melhor Técnico do Ano
 */
export function calculateSeasonAwards(
  state: GameState,
  champions: {
    champA: Club;
    champCopa: Club;
    champSub20: Club;
    champEuropa?: Club;
    champLibertadores?: Club;
    champSelecoes?: Club;
  }
): SeasonAwards {
  const year = state.seasonYear;
  const scorers = aggregateSeasonScorers(state);
  const goldenBoot: AwardCandidate[] = scorers.filter((s) => s.goals > 0).slice(0, 3).map((s, idx) => {
    const club = state.clubs[s.clubId];
    return {
      rank: (idx + 1) as 1 | 2 | 3, name: s.name, clubName: s.clubName,
      clubPrimaryColor: club?.primaryColor || '#14532d', clubSecondaryColor: club?.secondaryColor || '#ffffff',
      clubShortName: club?.shortName || s.clubName.slice(0, 3).toUpperCase(),
      statsLabel: `${s.goals} gols · ${s.assists} assistências em ${s.matches} jogos de clube`,
      votesPoints: s.goals, isUser: s.isUser, avatarIcon: '👟',
    };
  });

  // 1. ELEIÇÃO DO MELHOR DO MUNDO (BOLA DE OURO / THE BEST)
  // Critério: métrica da posição (goleiro não compete só por gol) + nota +
  // OVR + reputação, com bônus por título grande. Elegível: sênior, 10+
  // jogos e média 6,8+. Rival sai da temporada real (artilharia agregada),
  // não de número fixo sorteado.
  const candidatePool: {
    name: string; club: Club; statsLabel: string; votesPoints: number; isUser: boolean; avatarIcon?: string;
  }[] = [];

  if (state.mode === 'player' && state.playerProfile) {
    const p = state.playerProfile;
    const eligible = !p.isYouthTeam && p.stats.matchesPlayed >= 10 && p.stats.averageRating >= 6.8;
    if (eligible) {
      const userClub = state.clubs[p.clubId] || champions.champA;
      let titleBonus = 0;
      if ([champions.champA.id, champions.champCopa.id].includes(p.clubId)) titleBonus += 35;
      if (champions.champEuropa?.id === p.clubId || champions.champLibertadores?.id === p.clubId) titleBonus += 45;
      if (champions.champSelecoes?.id === 'brasil' && p.nationalTeam?.isCurrentlyCalledUp) titleBonus += 50;
      const packAward = positionAwardScore(p.position, p.positionStats, p);
      candidatePool.push({
        name: p.name, club: userClub,
        statsLabel: `${packFor(p.position).award.name}: ${packAward.statsLabel}`,
        votesPoints: packAward.score + titleBonus, isUser: true, avatarIcon: '⭐',
      });
    }
  }

  const rosterById = new Map<string, { overall: number; rating: number }>();
  for (const club of Object.values(state.clubs || {})) {
    for (const player of [...(club.roster || []), ...(club.youthRoster || [])]) {
      rosterById.set(player.id, { overall: player.overall, rating: player.stats?.averageRating || 0 });
    }
  }
  for (const scorer of scorers.filter((s) => !s.isUser).slice(0, 8)) {
    const club = state.clubs[scorer.clubId] || champions.champA;
    const info = rosterById.get(scorer.playerId);
    const rating = info?.rating || 7.2;
    const overall = info?.overall || 84;
    const titleBonus = [champions.champA.id, champions.champCopa.id].includes(scorer.clubId) ? 35 : 0;
    candidatePool.push({
      name: scorer.name, club,
      statsLabel: `${scorer.goals} gols · ${scorer.assists} assistências · Nota ${rating.toFixed(1)}`,
      votesPoints: Math.round(scorer.weightedGoals * 3.5 + scorer.weightedAssists * 2.8 + rating * 9 + overall * 0.45 + titleBonus),
      isUser: false, avatarIcon: '⚽',
    });
  }
  // Temporada vazia (save novo/simulação curta): rivais de referência pra
  // votação nunca ficar só com o usuário.
  if (candidatePool.length < 3) {
    const stars = [
      { name: 'Vinícius Júnior', goals: 28, assists: 14, rating: 8.4, over: 90, avatar: '⚡' },
      { name: 'Erling Haaland', goals: 36, assists: 6, rating: 8.3, over: 91, avatar: '🎯' },
      { name: 'Kylian Mbappé', goals: 31, assists: 11, rating: 8.2, over: 91, avatar: '🔥' },
    ];
    for (const ai of stars) {
      if (candidatePool.some((c) => c.name === ai.name)) continue;
      const realClub = Object.values(state.clubs || {}).find((club) =>
        [...(club.roster || []), ...(club.youthRoster || [])].some((player) => player.name === ai.name));
      candidatePool.push({
        name: ai.name, club: realClub || champions.champA,
        statsLabel: `${ai.goals} gols · ${ai.assists} assistências · Nota ${ai.rating}`,
        votesPoints: Math.round(ai.goals * 3.5 + ai.assists * 2.8 + ai.rating * 9 + ai.over * 0.45),
        isUser: false, avatarIcon: ai.avatar,
      });
    }
  }

  candidatePool.sort((a, b) => b.votesPoints - a.votesPoints);

  const worldBest: AwardCandidate[] = candidatePool.slice(0, 3).map((c, idx) => ({
    rank: (idx + 1) as 1 | 2 | 3,
    name: c.name,
    clubName: c.club.name,
    clubPrimaryColor: c.club.primaryColor,
    clubSecondaryColor: c.club.secondaryColor,
    clubShortName: c.club.shortName,
    statsLabel: c.statsLabel,
    votesPoints: c.votesPoints,
    isUser: c.isUser,
    avatarIcon: c.avatarIcon,
  }));

  // 2. ELEIÇÃO DO MELHOR TÉCNICO DO ANO
  const managerCandidates: {
    name: string;
    club: Club;
    statsLabel: string;
    votesPoints: number;
    isUser: boolean;
  }[] = [];

  if (state.mode === 'manager' && state.managerProfile) {
    const m = state.managerProfile;
    const userClub = state.clubs[m.clubId] || champions.champA;
    const userWonTitle = [champions.champA.id, champions.champCopa.id].includes(m.clubId);
    const winRate = m.stats.matchesPlayed > 0 
      ? Math.round((m.stats.wins / m.stats.matchesPlayed) * 100) 
      : 50;

    const mgrVotes = Math.round(
      (m.stats.wins * 4) +
      (m.stats.draws * 1.5) +
      (winRate * 0.8) +
      (m.boardConfidence * 0.4) +
      (userWonTitle ? 45 : 0) +
      (m.reputation * 0.3)
    );

    managerCandidates.push({
      name: m.name,
      club: userClub,
      statsLabel: `${m.stats.wins} vitórias em ${m.stats.matchesPlayed} jogos (${winRate}% de aproveitamento)`,
      votesPoints: mgrVotes,
      isUser: true,
    });
  }

  // Treinadores IA saem da temporada real: técnico do clube campeão e dos
  // líderes das tabelas, com vitórias da classificação. Antes eram 4 nomes
  // fixos com números inventados — Abel ganhava todo ano, em qualquer clube.
  const standingByClub = new Map<string, { wins: number; draws: number; losses: number; points: number }>();
  for (const league of Object.values(state.leagues || {})) {
    for (const row of league?.standings || []) {
      standingByClub.set(row.clubId, {
        wins: row.wins || 0, draws: row.draws || 0, losses: row.losses || 0, points: row.points || 0,
      });
    }
  }
  const titleClubIds = new Set([champions.champA.id, champions.champCopa.id,
    champions.champEuropa?.id, champions.champLibertadores?.id].filter(Boolean));
  const aiClubPool = [...titleClubIds]
    .map((id) => state.clubs[id as string]).filter(Boolean)
    .concat(Object.values(state.clubs || {})
      .filter((club) => standingByClub.has(club.id))
      .sort((a, b) => (standingByClub.get(b.id)?.points || 0) - (standingByClub.get(a.id)?.points || 0))
      .slice(0, 8));
  const seenCoach = new Set<string>();
  for (const club of aiClubPool) {
    if (!club.coachName || seenCoach.has(club.coachName)) continue;
    if (state.mode === 'manager' && state.managerProfile?.clubId === club.id) continue;
    seenCoach.add(club.coachName);
    const row = standingByClub.get(club.id) || { wins: 20, draws: 8, losses: 10, points: 68 };
    const games = Math.max(1, row.wins + row.draws + row.losses);
    const winRate = Math.round((row.wins / games) * 100);
    managerCandidates.push({
      name: club.coachName,
      club,
      statsLabel: `${row.wins} vitórias em ${games} jogos de liga (${winRate}% de aproveitamento)`,
      votesPoints: Math.round(row.wins * 4 + row.draws * 1.5 + winRate * 0.8
        + (club.coachRating || 75) * 0.3 + (titleClubIds.has(club.id) ? 45 : 0)),
      isUser: false,
    });
    if (seenCoach.size >= 6) break;
  }

  managerCandidates.sort((a, b) => b.votesPoints - a.votesPoints);

  const bestManager: AwardCandidate[] = managerCandidates.slice(0, 3).map((m, idx) => ({
    rank: (idx + 1) as 1 | 2 | 3,
    name: m.name,
    clubName: m.club.name,
    clubPrimaryColor: m.club.primaryColor,
    clubSecondaryColor: m.club.secondaryColor,
    clubShortName: m.club.shortName,
    statsLabel: m.statsLabel,
    votesPoints: m.votesPoints,
    isUser: m.isUser,
    avatarIcon: '👔',
  }));

  // 3. REVELAÇÃO DA BASE (SUB-20): candidatos reais da base/elenco jovem
  // da temporada (idade, OVR, produção e nota). Antes eram 3 nomes fixos —
  // Estêvão ganhava a revelação todo ano, até aos 40.
  // Revelação é prêmio de estreia: quem já venceu não concorre de novo
  // (filho de lenda vencia 5 anos seguidos) e craque já estabelecido
  // (OVR 80+) disputa Bola de Ouro, não revelação.
  const normName = (n: string) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const pastYouthWinners = new Set(
    (state.seasonAwardsHistory || []).map((a) => a.bestYouth?.[0]?.name).filter(Boolean).map((n) => normName(n as string)),
  );
  const youthEligible = (name: string, age: number, overall: number) =>
    age <= 20 && overall < 80 && !pastYouthWinners.has(normName(name));
  const youthPool: { name: string; club: Club; votesPoints: number; statsLabel: string; isUser: boolean }[] = [];
  for (const club of Object.values(state.clubs || {})) {
    for (const player of [...(club.youthRoster || []), ...(club.roster || [])]) {
      if (!youthEligible(player.name, player.age ?? 99, player.overall)) continue;
      const goals = player.stats?.goals || 0;
      const assists = player.stats?.assists || 0;
      const rating = player.stats?.averageRating || 6;
      youthPool.push({
        name: player.name, club,
        votesPoints: Math.round(player.overall * 0.7 + goals * 3 + assists * 2 + rating * 4
          + (club.id === champions.champSub20.id ? 12 : 0)),
        statsLabel: `${player.age} anos · OVR ${player.overall} · ${goals} gols e ${assists} assistências`,
        isUser: player.id === state.playerProfile?.id,
      });
    }
  }
  if (state.mode === 'player' && state.playerProfile
      && youthEligible(state.playerProfile.name, state.playerProfile.age, state.playerProfile.overall)
      && !youthPool.some((c) => c.isUser)) {
    const p = state.playerProfile;
    const club = state.clubs[p.clubId] || champions.champSub20;
    youthPool.push({
      name: p.name, club,
      votesPoints: Math.round(p.overall * 0.7 + p.stats.goals * 3 + p.stats.assists * 2
        + (p.stats.averageRating || 6) * 4),
      statsLabel: `${p.age} anos · OVR ${p.overall} · ${p.stats.goals} gols e ${p.stats.assists} assistências`,
      isUser: true,
    });
  }
  youthPool.sort((a, b) => b.votesPoints - a.votesPoints || a.name.localeCompare(b.name));
  // Mesmo jovem existe no clube e na seleção: um nome, uma vaga no pódio.
  const seenYouth = new Set<string>();
  const uniqueYouth = youthPool.filter((c) => {
    const key = c.name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    if (seenYouth.has(key)) return false;
    seenYouth.add(key); return true;
  });
  const bestYouth: AwardCandidate[] = uniqueYouth.slice(0, 3).map((c, idx) => ({
    rank: (idx + 1) as 1 | 2 | 3,
    name: c.name,
    clubName: c.club.name,
    clubPrimaryColor: c.club.primaryColor,
    clubSecondaryColor: c.club.secondaryColor,
    clubShortName: c.club.shortName,
    statsLabel: c.statsLabel,
    votesPoints: c.votesPoints,
    isUser: c.isUser,
    avatarIcon: '🌟',
  }));

  return {
    year,
    worldBest,
    goldenBoot,
    bestManager,
    bestYouth,
  };
}

/**
 * Atualiza os pontos de todos os 76 clubes brasileiros no Ranking Nacional de Clubes
 */
export function updateClubRankings(
  state: GameState,
  results: {
    champAId: string;
    viceAId: string;
    champBId: string;
    viceBId: string;
    champCId: string;
    viceCId: string;
    champDId: string;
    viceDId: string;
    champCopaId: string;
    viceCopaId: string;
    champSub20Id: string;
    viceSub20Id: string;
  }
): { updatedClubs: Record<string, Club>; rankingItems: ClubRankingItem[] } {
  const currentClubs = { ...state.clubs };
  const prevRankings = state.clubRankings || [];

  // Atribui pontos da temporada
  const addPoints = (clubId: string, pts: number) => {
    if (currentClubs[clubId]) {
      currentClubs[clubId] = {
        ...currentClubs[clubId],
        rankingPoints: (currentClubs[clubId].rankingPoints || 0) + pts,
      };
    }
  };

  // Série A
  addPoints(results.champAId, CLUB_RANKING_POINTS.serieA.champion);
  addPoints(results.viceAId, CLUB_RANKING_POINTS.serieA.runnerUp);

  // Copa do Brasil
  addPoints(results.champCopaId, CLUB_RANKING_POINTS.copaDoBrasil.champion);
  addPoints(results.viceCopaId, CLUB_RANKING_POINTS.copaDoBrasil.runnerUp);

  // Série B
  addPoints(results.champBId, CLUB_RANKING_POINTS.serieB.champion);
  addPoints(results.viceBId, CLUB_RANKING_POINTS.serieB.runnerUp);

  // Série C
  addPoints(results.champCId, CLUB_RANKING_POINTS.serieC.champion);
  addPoints(results.viceCId, CLUB_RANKING_POINTS.serieC.runnerUp);

  // Série D
  addPoints(results.champDId, CLUB_RANKING_POINTS.serieD.champion);
  addPoints(results.viceDId, CLUB_RANKING_POINTS.serieD.runnerUp);

  // Sub-20
  addPoints(results.champSub20Id, CLUB_RANKING_POINTS.sub20.champion);
  addPoints(results.viceSub20Id, CLUB_RANKING_POINTS.sub20.runnerUp);

  // Ordena todos os clubes pelo total acumulado
  const sortedClubs = Object.values(currentClubs).sort((a, b) => {
    const ptsA = a.rankingPoints || (a.division === 'EUROPA' ? 500 : a.division === 'A' ? 240 : a.division === 'B' ? 140 : a.division === 'C' ? 70 : 30);
    const ptsB = b.rankingPoints || (b.division === 'EUROPA' ? 500 : b.division === 'A' ? 240 : b.division === 'B' ? 140 : b.division === 'C' ? 70 : 30);
    return ptsB - ptsA;
  });

  const rankingItems: ClubRankingItem[] = sortedClubs.map((club, index) => {
    const currentRank = index + 1;
    const prevItem = prevRankings.find((r) => r.clubId === club.id);
    const prevRank = prevItem ? prevItem.rank : currentRank;

    let trend: 'up' | 'down' | 'same' = 'same';
    if (currentRank < prevRank) trend = 'up';
    else if (currentRank > prevRank) trend = 'down';

    const points = club.rankingPoints || (club.division === 'EUROPA' ? 500 : club.division === 'A' ? 240 : club.division === 'B' ? 140 : club.division === 'C' ? 70 : 30);

    return {
      rank: currentRank,
      clubId: club.id,
      clubName: club.name,
      shortName: club.shortName,
      primaryColor: club.primaryColor,
      secondaryColor: club.secondaryColor,
      division: club.division,
      points,
      titlesCount: (club.id === results.champAId || club.id === results.champCopaId) ? 1 : 0,
      trend,
    };
  });

  return { updatedClubs: currentClubs, rankingItems };
}

/**
 * Checa e desbloqueia Habilidades Épicas do Atleta com base nas conquistas do ano
 */
export function checkAndUnlockEpicSkills(
  player: NonNullable<GameState['playerProfile']>,
  conditions: {
    isTopScorer: boolean;
    isTopAssist: boolean;
    isWorldBest: boolean;
    isChampion: boolean;
  }
): { updatedSkills: string[]; newlyUnlocked: string[] } {
  const currentSkills = new Set(player.unlockedEpicSkills || []);
  const newlyUnlocked: string[] = [];

  // 1. Trivela Fatal: Artilheiro
  if (conditions.isTopScorer && !currentSkills.has('epic_trivela')) {
    currentSkills.add('epic_trivela');
    newlyUnlocked.push('epic_trivela');
  }

  // 2. Passe Teleguiado: Líder em Assistências
  if (conditions.isTopAssist && !currentSkills.has('epic_teleguiado')) {
    currentSkills.add('epic_teleguiado');
    newlyUnlocked.push('epic_teleguiado');
  }

  // 3. Aura de Ouro: Melhor do Mundo
  if (conditions.isWorldBest && !currentSkills.has('epic_aura_ouro')) {
    currentSkills.add('epic_aura_ouro');
    newlyUnlocked.push('epic_aura_ouro');
  }

  // 4. Canhota de Fogo: 15+ gols no ano
  if (player.stats.goals >= 15 && !currentSkills.has('epic_canhota_fogo')) {
    currentSkills.add('epic_canhota_fogo');
    newlyUnlocked.push('epic_canhota_fogo');
  }

  // 5. Frieza Glacial: Campeão de Copa ou Série A
  if (conditions.isChampion && !currentSkills.has('epic_frieza')) {
    currentSkills.add('epic_frieza');
    newlyUnlocked.push('epic_frieza');
  }

  // 6. Segundo Pulmão: 25+ jogos com nota >= 7.0
  if (player.stats.matchesPlayed >= 25 && player.stats.averageRating >= 7.0 && !currentSkills.has('epic_segundo_pulmao')) {
    currentSkills.add('epic_segundo_pulmao');
    newlyUnlocked.push('epic_segundo_pulmao');
  }

  return {
    updatedSkills: Array.from(currentSkills),
    newlyUnlocked,
  };
}