// ==============================================================================
// BOLA NA REDE: CARREIRA - SEASON END & PROMOTION/RELEGATION (src/engine/seasonEnd.ts)
// ==============================================================================

import {
  GameState, Trophy, Club, Division, Player, CompetitionType, Fixture, League,
} from '@/types/game';
import {
  competitionChampion,
  generateAnnualCalendar,
  isSlotId,
  recomputeStandings,
  STATE_CHAMPIONSHIPS,
} from './calendar';
import { simulateWeekMatches } from './quickSim';
import { aggregateSeasonScorers, awardConsequences, calculateSeasonAwards, updateClubRankings, checkAndUnlockEpicSkills } from './awardsEngine';
import { emptyFinanceLedger } from './managerEngine';
import { buildTeamOfYear } from './teamOfYear';
import { emptyPositionStats } from './positionPacks';
import { retirementFarewell, shouldRetireAfterSeason } from './freestyle';
import { clubWageCap, renegotiateWage } from './economyRules';
import { applyVacationToPlayer } from './seasonPhases';
import { dynastyShadowHeadline } from './heirLegacy';


/** Reputação com reversão à média da divisão (antes: A +4/ano até saturar
 * 95 em todo mundo, D −4 até o piso). Campeão/vice sobem, rebaixado cai. */
export function reputationAfterSeason(rep: number, division: Division, outcome: 'champion' | 'promoted' | 'relegated' | 'stayed'): number {
  const target: Record<string, number> = { A: 82, B: 68, C: 58, D: 50 };
  const base = target[division] ?? 75;
  const drift = Math.round((base - rep) * 0.18);
  const delta = outcome === 'champion' ? 5 : outcome === 'promoted' ? 4 : outcome === 'relegated' ? -5 : 0;
  return Math.max(35, Math.min(97, rep + drift + delta));
}

/** Orçamento fluindo na virada (antes: total dos clubes idêntico por
 * 20 anos — R$ 20,11 bi congelados na sonda 24/12). Receita por divisão/
 * reputação/título menos folha anual; piso evita falência em cascata e
 * teto evita inflação infinita. wageBudget acompanha a folha real. */
export function clubSeasonFinance(club: Club, division: Division, isChampion: boolean): { budget: number; wageBudget: number } {
  const revenueBase: Record<string, number> = {
    A: 52000000, B: 20000000, C: 9000000, D: 3500000,
    PL: 150000000, LALIGA: 130000000, SERIE_A_ITA: 100000000, BUNDESLIGA: 100000000, LIGUE_1: 85000000,
  };
  const revenue = (revenueBase[division] ?? 36000000) * (0.55 + club.reputation / 100) + (isChampion ? (revenueBase[division] ?? 36000000) * 0.35 : 0);
  const weeklyWages = (club.roster || []).reduce((acc, pl) => acc + (pl.wage || 0), 0);
  const wageBill = weeklyWages * 48;
  const net = revenue - wageBill;
  const floor = division === 'D' ? 800000 : 3000000;
  // Reversão ao patamar da divisão: sem isso receita>>folha inflava o
  // total de R$ 20 bi p/ R$ 107 bi em 12 anos na sonda. Orçamento anda
  // com resultado, mas não foge da realidade da divisão.
  const target = (revenueBase[division] ?? 36000000) * 1.05 * (0.55 + club.reputation / 100);
  const budget = Math.round(Math.max(floor, Math.min(900000000,
    (club.budget || 0) + (target - (club.budget || 0)) * 0.08 + net * 0.05)));
  const wageBudget = Math.round(Math.max(60000, weeklyWages * 1.15));
  return { budget, wageBudget };
}

const INTAKE_FIRST = ['Gabriel','Lucas','Matheus','Pedro','Rafael','Thiago','Vinícius','Caio','Enzo','Miguel','Arthur','Davi','Ryan','Kauã','João','Felipe','Bruno','Diego','Leonardo','Samuel'];
const INTAKE_LAST = ['Silva','Santos','Oliveira','Souza','Costa','Pereira','Almeida','Ferreira','Rodrigues','Gomes','Martins','Araújo','Ribeiro','Carvalho','Barbosa','Rocha','Dias','Nascimento','Moreira','Teixeira'];
const INTAKE_POSITIONS: Player['position'][] = ['GOL','ZAG','LD','LE','VOL','MC','MEI','PE','PD','ATA'];
/** Nome/posição reais da base (antes: todo regen era "Garoto da Base XXX n"
 * e MC — a Revelação virava lista de genéricos). Determinístico por seed. */
export function youthIntakeIdentity(seedKey: string, intake: number): { name: string; position: Player['position'] } {
  let h = 0;
  const key = `${seedKey}-${intake}`;
  for (let i = 0; i < key.length; i++) h = (Math.imul(h, 31) + key.charCodeAt(i)) >>> 0;
  return {
    name: `${INTAKE_FIRST[h % INTAKE_FIRST.length]} ${INTAKE_LAST[Math.floor(h / 20) % INTAKE_LAST.length]}`,
    position: INTAKE_POSITIONS[h % INTAKE_POSITIONS.length],
  };
}

export interface SeasonSummaryResult {
  nextState: Partial<GameState>;
  summary: {
    year: number;
    champions: {
      serieA: string;
      serieB: string;
      serieC: string;
      serieD: string;
      copa: string;
      sub20: string;
      championsLeague?: string;
      libertadores?: string;
      selecoes?: string;
    };
    promoted: Record<string, string[]>;
    relegated: Record<string, string[]>;
    userWonTrophy: boolean;
  };
}

