import { describe, expect, it } from 'vitest';
import { generateBrazilDatabase } from '@/data/brazilSeed';
import { generateEuropeanClubs } from '@/data/europeanLeaguesSeed';
import { generateGlobalClubs } from '@/data/globalLeaguesSeed';
import { applyRealWorldData } from '@/data/realWorldIntegration';
import { simulateMatch, simulateWeekMatches } from '@/engine/quickSim';
import { estadualRows, leadersBy, trimLeaders } from '@/engine/competitionLeaders';
import {
  AWARD_HIERARCHY,
  bestOfYearOverall,
  buildLeagueTeamOfYear,
  buildTeamOfMonth,
  monthOfWeek,
  playerLinesFor,
} from '@/engine/teamOfYear';
import { callUpOverallThreshold, clubPowerRows, nationalTeamRanking, sortClubRows } from '@/engine/clubPowerRanking';
import { evaluateCallUp } from '@/engine/nationalTeam';
import { selectLineup } from '@/engine/managerEngine';
import type { Club, Fixture, GameState, Player, PlayerCareerProfile, TopScorer } from '@/types/game';

function buildWorld() {
  return applyRealWorldData({
    ...generateBrazilDatabase().clubs,
    ...generateEuropeanClubs(),
    ...generateGlobalClubs(),
  });
}
const clubs = buildWorld();
const rng = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

describe('líderes por competição', () => {
  it('chances criadas nascem na simulação e assistência nunca supera chances', () => {
    const result = simulateMatch(clubs.fla, clubs.pal, false, undefined, { rng: rng(42) });
    expect(result.chancesCreated.length).toBeGreaterThan(0);
    const chances = new Map(result.chancesCreated.map((c) => [c.playerId, c.count]));
    for (const goal of result.scorers) {
      if (goal.assistPlayerId) expect(chances.get(goal.assistPlayerId) || 0).toBeGreaterThanOrEqual(1);
    }
    const total = result.chancesCreated.reduce((a, c) => a + c.count, 0);
    expect(total).toBeGreaterThanOrEqual(result.homeGoals + result.awayGoals);
  });

  it('corte guarda líder de assistência/chances mesmo sem gol', () => {
    const rows: TopScorer[] = Array.from({ length: 30 }, (_, i) => ({
      playerId: `g${i}`, playerName: `Gol ${i}`, clubId: 'x', clubName: 'X',
      goals: 30 - i, assists: 0, chancesCreated: 0, matches: 10, competition: 'serie_a',
    }));
    rows.push({
      playerId: 'garcom', playerName: 'Garçom', clubId: 'x', clubName: 'X',
      goals: 0, assists: 25, chancesCreated: 60, matches: 10, competition: 'serie_a',
    });
    const trimmed = trimLeaders(rows, 20);
    expect(trimmed.some((r) => r.playerId === 'garcom')).toBe(true);
    expect(leadersBy(trimmed, 'assists')[0].playerId).toBe('garcom');
    expect(leadersBy(trimmed, 'chancesCreated')[0].playerId).toBe('garcom');
  });

  it('estadual separa por UF na semana simulada', () => {
    const fixture = (id: string, home: string, away: string, uf: string): Fixture => ({
      id, week: 2, competition: 'estadual', stage: 'semi', group: uf,
      homeClubId: home, awayClubId: away, isPlayed: false,
    });
    const state = {
      clubs, currentWeek: 2,
      allFixtures: [fixture('ba1', 'bah', 'vit', 'BA'), fixture('sp1', 'pal', 'cor', 'SP')],
      leagues: {}, sub20Tournament: { standings: [], fixtures: [] },
      copaDoBrasil: { fixtures: [] }, topScorers: { estadual: [] },
    } as unknown as GameState;
    const sim = simulateWeekMatches(state);
    const rows = sim.updatedTopScorers.estadual;
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.group === 'BA' || r.group === 'SP')).toBe(true);
    expect(estadualRows(rows, 'BA').every((r) => r.group === 'BA')).toBe(true);
    expect(rows.some((r) => (r.chancesCreated || 0) > 0)).toBe(true);
    expect(rows.some((r) => r.matches >= 1)).toBe(true);
  });
});

