// ==============================================================================
// BOLA NA REDE: CARREIRA - ANNUAL CALENDAR & FIXTURES GENERATOR (src/engine/calendar.ts)
// ==============================================================================

import { 
  Club, 
  Division, 
  League, 
  LeagueStanding, 
  Fixture, 
  CopaDoBrasil, 
  Sub20Tournament, 
  CompetitionType 
} from '@/types/game';
import { REAL_COMPETITIONS, REAL_YOUTH_BASES } from '@/data/realWorldSeed';

/**
 * Gera confrontos no formato Round Robin (todos contra todos em turno e returno)
 */
function generateRoundRobinFixtures(
  teamIds: string[],
  competition: CompetitionType,
  division?: Division,
  startWeek: number = 1,
  weeksInterval: number = 1
): Fixture[] {
  const n = teamIds.length;
  const isOdd = n % 2 !== 0;
  const teams = isOdd ? [...teamIds, 'BYE'] : [...teamIds];
  const totalTeams = teams.length;
  const rounds = totalTeams - 1;
  const half = totalTeams / 2;

  const fixturesTurno: Fixture[] = [];
  const currentTeams = [...teams];

  for (let r = 0; r < rounds; r++) {
    const currentWeek = startWeek + (r * weeksInterval);

    for (let i = 0; i < half; i++) {
      const home = currentTeams[i];
      const away = currentTeams[totalTeams - 1 - i];

      if (home !== 'BYE' && away !== 'BYE') {
        fixturesTurno.push({
          id: `fix-${competition}-w${currentWeek}-${home}-${away}`,
          week: currentWeek,
          competition,
          division,
          homeClubId: r % 2 === 0 ? home : away,
          awayClubId: r % 2 === 0 ? away : home,
          isPlayed: false,
          isYouth: competition === 'sub_20',
        });
      }
    }

    // Rotaciona times mantendo o primeiro fixo
    const fixed = currentTeams[0];
    const rest = currentTeams.slice(1);
    rest.unshift(rest.pop()!);
    currentTeams[0] = fixed;
    for (let k = 0; k < rest.length; k++) {
      currentTeams[k + 1] = rest[k];
    }
  }

  // Returno com mando invertido
  const fixturesReturno: Fixture[] = fixturesTurno.map((f, idx) => {
    const returnoWeek = startWeek + ((rounds + Math.floor(idx / half)) * weeksInterval);
    return {
      id: `fix-${competition}-w${returnoWeek}-${f.awayClubId}-${f.homeClubId}`,
      week: returnoWeek,
      competition,
      division,
      homeClubId: f.awayClubId,
      awayClubId: f.homeClubId,
      isPlayed: false,
      isYouth: f.isYouth,
    };
  });

  return [...fixturesTurno, ...fixturesReturno];
}

/**
 * Cria o calendário anual completo do futebol brasileiro
 */