/**
 * Pares 1ª/2ª divisão estrangeiros com acesso/rebaixamento na virada.
 * `spots` = vagas diretas do formato real simplificado (sem playoff):
 * Inglaterra/Espanha/Itália trocam 3, Alemanha/França trocam 2.
 * A troca é só no campo `division` do clube: o calendário da temporada
 * seguinte monta cada liga por `byDivision` (calendar.ts), então o clube
 * promovido/rebaixado já nasce nos fixtures certos sem tocar em save.
 */
export interface ForeignLeaguePair {
  top: Division;
  second: Division;
  topCompetition: CompetitionType;
  secondCompetition: CompetitionType;
  spots: number;
  label: string;
}

export const FOREIGN_LEAGUE_PAIRS: ForeignLeaguePair[] = [
  { top: 'PL', second: 'CHAMPIONSHIP', topCompetition: 'premier_league', secondCompetition: 'championship', spots: 3, label: 'Inglaterra' },
  { top: 'LALIGA', second: 'SEGUNDA_ESP', topCompetition: 'la_liga', secondCompetition: 'segunda_division', spots: 3, label: 'Espanha' },
  { top: 'SERIE_A_ITA', second: 'SERIE_B_ITA', topCompetition: 'serie_a_ita', secondCompetition: 'serie_b_ita', spots: 3, label: 'Itália' },
  { top: 'BUNDESLIGA', second: 'BUNDESLIGA_2', topCompetition: 'bundesliga', secondCompetition: 'bundesliga_2', spots: 2, label: 'Alemanha' },
  { top: 'LIGUE_1', second: 'LIGUE_2', topCompetition: 'ligue_1', secondCompetition: 'ligue_2', spots: 2, label: 'França' },
];

export interface ForeignSwap {
  pair: ForeignLeaguePair;
  promotedIds: string[];
  relegatedIds: string[];
}

/**
 * Acesso/rebaixamento estrangeiro a partir das tabelas completas
 * (recalculadas dos fixtures, igual ao Brasil). Guardas p/ save antigo
 * ou divisão degenerada, sem quebrar a conservação de clubes:
 * - liga ausente na save ou sem nenhum jogo jogado na competição:
 *   par não troca (nada de subir/descer por tabela zerada/alfabética);
 * - linha de tabela de clube que não está mais na divisão é ignorada;
 * - vagas limitadas a metade da menor divisão do par, e o nº que sobe
 *   é sempre igual ao que desce (tamanho de cada divisão conservado).
 */
export function computeForeignPromotionRelegation(
  leagues: Partial<Record<Division, League>> | undefined,
  fixtures: Fixture[],
  clubs: Record<string, Club>,
): ForeignSwap[] {
  const hasPlayed = (competition: CompetitionType) =>
    fixtures.some((f) => f.competition === competition && f.isPlayed && !f.stage);
  const tableOf = (division: Division, competition: CompetitionType) =>
    recomputeStandings(leagues?.[division]?.standings || [], fixtures, competition)
      .filter((row) => clubs[row.clubId]?.division === division);

  return FOREIGN_LEAGUE_PAIRS.map((pair) => {
    const empty: ForeignSwap = { pair, promotedIds: [], relegatedIds: [] };
    if (!hasPlayed(pair.topCompetition) || !hasPlayed(pair.secondCompetition)) return empty;
    const topTable = tableOf(pair.top, pair.topCompetition);
    const secondTable = tableOf(pair.second, pair.secondCompetition);
    const spots = Math.min(
      pair.spots,
      Math.floor(Math.min(topTable.length, secondTable.length) / 2),
    );
    if (spots <= 0) return empty;
    return {
      pair,
      promotedIds: secondTable.slice(0, spots).map((row) => row.clubId),
      relegatedIds: topTable.slice(-spots).map((row) => row.clubId),
    };
  });
}

/**
 * Processa o término da temporada (semana 48), acessos, rebaixamentos e nova temporada
 */
