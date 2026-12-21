// Acesso/rebaixamento estrangeiro (pares 1ª/2ª divisão) na virada de
// temporada: troca exata, conservação de clubes por divisão, guardas de
// save antigo/divisão degenerada e calendário da temporada seguinte.
import { describe, expect, it } from 'vitest';
import { generateBrazilDatabase } from '@/data/brazilSeed';
import { generateEuropeanClubs } from '@/data/europeanLeaguesSeed';
import { generateGlobalClubs } from '@/data/globalLeaguesSeed';
import { applyRealWorldData } from '@/data/realWorldIntegration';
import { generateAnnualCalendar } from '@/engine/calendar';
import {
  computeForeignPromotionRelegation,
  FOREIGN_LEAGUE_PAIRS,
  processSeasonEnd,
} from '@/engine/seasonEnd';
import type {
  Club, CompetitionType, Division, Fixture, GameState, League, LeagueStanding,
} from '@/types/game';

function stubClub(id: string, division: Division): Club {
  return { id, name: `Clube ${id}`, shortName: id.toUpperCase(), division } as unknown as Club;
}

function stubLeague(division: Division, ids: string[]): League {
  const standings = ids.map((id) => ({
    clubId: id, clubName: `Clube ${id}`, shortName: id.toUpperCase(),
    played: 0, wins: 0, draws: 0, losses: 0,
    goalsFor: 0, goalsAgainst: 0, goalDifference: 0, points: 0,
  })) as LeagueStanding[];
  return { id: division, name: division, division, isProOnly: true, standings, fixtures: [] };
}

/** Todos contra todos: quem está antes na lista vence 2-0 (ordem final = lista). */
function orderedFixtures(ids: string[], competition: CompetitionType): Fixture[] {
  const fixtures: Fixture[] = [];
  ids.forEach((home, i) => {
    ids.forEach((away, j) => {
      if (i === j) return;
      fixtures.push({
        id: `${competition}-${home}-${away}`,
        week: 1, competition, homeClubId: home, awayClubId: away,
        homeGoals: i < j ? 2 : 0, awayGoals: i < j ? 0 : 2, isPlayed: true,
      } as Fixture);
    });
  });
  return fixtures;
}

const ids = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, i) => `${prefix}${i}`);

/** Mundo só com os pares estrangeiros, tamanhos próximos dos reais. */
function foreignWorld(sizes: Record<string, number>) {
  const clubs: Record<string, Club> = {};
  const leagues: Partial<Record<Division, League>> = {};
  const fixtures: Fixture[] = [];
  for (const pair of FOREIGN_LEAGUE_PAIRS) {
    const topIds = ids(`${pair.top.toLowerCase()}-`, sizes[pair.top] ?? 16);
    const secondIds = ids(`${pair.second.toLowerCase()}-`, sizes[pair.second] ?? 10);
    topIds.forEach((id) => { clubs[id] = stubClub(id, pair.top); });
    secondIds.forEach((id) => { clubs[id] = stubClub(id, pair.second); });
    leagues[pair.top] = stubLeague(pair.top, topIds);
    leagues[pair.second] = stubLeague(pair.second, secondIds);
    fixtures.push(
      ...orderedFixtures(topIds, pair.topCompetition),
      ...orderedFixtures(secondIds, pair.secondCompetition),
    );
  }
  return { clubs, leagues, fixtures };
}

const countByDivision = (clubs: Record<string, Club>) => {
  const counts = new Map<Division, number>();
  Object.values(clubs).forEach((c) => counts.set(c.division, (counts.get(c.division) || 0) + 1));
  return counts;
};