export function generateAnnualCalendar(
  clubs: Record<string, Club>,
  seasonYear: number
): {
  leagues: Record<Division, League>;
  copaDoBrasil: CopaDoBrasil;
  sub20Tournament: Sub20Tournament;
  allFixtures: Fixture[];
} {
  const divisions: Division[] = [
    'A', 'B', 'C', 'D', 'EUROPA',
    'PL', 'CHAMPIONSHIP',
    'LALIGA', 'SEGUNDA_ESP',
    'SERIE_A_ITA', 'SERIE_B_ITA',
    'BUNDESLIGA', 'BUNDESLIGA_2',
    'LIGUE_1', 'LIGUE_2',
    'MLS', 'SAUDI_PRO',
    'PORTUGAL', 'HOLANDA', 'ARGENTINA', 'MEXICO', 'SELECOES', 'MUNDO'
  ];

  const LEAGUE_METADATA: Record<Division, { name: string; comp: CompetitionType; isPro: boolean; id: string }> = {
    A: { name: 'Brasileirão Série A', comp: 'serie_a', isPro: true, id: 'brasileirao-serie-a' },
    B: { name: 'Brasileirão Série B', comp: 'serie_b', isPro: true, id: 'brasileirao-serie-b' },
    C: { name: 'Brasileirão Série C', comp: 'serie_c', isPro: true, id: 'brasileirao-serie-c' },
    D: { name: 'Brasileirão Série D', comp: 'serie_d', isPro: false, id: 'brasileirao-serie-d' },
    EUROPA: { name: 'UEFA Champions League', comp: 'champions_league', isPro: true, id: 'uefa-champions-league' },
    PL: { name: 'Premier League (Inglaterra)', comp: 'premier_league', isPro: true, id: 'premier-league' },
    CHAMPIONSHIP: { name: 'EFL Championship (Inglaterra B)', comp: 'championship', isPro: true, id: 'efl-championship' },
    LALIGA: { name: 'La Liga EA Sports (Espanha)', comp: 'la_liga', isPro: true, id: 'la-liga' },
    SEGUNDA_ESP: { name: 'La Liga Hypermotion (Espanha B)', comp: 'segunda_division', isPro: true, id: 'la-liga-2' },
    SERIE_A_ITA: { name: 'Serie A Enilive (Itália)', comp: 'serie_a_ita', isPro: true, id: 'serie-a-ita' },
    SERIE_B_ITA: { name: 'Serie BKT (Itália B)', comp: 'serie_b_ita', isPro: true, id: 'serie-b-ita' },
    BUNDESLIGA: { name: 'Bundesliga (Alemanha)', comp: 'bundesliga', isPro: true, id: 'bundesliga' },
    BUNDESLIGA_2: { name: '2. Bundesliga (Alemanha B)', comp: 'bundesliga_2', isPro: true, id: '2-bundesliga' },
    LIGUE_1: { name: 'Ligue 1 McDonald\'s (França)', comp: 'ligue_1', isPro: true, id: 'ligue-1' },
    LIGUE_2: { name: 'Ligue 2 BKT (França B)', comp: 'ligue_2', isPro: true, id: 'ligue-2' },
    MLS: { name: 'MLS (Major League Soccer • EUA)', comp: 'mls', isPro: true, id: 'major-league-soccer' },
    SAUDI_PRO: { name: 'Saudi Pro League (Liga Saudita)', comp: 'saudi_pro', isPro: true, id: 'saudi-pro-league' },
    PORTUGAL: { name: 'Primeira Liga (Portugal)', comp: 'primeira_liga_pt', isPro: true, id: 'primeira-liga-pt' },
    HOLANDA: { name: 'Eredivisie (Holanda)', comp: 'eredivisie_nl', isPro: true, id: 'eredivisie-nl' },
    ARGENTINA: { name: 'Liga Profesional Argentina', comp: 'argentina_primera', isPro: true, id: 'argentina-primera' },
    MEXICO: { name: 'Liga MX (México)', comp: 'liga_mx', isPro: true, id: 'liga-mx' },
    SELECOES: { name: 'Mundial de Seleções', comp: 'selecoes', isPro: true, id: 'mundial-selecoes' },
    MUNDO: { name: 'Clubes do Mundo (Champions/Libertadores)', comp: 'mundo', isPro: true, id: 'clubes-do-mundo' },
  };

  const leagues = {} as Record<Division, League>;
  const allFixtures: Fixture[] = [];

  // 1. GERAR TODAS AS LIGAS (BRASIL SÉRIES A, B, C, D + LIGAS EUROPEIAS A e B)
  divisions.forEach((div) => {
    const divClubs = div === 'EUROPA'
      ? (REAL_COMPETITIONS['champions-league'] || []).map((id) => clubs[id]).filter(Boolean)
      : Object.values(clubs).filter((c) => c.division === div);
    const divTeamIds = divClubs.map((c) => c.id);

    const standings: LeagueStanding[] = divClubs.map((club) => ({
      clubId: club.id,
      clubName: club.name,
      shortName: club.shortName,
      primaryColor: club.primaryColor,
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      goalDifference: 0,
      points: 0,
    }));

    const meta = LEAGUE_METADATA[div] || {
      name: `Liga ${div}`,
      comp: `serie_${div.toLowerCase()}` as CompetitionType,
      isPro: true,
      id: `liga-${div.toLowerCase()}`
    };

    // Série D (96) em 16 grupos de 6 e Seleções (48) em 12 grupos de 4:
    // formato real e fixtures/save sob controle.
    const groupSize = div === 'D' ? 6 : div === 'SELECOES' ? 4 : divTeamIds.length;
    const fixtures: Fixture[] = [];
    for (let g = 0; g < divTeamIds.length; g += groupSize) {
      const group = divTeamIds.slice(g, g + groupSize);
      const groupFixtures = generateRoundRobinFixtures(group, meta.comp, div, 1, 1);
      fixtures.push(...(groupSize < divTeamIds.length
        ? groupFixtures.filter((f) => f.week <= (group.length - 1) * 2)
        : groupFixtures));
    }

    leagues[div] = {
      id: meta.id,
      name: meta.name,
      division: div,
      isProOnly: meta.isPro,
      standings,
      fixtures,
    };

    allFixtures.push(...fixtures);
  });

  // 2. GERAR TORNEIO DE BASE SUB-20 (Copinha de Base - Semanas 1 a 12)
  // Reúne 12 clubes das divisões para a competição de base
  const youthClubs = REAL_YOUTH_BASES.map(([id]) => clubs[id]).filter(Boolean).length >= 12
    ? REAL_YOUTH_BASES.map(([id]) => clubs[id]).filter(Boolean)
    : Object.values(clubs).slice(0, 12);
  const youthTeamIds = youthClubs.map((c) => c.id);

  const sub20Standings: LeagueStanding[] = youthClubs.map((club) => ({
    clubId: club.id,
    clubName: `${club.name} (Sub-20)`,
    shortName: club.shortName,
    primaryColor: club.primaryColor,
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDifference: 0,
    points: 0,
  }));

  const sub20Fixtures = generateRoundRobinFixtures(youthTeamIds, 'sub_20', undefined, 1, 1).filter(
    (f) => f.week <= 12
  );

  const sub20Tournament: Sub20Tournament = {
    id: `copinha-sub20-${seasonYear}`,
    name: `Copinha + Brasileiro Sub-20`,
    standings: sub20Standings,
    fixtures: sub20Fixtures,
  };

  allFixtures.push(...sub20Fixtures);

  // 2b. LIBERTADORES (32 clubes principais por referência, 8 grupos de 4)
  const libertadoresIds = (REAL_COMPETITIONS['libertadores'] || []).filter((id) => clubs[id]);
  for (let g = 0; g < libertadoresIds.length; g += 4) {
    allFixtures.push(...generateRoundRobinFixtures(libertadoresIds.slice(g, g + 4), 'libertadores', undefined, 6, 3)
      .filter((f) => f.week <= 6 + 3 * 3));
  }

  // 3. GERAR COPA DO BRASIL (Mata-Mata com 16 clubes selecionados das 4 divisões)
  // 8 da Série A, 4 da B, 2 da C, 2 da D
  const serieAClubs = Object.values(clubs).filter((c) => c.division === 'A').slice(0, 8);
  const serieBClubs = Object.values(clubs).filter((c) => c.division === 'B').slice(0, 4);
  const serieCClubs = Object.values(clubs).filter((c) => c.division === 'C').slice(0, 2);
  const serieDClubs = Object.values(clubs).filter((c) => c.division === 'D').slice(0, 2);

  const copaTeams = [...serieAClubs, ...serieBClubs, ...serieCClubs, ...serieDClubs];

  // Oitavas de final (Semana 10 e 15)
  const oitavasFixtures: Fixture[] = [];
  for (let i = 0; i < 8; i++) {
    const home = copaTeams[i].id;
    const away = copaTeams[15 - i].id;
    oitavasFixtures.push(
      {
        id: `copa-oitavas-ida-${i}`,
        week: 10,
        competition: 'copa_brasil',
        stage: 'oitavas',
        homeClubId: home,
        awayClubId: away,
        isPlayed: false,
        isYouth: false,
      },
      {
        id: `copa-oitavas-volta-${i}`,
        week: 15,
        competition: 'copa_brasil',
        stage: 'oitavas',
        homeClubId: away,
        awayClubId: home,
        isPlayed: false,
        isYouth: false,
      }
    );
  }

  // Quartas (Semanas 22 e 28)
  const quartasFixtures: Fixture[] = [];
  for (let i = 0; i < 4; i++) {
    quartasFixtures.push(
      {
        id: `copa-quartas-ida-${i}`,
        week: 22,
        competition: 'copa_brasil',
        stage: 'quartas',
        homeClubId: copaTeams[i * 2].id,
        awayClubId: copaTeams[i * 2 + 1].id,
        isPlayed: false,
        isYouth: false,
      },
      {
        id: `copa-quartas-volta-${i}`,
        week: 28,
        competition: 'copa_brasil',
        stage: 'quartas',
        homeClubId: copaTeams[i * 2 + 1].id,
        awayClubId: copaTeams[i * 2].id,
        isPlayed: false,
        isYouth: false,
      }
    );
  }

  // Semifinais (Semanas 34 e 39)
  const semiFixtures: Fixture[] = [
    { id: 'copa-semi-ida-0', week: 34, competition: 'copa_brasil', stage: 'semi', homeClubId: copaTeams[0].id, awayClubId: copaTeams[2].id, isPlayed: false, isYouth: false },
    { id: 'copa-semi-volta-0', week: 39, competition: 'copa_brasil', stage: 'semi', homeClubId: copaTeams[2].id, awayClubId: copaTeams[0].id, isPlayed: false, isYouth: false },
    { id: 'copa-semi-ida-1', week: 34, competition: 'copa_brasil', stage: 'semi', homeClubId: copaTeams[1].id, awayClubId: copaTeams[3].id, isPlayed: false, isYouth: false },
    { id: 'copa-semi-volta-1', week: 39, competition: 'copa_brasil', stage: 'semi', homeClubId: copaTeams[3].id, awayClubId: copaTeams[1].id, isPlayed: false, isYouth: false },
  ];

  // Final (Semanas 42 e 45)
  const finalFixtures: Fixture[] = [
    { id: 'copa-final-ida', week: 42, competition: 'copa_brasil', stage: 'final', homeClubId: copaTeams[0].id, awayClubId: copaTeams[1].id, isPlayed: false, isYouth: false },
    { id: 'copa-final-volta', week: 45, competition: 'copa_brasil', stage: 'final', homeClubId: copaTeams[1].id, awayClubId: copaTeams[0].id, isPlayed: false, isYouth: false },
  ];

  const copaDoBrasil: CopaDoBrasil = {
    id: `copa-brasil-${seasonYear}`,
    name: 'Copa do Brasil',
    currentStage: 'oitavas',
    fixtures: [...oitavasFixtures, ...quartasFixtures, ...semiFixtures, ...finalFixtures],
  };

  allFixtures.push(...copaDoBrasil.fixtures);

  // Ordena allFixtures cronologicamente por semana
  allFixtures.sort((a, b) => a.week - b.week);

  return { leagues, copaDoBrasil, sub20Tournament, allFixtures };
}
