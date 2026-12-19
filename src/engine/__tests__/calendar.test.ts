// União dos testes dos itens 1-2 (mundo limpo 466 + Sub-20 semana 1) com os
// do item 3 (temporada de 48 semanas, copas vivas, campeão real).
import { describe, expect, it } from 'vitest';
import { generateBrazilDatabase } from '@/data/brazilSeed';
import { generateEuropeanClubs } from '@/data/europeanLeaguesSeed';
import { generateGlobalClubs } from '@/data/globalLeaguesSeed';
import { applyRealWorldData } from '@/data/realWorldIntegration';
import {
  competitionChampion,
  findNextUserFixture,
  generateAnnualCalendar,
  isSlotId,
  recomputeStandings,
  SEASON_WEEKS,
  tieWinner,
} from '@/engine/calendar';
import { simulateWeekMatches } from '@/engine/quickSim';
import { processSeasonEnd } from '@/engine/seasonEnd';
import { REAL_COMPETITIONS, REAL_YOUTH_BASES } from '@/data/realWorldSeed';
import type { Club, Division, Fixture, GameState } from '@/types/game';

function buildWorld() {
  return applyRealWorldData({
    ...generateBrazilDatabase().clubs,
    ...generateEuropeanClubs(),
    ...generateGlobalClubs(),
  });
}

const clubs = buildWorld();
const cal = generateAnnualCalendar(clubs, 2026);

const clubFixtures = (fixtures: Fixture[], clubId: string, youth: boolean) =>
  fixtures.filter(
    (f) =>
      (f.homeClubId === clubId || f.awayClubId === clubId) &&
      (youth ? f.isYouth || f.competition === 'sub_20' : !f.isYouth)
  );

describe('Sub-20 com todas as bases brasileiras', () => {
  it('clube da Série D (caminho free) tem partida Sub-20 na semana 1', () => {
    const serieD = Object.values(clubs).filter((c) => c.division === 'D');
    expect(serieD).toHaveLength(96);
    for (const club of serieD) {
      const week1 = clubFixtures(cal.allFixtures, club.id, true).filter((f) => f.week === 1);
      expect(week1, `${club.name} sem jogo Sub-20 na semana 1`).toHaveLength(1);
      expect(week1[0].competition).toBe('sub_20');
      expect(week1[0].division).toBe('D');
      // Adversário também é base da Série D
      const opponentId = week1[0].homeClubId === club.id ? week1[0].awayClubId : week1[0].homeClubId;
      expect(clubs[opponentId]?.division).toBe('D');
    }
  });

  it('toda base A/B/C/D joga nas semanas 1-14 (14 partidas, sem semana morta)', () => {
    const brClubs = Object.values(clubs).filter((c) => ['A', 'B', 'C', 'D'].includes(c.division));
    expect(brClubs).toHaveLength(156);
    expect(cal.sub20Tournament.standings).toHaveLength(156);
    for (const club of brClubs) {
      const weeks = clubFixtures(cal.allFixtures, club.id, true)
        .map((f) => f.week)
        .sort((a, b) => a - b);
      expect(weeks, `${club.name} (${club.division})`).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    }
  });
});

