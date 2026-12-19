// Ranking de clubes e seleções: força do elenco (mesma força da simulação),
// reputação, forma recente (últimos 5 jogos) e posição na tabela/grupo.
// Seleções usam a mesma conta — a força alimenta o resultado da Copa porque
// é a força real do elenco que entra na simulação de cada jogo.
import { Club, Division, Fixture, GameState } from '@/types/game';
import { selectLineup, teamStrength } from './managerEngine';
import { nationalTeamChemistry, syncNationalSquad, teamSectors } from '@/lib/ovrModel';

export type ClubRankSort = 'power' | 'strength' | 'reputation' | 'form' | 'table' | 'history';

export interface ClubPowerRow {
  clubId: string;
  clubName: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  division: Division;
  isNationalTeam: boolean;
  /** Força efetiva do XI (OVR + energia/moral + assinatura + técnico). */
  strength: number;
  attack: number;
  defense: number;
  reputation: number;
  /** Últimos jogos, mais recente primeiro: 'V' | 'E' | 'D'. */
  form: ('V' | 'E' | 'D')[];
  formPoints: number;
  tablePosition?: number;
  tablePoints?: number;
  tablePlayed?: number;
  historyPoints: number;
  /** Índice geral: força manda, reputação/forma/tabela ajustam. */
  power: number;
  /** Setores estilo FIFA (só titulares): ATA/MEI/DEF + geral + estrelas. */
  sectorAta: number;
  sectorMei: number;
  sectorDef: number;
  sectorGeral: number;
  stars: number;
  /** Entrosamento: clube 85, seleção ~70+blocos do mesmo clube. */
  chemistry: number;
}

const HISTORY_BASE: Partial<Record<Division, number>> = {
  EUROPA: 500, A: 240, B: 140, C: 70, D: 30, SELECOES: 300,
};

function formFor(clubId: string, fixtures: Fixture[], nationalOnly: boolean) {
  const played = fixtures
    .filter((f) => f.isPlayed && !f.isYouth
      && (f.homeClubId === clubId || f.awayClubId === clubId)
      && (!nationalOnly || f.competition === 'selecoes'))
    .sort((a, b) => b.week - a.week)
    .slice(0, 5);
  const form: ('V' | 'E' | 'D')[] = [];
  let formPoints = 0;
  played.forEach((f, i) => {
    const isHome = f.homeClubId === clubId;
    const gf = (isHome ? f.homeGoals : f.awayGoals) || 0;
    const ga = (isHome ? f.awayGoals : f.homeGoals) || 0;
    const result = gf > ga ? 'V' : gf === ga ? 'E' : 'D';
    form.push(result);
    // Jogo mais recente pesa mais.
    formPoints += (result === 'V' ? 3 : result === 'E' ? 1 : 0) * (1 - i * 0.12);
  });
  return { form, formPoints: Number(formPoints.toFixed(1)) };
}

export function clubPowerRows(state: GameState, options?: { nationalOnly?: boolean }): ClubPowerRow[] {
  const fixtures = state.allFixtures || [];
  const tableByClub = new Map<string, { position: number; points: number; played: number }>();
  for (const league of Object.values(state.leagues || {})) {
    (league?.standings || []).forEach((row, idx) => {
      if (!tableByClub.has(row.clubId)) {
        tableByClub.set(row.clubId, { position: idx + 1, points: row.points, played: row.played });
      }
    });
  }

  const rows: ClubPowerRow[] = [];
  for (const club of Object.values(state.clubs || {}) as Club[]) {
    const isNational = !!club.isNationalTeam || club.division === 'SELECOES';
    if (options?.nationalOnly ? !isNational : isNational) continue;
    // Seleção dinâmica: força vem da versão de clube dos convocados.
    const synced = isNational ? syncNationalSquad(club, state.clubs || {}) : undefined;
    const effectiveClub = synced?.club ?? club;
    const lineup = selectLineup(effectiveClub);
    const chemistry = synced
      ? nationalTeamChemistry(lineup, synced.originClubIdByPlayerId)
      : 85;
    const strength = teamStrength(effectiveClub, lineup, undefined, {
      chemistry: isNational ? chemistry : undefined,
    });
    const sectors = teamSectors(lineup, effectiveClub.roster || []);
    const { form, formPoints } = formFor(club.id, fixtures, isNational);
    const table = tableByClub.get(club.id);
    const historyPoints = Math.round(
      (club.rankingPoints || (HISTORY_BASE[club.division] ?? 200)) + club.reputation * 1.5,
    );
    const tableBonus = table && table.played > 0
      ? Math.max(0, 6 - table.position * 0.25) + table.points / Math.max(1, table.played)
      : 0;
    const power = Number((
      strength.effective * 1.6
      + club.reputation * 0.35
      + formPoints * 0.9
      + tableBonus
    ).toFixed(1));
    rows.push({
      clubId: club.id,
      clubName: club.name,
      shortName: club.shortName,
      primaryColor: club.primaryColor,
      secondaryColor: club.secondaryColor,
      division: club.division,
      isNationalTeam: isNational,
      strength: Number(strength.effective.toFixed(1)),
      attack: Number(strength.attack.toFixed(1)),
      defense: Number(strength.defense.toFixed(1)),
      reputation: club.reputation,
      form,
      formPoints,
      tablePosition: table?.position,
      tablePoints: table?.points,
      tablePlayed: table?.played,
      historyPoints,
      power,
      sectorAta: sectors.ata,
      sectorMei: sectors.mei,
      sectorDef: sectors.def,
      sectorGeral: sectors.geral,
      stars: sectors.stars,
      chemistry,
    });
  }
  return rows;
}

export function sortClubRows(rows: ClubPowerRow[], sort: ClubRankSort): ClubPowerRow[] {
  const by = {
    power: (a: ClubPowerRow, b: ClubPowerRow) => b.power - a.power,
    strength: (a: ClubPowerRow, b: ClubPowerRow) => b.strength - a.strength || b.power - a.power,
    reputation: (a: ClubPowerRow, b: ClubPowerRow) => b.reputation - a.reputation || b.power - a.power,
    form: (a: ClubPowerRow, b: ClubPowerRow) => b.formPoints - a.formPoints || b.power - a.power,
    table: (a: ClubPowerRow, b: ClubPowerRow) =>
      (a.tablePosition ?? 999) - (b.tablePosition ?? 999) || (b.tablePoints ?? 0) - (a.tablePoints ?? 0),
    history: (a: ClubPowerRow, b: ClubPowerRow) => b.historyPoints - a.historyPoints,
  }[sort];
  return [...rows].sort(by);
}

/** Ranking de seleções (força manda no resultado da Copa via simulação). */
export function nationalTeamRanking(state: GameState): ClubPowerRow[] {
  return sortClubRows(clubPowerRows(state, { nationalOnly: true }), 'power');
}

/**
 * Convocação depende da força da seleção: Brasil forte = concorrência maior
 * (OVR mínimo sobe); Brasil fraco = porta abre mais cedo.
 */
export function callUpOverallThreshold(brazilRank: number | undefined, totalTeams: number): number {
  if (!brazilRank || totalTeams <= 0) return 76;
  const percentile = brazilRank / totalTeams; // 0 = melhor do mundo
  if (percentile <= 0.1) return 79;
  if (percentile <= 0.25) return 77;
  if (percentile <= 0.5) return 76;
  if (percentile <= 0.75) return 74;
  return 72;
}
