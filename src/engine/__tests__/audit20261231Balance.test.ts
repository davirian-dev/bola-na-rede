import { describe, expect, it } from 'vitest';
import { processSeasonEnd } from '../seasonEnd';
import { achievementStatsFromProfiles } from '../achievements';
import { calculateCareerScore } from '../scoringEngine';
import { scoutReport } from '../managerDeep';
import { weightedOverall } from '@/lib/ovrModel';
import type { Club, GameState, Player } from '@/types/game';

function makeNpc(id: string, overrides: Partial<Player> = {}): Player {
  return {
    id,
    name: id,
    age: 25,
    position: 'MC',
    attributes: {
      pace: 75, dribbling: 75, tackling: 70, defending: 70, attacking: 75,
      finishing: 75, passing: 75, positioning: 75, heading: 70, crossing: 70,
      shooting: 75, jumping: 70, playmaker: 75, elasticity: 50,
    },
    overall: 76,
    potential: 80,
    energy: 100,
    morale: 80,
    marketValue: 10_000_000,
    wage: 60_000,
    contractWeeks: 48,
    isYouth: false,
    stats: { goals: 0, assists: 0, matches: 0, averageRating: 6.5 },
    ...overrides,
  } as Player;
}

function makeClub(id: string, division: Club['division'], roster: Player[], youthRoster: Player[] = []): Club {
  return {
    id,
    name: id,
    shortName: id.slice(0, 3).toUpperCase(),
    primaryColor: '#111',
    secondaryColor: '#fff',
    division,
    reputation: 85,
    budget: 100_000_000,
    wageBudget: 5_000_000,
    stadiumName: 'Arena',
    stadiumCapacity: 40000,
    stadiumLevel: 3,
    roster,
    youthRoster,
  } as Club;
}

function minimalState(clubs: Record<string, Club>): GameState {
  const clubIds = Object.keys(clubs);
  const makeStandings = (ids: string[]) => ids.map((clubId) => ({
    clubId, played: 38, won: 15, drawn: 10, lost: 13, goalsFor: 50, goalsAgainst: 45, points: 55,
  }));
  const divA = clubIds.filter((id) => clubs[id].division === 'A');
  const divB = clubIds.filter((id) => clubs[id].division === 'B');
  const divC = clubIds.filter((id) => clubs[id].division === 'C');
  const divD = clubIds.filter((id) => clubs[id].division === 'D');
  const fallback = clubIds[0];

  return {
    mode: 'player',
    generation: 1,
    seasonYear: 2026,
    currentWeek: 48,
    planTier: 'free',
    clubs,
    leagues: {
      A: { division: 'A', name: 'Série A', teams: divA.length ? divA : [fallback], standings: makeStandings(divA.length ? divA : [fallback]), fixtures: [] },
      B: { division: 'B', name: 'Série B', teams: divB.length ? divB : [fallback], standings: makeStandings(divB.length ? divB : [fallback]), fixtures: [] },
      C: { division: 'C', name: 'Série C', teams: divC.length ? divC : [fallback], standings: makeStandings(divC.length ? divC : [fallback]), fixtures: [] },
      D: { division: 'D', name: 'Série D', teams: divD.length ? divD : [fallback], standings: makeStandings(divD.length ? divD : [fallback]), fixtures: [] },
      EUROPA: { division: 'EUROPA', name: 'Europa', teams: ['pl-1'], standings: makeStandings(['pl-1']), fixtures: [] },
    },
    copaDoBrasil: { name: 'Copa', fixtures: [], currentRound: 'Final' },
    sub20Tournament: { name: 'Sub-20', fixtures: [], standings: makeStandings([fallback]) },
    allFixtures: [],
    topScorers: [],
    newsFeed: [],
    trophies: [],
    playerProfile: {
      id: 'player-user-1',
      name: 'User',
      nickname: 'User',
      age: 21,
      position: 'ATA',
      style: 'artilheiro',
      clubId: 'bra-a',
      isYouthTeam: true,
      height: 178,
      weight: 74,
      preferredFoot: 'right',
      jerseyNumber: 9,
      specialties: [],
      careerLength: 16,
      matchSimSystem: 'instant',
      energyDrinksCount: 0,
      staff: {},
      sponsors: [],
      attributes: {
        pace: 70, dribbling: 70, tackling: 45, defending: 45, attacking: 72,
        finishing: 72, passing: 68, positioning: 70, heading: 65, crossing: 65,
        shooting: 72, jumping: 65, playmaker: 65, elasticity: 45,
      },
      overall: 70,
      potential: 88,
      energy: 100,
      morale: 80,
      weeklyWage: 5000,
      bankBalance: 10000,
      reputation: 30,
      relationshipManager: 70,
      relationshipFans: 60,
      relationshipFamily: 90,
      stats: { matchesPlayed: 10, goals: 5, assists: 2, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 7.0 },
      lifestyleAssets: [],
    },
  } as unknown as GameState;
}