describe('partida do usuário na semana 1 em todos os caminhos', () => {
  it('profissional/treinador: todo clube de divisão par joga na semana 1', () => {
    const oddDivisions = new Set(['MLS', 'LIGUE_2']); // 15 e 7 clubes: 1 folga/rodada
    // Copas com calendário próprio (item 3): Mundial de Seleções começa na
    // semana 8 e a Champions (EUROPA) na 4 — fora da garantia de semana 1
    // das ligas/base; o dashboard aponta a próxima partida do clube.
    const cupDivisions = new Set(['SELECOES', 'EUROPA']);
    for (const club of Object.values(clubs)) {
      if (oddDivisions.has(club.division) || cupDivisions.has(club.division)) continue;
      const week1 = clubFixtures(cal.allFixtures, club.id, false).filter((f) => f.week === 1);
      expect(week1.length, `${club.name} (${club.division}) sem jogo na semana 1`).toBeGreaterThanOrEqual(1);
    }
    // Mundial de Seleções: primeira rodada na semana 8 (calendário do item 3).
    const selecoesWeeks = cal.allFixtures
      .filter((f) => f.competition === 'selecoes')
      .map((f) => f.week);
    expect(Math.min(...selecoesWeeks)).toBe(8);
  });

  it('divisão ímpar: clube de folga na semana 1 ganha partida ao ser o clube do usuário', () => {
    for (const division of ['MLS', 'LIGUE_2'] as const) {
      const divClubs = Object.values(clubs).filter((c) => c.division === division);
      const byeClub = divClubs.find(
        (club) => clubFixtures(cal.allFixtures, club.id, false).every((f) => f.week !== 1)
      );
      expect(byeClub, `${division} deveria ter um clube de folga na semana 1`).toBeDefined();

      const userCal = generateAnnualCalendar(clubs, 2026, {
        userClubId: byeClub!.id,
        isYouthTeam: false,
      });
      const week1 = clubFixtures(userCal.allFixtures, byeClub!.id, false).filter((f) => f.week === 1);
      expect(week1).toHaveLength(1);
      // Troca de rodada não cria jogo dobrado: ninguém joga 2x na semana 1 ou 2
      for (const week of [1, 2]) {
        const playing = userCal.allFixtures
          .filter((f) => f.week === week && f.division === division && !f.isYouth)
          .flatMap((f) => [f.homeClubId, f.awayClubId]);
        expect(new Set(playing).size).toBe(playing.length);
      }
      // IDs de fixture continuam únicos após a troca
      const ids = userCal.allFixtures.map((f) => f.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it('jovem da Série D com userClubId: semana 1 é Sub-20 contra base da D', () => {
    const dClub = Object.values(clubs).find((c) => c.division === 'D')!;
    const userCal = generateAnnualCalendar(clubs, 2026, { userClubId: dClub.id, isYouthTeam: true });
    const next = findNextUserFixture(userCal.allFixtures, dClub.id, true, 1);
    expect(next?.week).toBe(1);
    expect(next?.competition).toBe('sub_20');
  });
});

describe('findNextUserFixture (dashboard)', () => {
  it('mostra partida do usuário, nunca de outro clube', () => {
    const dClub = Object.values(clubs).find((c) => c.division === 'D')!;
    const next = findNextUserFixture(cal.allFixtures, dClub.id, true, 1);
    expect(next).toBeDefined();
    expect([next!.homeClubId, next!.awayClubId]).toContain(dClub.id);
    expect(next!.week).toBe(1);
  });

  it('sem jogo na semana atual, aponta a próxima do clube (não a de outro)', () => {
    // Semana 20: Sub-20 já acabou (semanas 1-14); próxima do jovem não existe
    // na base — retorna undefined em vez de confronto alheio.
    const dClub = Object.values(clubs).find((c) => c.division === 'D')!;
    expect(findNextUserFixture(cal.allFixtures, dClub.id, true, 20)).toBeUndefined();
    // Profissional da D: grupo de 6, 10 rodadas; na semana 5 tem jogo próprio
    const senior = findNextUserFixture(cal.allFixtures, dClub.id, false, 5);
    expect(senior).toBeDefined();
    expect([senior!.homeClubId, senior!.awayClubId]).toContain(dClub.id);
  });
});

function stubClub(id: string, division: Division, strength = 70): Club {
  const roster = Array.from({ length: 16 }, (_, i) => ({
    id: `${id}-p${i}`,
    name: `${id} jogador ${i}`,
    age: 25,
    position: i === 0 ? 'GOL' : i < 5 ? 'ZAG' : i < 11 ? 'MC' : 'ATA',
    attributes: {},
    overall: strength + ((i * 7) % 9) - 4,
    potential: strength + 5,
    energy: 100,
    morale: 70,
    marketValue: 1000000,
    wage: 10000,
    contractWeeks: 96,
    isYouth: false,
    jerseyNumber: i + 1,
    stats: { goals: 0, assists: 0, matches: 0, averageRating: 6.5 },
  }));
  return {
    id,
    name: `Clube ${id}`,
    shortName: id.slice(0, 3).toUpperCase(),
    primaryColor: '#10b981',
    secondaryColor: '#ffffff',
    division,
    reputation: strength,
    budget: 10000000,
    wageBudget: 1000000,
    stadiumName: `Estádio ${id}`,
    stadiumCapacity: 20000,
    fanBase: 100000,
    roster,
    youthRoster: roster.map((p) => ({ ...p, id: `${p.id}-y`, isYouth: true })),
    lineup: roster.slice(0, 11).map((p) => p.id),
  } as unknown as Club;
}

/** Mundo limpo: A/B/C=20, D=96, seleções=48, continentais por referência. */
function buildCleanWorld(bCount = 20, cCount = 20) {
  const clubs: Record<string, Club> = {};
  const add = (id: string, div: Division, strength?: number) => {
    if (!clubs[id]) clubs[id] = stubClub(id, div, strength);
  };
  for (let i = 0; i < 20; i++) add(`a${i}`, 'A', 82 - i);
  for (let i = 0; i < bCount; i++) add(`b${i}`, 'B', 72 - (i % 20));
  for (let i = 0; i < cCount; i++) add(`c${i}`, 'C', 62 - (i % 20));
  for (let i = 0; i < 96; i++) add(`d${i}`, 'D', 55 - (i % 15));
  for (let i = 0; i < 48; i++) add(`sel${i}`, 'SELECOES', 85 - (i % 25));
  // Bases Sub-20 reais + participantes continentais precisam existir.
  REAL_YOUTH_BASES.forEach(([id], i) => add(id, i < 8 ? 'A' : 'B', 75));
  // Garante A/B exatamente no tamanho pedido mesmo com as bases.
  const trim = (div: Division, size: number) => {
    const ids = Object.values(clubs).filter((c) => c.division === div).map((c) => c.id);
    ids.slice(size).forEach((id) => { clubs[id] = { ...clubs[id], division: 'MUNDO' }; });
  };
  trim('A', 20);
  trim('B', bCount);
  REAL_COMPETITIONS['champions-league'].forEach((id, i) => add(id, 'MUNDO', 88 - (i % 15)));
  REAL_COMPETITIONS['libertadores'].forEach((id, i) => add(id, 'MUNDO', 84 - (i % 15)));
  return clubs;
}

function stubState(clubs: Record<string, Club>): GameState {
  const cal = generateAnnualCalendar(clubs, 2026);
  return {
    mode: 'manager',
    generation: 1,
    seasonYear: 2026,
    currentWeek: 1,
    planTier: 'free',
    clubs,
    leagues: cal.leagues,
    copaDoBrasil: cal.copaDoBrasil,
    sub20Tournament: cal.sub20Tournament,
    allFixtures: cal.allFixtures,
    topScorers: {},
    newsFeed: [],
    trophies: [],
    isGuest: true,
  } as unknown as GameState;
}

function simulateSeason(state: GameState): GameState {
  let current = state;
  for (let week = 1; week <= SEASON_WEEKS; week++) {
    const sim = simulateWeekMatches({ ...current, currentWeek: week });
    current = {
      ...current,
      currentWeek: week + 1,
      allFixtures: sim.updatedFixtures,
      leagues: sim.updatedLeagues,
      sub20Tournament: sim.updatedSub20,
      copaDoBrasil: sim.updatedCopa,
      topScorers: sim.updatedTopScorers,
    };
  }
  return current;
}

describe('calendário de 48 semanas (mundo limpo A/B/C=20, D=96)', () => {
  const clubs = buildCleanWorld();
  const cal = generateAnnualCalendar(clubs, 2026);

  it('toda competição cabe nas 48 semanas', () => {
    expect(cal.allFixtures.length).toBeGreaterThan(0);
    for (const f of cal.allFixtures) {
      expect(f.week, f.id).toBeGreaterThanOrEqual(1);
      expect(f.week, f.id).toBeLessThanOrEqual(SEASON_WEEKS);
    }
    // Semana 48 tem jogo (final do Mundial de Seleções).
    expect(cal.allFixtures.some((f) => f.week === 48 && f.competition === 'selecoes' && f.stage === 'final')).toBe(true);
  });

  it('Séries A/B/C: turno+returno completo de 38 rodadas', () => {
    for (const div of ['A', 'B', 'C'] as const) {
      const fixtures = cal.leagues[div].fixtures;
      expect(new Set(fixtures.map((f) => f.week)).size).toBe(38);
      const gamesPerTeam = new Map<string, number>();
      fixtures.forEach((f) => {
        gamesPerTeam.set(f.homeClubId, (gamesPerTeam.get(f.homeClubId) || 0) + 1);
        gamesPerTeam.set(f.awayClubId, (gamesPerTeam.get(f.awayClubId) || 0) + 1);
      });
      expect([...gamesPerTeam.values()]).toEqual(Array(20).fill(38));
    }
  });

  it('formatos de grupos + mata-mata: D, Champions, Libertadores, Seleções, Copa', () => {
    const count = (comp: string, stage?: string) =>
      cal.allFixtures.filter((f) => f.competition === comp && (!stage || f.stage === stage)).length;
    // Série D: 16 grupos de 6 (10 rodadas) + mata-mata ida/volta
    expect(count('serie_d', 'grupo')).toBe(16 * 30);
    expect(count('serie_d', '16avos')).toBe(32);
    expect(count('serie_d', 'final')).toBe(2);
    // Champions/Libertadores: 8 grupos de 4 + mata-mata, final única
    for (const comp of ['champions_league', 'libertadores']) {
      expect(count(comp, 'grupo')).toBe(8 * 12);
      expect(count(comp, 'oitavas')).toBe(16);
      expect(count(comp, 'final')).toBe(1);
    }
    // Seleções: 12 grupos de 4 turno único + mata-mata jogo único
    expect(count('selecoes', 'grupo')).toBe(12 * 6);
    expect(count('selecoes', '16avos')).toBe(16);
    expect(count('selecoes', 'final')).toBe(1);
    // Copa do Brasil: 16 clubes ida/volta em todas as fases
    expect(count('copa_brasil', 'oitavas')).toBe(16);
    expect(count('copa_brasil', 'final')).toBe(2);
    // Sub-20 (itens 1-2 prevalecem sobre as 20 bases do item 3): todas as
    // 156 bases A/B/C/D, semanas 1-14.
    expect(cal.sub20Tournament.standings).toHaveLength(156);
    expect([...new Set(cal.sub20Tournament.fixtures.map((f) => f.week))].sort((a, b) => a - b))
      .toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    // Chaveamento nasce com vagas rotuladas, não com finalista pré-definido
    const copaFinal = cal.copaDoBrasil.fixtures.filter((f) => f.stage === 'final');
    expect(copaFinal.every((f) => isSlotId(f.homeClubId) && isSlotId(f.awayClubId))).toBe(true);
    expect(copaFinal[0].homeSlotLabel).toContain('Vencedor');
  });

  it('divisão inflada de save antigo (B/C=32) fecha em turno único dentro da temporada', () => {
    const inflated = generateAnnualCalendar(buildCleanWorld(32, 32), 2026);
    for (const div of ['B', 'C'] as const) {
      const fixtures = inflated.leagues[div].fixtures;
      expect(Math.max(...fixtures.map((f) => f.week))).toBeLessThanOrEqual(SEASON_WEEKS);
      const games = new Map<string, number>();
      fixtures.forEach((f) => {
        games.set(f.homeClubId, (games.get(f.homeClubId) || 0) + 1);
        games.set(f.awayClubId, (games.get(f.awayClubId) || 0) + 1);
      });
      expect([...games.values()]).toEqual(Array(32).fill(31));
    }
    expect(Math.max(...inflated.allFixtures.map((f) => f.week))).toBeLessThanOrEqual(SEASON_WEEKS);
  });
});

describe('temporada simulada de ponta a ponta', () => {
  const clubs = buildCleanWorld();
  const final = simulateSeason(stubState(clubs));

  it('48 semanas: todos os fixtures jogados, inclusive a semana 48', () => {
    const unplayed = final.allFixtures.filter((f) => !f.isPlayed);
    expect(unplayed).toEqual([]);
    expect(final.allFixtures.filter((f) => f.week === 48).every((f) => f.isPlayed)).toBe(true);
    // Nenhuma vaga de mata-mata sobrou sem clube real.
    expect(final.allFixtures.some((f) => isSlotId(f.homeClubId) || isSlotId(f.awayClubId))).toBe(false);
  });

  it('tabela completa antes do título: A/B/C com 38 jogos por clube', () => {
    for (const div of ['A', 'B', 'C'] as const) {
      const comp = div === 'A' ? 'serie_a' : div === 'B' ? 'serie_b' : 'serie_c';
      const table = recomputeStandings(final.leagues[div].standings, final.allFixtures, comp);
      expect(table.every((row) => row.played === 38)).toBe(true);
      // Tabela da store bate com a recalculada (sem dessincronia).
      expect(final.leagues[div].standings[0].clubId).toBe(table[0].clubId);
      expect(final.leagues[div].standings[0].points).toBe(table[0].points);
    }
  });

  it('copas e continentais terminam com campeão real simulado', () => {
    for (const comp of ['copa_brasil', 'champions_league', 'libertadores', 'selecoes', 'serie_d'] as const) {
      const champion = competitionChampion(final.allFixtures, comp);
      expect(champion, comp).toBeDefined();
      expect(clubs[champion!.winnerId], comp).toBeDefined();
      expect(champion!.winnerId).not.toBe(champion!.loserId);
    }
    // Copa sincronizada na cópia que a UI lê, com campeão gravado.
    expect(final.copaDoBrasil.currentStage).toBe('encerrado');
    expect(final.copaDoBrasil.championClubId)
      .toBe(competitionChampion(final.allFixtures, 'copa_brasil')!.winnerId);
    expect(final.copaDoBrasil.fixtures.every((f) => f.isPlayed)).toBe(true);
  });

  it('fim de temporada: campeões e acessos saem dos resultados reais', () => {
    const { summary, nextState } = processSeasonEnd(final);
    const copaChampion = competitionChampion(final.allFixtures, 'copa_brasil')!;
    expect(summary.champions.copa).toBe(clubs[copaChampion.winnerId].name);
    expect(summary.champions.championsLeague)
      .toBe(clubs[competitionChampion(final.allFixtures, 'champions_league')!.winnerId].name);
    expect(summary.champions.libertadores)
      .toBe(clubs[competitionChampion(final.allFixtures, 'libertadores')!.winnerId].name);
    expect(summary.champions.selecoes)
      .toBe(clubs[competitionChampion(final.allFixtures, 'selecoes')!.winnerId].name);
    expect(summary.champions.serieD)
      .toBe(clubs[competitionChampion(final.allFixtures, 'serie_d')!.winnerId].name);
    // Acesso da D = 4 semifinalistas; nova temporada começa na semana 1.
    expect(summary.promoted.paraSerieC).toHaveLength(4);
    expect(nextState.currentWeek).toBe(1);
    expect(nextState.seasonYear).toBe(2027);
    expect(Math.max(...(nextState.allFixtures || []).map((f) => f.week)))
      .toBeLessThanOrEqual(SEASON_WEEKS);
  });
});

describe('save antigo preservado: fim de temporada completa o que faltou', () => {
  it('campeão da Copa é o vencedor da final, nunca o campeão da Série A por fallback', () => {
    const clubs = buildCleanWorld();
    const state = stubState(clubs);
    // Simula só até a semana 20 e força um desfecho conhecido na Copa:
    // final entre dois clubes específicos, vencedor diferente do líder da A.
    let current = state;
    for (let week = 1; week <= 20; week++) {
      const sim = simulateWeekMatches({ ...current, currentWeek: week });
      current = {
        ...current,
        currentWeek: week + 1,
        allFixtures: sim.updatedFixtures,
        leagues: sim.updatedLeagues,
        sub20Tournament: sim.updatedSub20,
        copaDoBrasil: sim.updatedCopa,
        topScorers: sim.updatedTopScorers,
      };
    }
    // Campeão forçado vem da Série B: impossível ser o campeão da Série A.
    const copaFinalists = current.allFixtures
      .filter((f) => f.competition === 'copa_brasil' && f.stage === 'oitavas' && f.leg === 1)
      .flatMap((f) => [f.homeClubId, f.awayClubId])
      .filter((id) => clubs[id]?.division === 'B');
    const forcedChampion = copaFinalists[0];
    const forcedRunnerUp = copaFinalists[1];
    // Reescreve a final da Copa com placar decidido e deixa o resto pendente:
    // o fim de temporada precisa completar a temporada sem trocar o campeão.
    const fixtures = current.allFixtures.map((f) => {
      if (f.competition === 'copa_brasil' && f.stage === 'final') {
        return f.leg === 1
          ? { ...f, homeClubId: forcedChampion, awayClubId: forcedRunnerUp, homeGoals: 3, awayGoals: 0, isPlayed: true }
          : { ...f, homeClubId: forcedRunnerUp, awayClubId: forcedChampion, homeGoals: 1, awayGoals: 1, isPlayed: true };
      }
      return f;
    });
    const { summary } = processSeasonEnd({ ...current, allFixtures: fixtures });
    expect(summary.champions.copa).toBe(clubs[forcedChampion].name);
    expect(summary.champions.copa).not.toBe(summary.champions.serieA);
  }, 30000);

  it('confronto empatado decide nos pênaltis e grava o vencedor', () => {
    const clubs = buildCleanWorld();
    const state = stubState(clubs);
    const finalTie = state.allFixtures.find(
      (f) => f.competition === 'selecoes' && f.stage === 'final',
    )!;
    const fixtures = state.allFixtures.map((f) => (f.id === finalTie.id
      ? { ...f, homeClubId: 'sel0', awayClubId: 'sel1', homeGoals: 1, awayGoals: 1, isPlayed: true }
      : f));
    const result = tieWinner(fixtures, finalTie.tieId!);
    expect(result?.penalties).toBe(true);
    expect(['sel0', 'sel1']).toContain(result?.winnerId);
  });
});
