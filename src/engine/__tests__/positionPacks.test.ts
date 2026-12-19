import { describe, expect, it } from 'vitest';
import {
  accumulatePositionStats,
  applyPositionSwitch,
  packFor,
  POSITION_PACKS,
  positionAwardScore,
  positionSwitchCost,
  trainingFocusMultiplier,
} from '@/engine/positionPacks';
import { buildTeamOfYear, seasonPlayerLines, statRanking, teamOfYearShareText } from '@/engine/teamOfYear';
import { staminaAtMinute, momentMinutesForPosition, fatigueInjuryMultiplier } from '@/engine/liveMatchRules';
import { GameState, PlayerCareerProfile, Position } from '@/types/game';

const ALL_POSITIONS: Position[] = ['GOL', 'ZAG', 'LD', 'LE', 'VOL', 'MC', 'MEI', 'PD', 'PE', 'ATA'];

function profile(position: Position, extra: Partial<PlayerCareerProfile> = {}): PlayerCareerProfile {
  return {
    id: 'user-1', name: 'Craque Teste', nickname: 'Craque', age: 20, position,
    style: 'equilibrado', clubId: 'clube-a', isYouthTeam: false,
    height: 180, weight: 75, preferredFoot: 'right', jerseyNumber: 10,
    specialties: [], careerLength: 'normal', matchSimSystem: 'interactive',
    energyDrinksCount: 0, staff: {}, sponsors: [],
    attributes: {
      pace: 70, dribbling: 70, tackling: 70, defending: 70, attacking: 70,
      finishing: 70, passing: 70, positioning: 70, heading: 70, crossing: 70,
      shooting: 70, jumping: 70, playmaker: 70, elasticity: 70,
    },
    overall: 70, potential: 85, energy: 90, morale: 80, weeklyWage: 1000,
    bankBalance: 5000, reputation: 50, relationshipManager: 70,
    relationshipFans: 60, relationshipFamily: 80,
    stats: { matchesPlayed: 10, goals: 3, assists: 2, cleanSheets: 4, yellowCards: 0, redCards: 0, averageRating: 7.2 },
    lifestyleAssets: [],
    ...extra,
  } as PlayerCareerProfile;
}