describe('Auditoria 2026-12-31 — Balanceamento Longo (seasonEnd)', () => {
  it('preserva teto salarial estrangeiro, tamanho do elenco, emprestados e não duplica usuário promovido aos 22', () => {
    const plRoster = [
      ...Array.from({ length: 14 }, (_, i) => makeNpc(`pl-mid-${i}`, { overall: 75, wage: 60_000, contractWeeks: 48 })),
      ...Array.from({ length: 5 }, (_, i) => makeNpc(`pl-star-${i}`, { overall: 84, wage: 150_000, contractWeeks: 48 })),
      makeNpc('pl-loan-1', { overall: 73, wage: 50_000, contractWeeks: 48, loanFromClubId: 'bra-a', loanWeeksRemaining: 4 } as Partial<Player>),
    ];
    const userYouth = makeNpc('player-user-1', { age: 21, overall: 70, isYouth: true, contractWeeks: 96 });
    const clubs: Record<string, Club> = {
      'pl-1': makeClub('pl-1', 'PL', plRoster),
      'bra-a': makeClub('bra-a', 'A', [makeNpc('bra-1', { overall: 75 })], [userYouth]),
      'bra-b': makeClub('bra-b', 'B', [makeNpc('bra-2', { overall: 70 })]),
      'bra-c': makeClub('bra-c', 'C', [makeNpc('bra-3', { overall: 65 })]),
      'bra-d': makeClub('bra-d', 'D', [makeNpc('bra-4', { overall: 60 })]),
    };

    const { nextState: next } = processSeasonEnd(minimalState(clubs));
    const nextPl = next.clubs!['pl-1'];

    // 1. Estrelas PL não podem ter salário cortado para teto de Série D (18k)
    const star = nextPl.roster.find((p) => p.id === 'pl-star-0');
    expect(star).toBeDefined();
    expect(star!.wage).toBeGreaterThan(18_000);

    // 2. Elenco PL não pode encolher abaixo de 18 jogadores após dispensas
    expect(nextPl.roster.length).toBeGreaterThanOrEqual(18);

    // 3. Emprestado com contrato zerando não pode sumir na virada
    expect(nextPl.roster.some((p) => p.id === 'pl-loan-1')).toBe(true);

    // 4. Usuário da base chegando a 22 anos sobe pro profissional sem ficar duplicado na base
    const nextBraA = next.clubs!['bra-a'];
    expect(nextBraA.roster.some((p) => p.id === 'player-user-1')).toBe(true);
    expect(nextBraA.youthRoster.some((p) => p.id === 'player-user-1')).toBe(false);
    expect(next.playerProfile?.isYouthTeam).toBe(false);
  });

  it('soma careerStats + stats em achievementStatsFromProfiles e calculateCareerScore e evita dupla contagem de troféus', () => {
    const ach = achievementStatsFromProfiles({
      mode: 'player',
      playerProfile: {
        stats: { goals: 0, assists: 0, matchesPlayed: 0 },
        careerStats: { goals: 120, assists: 40, matchesPlayed: 200 },
      },
      trophiesCount: 1,
    });
    expect(ach.goals).toBe(120);
    expect(ach.assists).toBe(40);
    expect(ach.matchesPlayed).toBe(200);

    const scoreState = minimalState({
      'bra-a': makeClub('bra-a', 'A', [makeNpc('bra-1')]),
    });
    scoreState.playerProfile!.stats = { matchesPlayed: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 7 };
    scoreState.playerProfile!.careerStats = { matchesPlayed: 100, goals: 30, assists: 15, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 7.2 };
    scoreState.trophies = [
      { id: 't1', title: 'Campeão da Libertadores 2026', category: 'cup', seasonYear: 2026, awardedTo: 'User' },
    ];

    const score = calculateCareerScore(scoreState);
    expect(score.breakdown.cups.points).toBe(0);
    expect(score.breakdown.internationals.points).toBe(18);
    expect(score.breakdown.individual.points).toBeGreaterThan(0);
  });

  it('scoutReport nunca gera posição inválida PON e todas funcionam em weightedOverall', () => {
    const attrs = { pace: 70, dribbling: 70, tackling: 70, defending: 70, attacking: 70, finishing: 70, passing: 70, positioning: 70, heading: 70, crossing: 70, shooting: 70, jumping: 70, playmaker: 70, elasticity: 70 };
    for (let w = 1; w <= 30; w++) {
      const list = scoutReport('club-seed', w, 3);
      for (const p of list) {
        expect(p.position).not.toBe('PON');
        expect(() => weightedOverall(p.position as Parameters<typeof weightedOverall>[0], attrs)).not.toThrow();
      }
    }
  });

  it('envelhecimento de veterano NPC sincroniza attributes junto com overall', () => {
    const vet = makeNpc('pl-vet', {
      age: 37,
      overall: 80,
      potential: 80,
      contractWeeks: 96,
    });
    const clubs = {
      'pl-1': makeClub('pl-1', 'PL', [vet, ...Array.from({ length: 18 }, (_, i) => makeNpc(`pl-${i}`, { contractWeeks: 96 }))]),
      'bra-a': makeClub('bra-a', 'A', [makeNpc('bra-1')]),
      'bra-b': makeClub('bra-b', 'B', [makeNpc('bra-2')]),
      'bra-c': makeClub('bra-c', 'C', [makeNpc('bra-3')]),
      'bra-d': makeClub('bra-d', 'D', [makeNpc('bra-4')]),
    };
    const { nextState } = processSeasonEnd(minimalState(clubs));
    const nextVet = nextState.clubs!['pl-1'].roster.find((p) => p.id === 'pl-vet')!;
    expect(nextVet.overall).toBeLessThan(80);
    expect(nextVet.attributes.finishing).toBeLessThan(75);
  });
});
