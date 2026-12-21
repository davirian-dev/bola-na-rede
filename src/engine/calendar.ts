// ==============================================================================
// BOLA NA REDE: CARREIRA - ANNUAL CALENDAR & FIXTURES GENERATOR (src/engine/calendar.ts)
//
// Temporada de 48 semanas. Toda competição cabe nela e termina com campeão
// real simulado:
// - Ligas de pontos corridos: turno+returno até 24 clubes (máx. 46 rodadas);
//   acima disso (ex.: divisão inflada de save antigo) turno único, para a
//   tabela fechar dentro da temporada em vez de decidir título com tabela
//   parcial. A/B/C com 20 clubes = 38 rodadas (semanas 1-38).
// - Série D (96): 16 grupos de 6, turno+returno no grupo (10 rodadas) +
//   mata-mata ida/volta dos 32 classificados (2 por grupo). Campeão é o
//   vencedor da final; os 4 semifinalistas sobem.
// - Copa do Brasil (16): mata-mata ida/volta com chaveamento vivo — as fases
//   seguintes nascem como vagas ('slot:...') e são preenchidas com os
//   vencedores reais de cada confronto (agregado, gol fora, pênaltis).
// - Champions e Libertadores (32): 8 grupos de 4 (turno+returno, 6 rodadas)
//   + mata-mata ida/volta e final única.
// - Seleções (48): 12 grupos de 4 (turno único) + mata-mata jogo único com
//   1ºs, 2ºs e os 8 melhores 3ºs; final na semana 48.
// - Sub-20 (todas as 156 bases A/B/C/D): semanas 1-12, agrupadas pela
//   divisão do clube (D em grupos de 8) — base da Série D joga na semana 1.
// ==============================================================================

import {
  Club,
  Division,
  League,
  LeagueStanding,
  Fixture,
  CopaDoBrasil,
  Sub20Tournament,
  CompetitionType,
} from '@/types/game';
import { REAL_COMPETITIONS, REAL_YOUTH_BASES } from '@/data/realWorldSeed';

export const SEASON_WEEKS = 48;

export const STAGE_LABEL: Record<string, string> = {
  grupo: 'Fase de grupos',
  '16avos': '16 avos de final',
  oitavas: 'Oitavas de final',
  quartas: 'Quartas de final',
  semi: 'Semifinal',
  final: 'Final',
};


/** Estaduais principais: mata-mata curto no começo do ano (semanas 2/4/6,
 *  jogo único), como o calendário brasileiro real — congestiona com o
 *  início do Brasileirão igual Copa/Libertadores já congestionam. */
export const STATE_CHAMPIONSHIPS: { uf: string; name: string; clubIds: string[] }[] = [
  { uf: 'SP', name: 'Paulistão', clubIds: ['pal', 'cor', 'sao', 'san', 'mirassol', 'red', 'pon', 'novorizontino'] },
  { uf: 'RJ', name: 'Carioca', clubIds: ['fla', 'flu', 'bot', 'vas', 'vol', 'madureira', 'port_rj'] },
  { uf: 'MG', name: 'Mineiro', clubIds: ['cam', 'cru', 'ame', 'athletic', 'tombense', 'pouso_alegre'] },
  { uf: 'RS', name: 'Gaúcho', clubIds: ['gre', 'int', 'juventude', 'cax', 'ypir', 'brasil_pel', 'sao_jose_rs'] },
  { uf: 'BA', name: 'Baiano', clubIds: ['bah', 'vit', 'jacuipense', 'atletico_de_alagoinhas'] },
  { uf: 'PR', name: 'Paranaense', clubIds: ['cap', 'coritiba', 'operario_pr', 'londrina'] },
  { uf: 'SC', name: 'Catarinense', clubIds: ['chapecoense', 'ava', 'fig', 'criciuma'] },
  { uf: 'PE', name: 'Pernambucano', clubIds: ['sport', 'nautico', 'sanfe', 'retro', 'central_pe'] },
  { uf: 'CE', name: 'Cearense', clubIds: ['fortaleza', 'cea', 'flo', 'ferroviario', 'iguatu'] },
  { uf: 'GO', name: 'Goiano', clubIds: ['goi', 'atletico_go', 'vil', 'anapolis', 'aparecidense'] },
  { uf: 'AL', name: 'Alagoano', clubIds: ['crb', 'csa_al', 'asa_al'] },
  { uf: 'PA', name: 'Paraense', clubIds: ['remo', 'paysandu', 'agu_mar', 'tuna_luso'] },
  { uf: 'PB', name: 'Paraibano', clubIds: ['botafogo_pb', 'treze_pb', 'sousa_pb'] },
  { uf: 'RN', name: 'Potiguar', clubIds: ['america_de_natal', 'abc_rn'] },
  { uf: 'SE', name: 'Sergipano', clubIds: ['con', 'sergipe_se', 'itabaiana', 'lagarto_se'] },
  { uf: 'MA', name: 'Maranhense', clubIds: ['maranhao', 'sampaio_correa', 'moto_club', 'imperatriz'] },
  { uf: 'AM', name: 'Amazonense', clubIds: ['amazonas', 'manaus_am', 'nacional_am'] },
  { uf: 'MT', name: 'Mato-Grossense', clubIds: ['cuiaba', 'operario_vg', 'mixto', 'uniao_rondonopolis'] },
  { uf: 'DF', name: 'Candango', clubIds: ['brasiliense', 'gama', 'ceilandia', 'capital_df'] },
  { uf: 'MS', name: 'Sul-Mato-Grossense', clubIds: ['operario_ms'] },
];