describe('pacotes por posição', () => {
  it('todas as 10 posições têm pacote completo', () => {
    for (const pos of ALL_POSITIONS) {
      const pack = POSITION_PACKS[pos];
      expect(pack.keyAttributes.length).toBeGreaterThanOrEqual(3);
      expect(pack.objectives.length).toBeGreaterThanOrEqual(2);
      expect(pack.statLabels.length).toBeGreaterThanOrEqual(3);
      expect(pack.decisiveMoments.length).toBeGreaterThanOrEqual(3);
      expect(pack.momentTypeIds.length).toBeGreaterThanOrEqual(2);
      expect(pack.award.name.length).toBeGreaterThan(3);
      expect(pack.celebrationId.length).toBeGreaterThan(2);
    }
  });

  it('goleiro e centroavante sentem diferente', () => {
    expect(packFor('GOL').objectives[0].kind).toBe('clean_sheet');
    expect(packFor('ATA').objectives[0].kind).toBe('score_goal');
    expect(packFor('GOL').award.name).toBe('Luva de Ouro');
    expect(packFor('ATA').recommendedFocus).toBe('finishing');
    expect(packFor('MEI').recommendedFocus).toBe('passing');
    expect(packFor('PD').recommendedFocus).toBe('pace');
  });

  it('treino no foco recomendado rende 15% a mais', () => {
    expect(trainingFocusMultiplier('ATA', 'finishing')).toBe(1.15);
    expect(trainingFocusMultiplier('ATA', 'defending')).toBe(1);
    expect(trainingFocusMultiplier('GOL', 'rest')).toBe(1);
  });

  it('estatísticas acumulam por posição', () => {
    const gk = accumulatePositionStats(undefined, { position: 'GOL', rating: 8, goals: 0, assists: 0, oppGoals: 0, attributes: { elasticity: 80 } });
    expect(gk.saves).toBeGreaterThan(0);
    expect(gk.cleanSheets).toBe(1);
    const zag = accumulatePositionStats(undefined, { position: 'ZAG', rating: 7.5, goals: 0, assists: 0, oppGoals: 1, attributes: { tackling: 80, positioning: 80, heading: 80 } });
    expect(zag.tackles).toBeGreaterThan(0);
    expect(zag.interceptions).toBeGreaterThan(0);
    expect(zag.aerialDuels).toBeGreaterThan(0);
    const mei = accumulatePositionStats(undefined, { position: 'MEI', rating: 8, goals: 1, assists: 2, oppGoals: 1, attributes: { passing: 85, playmaker: 85, dribbling: 80 } });
    expect(mei.keyPasses).toBeGreaterThanOrEqual(2);
    expect(mei.chancesCreated).toBeGreaterThanOrEqual(2);
    expect(mei.goals).toBe(1);
  });

  it('prêmio do goleiro conta defesas, não só gol', () => {
    const stats = accumulatePositionStats(undefined, { position: 'GOL', rating: 8.5, goals: 0, assists: 0, oppGoals: 0, attributes: { elasticity: 90 } });
    stats.saves = 120; stats.cleanSheets = 18; stats.matches = 38;
    const award = positionAwardScore('GOL', stats, profile('GOL'));
    expect(award.score).toBeGreaterThan(200); // escala normalizada p/ disputar com rivais (gol=3,5)
    expect(award.statsLabel).toContain('defesas');
  });

  it('troca de posição cobra adaptação conforme distância', () => {
    const ponta = profile('PD');
    const irma = positionSwitchCost(ponta, 'PE');
    const distante = positionSwitchCost(ponta, 'ZAG');
    const gol = positionSwitchCost(ponta, 'GOL');
    expect(irma.allowed).toBe(true);
    expect(distante.overallPenalty).toBeGreaterThan(irma.overallPenalty);
    expect(gol.adaptationWeeks).toBeGreaterThan(distante.adaptationWeeks);
    expect(positionSwitchCost(ponta, 'PD').allowed).toBe(false);
  });

  it('posição dominada troca de graça e antiga vira secundária', () => {
    const p = profile('PD', { secondaryPositions: ['PE'] });
    expect(positionSwitchCost(p, 'PE').overallPenalty).toBe(0);
    const { profile: switched } = applyPositionSwitch(p, 'PE');
    expect(switched.position).toBe('PE');
    expect(switched.secondaryPositions).toContain('PD');
    expect(switched.secondaryPositions).not.toContain('PE');
    expect(switched.trainingFocus).toBe('pace');
    expect(switched.positionHistory).toHaveLength(1);
    // original intacto (save compatível, sem mutação)
    expect(p.position).toBe('PD');
  });

  it('troca distante entra em adaptação e cobra energia/moral', () => {
    const p = profile('ATA');
    const { profile: switched, cost } = applyPositionSwitch(p, 'ZAG');
    expect(cost.adaptationWeeks).toBeGreaterThan(0);
    expect(switched.trainingPosition).toBe('ZAG');
    expect(switched.energy).toBeLessThan(p.energy);
    expect(switched.morale).toBeLessThanOrEqual(p.morale);
  });
});

function fakeState(): GameState {
  const mkPlayer = (id: string, position: Position, overall: number) => ({
    id, name: `Jogador ${id}`, age: 25, position, overall, potential: overall,
    energy: 90, morale: 80, marketValue: 0, wage: 1000, contractWeeks: 52, isYouth: false,
    attributes: profile(position).attributes,
  });
  const rosterA = ALL_POSITIONS.map((pos, i) => mkPlayer(`a-${pos}`, pos, 78 + (i % 5)));
  rosterA.push(mkPlayer('a-zag2', 'ZAG', 77));
  const rosterB = ALL_POSITIONS.map((pos) => mkPlayer(`b-${pos}`, pos, 72));
  rosterB.push(mkPlayer('b-zag2', 'ZAG', 71));
  const club = (id: string, name: string, roster: ReturnType<typeof mkPlayer>[]) => ({
    id, name, shortName: id.toUpperCase(), primaryColor: '#16a34a', secondaryColor: '#fff',
    division: 'A', reputation: 80, budget: 0, stadiumName: 'Arena', stadiumCapacity: 10000,
    stadiumLevel: 3, roster, youthRoster: [], coachName: `Técnico ${name}`,
  });
  const user = profile('ATA', {
    stats: { matchesPlayed: 30, goals: 28, assists: 8, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 8.4 },
    overall: 88,
    positionStats: {
      saves: 0, cleanSheets: 0, tackles: 5, interceptions: 3, aerialDuels: 40,
      keyPasses: 30, crosses: 4, dribbles: 45, chancesCreated: 35,
      shotsOnTarget: 70, goals: 28, assists: 8, matches: 30,
    },
  });
  const fixtures = Array.from({ length: 20 }, (_, i) => ({
    id: `f-${i}`, week: i + 1, competition: 'serie_a', homeClubId: 'clube-a', awayClubId: 'clube-b',
    homeGoals: 2, awayGoals: i % 3 === 0 ? 0 : 1, isPlayed: true,
    scorers: [
      { playerId: 'user-1', assistPlayerId: 'a-MEI', minute: 10 },
      { playerId: 'a-PD', minute: 50 },
    ],
    ratings: { 'user-1': 8.4, 'a-GOL': 7.8, 'a-ZAG': 7.6 },
  }));
  return {
    mode: 'player', seasonYear: 2026, currentWeek: 30,
    playerProfile: user,
    clubs: {
      'clube-a': club('clube-a', 'Clube A', rosterA),
      'clube-b': club('clube-b', 'Clube B', rosterB),
    },
    allFixtures: fixtures,
  } as unknown as GameState;
}