export function processSeasonEnd(state: GameState): SeasonSummaryResult {
  const currentYear = state.seasonYear;
  const nextYear = currentYear + 1;

  // 0. Tabela completa antes de decidir qualquer título/acesso: simula o que
  // restou (semana 48, mata-mata pendente e até rodadas >48 de save antigo
  // com calendário inflado), resolvendo as vagas do chaveamento no caminho.
  let completed = state;
  for (let guard = 0; guard < 80; guard++) {
    const pending = (completed.allFixtures || []).filter(
      (f) => !f.isPlayed && !isSlotId(f.homeClubId) && !isSlotId(f.awayClubId)
        && completed.clubs[f.homeClubId] && completed.clubs[f.awayClubId],
    );
    if (pending.length === 0) break;
    const week = Math.min(...pending.map((f) => f.week));
    const sim = simulateWeekMatches({ ...completed, currentWeek: week });
    completed = {
      ...completed,
      allFixtures: sim.updatedFixtures,
      leagues: sim.updatedLeagues,
      sub20Tournament: sim.updatedSub20,
      copaDoBrasil: sim.updatedCopa,
      topScorers: sim.updatedTopScorers,
    };
    if (sim.simulatedMatchesCount === 0) break;
  }
  const fixtures = completed.allFixtures || [];

  // 1. Campeões a partir das tabelas completas (recalculadas dos fixtures)
  const aStandings = recomputeStandings(completed.leagues.A.standings, fixtures, 'serie_a');
  const bStandings = recomputeStandings(completed.leagues.B.standings, fixtures, 'serie_b');
  const cStandings = recomputeStandings(completed.leagues.C.standings, fixtures, 'serie_c');
  const dStandings = recomputeStandings(completed.leagues.D.standings, fixtures, 'serie_d');
  const europaStandings = recomputeStandings(
    completed.leagues.EUROPA?.standings || [], fixtures, 'champions_league',
  );
  const sub20Standings = recomputeStandings(completed.sub20Tournament.standings, fixtures, 'sub_20');

  const champA = completed.clubs[aStandings[0]?.clubId] || completed.clubs['fla'];
  const champB = completed.clubs[bStandings[0]?.clubId] || completed.clubs['sport'];
  const champC = completed.clubs[cStandings[0]?.clubId] || completed.clubs['paysandu'];
  const champSub20 = completed.clubs[sub20Standings[0]?.clubId] || completed.clubs['pal'];

  // Mata-mata: campeão é o vencedor real da final (agregado/pênaltis),
  // nunca um fallback de outra competição.
  const copaFinal = competitionChampion(fixtures, 'copa_brasil');
  const champCopa = (copaFinal && completed.clubs[copaFinal.winnerId]) || champA;
  const viceCopa = (copaFinal && completed.clubs[copaFinal.loserId]) || champB;

  const serieDFinal = competitionChampion(fixtures, 'serie_d');
  const champD = (serieDFinal && completed.clubs[serieDFinal.winnerId])
    || completed.clubs[dStandings[0]?.clubId] || completed.clubs['agu_mar'];
  const viceDId = serieDFinal?.loserId || dStandings[1]?.clubId || 'brasil_pel';
  // Acesso da Série D: os 4 semifinalistas do mata-mata.
  const serieDSemifinalists = [...new Set(
    fixtures
      .filter((f) => f.competition === 'serie_d' && f.stage === 'semi')
      .flatMap((f) => [f.homeClubId, f.awayClubId])
      .filter((id) => completed.clubs[id]),
  )];

  const championsFinal = competitionChampion(fixtures, 'champions_league');
  const champEuropa = (championsFinal && completed.clubs[championsFinal.winnerId])
    || completed.clubs[europaStandings[0]?.clubId] || completed.clubs['rma'];
  const libertadoresFinal = competitionChampion(fixtures, 'libertadores');
  const champLibertadores = libertadoresFinal
    ? completed.clubs[libertadoresFinal.winnerId]
    : undefined;
  const selecoesFinal = competitionChampion(fixtures, 'selecoes');
  const champSelecoes = selecoesFinal ? completed.clubs[selecoesFinal.winnerId] : undefined;

  // Vices das Ligas
  const viceAId = aStandings[1]?.clubId || 'pal';
  const viceBId = bStandings[1]?.clubId || 'san';
  const viceCId = cStandings[1]?.clubId || 'fig';
  const viceSub20Id = sub20Standings[1]?.clubId || 'cor';

  // 2. Acesso e Rebaixamento (G4 sobem, Z4 descem)
  const rebaixadosA = aStandings.slice(-4).map((s) => s.clubId);
  const promovidosB = bStandings.slice(0, 4).map((s) => s.clubId);
  const rebaixadosB = bStandings.slice(-4).map((s) => s.clubId);
  const promovidosC = cStandings.slice(0, 4).map((s) => s.clubId);
  const rebaixadosC = cStandings.slice(-4).map((s) => s.clubId);
  const promovidosD = serieDSemifinalists.length === 4
    ? serieDSemifinalists
    : dStandings.slice(0, 4).map((s) => s.clubId);

  // Estrangeiro: pares 1ª/2ª divisão trocam o mesmo nº de clubes
  // (ver FOREIGN_LEAGUE_PAIRS). Divisões disjuntas das brasileiras.
  const foreignSwaps = computeForeignPromotionRelegation(
    completed.leagues, fixtures, completed.clubs,
  );
  const foreignDivisionByClub = new Map<string, Division>();
  for (const swap of foreignSwaps) {
    swap.promotedIds.forEach((id) => foreignDivisionByClub.set(id, swap.pair.top));
    swap.relegatedIds.forEach((id) => foreignDivisionByClub.set(id, swap.pair.second));
  }

  // Atualiza as divisões nos clubes
  const updatedClubs: Record<string, Club> = {};

  Object.values(state.clubs).forEach((club) => {
    let newDiv = club.division;

    if (club.division === 'A' && rebaixadosA.includes(club.id)) newDiv = 'B';
    else if (club.division === 'B') {
      if (promovidosB.includes(club.id)) newDiv = 'A';
      else if (rebaixadosB.includes(club.id)) newDiv = 'C';
    } else if (club.division === 'C') {
      if (promovidosC.includes(club.id)) newDiv = 'B';
      else if (rebaixadosC.includes(club.id)) newDiv = 'D';
    } else if (club.division === 'D' && promovidosD.includes(club.id)) {
      newDiv = 'C';
    } else if (foreignDivisionByClub.has(club.id)) {
      newDiv = foreignDivisionByClub.get(club.id)!;
    }

    // Envelhecimento (+1 ano) com declínio e aposentadoria NPC: veterano
    // caía nunca (Fábio aos 60 com mesmo OVR). 32+ perde OVR, 40+ (ou 38+
    // fraco) aposenta e a vaga é reposta por jovem da base do clube.
    // Jogador do usuário fica fora: o perfil dele tem motor próprio.
    const isUserEntry = (p: Player) => p.id.startsWith('player-user-') || p.id.startsWith('player-heir-');
    const agePlayer = (p: Player): Player => {
      const age = p.age + 1;
      const decline = isUserEntry(p) ? 0 : age >= 38 ? 3 : age >= 35 ? 2 : age >= 32 ? 1 : 0;
      // Crescimento NPC jovem rumo ao potencial (sem isso o mundo enfraquecia
      // ano a ano: OVR médio 70,4→65,7 em 10 temporadas na sonda 24/12).
      const growth = isUserEntry(p) || decline > 0 ? 0
        : age <= 21 && p.potential > p.overall ? 2
        : age <= 25 && p.potential >= p.overall + 3 ? 1 : 0;
      const nextOverall = Math.max(45, Math.min(p.potential || 99, p.overall - decline + growth));
      const delta = nextOverall - p.overall;
      let nextAttributes = p.attributes;
      if (!isUserEntry(p) && delta !== 0 && p.attributes) {
        const updatedAttrs = { ...p.attributes } as Record<string, number>;
        for (const key of Object.keys(updatedAttrs)) {
          const val = updatedAttrs[key];
          if (typeof val === 'number') {
            updatedAttrs[key] = Math.max(30, Math.min(99, val + delta));
          }
        }
        nextAttributes = updatedAttrs as unknown as Player['attributes'];
      }
      return {
        ...p,
        age,
        overall: nextOverall,
        attributes: nextAttributes,
        contractWeeks: Math.max(0, p.contractWeeks - 48),
      };
    };
    const retiredNpc = (p: Player) => !isUserEntry(p) && (p.age >= 40 || (p.age >= 38 && p.overall < 65));
    let intake = 0;
    const youthIntake = (): Player => {
      intake += 1;
      const overall = Math.max(48, Math.min(68, Math.round(38 + club.reputation * 0.32) + (intake % 5)));
      const identity = youthIntakeIdentity(`${club.id}-${currentYear}`, intake);
      return {
        id: `${club.id}-intake-${currentYear}-${intake}`,
        name: identity.name,
        age: 17, position: identity.position, overall, potential: Math.min(92, overall + 18),
        attributes: Object.fromEntries(
          ['pace','dribbling','tackling','defending','attacking','finishing','passing','positioning','heading','crossing','shooting','jumping','playmaker','elasticity']
            .map((k) => [k, overall]),
        ) as unknown as Player['attributes'], energy: 90, morale: 70,
        marketValue: 300000, wage: 1500, contractWeeks: 144, isYouth: true,
        stats: { goals: 0, assists: 0, matches: 0, averageRating: 6 },
      } as Player;
    };
    // Elenco renovando: contrato vencido não fica eterno de graça.
    // Quem rende renova (salário reajustado pelo OVR); veterano fraco ou
    // caro demais p/ divisão sai e a base repõe (youthIntake abaixo).
    const renewOrRelease = (pl: Player): Player | null => {
      const loanInfo = pl as unknown as { loanFromClubId?: string; isOnLoan?: boolean };
      if (isUserEntry(pl) || pl.contractWeeks > 0 || Boolean(loanInfo.loanFromClubId || loanInfo.isOnLoan)) return pl;
      const fairWage = Math.round(800 * Math.exp((pl.overall - 50) * 0.16) / 100) * 100;
      const foreignHighCeilings = ['PL', 'LALIGA', 'SERIE_A_ITA', 'BUNDESLIGA', 'LIGUE_1', 'EUROPA', 'SAUDI_PRO', 'SELECOES'];
      const foreignMidCeilings = ['ARG', 'MLS', 'MEX', 'JAP', 'POR', 'HOL', 'TUR', 'CHN', 'LIBERTADORES'];
      const divisionWageCeiling = club.division === 'A' || foreignHighCeilings.includes(club.division)
        ? 400_000
        : foreignMidCeilings.includes(club.division)
          ? 180_000
          : club.division === 'B'
            ? 120_000
            : club.division === 'C'
              ? 45_000
              : 18_000;
      const wanted = Math.max(pl.wage, fairWage);
      if (pl.age >= 34 && pl.overall < 68) return null;
      if (wanted > divisionWageCeiling && pl.overall < 78) return null;
      return { ...pl, contractWeeks: pl.age >= 32 ? 48 : pl.overall >= 78 ? 144 : 96, wage: Math.min(wanted, divisionWageCeiling) };
    };
    const agedRoster = club.roster.map(agePlayer).map(renewOrRelease).filter((pl): pl is Player => pl !== null);
    const agedYouth = club.youthRoster.map(agePlayer);
    // Base estourada de idade: 22+ sobe pro profissional ou sai.
    const promoted = agedYouth
      .filter((p) => p.age >= 22 && (isUserEntry(p) || p.overall >= 62))
      .map((p) => ({ ...p, isYouth: false }));
    const promotedIds = new Set(promoted.map((p) => p.id));
    const newYouth = agedYouth.filter((p) => !promotedIds.has(p.id) && (p.age < 22 || (isUserEntry(p) && p.age < 24)));
    const survivors = agedRoster.filter((p) => !retiredNpc(p));
    const newRoster = [...survivors, ...promoted.filter((p) => !survivors.some((q) => q.id === p.id))];
    while (newRoster.length < Math.min(23, Math.max(18, club.roster.length))) newRoster.push(youthIntake());
    while (newYouth.length < Math.min(8, agedYouth.length)) newYouth.push(youthIntake());

    const divRank: Record<string, number> = { A: 1, B: 2, C: 3, D: 4 };
    const outcome = [champA.id, champB.id, champC.id, champD.id, champEuropa.id].includes(club.id)
      ? 'champion' as const
      : divRank[newDiv] !== undefined && divRank[club.division] !== undefined && divRank[newDiv] < divRank[club.division]
        ? 'promoted' as const
        : divRank[newDiv] !== undefined && divRank[club.division] !== undefined && divRank[newDiv] > divRank[club.division]
          ? 'relegated' as const
          : 'stayed' as const;
    const finance = clubSeasonFinance({ ...club, roster: newRoster }, newDiv, outcome === 'champion');
    updatedClubs[club.id] = {
      ...club,
      division: newDiv,
      reputation: reputationAfterSeason(club.reputation, newDiv, outcome),
      budget: finance.budget,
      wageBudget: finance.wageBudget,
      roster: newRoster,
      youthRoster: newYouth,
    };
  });

  // 3. Verifica se o usuário conquistou algum troféu
  const userClubId = state.mode === 'player'
    ? state.playerProfile?.clubId
    : state.managerProfile?.clubId;

  const newTrophies: Trophy[] = [...state.trophies];
  let userWonTrophy = false;

  const checkUserTitle = (champ: Club, title: string, cat: Trophy['category'], div?: Division) => {
    if (userClubId && champ.id === userClubId) {
      userWonTrophy = true;
      newTrophies.push({
        id: `trophy-${cat}-${currentYear}-${Date.now()}`,
        title: `${title} ${currentYear}`,
        seasonYear: currentYear,
        category: cat,
        division: div,
        awardedTo: state.mode === 'player' ? (state.playerProfile?.name || 'Jogador') : (state.managerProfile?.name || 'Treinador'),
      });
    }
  };

  checkUserTitle(champA, 'Campeão Brasileiro Série A', 'league', 'A');
  checkUserTitle(champB, 'Campeão Brasileiro Série B', 'league', 'B');
  checkUserTitle(champC, 'Campeão Brasileiro Série C', 'league', 'C');
  checkUserTitle(champD, 'Campeão Brasileiro Série D', 'league', 'D');
  checkUserTitle(champEuropa, 'Campeão da Champions League', 'league', 'EUROPA');
  if (champLibertadores) checkUserTitle(champLibertadores, 'Campeão da Libertadores', 'cup');
  checkUserTitle(champCopa, 'Campeão da Copa do Brasil', 'cup');
  // Estadual: campeão sai da final do estado do clube do usuário.
  if (userClubId) {
    const stateFinal = fixtures.find((f) => f.competition === 'estadual' && f.stage === 'final'
      && f.isPlayed && f.winnerClubId === userClubId);
    if (stateFinal) {
      const champName = STATE_CHAMPIONSHIPS.find((st) => st.uf === stateFinal.group)?.name || 'Estadual';
      checkUserTitle(completed.clubs[userClubId], `Campeão ${champName}`, 'cup');
    }
  }
  if (state.mode === 'player' && state.playerProfile?.isYouthTeam) {
    checkUserTitle(champSub20, 'Campeão da Copa Sub-20', 'league');
  }
  // Seleção jogável: convocado campeão do Mundial levanta o troféu de verdade.
  if (champSelecoes && state.mode === 'player' && state.playerProfile?.nationalTeam?.isCurrentlyCalledUp
      && champSelecoes.id === 'brasil') {
    userWonTrophy = true;
    newTrophies.push({
      id: `trophy-selecoes-${currentYear}-${Date.now()}`,
      title: `Campeão do Mundial de Seleções ${currentYear}`,
      seasonYear: currentYear,
      category: 'cup',
      awardedTo: state.playerProfile.name,
    });
  }

  // 4. Calcula Premiações de Fim de Temporada (Melhor Jogador do Mundo, Melhor Treinador, Revelação, Time do Ano)
  const seasonAwards = calculateSeasonAwards(completed, {
    champA,
    champCopa,
    champSub20,
    champEuropa,
    champLibertadores,
    champSelecoes,
  });
  // Time do Ano entra no histórico de premiações (11 + banco + técnico).
  seasonAwards.teamOfYear = buildTeamOfYear(completed, {
    year: currentYear,
    coachName: seasonAwards.bestManager[0]?.name,
    coachClubName: seasonAwards.bestManager[0]?.clubName,
  });

  // 5. Atualiza o Ranking Nacional de Clubes estilo Brasfoot (76 clubes brasileiros com pontos)
  const rankingsResult = updateClubRankings({ ...state, clubs: updatedClubs }, {
    champAId: champA.id,
    viceAId,
    champBId: champB.id,
    viceBId,
    champCId: champC.id,
    viceCId,
    champDId: champD.id,
    viceDId,
    champCopaId: champCopa.id,
    viceCopaId: viceCopa.id,
    champSub20Id: champSub20.id,
    viceSub20Id,
  });

  // Férias entre temporadas: elenco descansa, lesão encurta, cartão zera.
  const finalClubs = Object.fromEntries(Object.entries(rankingsResult.updatedClubs).map(([id,club])=>[id,{
    ...club, roster:(club.roster||[]).map(applyVacationToPlayer), youthRoster:(club.youthRoster||[]).map(applyVacationToPlayer),
  }]));

  // 6. Regenera o calendário para o próximo ano (semana 1 do usuário garantida)
  const nextCalendar = generateAnnualCalendar(finalClubs, nextYear, {
    userClubId,
    isYouthTeam: Boolean(state.mode === 'player' && state.playerProfile?.isYouthTeam),
  });

  // 7. Envelhece o atleta do usuário e checa Habilidades Épicas
  let updatedPlayerProfile = state.playerProfile;
  let epicSkillNewsText = '';
  let retirementNews: { headline: string; body: string } | null = null;

  if (updatedPlayerProfile) {
    // Artilheiro/assistência de verdade na temporada agregada (antes era
    // chute fixo: 12 gols = "artilheiro" mesmo ficando em 20º).
    const seasonScorers = aggregateSeasonScorers(completed);
    const isTopScorer = seasonAwards.goldenBoot?.[0]?.isUser === true;
    const assistLeader = [...seasonScorers].sort((a, b) => b.assists - a.assists || b.goals - a.goals)[0];
    const isTopAssist = assistLeader?.isUser === true && assistLeader.assists > 0;
    const isWorldBest = seasonAwards.worldBest[0]?.isUser === true;
    const isChampion = userWonTrophy;

    const skillResult = checkAndUnlockEpicSkills(updatedPlayerProfile, {
      isTopScorer,
      isTopAssist,
      isWorldBest,
      isChampion,
    });

    const wonSelecoes = newTrophies.some((tr) => tr.title.includes('Mundial de Seleções') && tr.seasonYear === currentYear);
    // Prêmio/Copa/convocação mudam fama, moral, banco, salário e assinatura.
    const consequences = awardConsequences({
      worldBestRank: seasonAwards.worldBest.find((c) => c.isUser)?.rank,
      goldenBootRank: seasonAwards.goldenBoot?.find((c) => c.isUser)?.rank,
      calledUpSenior: updatedPlayerProfile.nationalTeam?.status === 'senior'
        && updatedPlayerProfile.nationalTeam?.isCurrentlyCalledUp === true,
      wonWorldCup: wonSelecoes,
      weeklyWage: updatedPlayerProfile.weeklyWage,
    });
    if (consequences.labels.length > 0) seasonAwards.userConsequences = consequences;
    const prevCareer = updatedPlayerProfile.careerStats || { matchesPlayed: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 0 };
    const seasonStats = updatedPlayerProfile.stats;
    const careerMatches = prevCareer.matchesPlayed + seasonStats.matchesPlayed;
    updatedPlayerProfile = {
      ...updatedPlayerProfile,
      age: updatedPlayerProfile.age + 1,
      isYouthTeam: updatedPlayerProfile.age + 1 >= 22 ? false : updatedPlayerProfile.isYouthTeam,
      energy: Math.min(100, Math.max(88,(updatedPlayerProfile.energy??75)+28)),
      morale: Math.min(100,(updatedPlayerProfile.morale??70)+8+consequences.morale),
      reputation: Math.min(100, updatedPlayerProfile.reputation + consequences.reputation),
      bankBalance: updatedPlayerProfile.bankBalance + consequences.bankBonus,
      awardSignaturePoints: (updatedPlayerProfile.awardSignaturePoints || 0) + consequences.signaturePoints,
      injuryWeeks: Math.max(0,(updatedPlayerProfile.injuryWeeks??0)-2),
      careerStats: {
        matchesPlayed: careerMatches,
        goals: prevCareer.goals + seasonStats.goals,
        assists: prevCareer.assists + seasonStats.assists,
        cleanSheets: prevCareer.cleanSheets + seasonStats.cleanSheets,
        yellowCards: prevCareer.yellowCards + seasonStats.yellowCards,
        redCards: prevCareer.redCards + seasonStats.redCards,
        averageRating: careerMatches > 0
          ? Math.round(((prevCareer.averageRating * prevCareer.matchesPlayed + seasonStats.averageRating * seasonStats.matchesPlayed) / careerMatches) * 100) / 100
          : 0,
      },
      // Temporada nova começa zerada: prêmio é pelo ano, não pelo acumulado.
      stats: { matchesPlayed: 0, goals: 0, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 0 },
      positionStats: emptyPositionStats(),
      unlockedEpicSkills: skillResult.updatedSkills,
      nationalTeam: wonSelecoes && updatedPlayerProfile.nationalTeam
        ? {
            ...updatedPlayerProfile.nationalTeam,
            trophies: [...(updatedPlayerProfile.nationalTeam.trophies || []), `Mundial de Seleções ${currentYear}`],
          }
        : updatedPlayerProfile.nationalTeam,
    };

    // Salário renegocia na virada por OVR/divisão/reputação (antes travado).
    const wageClub = finalClubs[updatedPlayerProfile.clubId];
    if (wageClub && !updatedPlayerProfile.retired) {
      const ren = renegotiateWage(updatedPlayerProfile.weeklyWage, {
        overall: updatedPlayerProfile.overall,
        division: wageClub.division,
        reputation: updatedPlayerProfile.reputation,
        isYouthTeam: updatedPlayerProfile.isYouthTeam,
      });
      const awardedWage = Math.min(
        clubWageCap(wageClub),
        Math.round((ren.changed ? ren.wage : updatedPlayerProfile.weeklyWage) * consequences.wageMultiplier),
      );
      if (awardedWage !== updatedPlayerProfile.weeklyWage) {
        updatedPlayerProfile = { ...updatedPlayerProfile, weeklyWage: awardedWage };
        epicSkillNewsText = epicSkillNewsText || `Contrato reajustado: ${updatedPlayerProfile.name} passa a receber R$ ${awardedWage.toLocaleString('pt-BR')}/semana no ${wageClub.name}.`;
      }
    }

    // Aposentadoria de verdade (antes careerLength/retirementChance eram
    // enfeite e a carreira nunca acabava): veterano 32+ rola a chance do
    // motor na virada, pesando lesão acumulada, OVR e títulos.
    if (!updatedPlayerProfile.retired && shouldRetireAfterSeason({
      age: updatedPlayerProfile.age,
      overall: updatedPlayerProfile.overall,
      injuries: updatedPlayerProfile.careerInjuries ?? 0,
      titles: newTrophies.length,
    }, Math.random())) {
      const farewell = retirementFarewell(
        updatedPlayerProfile.name,
        newTrophies.length,
        updatedPlayerProfile.careerStats?.goals ?? 0,
      );
      updatedPlayerProfile = {
        ...updatedPlayerProfile,
        retired: true,
        retiredAge: updatedPlayerProfile.age,
        isInjured: false,
        injuryWeeks: 0,
      };
      retirementNews = {
        headline: farewell.title,
        body: `${farewell.text} ${farewell.nextChapter} No painel, escolha: virar técnico, o filho assume como jogador ou nova carreira.`,
      };
    }

    if (skillResult.newlyUnlocked.length > 0) {
      epicSkillNewsText = `O craque ${updatedPlayerProfile.name} atingiu feitos lendários e desbloqueou novas Habilidades Épicas em sua árvore de talentos!`;
    }
  }

  let updatedManagerProfile = state.managerProfile;
  if (updatedManagerProfile) {
    const titlesThisSeason = updatedManagerProfile.dismissed ? 0 : Math.max(0, newTrophies.length - (state.trophies || []).length);
    updatedManagerProfile = {
      ...updatedManagerProfile,
      lastLockerRoomMeetingWeek: undefined,
      age: updatedManagerProfile.age + 1,
      // titlesWon finalmente incrementa (antes ficava 0 para sempre).
      careerStats: {
        matchesPlayed: (updatedManagerProfile.careerStats?.matchesPlayed || 0) + updatedManagerProfile.stats.matchesPlayed,
        wins: (updatedManagerProfile.careerStats?.wins || 0) + updatedManagerProfile.stats.wins,
        draws: (updatedManagerProfile.careerStats?.draws || 0) + updatedManagerProfile.stats.draws,
        losses: (updatedManagerProfile.careerStats?.losses || 0) + updatedManagerProfile.stats.losses,
        titlesWon: (updatedManagerProfile.stats.titlesWon || 0) + titlesThisSeason,
      },
      stats: {
        matchesPlayed: 0, wins: 0, draws: 0, losses: 0,
        titlesWon: (updatedManagerProfile.stats.titlesWon || 0) + titlesThisSeason,
      },
      titles: titlesThisSeason > 0
        ? { ...(updatedManagerProfile.titles || {}), [String(currentYear)]: ((updatedManagerProfile.titles || {})[String(currentYear)] || 0) + titlesThisSeason }
        : updatedManagerProfile.titles,
      financeLedger: emptyFinanceLedger(nextYear),
      boardWarning: undefined,
    };
  }

  const seasonSummary = {
    year: currentYear,
    champions: {
      serieA: champA.name,
      serieB: champB.name,
      serieC: champC.name,
      serieD: champD.name,
      copa: champCopa.name,
      sub20: champSub20.name,
      championsLeague: champEuropa.name,
      libertadores: champLibertadores?.name,
      selecoes: champSelecoes?.name,
    },
    promoted: {
      paraSerieA: promovidosB.map((id) => state.clubs[id]?.name || id),
      paraSerieB: promovidosC.map((id) => state.clubs[id]?.name || id),
      paraSerieC: promovidosD.map((id) => state.clubs[id]?.name || id),
      // Chaves aditivas (Record): save antigo sem elas continua válido e
      // o seasonSkip já achata todos os valores p/ detectar acesso do usuário.
      ...Object.fromEntries(foreignSwaps.map((swap) => [
        `para${swap.pair.top}`,
        swap.promotedIds.map((id) => state.clubs[id]?.name || id),
      ])),
    },
    relegated: {
      paraSerieB: rebaixadosA.map((id) => state.clubs[id]?.name || id),
      paraSerieC: rebaixadosB.map((id) => state.clubs[id]?.name || id),
      paraSerieD: rebaixadosC.map((id) => state.clubs[id]?.name || id),
      ...Object.fromEntries(foreignSwaps.map((swap) => [
        `para${swap.pair.second}`,
        swap.relegatedIds.map((id) => state.clubs[id]?.name || id),
      ])),
    },
    userWonTrophy,
  };

  const awardsNews = [
    {
      id: `news-ballon-dor-${currentYear}-${Date.now()}`,
      week: 1,
      seasonYear: nextYear,
      category: 'destaque' as const,
      headline: `Melhor Jogador do Mundo ${currentYear}: ${seasonAwards.worldBest[0]?.name} vence a votação da temporada!`,
      body: `Em cerimônia de gala, ${seasonAwards.worldBest[0]?.name} superou ${seasonAwards.worldBest[1]?.name} e ${seasonAwards.worldBest[2]?.name} para receber a honraria máxima do futebol internacional.`,
    },
    {
      id: `news-manager-award-${currentYear}-${Date.now() + 1}`,
      week: 1,
      seasonYear: nextYear,
      category: 'destaque' as const,
      headline: `Mestre da Prancheta: ${seasonAwards.bestManager[0]?.name} vence o prêmio de Melhor Técnico do Ano!`,
      body: `Comandando o ${seasonAwards.bestManager[0]?.clubName}, o estrategista foi consagrado como o treinador mais influente da temporada.`,
    },
  ];

  const foreignSwapLines = foreignSwaps
    .filter((swap) => swap.promotedIds.length > 0)
    .map((swap) => {
      const names = (ids: string[]) => ids.map((id) => state.clubs[id]?.name || id).join(', ');
      return `${swap.pair.label}: sobem ${names(swap.promotedIds)}; descem ${names(swap.relegatedIds)}.`;
    });
  if (foreignSwapLines.length > 0) {
    awardsNews.push({
      id: `news-foreign-promotion-${currentYear}-${Date.now() + 5}`,
      week: 1, seasonYear: nextYear, category: 'destaque' as const,
      headline: `Sobe e desce na Europa: acessos e rebaixamentos de ${currentYear} definidos!`,
      body: foreignSwapLines.join(' '),
    });
  }

  if (seasonAwards.goldenBoot?.[0]) {
    awardsNews.push({
      id: `news-golden-boot-${currentYear}-${Date.now() + 3}`,
      week: 1, seasonYear: nextYear, category: 'destaque' as const,
      headline: `Chuteira de Ouro ${currentYear}: ${seasonAwards.goldenBoot[0].name} termina como artilheiro da temporada!`,
      body: `${seasonAwards.goldenBoot[0].statsLabel} pelo ${seasonAwards.goldenBoot[0].clubName}.`,
    });
  }
  const userCons = seasonAwards.userConsequences;
  if (userCons && userCons.labels.length > 0 && state.playerProfile) {
    awardsNews.push({
      id: `news-award-consequences-${currentYear}-${Date.now() + 4}`,
      week: 1, seasonYear: nextYear, category: 'destaque' as const,
      headline: `${state.playerProfile.name} colhe os frutos: ${userCons.labels.join(' + ')}`,
      body: `Fama +${userCons.reputation}, moral +${userCons.morale}, bônus de R$ ${userCons.bankBonus.toLocaleString('pt-BR')} no banco, salário x${userCons.wageMultiplier.toFixed(2)} (teto do clube) e +${userCons.signaturePoints} pontos permanentes de assinatura.`,
    });
  }

  if (retirementNews) {
    awardsNews.unshift({
      id: `news-retirement-${currentYear}-${Date.now()}`,
      week: 1,
      seasonYear: nextYear,
      category: 'destaque' as const,
      headline: retirementNews.headline,
      body: retirementNews.body,
    });
  }

  // Sombra do pai: a cada virada, a imprensa compara o herdeiro ao pai.
  if (updatedPlayerProfile?.dynasty && !updatedPlayerProfile.retired) {
    const d = updatedPlayerProfile.dynasty;
    const shadow = dynastyShadowHeadline(
      updatedPlayerProfile.name, d.parentName,
      updatedPlayerProfile.careerStats?.goals ?? 0, d.parentGoals,
    );
    if (shadow) awardsNews.push({
      id: `news-dynasty-${currentYear}-${Date.now() + 5}`,
      week: 1, seasonYear: nextYear, category: 'destaque' as const,
      headline: shadow.headline, body: shadow.body,
    });
  }

  if (epicSkillNewsText) {
    awardsNews.push({
      id: `news-epic-skills-${currentYear}-${Date.now() + 2}`,
      week: 1,
      seasonYear: nextYear,
      category: 'destaque' as const,
      headline: `⭐ Ascensão Lendária: Novas Habilidades Épicas Despertadas!`,
      body: epicSkillNewsText,
    });
  }

  return {
    summary: seasonSummary,
    nextState: {
      seasonYear: nextYear,
      currentWeek: 1,
      clubs: finalClubs,
      clubRankings: rankingsResult.rankingItems,
      seasonAwardsHistory: [seasonAwards, ...(state.seasonAwardsHistory || [])].slice(0, 10),
      leagues: nextCalendar.leagues,
      copaDoBrasil: nextCalendar.copaDoBrasil,
      sub20Tournament: nextCalendar.sub20Tournament,
      allFixtures: nextCalendar.allFixtures,
      // Artilharia é da temporada: zera na virada (antes acumulava a carreira).
      topScorers: Object.fromEntries(
        Object.keys(state.topScorers || {}).map((k) => [k, []]),
      ) as unknown as GameState['topScorers'],
      playerProfile: updatedPlayerProfile,
      managerProfile: updatedManagerProfile,
      trophies: newTrophies,
      lastSeasonSummary: seasonSummary,
      seasonSummaryModalOpen: true,
      pendingControversy: undefined,
      pendingDilemma: null,
      flashMissions: [],
      specialMatchEvent: undefined,
      seasonRivalry: undefined,
      newsFeed: [
        ...awardsNews,
        {
          id: `news-season-${nextYear}-${Date.now()}`,
          week: 1,
          seasonYear: nextYear,
          category: 'titulo',
          headline: `Temporada ${nextYear} do futebol brasileiro iniciada oficialmente!`,
          body: `Após consagração do ${champA.name} na Série A e acesso dos clubes promovidos, os novos desafios começam rumo à glória máxima.`,
        },
        ...state.newsFeed.slice(0, 25),
      ],
      lastSavedAt: new Date().toISOString(),
    },
  };
}