export const KNOCKOUT_STAGES = ['16avos', 'oitavas', 'quartas', 'semi', 'final'] as const;

export function isSlotId(id: string | undefined): boolean {
  return !!id && id.startsWith('slot:');
}

/** Rótulo visível de um lado do confronto (clube real ou vaga a definir). */
export function fixtureSideLabel(
  fixture: Fixture,
  side: 'home' | 'away',
  clubs: Record<string, Club>,
): string {
  const clubId = side === 'home' ? fixture.homeClubId : fixture.awayClubId;
  const slotLabel = side === 'home' ? fixture.homeSlotLabel : fixture.awaySlotLabel;
  return clubs[clubId]?.name || slotLabel || 'A definir';
}

// ---------------------------------------------------------------------------
// Tabelas
// ---------------------------------------------------------------------------

export function sortStandings<T extends LeagueStanding>(rows: T[]): T[] {
  return [...rows].sort(
    (a, b) =>
      b.points - a.points ||
      b.wins - a.wins ||
      b.goalDifference - a.goalDifference ||
      b.goalsFor - a.goalsFor ||
      a.clubName.localeCompare(b.clubName),
  );
}

function blankRow(club: Club, group?: string): LeagueStanding {
  return {
    clubId: club.id,
    clubName: club.name,
    shortName: club.shortName,
    primaryColor: club.primaryColor,
    group,
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDifference: 0,
    points: 0,
  };
}

function applyResult(row: LeagueStanding, goalsFor: number, goalsAgainst: number) {
  row.played += 1;
  row.goalsFor += goalsFor;
  row.goalsAgainst += goalsAgainst;
  row.goalDifference = row.goalsFor - row.goalsAgainst;
  if (goalsFor > goalsAgainst) {
    row.wins += 1;
    row.points += 3;
  } else if (goalsFor === goalsAgainst) {
    row.draws += 1;
    row.points += 1;
  } else {
    row.losses += 1;
  }
}

/** Fixture que conta para tabela de pontos corridos / fase de grupos. */
export function countsForStandings(fixture: Fixture): boolean {
  return !fixture.stage || fixture.stage === 'grupo';
}

/** Partida do clube do usuário é da base (Sub-20) ou do profissional? */
function isUserFixture(fixture: Fixture, clubId: string, isYouthTeam: boolean): boolean {
  if (fixture.homeClubId !== clubId && fixture.awayClubId !== clubId) return false;
  return isYouthTeam
    ? Boolean(fixture.isYouth || fixture.competition === 'sub_20')
    : !fixture.isYouth;
}

/**
 * Próxima partida DO USUÁRIO (nunca de outro clube): a da semana atual se
 * houver; senão a próxima não jogada do clube. Dashboard usa isto p/ não
 * mostrar confronto alheio quando o clube folga na rodada.
 */
export function findNextUserFixture(
  fixtures: Fixture[] | undefined | null,
  clubId: string | undefined | null,
  isYouthTeam: boolean,
  currentWeek: number
): Fixture | undefined {
  if (!fixtures || !clubId) return undefined;
  const mine = fixtures.filter((f) => isUserFixture(f, clubId, isYouthTeam));
  return (
    mine.find((f) => f.week === currentWeek) ||
    mine.filter((f) => !f.isPlayed && f.week >= currentWeek).sort((a, b) => a.week - b.week)[0]
  );
}

/**
 * Garante partida do usuário na semana 1. Divisão com nº ímpar de clubes
 * (MLS=15, Ligue 2=7) tem um clube de folga por rodada; se a folga da
 * semana 1 cair no clube do usuário, troca a rodada 1 com a rodada da
 * primeira partida dele (mesma competição/divisão) — ninguém joga duas
 * vezes na semana, só muda a ordem das rodadas.
 */
function ensureWeekOneUserFixture(
  allFixtures: Fixture[],
  userClubId: string,
  isYouthTeam: boolean
): void {
  const mine = allFixtures
    .filter((f) => isUserFixture(f, userClubId, isYouthTeam))
    .sort((a, b) => a.week - b.week);
  const first = mine[0];
  if (!first || first.week <= 1) return;

  const roundFixtures = allFixtures.filter(
    (f) =>
      f.competition === first.competition &&
      f.division === first.division &&
      (f.week === 1 || f.week === first.week)
  );
  // Sem rodada na semana 1 p/ trocar (ex.: só copa), não inventa confronto.
  if (!roundFixtures.some((f) => f.week === 1)) return;

  for (const fixture of roundFixtures) {
    const oldWeek = fixture.week;
    const newWeek = oldWeek === 1 ? first.week : 1;
    fixture.week = newWeek;
    fixture.id = fixture.id.replace(`-w${oldWeek}-`, `-w${newWeek}-`);
  }
  allFixtures.sort((a, b) => a.week - b.week);
}

/** Divide IDs em grupos de tamanho próximo do alvo (diferença máxima de 1). */
function splitIntoGroups(ids: string[], targetSize: number): string[][] {
  if (ids.length === 0) return [];
  const groupCount = Math.max(1, Math.ceil(ids.length / targetSize));
  const groups: string[][] = Array.from({ length: groupCount }, () => []);
  ids.forEach((id, i) => groups[i % groupCount].push(id));
  return groups;
}

export interface AnnualCalendarOptions {
  /** Clube do usuário: garante partida dele na semana 1 (ver ensureWeekOneUserFixture). */
  userClubId?: string;
  /** Usuário está na base Sub-20 (partida da semana 1 é a da base). */
  isYouthTeam?: boolean;
}