describe('Time do Ano + rankings por estatística', () => {
  it('monta 11 na formação, banco e técnico', () => {
    const toty = buildTeamOfYear(fakeState());
    expect(toty.xi).toHaveLength(11);
    expect(toty.xi.map((s) => s.slot)).toContain('GOL');
    expect(toty.xi.filter((s) => s.slot === 'ZAG')).toHaveLength(2);
    expect(toty.bench.length).toBeGreaterThanOrEqual(5);
    expect(toty.coach.name.length).toBeGreaterThan(2);
    const ids = new Set(toty.xi.map((s) => s.playerId));
    expect(ids.size).toBe(11);
    for (const b of toty.bench) expect(ids.has(b.playerId)).toBe(false);
  });

  it('usuário artilheiro entra no XI', () => {
    const toty = buildTeamOfYear(fakeState());
    expect(toty.userInXi).toBe(true);
    expect(toty.xi.find((s) => s.slot === 'ATA')?.isUser).toBe(true);
  });

  it('rankings por estatística ordenam e marcam usuário', () => {
    const lines = seasonPlayerLines(fakeState());
    const scorers = statRanking(lines, 'goals');
    expect(scorers[0].isUser).toBe(true);
    expect(scorers[0].stats.goals).toBeGreaterThanOrEqual(20);
    const saves = statRanking(lines, 'saves');
    expect(saves[0].position).toBe('GOL');
    expect(statRanking(lines, 'tackles')[0].stats.tackles).toBeGreaterThan(0);
    expect(statRanking(lines, 'keyPasses').length).toBeGreaterThan(0);
    expect(statRanking(lines, 'cleanSheets')[0].stats.cleanSheets).toBeGreaterThan(0);
  });

  it('texto de compartilhar traz XI, banco, técnico e link', () => {
    const text = teamOfYearShareText(buildTeamOfYear(fakeState()), 'https://bolanarede.davirian.live/jogar');
    expect(text).toContain('Time do Ano 2026');
    expect(text).toContain('Banco:');
    expect(text).toContain('Técnico:');
    expect(text).toContain('⭐ EU');
    expect(text).toContain('/jogar');
  });
});

import { AWARD_CATALOG, buildTrophyCollection, collectionTotal, trophyCollectionShareText } from '@/engine/trophyCollection';