describe('computeForeignPromotionRelegation', () => {
  it('troca o padrão de cada liga: 3/3 Inglaterra, Espanha e Itália; 2/2 Alemanha e França', () => {
    const { clubs, leagues, fixtures } = foreignWorld({
      PL: 20, CHAMPIONSHIP: 12, LALIGA: 16, SEGUNDA_ESP: 10,
      SERIE_A_ITA: 16, SERIE_B_ITA: 10, BUNDESLIGA: 16, BUNDESLIGA_2: 8,
      LIGUE_1: 16, LIGUE_2: 7,
    });
    const swaps = computeForeignPromotionRelegation(leagues, fixtures, clubs);
    expect(swaps.map((s) => [s.pair.top, s.promotedIds.length, s.relegatedIds.length])).toEqual([
      ['PL', 3, 3], ['LALIGA', 3, 3], ['SERIE_A_ITA', 3, 3],
      ['BUNDESLIGA', 2, 2], ['LIGUE_1', 2, 2],
    ]);
    // Sobem os primeiros da 2ª, descem os últimos da 1ª (ordem forçada).
    for (const swap of swaps) {
      const topIds = leagues[swap.pair.top]!.standings.map((r) => r.clubId);
      const secondIds = leagues[swap.pair.second]!.standings.map((r) => r.clubId);
      expect(swap.promotedIds).toEqual(secondIds.slice(0, swap.pair.spots));
      expect(swap.relegatedIds).toEqual(topIds.slice(-swap.pair.spots));
    }
    // Conservação: aplicar a troca não muda o nº de clubes de nenhuma divisão.
    const before = countByDivision(clubs);
    const after = { ...clubs };
    for (const swap of swaps) {
      swap.promotedIds.forEach((id) => { after[id] = { ...after[id], division: swap.pair.top }; });
      swap.relegatedIds.forEach((id) => { after[id] = { ...after[id], division: swap.pair.second }; });
    }
    expect(countByDivision(after)).toEqual(before);
  });

  it('save antigo sem a liga ou sem jogos jogados: par não troca', () => {
    const { clubs, leagues, fixtures } = foreignWorld({});
    // Sem ligas estrangeiras na save.
    expect(computeForeignPromotionRelegation({}, fixtures, clubs)
      .every((s) => s.promotedIds.length === 0 && s.relegatedIds.length === 0)).toBe(true);
    expect(computeForeignPromotionRelegation(undefined, fixtures, clubs)
      .every((s) => s.promotedIds.length === 0)).toBe(true);
    // Tabela existe mas nenhum jogo da 2ª divisão foi jogado (tabela zerada).
    const semJogos = fixtures.filter((f) => f.competition !== 'championship');
    const swaps = computeForeignPromotionRelegation(leagues, semJogos, clubs);
    expect(swaps.find((s) => s.pair.top === 'PL')!.promotedIds).toEqual([]);
    expect(swaps.find((s) => s.pair.top === 'LALIGA')!.promotedIds).toHaveLength(3);
  });

  it('divisão pequena limita as vagas e conserva os tamanhos', () => {
    // Championship com 4: no máximo metade (2) sobe, 2 descem da PL.
    const { clubs, leagues, fixtures } = foreignWorld({ CHAMPIONSHIP: 4, LIGUE_2: 1 });
    const swaps = computeForeignPromotionRelegation(leagues, fixtures, clubs);
    const england = swaps.find((s) => s.pair.top === 'PL')!;
    expect(england.promotedIds).toHaveLength(2);
    expect(england.relegatedIds).toHaveLength(2);
    // Ligue 2 com 1 clube: ninguém sobe/desce.
    const france = swaps.find((s) => s.pair.top === 'LIGUE_1')!;
    expect(france.promotedIds).toEqual([]);
    expect(france.relegatedIds).toEqual([]);
  });

  it('linha de tabela de clube fora da divisão (save dessincronizada) é ignorada', () => {
    const { clubs, leagues, fixtures } = foreignWorld({});
    // Intruso em outra divisão lidera a tabela da Championship nos fixtures,
    // mas não pode subir: sobem os 3 primeiros clubes de verdade dela.
    clubs.intruso = stubClub('intruso', 'MUNDO');
    const champIds = leagues.CHAMPIONSHIP!.standings.map((r) => r.clubId);
    leagues.CHAMPIONSHIP = stubLeague('CHAMPIONSHIP', ['intruso', ...champIds]);
    const withIntruder = [
      ...fixtures.filter((f) => f.competition !== 'championship'),
      ...orderedFixtures(['intruso', ...champIds], 'championship'),
    ];
    const england = computeForeignPromotionRelegation(leagues, withIntruder, clubs)
      .find((s) => s.pair.top === 'PL')!;
    expect(england.promotedIds).toEqual(champIds.slice(0, 3));
    expect(england.promotedIds).not.toContain('intruso');
  });
});