/**
 * Recalcula uma tabela do zero a partir dos fixtures jogados. Usado no fim da
 * temporada para o título/acesso sair da tabela completa, mesmo em save
 * antigo com tabela dessincronizada.
 */
export function recomputeStandings(
  rows: LeagueStanding[],
  fixtures: Fixture[],
  competition?: CompetitionType,
): LeagueStanding[] {
  const byId = new Map(rows.map((r) => [r.clubId, { ...r, played: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, goalDifference: 0, points: 0 }]));
  for (const f of fixtures) {
    if (!f.isPlayed || !countsForStandings(f)) continue;
    if (competition && f.competition !== competition) continue;
    const home = byId.get(f.homeClubId);
    const away = byId.get(f.awayClubId);
    if (!home || !away) continue;
    applyResult(home, f.homeGoals || 0, f.awayGoals || 0);
    applyResult(away, f.awayGoals || 0, f.homeGoals || 0);
  }
  return sortStandings([...byId.values()]);
}

/** Tabela de um grupo de uma competição, derivada dos fixtures. */
export function groupStandings(
  fixtures: Fixture[],
  competition: CompetitionType,
  group: string,
  clubs: Record<string, Club>,
): LeagueStanding[] {
  const groupFixtures = fixtures.filter(
    (f) => f.competition === competition && f.stage === 'grupo' && f.group === group,
  );
  const ids = [...new Set(groupFixtures.flatMap((f) => [f.homeClubId, f.awayClubId]))]
    .filter((id) => clubs[id]);
  const rows = ids.map((id) => blankRow(clubs[id], group));
  return recomputeStandings(rows, groupFixtures, competition);
}

/** Todos os grupos de uma competição com suas tabelas (para a UI). */
export function allGroupStandings(
  fixtures: Fixture[],
  competition: CompetitionType,
  clubs: Record<string, Club>,
): { group: string; rows: LeagueStanding[] }[] {
  const groups = [...new Set(
    fixtures
      .filter((f) => f.competition === competition && f.stage === 'grupo' && f.group)
      .map((f) => f.group as string),
  )].sort();
  return groups.map((group) => ({ group, rows: groupStandings(fixtures, competition, group, clubs) }));
}

// ---------------------------------------------------------------------------
// Vencedor de confronto de mata-mata
// ---------------------------------------------------------------------------