describe('coleção de troféus / premiações genéricas', () => {
  it('catálogo tem nomes genéricos com critério transparente', () => {
    const names = AWARD_CATALOG.map((a) => a.name).join(' ');
    expect(names).toContain('Melhor Jogador do Mundo');
    expect(names).toContain('Chuteira de Ouro');
    expect(names).toContain('Luva de Ouro');
    expect(names).toContain('Gol Mais Bonito');
    expect(names).not.toContain('Bola de Ouro');
    for (const award of AWARD_CATALOG) expect(award.criteria.length).toBeGreaterThan(15);
  });

  it('coleção junta título, prêmio, Time do Ano, freestyle e X1', () => {
    const state = fakeState();
    (state as never as Record<string, unknown>).trophies = [
      { id: 't1', title: 'Campeão Brasileiro Série A', seasonYear: 2026, category: 'league', awardedTo: 'Craque' },
    ];
    (state as never as Record<string, unknown>).seasonAwardsHistory = [{
      year: 2026,
      worldBest: [{ rank: 1, name: 'Craque', clubName: 'Clube A', clubPrimaryColor: '#000', clubSecondaryColor: '#fff', clubShortName: 'A', statsLabel: '28 gols', votesPoints: 300, isUser: true }],
      bestManager: [],
      bestYouth: [],
      teamOfYear: buildTeamOfYear(state),
    }];
    (state as never as Record<string, unknown>).topScorers = {
      serie_a: [{ playerId: 'user-1', playerName: 'Craque', clubId: 'clube-a', clubName: 'Clube A', goals: 28, assists: 8, matches: 30, competition: 'serie_a' }],
    };
    state.playerProfile!.freestyle = {
      bestScore: 12000, bestChain: 9, sessions: 20, tournamentTitles: 2,
      battleWins: 5, x1Wins: 7, x2Wins: 3, pannaWins: 2, ruaWins: 4,
    };
    const collection = buildTrophyCollection(state);
    const categories = new Set(collection.map((i) => i.category));
    expect(categories.has('titulo')).toBe(true);
    expect(categories.has('premio')).toBe(true);
    expect(categories.has('time_do_ano')).toBe(true);
    expect(categories.has('freestyle')).toBe(true);
    expect(categories.has('x1')).toBe(true);
    expect(collection.some((i) => i.name.includes('Artilharia'))).toBe(true);
    expect(collectionTotal(collection)).toBeGreaterThan(20);
    const text = trophyCollectionShareText(collection, 'Craque', 'https://bolanarede.davirian.live/jogar');
    expect(text).toContain('Vitrine de troféus');
    expect(text).toContain('/jogar');
  });

  it('save antigo sem campos novos não quebra', () => {
    const state = fakeState();
    expect(() => buildTrophyCollection(state)).not.toThrow();
  });
});

import { buildPlayerStats } from '@/engine/playerStats';

describe('estatísticas do jogador + recordes', () => {
  it('resume temporada/competição/MVP/comparação', () => {
    const state = fakeState();
    state.playerProfile!.overallHistory = [
      { seasonYear: 2026, week: 1, overall: 70 },
      { seasonYear: 2026, week: 20, overall: 82 },
      { seasonYear: 2026, week: 30, overall: 88 },
    ];
    state.playerProfile!.momentRecords = {
      longestGoalM: 31, longestPassM: 34, hardestShotKmh: 118,
      bestDribbleChain: 8, distanceGoals: 2,
      shotHeatmap: [1, 4, 2, 0, 3, 1], passHeatmap: [2, 5, 2, 1, 4, 1],
    };
    const stats = buildPlayerStats(state);
    expect(stats).not.toBeNull();
    expect(stats!.season.goals).toBe(28);
    expect(stats!.season.minutesEstimate).toBeGreaterThan(0);
    expect(stats!.byCompetition[0].goals).toBe(20);
    expect(stats!.evolution).toHaveLength(3);
    expect(stats!.positionComparison?.rank).toBe(1);
    const collection = buildTrophyCollection(state);
    expect(collection.some((i) => i.name.includes('Gol de Longe'))).toBe(true);
  });
});

describe('partida completa: cansaço, minutos por posição e lesão', () => {
  it('goleiro cansa menos que ponta; esforço alto drena mais', () => {
    expect(staminaAtMinute({ minute: 90, effort: 2, position: 'GOL' })).toBeGreaterThan(staminaAtMinute({ minute: 90, effort: 2, position: 'PD' }));
    expect(staminaAtMinute({ minute: 90, effort: 3, position: 'ATA' })).toBeLessThan(staminaAtMinute({ minute: 90, effort: 1, position: 'ATA' }));
    expect(staminaAtMinute({ minute: 0, effort: 2, position: 'ATA' })).toBe(100);
  });
  it('minutos decisivos por posição sem duplicar e dentro do jogo', () => {
    for (const pos of ALL_POSITIONS) {
      const mins = momentMinutesForPosition(3, pos);
      expect(new Set(mins).size).toBe(mins.length);
      for (const m of mins) { expect(m).toBeGreaterThan(0); expect(m).toBeLessThanOrEqual(90); }
      expect(mins.length).toBeGreaterThanOrEqual(3);
    }
    expect(momentMinutesForPosition(3, 'GOL')).toContain(86);
    expect(momentMinutesForPosition(3, 'ATA')).toContain(55);
    expect(momentMinutesForPosition(3, 'ATA').length).toBeGreaterThan(momentMinutesForPosition(1, 'ATA').length);
  });
  it('cansaço multiplica lesão', () => {
    expect(fatigueInjuryMultiplier(80)).toBe(1);
    expect(fatigueInjuryMultiplier(30)).toBe(1.5);
    expect(fatigueInjuryMultiplier(10)).toBe(2.2);
  });
});