describe('hierarquia, mês, liga e nota ponderada', () => {
  const fixture = (week: number, competition: Fixture['competition'], rating: number): Fixture => ({
    id: `f-${week}-${competition}`, week, competition,
    homeClubId: 'fla', awayClubId: 'pal', homeGoals: 1, awayGoals: 0, isPlayed: true,
    scorers: [], ratings: { 'fla-real-0': rating },
  });
  const stateWith = (fixtures: Fixture[]) => ({
    clubs, allFixtures: fixtures, seasonYear: 2026, currentWeek: 6, mode: 'player',
  } as unknown as GameState);

  it('nota de cada jogo alimenta mês, liga e ano com peso da competição', () => {
    const state = stateWith([
      fixture(2, 'serie_a', 8),
      fixture(6, 'champions_league', 8),
      fixture(10, 'serie_d', 8),
    ]);
    const year = playerLinesFor(state).find((l) => l.playerId === 'fla-real-0')!;
    expect(year.ratingMatches).toBe(3);
    expect(year.averageRating).toBe(8);
    // Peso médio entre Champions (1,10), Série A (0,92) e D (0,45).
    expect(year.competitionWeight).toBeCloseTo((1.1 + 0.92 + 0.45) / 3, 2);
    const month = playerLinesFor(state, { weekFrom: 5, weekTo: 8 })
      .find((l) => l.playerId === 'fla-real-0')!;
    expect(month.ratingMatches).toBe(1);
    expect(month.competitionWeight).toBeCloseTo(1.1, 2);
    const league = playerLinesFor(state, { competitions: ['serie_a'], divisions: ['A'] })
      .find((l) => l.playerId === 'fla-real-0')!;
    expect(league.ratingMatches).toBe(1);
    expect(league.competitionWeight).toBeCloseTo(0.92, 2);
  });

  it('Time do Mês e da liga têm peso menor que o mundial; D menor que A', () => {
    const state = stateWith([fixture(2, 'serie_a', 8)]);
    expect(monthOfWeek(6).label).toBe('Fevereiro');
    expect(buildTeamOfMonth(state, 6).weight).toBeLessThan(1.1);
    expect(buildLeagueTeamOfYear(state, 'A').weight).toBeCloseTo(0.92);
    expect(buildLeagueTeamOfYear(state, 'D').weight).toBeLessThan(buildLeagueTeamOfYear(state, 'A').weight!);
    expect(buildLeagueTeamOfYear(state, 'A').xi).toHaveLength(11);
    expect(AWARD_HIERARCHY[0].weight).toBeGreaterThan(AWARD_HIERARCHY[AWARD_HIERARCHY.length - 1].weight);
    expect(bestOfYearOverall(playerLinesFor(state), 5).length).toBeGreaterThan(0);
  });
});

describe('ranking de clubes e seleções', () => {
  const state = { clubs, allFixtures: [], leagues: {} } as unknown as GameState;

  it('clubes ordenam por força, reputação, forma, tabela e histórico', () => {
    const rows = clubPowerRows(state);
    expect(rows.length).toBeGreaterThan(300);
    expect(rows.every((r) => !r.isNationalTeam)).toBe(true);
    const byStrength = sortClubRows(rows, 'strength');
    expect(byStrength[0].strength).toBeGreaterThanOrEqual(byStrength[10].strength);
    // Gigantes europeus no topo de força, Série D longe.
    expect(byStrength.slice(0, 10).some((r) => r.division === 'D')).toBe(false);
    expect(sortClubRows(rows, 'reputation')[0].reputation).toBeGreaterThanOrEqual(92);
  });

  it('seleções: 48, Brasil no topo, força coerente', () => {
    const ranking = nationalTeamRanking(state);
    expect(ranking).toHaveLength(48);
    const brazil = ranking.findIndex((r) => r.clubId === 'brasil') + 1;
    expect(brazil).toBeGreaterThan(0);
    expect(brazil).toBeLessThanOrEqual(8);
    expect(ranking[0].strength).toBeGreaterThan(ranking[47].strength + 8);
  });

  it('convocação fica mais difícil com Brasil forte no ranking', () => {
    expect(callUpOverallThreshold(2, 48)).toBeGreaterThan(callUpOverallThreshold(40, 48));
    const profile = {
      age: 24, isYouthTeam: false, overall: 75, reputation: 60,
      stats: { averageRating: 7.2, matchesPlayed: 20 },
    } as PlayerCareerProfile;
    expect(evaluateCallUp(profile, { brazilRank: 2, totalTeams: 48 }).eligible).toBe(false);
    expect(evaluateCallUp(profile, { brazilRank: 40, totalTeams: 48 }).eligible).toBe(true);
  });
});

describe('titulares principais e OVR coerente', () => {
  it('XI por posição: 1 goleiro, zaga presente, sem 5 atacantes', () => {
    for (const id of ['brasil', 'argentina', 'franca', 'fla', 'pal']) {
      const xi = selectLineup(clubs[id]);
      expect(xi, id).toHaveLength(11);
      expect(xi.filter((p) => p.position === 'GOL'), id).toHaveLength(1);
      expect(xi.filter((p) => p.position === 'ZAG').length, id).toBeGreaterThanOrEqual(2);
      expect(xi.filter((p) => p.position === 'ATA').length, id).toBeLessThanOrEqual(2);
    }
  });

  it('craques atuais titulares com OVR de elite; sem duplicado no Flamengo', () => {
    const brazil = selectLineup(clubs.brasil);
    expect(brazil.some((p) => p.name.includes('Vinícius') && p.overall >= 89)).toBe(true);
    expect(brazil.some((p) => p.name.includes('Alisson'))).toBe(true);
    const france = selectLineup(clubs.franca);
    expect(france.find((p) => p.name.includes('Mbappé'))?.overall).toBeGreaterThanOrEqual(91);
    const flaNames = clubs.fla.roster.map((p: Player) => p.name.toLowerCase());
    expect(flaNames.filter((n: string) => n.includes('arrascaeta'))).toHaveLength(1);
    // Média do XI de elite não tem buraco procedural fraco.
    const avg = brazil.reduce((a, p) => a + p.overall, 0) / 11;
    expect(avg).toBeGreaterThanOrEqual(84);
    expect(Math.min(...brazil.map((p) => p.overall))).toBeGreaterThanOrEqual(78);
  });

  it('clube fraco segue fraco: Série D abaixo da elite', () => {
    const state = { clubs, allFixtures: [], leagues: {} } as unknown as GameState;
    const rows = clubPowerRows(state);
    const serieD = rows.filter((r) => r.division === 'D');
    const elite = rows.filter((r) => r.division === 'A');
    const avg = (list: typeof rows) => list.reduce((a, r) => a + r.strength, 0) / list.length;
    expect(avg(elite)).toBeGreaterThan(avg(serieD) + 8);
  });
});