describe('processSeasonEnd com mundo real', () => {
  function buildState(): GameState {
    const clubs = applyRealWorldData({
      ...generateBrazilDatabase().clubs,
      ...generateEuropeanClubs(),
      ...generateGlobalClubs(),
    });
    const cal = generateAnnualCalendar(clubs, 2026);
    return {
      mode: 'manager', generation: 1, seasonYear: 2026, currentWeek: 48,
      planTier: 'free', clubs, leagues: cal.leagues,
      copaDoBrasil: cal.copaDoBrasil, sub20Tournament: cal.sub20Tournament,
      allFixtures: cal.allFixtures, topScorers: {}, newsFeed: [], trophies: [],
      isGuest: true,
    } as unknown as GameState;
  }

  /**
   * Temporada "jogada" determinística: nas ligas estrangeiras quem está
   * antes na tabela inicial vence sempre (ordem final = ordem inicial);
   * o resto termina 1-0 pro mandante. Vagas de mata-mata ficam sem jogo,
   * como num save interrompido — o fim de temporada resolve com fallback.
   */
  function playSeason(state: GameState): GameState {
    const rank = new Map<string, number>();
    for (const pair of FOREIGN_LEAGUE_PAIRS) {
      for (const div of [pair.top, pair.second]) {
        state.leagues[div].standings.forEach((row, i) => rank.set(`${div}:${row.clubId}`, i));
      }
    }
    const foreignComp = new Map(
      FOREIGN_LEAGUE_PAIRS.flatMap((p) => [
        [p.topCompetition, p.top], [p.secondCompetition, p.second],
      ] as [CompetitionType, Division][]),
    );
    const allFixtures = state.allFixtures.map((f) => {
      if (!state.clubs[f.homeClubId] || !state.clubs[f.awayClubId]) return f;
      const div = foreignComp.get(f.competition);
      if (div && !f.stage) {
        const homeRank = rank.get(`${div}:${f.homeClubId}`) ?? 99;
        const awayRank = rank.get(`${div}:${f.awayClubId}`) ?? 99;
        return {
          ...f, isPlayed: true,
          homeGoals: homeRank < awayRank ? 2 : 0,
          awayGoals: homeRank < awayRank ? 0 : 2,
        };
      }
      return { ...f, isPlayed: true, homeGoals: 1, awayGoals: 0 };
    });
    return { ...state, allFixtures };
  }

  it('estrangeiro sobe/desce, tamanhos conservados e calendário seguinte já vem trocado (2 viradas)', () => {
    let state = buildState();
    for (let turn = 0; turn < 2; turn++) {
      const beforeCounts = countByDivision(state.clubs);
      const expected = FOREIGN_LEAGUE_PAIRS.map((pair) => ({
        pair,
        promoted: state.leagues[pair.second].standings
          .slice(0, pair.spots).map((r) => r.clubId),
        relegated: state.leagues[pair.top].standings
          .slice(-pair.spots).map((r) => r.clubId),
      }));

      const { summary, nextState } = processSeasonEnd(playSeason(state));
      const nextClubs = nextState.clubs!;
      const nextLeagues = nextState.leagues!;

      // Nenhum clube some, duplica ou muda o tamanho de qualquer divisão.
      expect(Object.keys(nextClubs).sort()).toEqual(Object.keys(state.clubs).sort());
      expect(countByDivision(nextClubs)).toEqual(beforeCounts);

      for (const { pair, promoted, relegated } of expected) {
        expect(promoted.length, pair.top).toBe(pair.spots);
        promoted.forEach((id) => expect(nextClubs[id].division).toBe(pair.top));
        relegated.forEach((id) => expect(nextClubs[id].division).toBe(pair.second));
        // Calendário da temporada seguinte: tabela e fixtures da 1ª divisão
        // já trazem os promovidos e não trazem os rebaixados (e vice-versa).
        const topTable = nextLeagues[pair.top].standings.map((r) => r.clubId);
        const secondTable = nextLeagues[pair.second].standings.map((r) => r.clubId);
        promoted.forEach((id) => {
          expect(topTable).toContain(id);
          expect(secondTable).not.toContain(id);
        });
        relegated.forEach((id) => {
          expect(secondTable).toContain(id);
          expect(topTable).not.toContain(id);
        });
        const topFixtureClubs = new Set(
          (nextState.allFixtures || [])
            .filter((f) => f.competition === pair.topCompetition)
            .flatMap((f) => [f.homeClubId, f.awayClubId]),
        );
        promoted.forEach((id) => expect(topFixtureClubs.has(id)).toBe(true));
        relegated.forEach((id) => expect(topFixtureClubs.has(id)).toBe(false));
        // Resumo da temporada registra a troca (chaves aditivas).
        expect(summary.promoted[`para${pair.top}`])
          .toEqual(promoted.map((id) => state.clubs[id].name));
        expect(summary.relegated[`para${pair.second}`])
          .toEqual(relegated.map((id) => state.clubs[id].name));
      }
      expect((nextState.newsFeed || []).some((n) => n.headline.includes('Sobe e desce na Europa')))
        .toBe(true);

      state = { ...state, ...nextState } as GameState;
    }
  }, 60000);
});