function hashCode(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export interface TieResult {
  winnerId: string;
  loserId: string;
  penalties: boolean;
}

/**
 * Vencedor de um confronto (jogo único ou ida+volta): placar, agregado,
 * gol fora de casa e, persistindo o empate, pênaltis (sorteio determinístico
 * pelo confronto, gravado no fixture decisivo como winnerClubId).
 * Retorna undefined enquanto o confronto não terminou.
 */
export function tieWinner(fixtures: Fixture[], tieId: string): TieResult | undefined {
  return tieWinnerFromLegs(fixtures.filter((f) => f.tieId === tieId), tieId);
}

function tieWinnerFromLegs(unsortedLegs: Fixture[], tieId: string): TieResult | undefined {
  const legs = [...unsortedLegs].sort((a, b) => (a.leg || 1) - (b.leg || 1));
  if (legs.length === 0 || legs.some((f) => !f.isPlayed)) return undefined;
  const decisive = legs[legs.length - 1];
  if (decisive.winnerClubId && !isSlotId(decisive.winnerClubId)) {
    const loserId = decisive.winnerClubId === legs[0].homeClubId
      ? legs[0].awayClubId
      : legs[0].homeClubId;
    return { winnerId: decisive.winnerClubId, loserId, penalties: !!decisive.decidedOnPenalties };
  }
  const [first, second] = legs;
  if (!second) {
    if ((first.homeGoals || 0) !== (first.awayGoals || 0)) {
      const homeWon = (first.homeGoals || 0) > (first.awayGoals || 0);
      return {
        winnerId: homeWon ? first.homeClubId : first.awayClubId,
        loserId: homeWon ? first.awayClubId : first.homeClubId,
        penalties: false,
      };
    }
    const homeWon = hashCode(`${tieId}:${first.homeClubId}:${first.awayClubId}`) % 2 === 0;
    return {
      winnerId: homeWon ? first.homeClubId : first.awayClubId,
      loserId: homeWon ? first.awayClubId : first.homeClubId,
      penalties: true,
    };
  }
  // Ida+volta: first.home = mandante da ida; second.home = mandante da volta.
  const aggFirstHome = (first.homeGoals || 0) + (second.awayGoals || 0);
  const aggFirstAway = (first.awayGoals || 0) + (second.homeGoals || 0);
  if (aggFirstHome !== aggFirstAway) {
    const firstHomeWon = aggFirstHome > aggFirstAway;
    return {
      winnerId: firstHomeWon ? first.homeClubId : first.awayClubId,
      loserId: firstHomeWon ? first.awayClubId : first.homeClubId,
      penalties: false,
    };
  }
  const awayGoalsFirstHome = second.awayGoals || 0;
  const awayGoalsFirstAway = first.awayGoals || 0;
  if (awayGoalsFirstHome !== awayGoalsFirstAway) {
    const firstHomeWon = awayGoalsFirstHome > awayGoalsFirstAway;
    return {
      winnerId: firstHomeWon ? first.homeClubId : first.awayClubId,
      loserId: firstHomeWon ? first.awayClubId : first.homeClubId,
      penalties: false,
    };
  }
  const firstHomeWon = hashCode(`${tieId}:${first.homeClubId}:${first.awayClubId}`) % 2 === 0;
  return {
    winnerId: firstHomeWon ? first.homeClubId : first.awayClubId,
    loserId: firstHomeWon ? first.awayClubId : first.homeClubId,
    penalties: true,
  };
}

/** Campeão de uma competição de mata-mata (vencedor da final), se decidido. */
export function competitionChampion(
  fixtures: Fixture[],
  competition: CompetitionType,
): TieResult | undefined {
  const final = fixtures.find((f) => f.competition === competition && f.stage === 'final');
  if (!final?.tieId) return undefined;
  return tieWinner(fixtures, final.tieId);
}

/**
 * Preenche as vagas ('slot:...') do mata-mata com os clubes reais conforme
 * grupos e confrontos anteriores terminam, e grava winnerClubId no fixture
 * decisivo de cada confronto encerrado. Idempotente; retorna nova lista.
 */
export function resolveKnockoutSlots(fixtures: Fixture[]): Fixture[] {
  let current = fixtures.map((f) => ({ ...f }));

  // Repete até estabilizar (vencedor de uma fase libera a vaga da seguinte).
  // Índices por confronto/grupo reconstruídos a cada passe: O(n), sem varrer
  // a lista inteira para cada vaga.
  for (let pass = 0; pass < 8; pass++) {
    const tieLegs = new Map<string, Fixture[]>();
    const groupFixtures = new Map<string, Fixture[]>();
    for (const f of current) {
      if (f.tieId) {
        const legs = tieLegs.get(f.tieId) || [];
        legs.push(f);
        tieLegs.set(f.tieId, legs);
      }
      if (f.stage === 'grupo' && f.group) {
        const key = `${f.competition}:${f.group}`;
        const list = groupFixtures.get(key) || [];
        list.push(f);
        groupFixtures.set(key, list);
      }
    }
    const groupTableCache = new Map<string, LeagueStanding[] | undefined>();
    const groupTable = (competition: CompetitionType, group: string) => {
      const key = `${competition}:${group}`;
      if (groupTableCache.has(key)) return groupTableCache.get(key);
      const list = groupFixtures.get(key) || [];
      let table: LeagueStanding[] | undefined;
      if (list.length > 0 && list.every((f) => f.isPlayed)) {
        const ids = [...new Set(list.flatMap((f) => [f.homeClubId, f.awayClubId]))];
        const rows = ids.map((id) => blankRow(
          { id, name: id, shortName: id, primaryColor: '#000' } as Club, group,
        ));
        table = recomputeStandings(rows, list, competition);
      }
      groupTableCache.set(key, table);
      return table;
    };

    const resolveSlot = (slotId: string): string | undefined => {
      const parts = slotId.split(':');
      // slot:tie:<tieId>
      if (parts[1] === 'tie') {
        const tieId = parts.slice(2).join(':');
        return tieWinnerFromLegs(tieLegs.get(tieId) || [], tieId)?.winnerId;
      }
      // slot:group:<competition>:<group>:<pos>
      if (parts[1] === 'group') {
        const table = groupTable(parts[2] as CompetitionType, parts[3]);
        return table?.[Number(parts[4]) - 1]?.clubId;
      }
      // slot:third:<competition>:<rank> — melhores 3ºs colocados dos grupos
      if (parts[1] === 'third') {
        const competition = parts[2] as CompetitionType;
        const groups = [...groupFixtures.keys()]
          .filter((key) => key.startsWith(`${competition}:`))
          .map((key) => key.split(':')[1]);
        const tables = groups.map((g) => groupTable(competition, g));
        if (tables.some((t) => !t)) return undefined;
        const thirds = sortStandings(tables.map((t) => t![2]).filter(Boolean));
        return thirds[Number(parts[3]) - 1]?.clubId;
      }
      return undefined;
    };

    let changed = false;
    current = current.map((f) => {
      let next = f;
      if (isSlotId(f.homeClubId)) {
        const resolved = resolveSlot(f.homeClubId);
        if (resolved) { next = { ...next, homeClubId: resolved }; changed = true; }
      }
      if (isSlotId(f.awayClubId)) {
        const resolved = resolveSlot(f.awayClubId);
        if (resolved) { next = { ...next, awayClubId: resolved }; changed = true; }
      }
      return next;
    });
    // Grava o vencedor no fixture decisivo de cada confronto encerrado.
    const winnerByFixtureId = new Map<string, TieResult>();
    for (const [tieId, legs] of tieLegs) {
      const result = tieWinnerFromLegs(legs, tieId);
      if (!result) continue;
      const decisive = [...legs].sort((a, b) => (a.leg || 1) - (b.leg || 1))[legs.length - 1];
      if (decisive.winnerClubId !== result.winnerId) {
        winnerByFixtureId.set(decisive.id, result);
      }
    }
    if (winnerByFixtureId.size > 0) {
      changed = true;
      current = current.map((f) => {
        const result = winnerByFixtureId.get(f.id);
        return result
          ? { ...f, winnerClubId: result.winnerId, decidedOnPenalties: result.penalties }
          : f;
      });
    }
    if (!changed) break;
  }
  return current;
}

// ---------------------------------------------------------------------------
// Geração de confrontos
// ---------------------------------------------------------------------------

type Pairing = { home: string; away: string };

/** Rodadas de todos-contra-todos (turno, ou turno+returno com mando invertido). */
function roundRobinRounds(teamIds: string[], double: boolean): Pairing[][] {
  const teams = teamIds.length % 2 !== 0 ? [...teamIds, 'BYE'] : [...teamIds];
  const total = teams.length;
  const half = total / 2;
  const rounds: Pairing[][] = [];
  const current = [...teams];

  for (let r = 0; r < total - 1; r++) {
    const round: Pairing[] = [];
    for (let i = 0; i < half; i++) {
      const a = current[i];
      const b = current[total - 1 - i];
      if (a === 'BYE' || b === 'BYE') continue;
      round.push(r % 2 === 0 ? { home: a, away: b } : { home: b, away: a });
    }
    rounds.push(round);
    const rest = current.slice(1);
    rest.unshift(rest.pop()!);
    current.splice(1, rest.length, ...rest);
  }
  if (double) {
    rounds.push(...rounds.map((round) => round.map((p) => ({ home: p.away, away: p.home }))));
  }
  return rounds;
}

function fixturesFromRounds(
  rounds: Pairing[][],
  weeks: number[],
  base: { competition: CompetitionType; division?: Division; stage?: string; group?: string; isYouth?: boolean },
): Fixture[] {
  const fixtures: Fixture[] = [];
  rounds.forEach((round, r) => {
    const week = weeks[r] ?? (weeks[weeks.length - 1] || 1) + (r - weeks.length + 1);
    round.forEach((p) => {
      fixtures.push({
        id: `fix-${base.competition}${base.group ? `-g${base.group}` : ''}-w${week}-${p.home}-${p.away}`,
        week: Math.min(week, SEASON_WEEKS),
        competition: base.competition,
        division: base.division,
        stage: base.stage,
        group: base.group,
        homeClubId: p.home,
        awayClubId: p.away,
        isPlayed: false,
        isYouth: !!base.isYouth,
      });
    });
  });
  return fixtures;
}

/**
 * Liga de pontos corridos que cabe em 48 semanas: turno+returno até 24
 * clubes; acima disso turno único (tabela completa, sem rodada fantasma).
 */
function leagueFixtures(teamIds: string[], competition: CompetitionType, division: Division): Fixture[] {
  if (teamIds.length < 2) return [];
  const double = teamIds.length <= 24;
  const rounds = roundRobinRounds(teamIds, double);
  const weeks = rounds.map((_, i) => i + 1);
  return fixturesFromRounds(rounds, weeks, { competition, division });
}

interface Slot {
  id: string;
  label: string;
}

const groupSlot = (competition: CompetitionType, group: string, pos: number): Slot => ({
  id: `slot:group:${competition}:${group}:${pos}`,
  label: `${pos}º do Grupo ${group}`,
});

const thirdSlot = (competition: CompetitionType, rank: number): Slot => ({
  id: `slot:third:${competition}:${rank}`,
  label: `${rank}º melhor 3º colocado`,
});

function stageNameForSize(size: number): string {
  if (size >= 32) return '16avos';
  if (size === 16) return 'oitavas';
  if (size === 8) return 'quartas';
  if (size === 4) return 'semi';
  return 'final';
}

/**
 * Mata-mata a partir das vagas iniciais (potência de 2), pareando vizinhos.
 * schedule[i] = semanas da fase i (1 semana = jogo único; 2 = ida e volta).
 * As fases seguintes nascem como vagas de vencedor do confronto anterior.
 */
function knockoutFixtures(
  initialSlots: Slot[],
  competition: CompetitionType,
  division: Division | undefined,
  schedule: number[][],
  bracketKey?: string,
): Fixture[] {
  const fixtures: Fixture[] = [];
  let slots = initialSlots;
  for (let round = 0; slots.length >= 2; round++) {
    const stage = stageNameForSize(slots.length);
    const weeks = schedule[round] || [Math.min(SEASON_WEEKS, 40 + round * 2)];
    const nextSlots: Slot[] = [];
    for (let i = 0; i < slots.length; i += 2) {
      const tieIndex = i / 2;
      const tieId = `${competition}${bracketKey ? `-${bracketKey}` : ''}-${stage}-${tieIndex}`;
      const home = slots[i];
      const away = slots[i + 1];
      fixtures.push({
        id: `${tieId}-ida`,
        week: weeks[0],
        competition,
        division,
        stage,
        group: bracketKey,
        tieId,
        leg: 1,
        homeClubId: home.id,
        awayClubId: away.id,
        homeSlotLabel: isSlotId(home.id) ? home.label : undefined,
        awaySlotLabel: isSlotId(away.id) ? away.label : undefined,
        isPlayed: false,
        isYouth: false,
      });
      if (weeks.length > 1) {
        fixtures.push({
          id: `${tieId}-volta`,
          week: weeks[1],
          competition,
          division,
          stage,
          group: bracketKey,
          tieId,
          leg: 2,
          homeClubId: away.id,
          awayClubId: home.id,
          homeSlotLabel: isSlotId(away.id) ? away.label : undefined,
          awaySlotLabel: isSlotId(home.id) ? home.label : undefined,
          isPlayed: false,
          isYouth: false,
        });
      }
      nextSlots.push({
        id: `slot:tie:${tieId}`,
        label: `Vencedor ${STAGE_LABEL[stage]} ${tieIndex + 1}`,
      });
    }
    slots = nextSlots;
  }
  return fixtures;
}

/** Distribui clubes nos grupos em serpentina (cabeças de chave separados). */
function distributeGroups(teamIds: string[], groupCount: number): string[][] {
  const groups: string[][] = Array.from({ length: groupCount }, () => []);
  teamIds.forEach((id, i) => {
    const row = Math.floor(i / groupCount);
    const col = i % groupCount;
    groups[row % 2 === 0 ? col : groupCount - 1 - col].push(id);
  });
  return groups;
}

const groupLetter = (i: number) => String.fromCharCode(65 + i);

interface GroupStageResult {
  fixtures: Fixture[];
  groupOf: Map<string, string>;
  groupCount: number;
  lastGroupWeek: number;
}

function groupStageFixtures(
  teamIds: string[],
  groupCount: number,
  competition: CompetitionType,
  division: Division | undefined,
  groupWeeks: number[] | 'sequential',
  double: boolean,
): GroupStageResult {
  const groups = distributeGroups(teamIds, groupCount);
  const groupOf = new Map<string, string>();
  const fixtures: Fixture[] = [];
  let lastGroupWeek = 0;
  groups.forEach((groupTeams, g) => {
    const letter = groupLetter(g);
    groupTeams.forEach((id) => groupOf.set(id, letter));
    const rounds = roundRobinRounds(groupTeams, double);
    const weeks = groupWeeks === 'sequential'
      ? rounds.map((_, i) => i + 1)
      : groupWeeks;
    lastGroupWeek = Math.max(lastGroupWeek, weeks[rounds.length - 1] || 0);
    fixtures.push(...fixturesFromRounds(rounds, weeks, {
      competition,
      division,
      stage: 'grupo',
      group: letter,
    }));
  });
  return { fixtures, groupOf, groupCount, lastGroupWeek };
}

/** Vagas cruzadas 1º×2º de grupos vizinhos (A×B, C×D, ...). */
function crossGroupSlots(competition: CompetitionType, groupCount: number): Slot[] {
  const slots: Slot[] = [];
  for (let g = 0; g < groupCount; g += 2) {
    const a = groupLetter(g);
    const b = groupLetter(g + 1);
    slots.push(groupSlot(competition, a, 1), groupSlot(competition, b, 2));
    slots.push(groupSlot(competition, b, 1), groupSlot(competition, a, 2));
  }
  return slots;
}

/** Completa a lista de participantes até `size` com clubes do pool. */
function fillParticipants(ids: string[], pool: string[], size: number): string[] {
  const result = [...new Set(ids)].slice(0, size);
  for (const id of pool) {
    if (result.length >= size) break;
    if (!result.includes(id)) result.push(id);
  }
  return result;
}

// ---------------------------------------------------------------------------
// Calendário anual
// ---------------------------------------------------------------------------

export function generateAnnualCalendar(
  clubs: Record<string, Club>,
  seasonYear: number,
  options: AnnualCalendarOptions = {}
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
    'PORTUGAL', 'HOLANDA', 'ARGENTINA', 'MEXICO', 'SELECOES', 'MUNDO',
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

  const byDivision = (div: Division) =>
    Object.values(clubs).filter((c) => c.division === div).map((c) => c.id);
  const existing = (ids: string[]) => ids.filter((id) => clubs[id]);

  // --- Competições de grupos + mata-mata -----------------------------------
  // Champions League: 32 clubes, 8 grupos de 4 + mata-mata ida/volta.
  // Seed vinha sem Itália: entram os 4 italianos mais fortes, saem os
  // 4 participantes de menor reputação (calendário/formato intactos).
  const byReputation = (a: string, b: string) => (clubs[b]?.reputation ?? 0) - (clubs[a]?.reputation ?? 0);
  const italianTop = byDivision('SERIE_A_ITA').sort(byReputation).slice(0, 4);
  const championsSeed = existing(REAL_COMPETITIONS['champions-league'] || [])
    .filter((id) => !italianTop.includes(id))
    .sort(byReputation)
    .slice(0, 32 - italianTop.length);
  const championsIds = fillParticipants(
    [...championsSeed, ...italianTop],
    [...byDivision('MUNDO'), ...byDivision('PL'), ...byDivision('LALIGA')],
    32,
  );
  const championsGroups = groupStageFixtures(
    championsIds, 8, 'champions_league', 'EUROPA', [4, 7, 11, 14, 18, 21], true,
  );
  const championsFixtures = [
    ...championsGroups.fixtures,
    ...knockoutFixtures(crossGroupSlots('champions_league', 8), 'champions_league', 'EUROPA',
      [[26, 29], [33, 36], [40, 43], [46]]),
  ];

  // Libertadores: 32 clubes, 8 grupos de 4 + mata-mata ida/volta.
  // Seed misturava CONCACAF (México/MLS): fora, completando com sul-americanos
  // (Brasil/Argentina + MUNDO de país sul-americano) por reputação.
  const SOUTH_AMERICA = ['Brasil', 'Argentina', 'Uruguai', 'Chile', 'Colômbia', 'Equador', 'Paraguai', 'Peru', 'Bolívia', 'Venezuela'];
  const isSouthAmerican = (id: string) => {
    const club = clubs[id];
    return Boolean(club) && club.division !== 'MEXICO' && club.division !== 'MLS'
      && (!club.country || SOUTH_AMERICA.includes(club.country));
  };
  const libertadoresPool = [...byDivision('A'), ...byDivision('ARGENTINA'),
    ...byDivision('MUNDO').filter(isSouthAmerican)].sort(byReputation);
  const libertadoresIds = fillParticipants(
    existing(REAL_COMPETITIONS['libertadores'] || []).filter(isSouthAmerican),
    libertadoresPool,
    32,
  );
  const libertadoresGroups = groupStageFixtures(
    libertadoresIds, 8, 'libertadores', undefined, [5, 8, 12, 15, 19, 22], true,
  );
  const libertadoresFixtures = [
    ...libertadoresGroups.fixtures,
    ...knockoutFixtures(crossGroupSlots('libertadores', 8), 'libertadores', undefined,
      [[27, 30], [34, 37], [41, 44], [47]]),
  ];

  // Série D: grupos de ~6 (96 clubes = 16 grupos) + mata-mata ida/volta.
  // Nº de grupos em potência de 2 para o chaveamento fechar (2 por grupo).
  const serieDIds = byDivision('D');
  const serieDGroupCount = [32, 16, 8, 4].find((g) => serieDIds.length / g >= 4.5) || 4;
  const serieDGroups = serieDIds.length >= 8
    ? groupStageFixtures(serieDIds, serieDGroupCount, 'serie_d', 'D', [1,3,5,7,9,11,13,15,17,19,21,23], true)
    : undefined;
  const serieDFixtures = serieDGroups
    ? [
        ...serieDGroups.fixtures,
        ...knockoutFixtures(
          crossGroupSlots('serie_d', serieDGroupCount),
          'serie_d',
          'D',
          // Ida/volta a cada 2 semanas após o fim dos grupos (limpo: 12/14 ... 28/30).
          Array.from({ length: 5 }, (_, i) => {
            const ida = serieDGroups.lastGroupWeek + 2 + i * 4;
            return [Math.min(ida, SEASON_WEEKS - 1), Math.min(ida + 2, SEASON_WEEKS)];
          }),
        ),
      ]
    : leagueFixtures(serieDIds, 'serie_d', 'D');

  // Seleções: 48 = 12 grupos de 4 + 16avos (1ºs, 2ºs e 8 melhores 3ºs),
  // jogo único, final na semana 48. Contagens menores caem para 8/4 grupos.
  const selecoesAll = byDivision('SELECOES');
  const selecoesIds = selecoesAll.length >= 48
    ? selecoesAll.slice(0, 48)
    : selecoesAll.length >= 32
      ? selecoesAll.slice(0, 32)
      : selecoesAll.slice(0, 16);
  const selecoesGroupCount = selecoesIds.length / 4;
  const selecoesGroups = selecoesIds.length >= 16
    ? groupStageFixtures(selecoesIds, selecoesGroupCount, 'selecoes', 'SELECOES', [8, 16, 24], false)
    : undefined;
  let selecoesFixtures: Fixture[] = [];
  if (selecoesGroups && selecoesGroupCount === 12) {
    const slots: Slot[] = [];
    for (let g = 0; g < 8; g++) {
      slots.push(groupSlot('selecoes', groupLetter(g), 1), thirdSlot('selecoes', 8 - g));
    }
    slots.push(
      groupSlot('selecoes', 'I', 1), groupSlot('selecoes', 'L', 2),
      groupSlot('selecoes', 'J', 1), groupSlot('selecoes', 'K', 2),
      groupSlot('selecoes', 'K', 1), groupSlot('selecoes', 'J', 2),
      groupSlot('selecoes', 'L', 1), groupSlot('selecoes', 'I', 2),
      groupSlot('selecoes', 'A', 2), groupSlot('selecoes', 'H', 2),
      groupSlot('selecoes', 'B', 2), groupSlot('selecoes', 'G', 2),
      groupSlot('selecoes', 'C', 2), groupSlot('selecoes', 'F', 2),
      groupSlot('selecoes', 'D', 2), groupSlot('selecoes', 'E', 2),
    );
    selecoesFixtures = [
      ...selecoesGroups.fixtures,
      ...knockoutFixtures(slots, 'selecoes', 'SELECOES', [[30], [35], [40], [44], [48]]),
    ];
  } else if (selecoesGroups) {
    selecoesFixtures = [
      ...selecoesGroups.fixtures,
      ...knockoutFixtures(
        crossGroupSlots('selecoes', selecoesGroupCount),
        'selecoes',
        'SELECOES',
        [[30], [35], [40], [44], [48]].slice(5 - Math.log2(selecoesGroupCount * 2)),
      ),
    ];
  }

  const specialFixtures: Partial<Record<Division, Fixture[]>> = {
    EUROPA: championsFixtures,
    D: serieDFixtures,
    SELECOES: selecoesFixtures,
  };
  const specialGroupOf: Partial<Record<Division, Map<string, string>>> = {
    EUROPA: championsGroups.groupOf,
    D: serieDGroups?.groupOf,
    SELECOES: selecoesGroups?.groupOf,
  };
  const specialParticipants: Partial<Record<Division, string[]>> = {
    EUROPA: championsIds,
    SELECOES: selecoesIds,
  };

  // --- Ligas ----------------------------------------------------------------
  const leagues = {} as Record<Division, League>;
  const allFixtures: Fixture[] = [];

  divisions.forEach((div) => {
    const meta = LEAGUE_METADATA[div];
    const participantIds = specialParticipants[div] || byDivision(div);
    const divClubs = participantIds.map((id) => clubs[id]).filter(Boolean);
    const standings = divClubs.map((club) => blankRow(club, specialGroupOf[div]?.get(club.id)));
    const fixtures = specialFixtures[div]
      || leagueFixtures(divClubs.map((c) => c.id), meta.comp, div);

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

  allFixtures.push(...libertadoresFixtures);

  // --- Sub-20: TODAS as bases brasileiras (A/B/C/D), semanas 1-12 --------
  // Agrupadas pela divisão do clube profissional: jovem da Série D (caminho
  // free) joga contra bases da própria divisão desde a semana 1 — antes só
  // 20 bases grandes entravam e o Sub-20 da D ficava ~7 semanas sem partida.
  // A/B/C: grupo único de 20; D: 12 grupos de 8. Turno+returno cortado nas
  // 12 primeiras rodadas: cada base joga nas semanas 1-12 (12 partidas, o
  // que também fecha o critério de promoção por jogos da base).
  const brDivisions: Division[] = ['A', 'B', 'C', 'D'];
  const brYouthClubs = brDivisions.flatMap((div) =>
    Object.values(clubs)
      .filter((c) => c.division === div)
      .sort((a, b) => a.name.localeCompare(b.name))
  );
  const youthClubs = brYouthClubs.length >= 12
    ? brYouthClubs
    : REAL_YOUTH_BASES.map(([id]) => clubs[id]).filter(Boolean);

  const sub20GroupFixtures = (group: string[], division?: Division): Fixture[] => {
    if (group.length < 2) return [];
    const rounds = roundRobinRounds(group, true).slice(0, 14);
    return fixturesFromRounds(
      rounds,
      rounds.map((_, i) => i + 1),
      { competition: 'sub_20', division, isYouth: true },
    );
  };

  const sub20Fixtures: Fixture[] = [];
  if (brYouthClubs.length >= 12) {
    for (const div of brDivisions) {
      const divIds = brYouthClubs.filter((c) => c.division === div).map((c) => c.id);
      const groups = div === 'D' ? splitIntoGroups(divIds, 8) : [divIds];
      for (const group of groups) {
        sub20Fixtures.push(...sub20GroupFixtures(group, div));
      }
    }
  } else {
    sub20Fixtures.push(...sub20GroupFixtures(youthClubs.map((c) => c.id)));
  }

  const sub20Tournament: Sub20Tournament = {
    id: `copinha-sub20-${seasonYear}`,
    name: 'Copinha + Brasileiro Sub-20',
    standings: youthClubs.map((club) => ({
      ...blankRow(club),
      clubName: `${club.name} (Sub-20)`,
    })),
    fixtures: sub20Fixtures,
  };
  allFixtures.push(...sub20Fixtures);

  // --- Copa do Brasil: 16 clubes, mata-mata ida/volta com chaveamento vivo --
  const copaPool = [
    ...byDivision('A').slice(0, 8),
    ...byDivision('B').slice(0, 4),
    ...byDivision('C').slice(0, 2),
    ...byDivision('D').slice(0, 2),
  ];
  const copaFilled = fillParticipants(
    copaPool,
    [...byDivision('A'), ...byDivision('B'), ...byDivision('C'), ...byDivision('D')],
    16,
  );
  // Chaveamento exige potência de 2 (16 no mundo normal).
  const copaSize = copaFilled.length >= 16 ? 16 : copaFilled.length >= 8 ? 8 : 4;
  const copaTeams = copaFilled.slice(0, copaSize);
  // Semeadura clássica: 1º×16º, 2º×15º, ... (vagas vizinhas no chaveamento).
  const copaSlots: Slot[] = [];
  for (let i = 0; i < copaTeams.length / 2; i++) {
    copaSlots.push(
      { id: copaTeams[i], label: clubs[copaTeams[i]]?.name || copaTeams[i] },
      { id: copaTeams[copaTeams.length - 1 - i], label: clubs[copaTeams[copaTeams.length - 1 - i]]?.name || '' },
    );
  }
  const copaFixtures = copaTeams.length >= 4
    ? knockoutFixtures(copaSlots, 'copa_brasil', undefined,
        [[10, 15], [22, 28], [34, 39], [42, 45]].slice(4 - Math.log2(copaTeams.length)))
    : [];
  const copaDoBrasil: CopaDoBrasil = {
    id: `copa-brasil-${seasonYear}`,
    name: 'Copa do Brasil',
    currentStage: 'oitavas',
    fixtures: copaFixtures,
  };
  allFixtures.push(...copaFixtures);

  // --- Estaduais: mata-mata jogo único semanas 2 (quartas, se 8/6 clubes
  // com bye implícito via potência de 2), 4 (semi) e 6 (final). Estados
  // com 2-3 clubes no mundo fazem final direta/semifinal curta.
  for (const state of STATE_CHAMPIONSHIPS) {
    const ids = existing(state.clubIds);
    if (ids.length < 2) continue;
    const size = ids.length >= 8 ? 8 : ids.length >= 4 ? 4 : 2;
    const seeded = ids.slice(0, size);
    const slots: Slot[] = [];
    for (let i = 0; i < seeded.length / 2; i++) {
      slots.push(
        { id: seeded[i], label: clubs[seeded[i]]?.name || seeded[i] },
        { id: seeded[seeded.length - 1 - i], label: clubs[seeded[seeded.length - 1 - i]]?.name || '' },
      );
    }
    const schedule = size === 8 ? [[2], [4], [6]] : size === 4 ? [[4], [6]] : [[6]];
    allFixtures.push(...knockoutFixtures(slots, 'estadual', undefined, schedule, state.uf));
  }

  allFixtures.sort((a, b) => a.week - b.week || a.id.localeCompare(b.id));

  // Semana 1 jogável p/ o clube do usuário em qualquer caminho
  // (base Sub-20, profissional ou treinador, incl. divisão ímpar com folga).
  if (options.userClubId) {
    ensureWeekOneUserFixture(allFixtures, options.userClubId, Boolean(options.isYouthTeam));
  }

  return { leagues, copaDoBrasil, sub20Tournament, allFixtures };
}
