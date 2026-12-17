// Integração dos dados reais (2026.12-base1) ao mundo do jogo.
// Save-safe: clube que já existia mantém o ID antigo (só nome/cores/divisão/
// elenco são atualizados); clube novo entra com ID slug estável.
// Visual: cores + iniciais + listras inspiradas. Sem escudo/foto/uniforme
// oficial e sem patrocinador/fornecedor real.
import { Club, Division, KitPattern, Player, Position } from '@/types/game';
import { calculateMarketValue, calculateWeeklyWage } from '@/lib/calculations';
import { organizeRosterForFormation } from '@/engine/positionEngine';
import { REAL_TEAMS, REAL_COACHES, REAL_YOUTH_BASES } from './realWorldSeed';

export { REAL_LEGENDS, REAL_COACHES, REAL_COACH_LEGENDS, REAL_COMPETITIONS, REAL_COUNTS, REAL_WORLD_VERSION } from './realWorldSeed';

const ROSTER_POSITIONS: Position[] = ['GOL','GOL','ZAG','ZAG','ZAG','ZAG','LD','LE','VOL','VOL','MC','MC','MEI','MEI','PD','PE','ATA','ATA'];
const YOUTH_POSITIONS: Position[] = ['GOL','LD','ZAG','ZAG','LE','VOL','MC','MEI','PD','ATA','PE'];

// Nomes neutros p/ completar elenco procedural (sem inventar jogador real).
const FIRST = ['Rafael','Thiago','Lucas','Gabriel','Matheus','Pedro','João','Carlos','André','Felipe','Diego','Bruno','Marco','Luca','Tomás','Santiago','Mateo','James','Liam','Noah'];
const LAST = ['Almeida','Costa','Ribeiro','Cardoso','Teixeira','Moreira','Correia','Pinto','Gomes','Martins','Fernández','González','Rodríguez','López','Smith','Johnson','Brown','Müller','Rossi','Dubois'];

function hash(s: string): number { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
function norm(s: string): string { return s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').trim(); }

function attrsFor(position: Position, rating: number, seed: number) {
  const v = (delta: number, spread = 6) => Math.max(30, Math.min(97, rating + delta + ((seed >> (Math.abs(delta) % 12)) % spread) - Math.floor(spread / 2)));
  const atk = ['ATA','PD','PE','MEI'].includes(position);
  const def = ['ZAG','LD','LE','VOL'].includes(position);
  return {
    pace: v(atk ? 3 : def ? -4 : 0), dribbling: v(atk ? 4 : def ? -12 : 0),
    tackling: v(def ? 4 : atk ? -28 : -8), defending: v(def ? 5 : atk ? -30 : -10),
    attacking: v(atk ? 5 : def ? -22 : 0), finishing: v(position === 'ATA' ? 5 : atk ? 0 : -18),
    passing: v(position === 'MEI' || position === 'MC' ? 5 : 0), positioning: v(2),
    heading: v(position === 'ZAG' || position === 'ATA' ? 3 : -6), crossing: v(['LD','LE','PD','PE'].includes(position) ? 4 : -4),
    shooting: v(atk ? 3 : -14), jumping: v(0), playmaker: v(position === 'MEI' ? 6 : atk ? -2 : -12),
    elasticity: position === 'GOL' ? v(5) : v(-35),
  };
}

function makePlayer(clubId: string, idx: number, name: string, position: Position, age: number, rating: number, isYouth = false): Player {
  const potential = Math.min(97, rating + (age <= 21 ? 10 : age <= 25 ? 5 : age <= 29 ? 2 : 0));
  return {
    id: `${clubId}-${isYouth ? 'youth' : 'real'}-${idx}`,
    name, age, position,
    attributes: attrsFor(position, rating, hash(clubId + name)),
    overall: rating, potential,
    energy: 100, morale: 75,
    marketValue: calculateMarketValue(rating, age, potential),
    wage: calculateWeeklyWage(rating, isYouth),
    contractWeeks: 104, isYouth,
  };
}

function fillRoster(clubId: string, short: string, reputation: number, real: Player[]): Player[] {
  const roster = [...real];
  const usedPos = new Map<Position, number>();
  roster.forEach((p) => usedPos.set(p.position, (usedPos.get(p.position) || 0) + 1));
  let i = 0;
  for (const pos of ROSTER_POSITIONS) {
    if (roster.length >= 18) break;
    const need = ROSTER_POSITIONS.filter((p) => p === pos).length;
    if ((usedPos.get(pos) || 0) >= need) continue;
    usedPos.set(pos, (usedPos.get(pos) || 0) + 1);
    const h = hash(clubId + pos + i);
    const rating = Math.max(48, Math.min(84, reputation - 12 + (h % 9) - 4));
    roster.push(makePlayer(clubId, 100 + i, `${FIRST[h % FIRST.length]} ${LAST[(h >> 5) % LAST.length]}`, pos, 19 + (h % 15), rating));
    i++;
  }
  while (roster.length < 18) {
    const h = hash(clubId + 'extra' + roster.length);
    roster.push(makePlayer(clubId, 200 + roster.length, `${FIRST[h % FIRST.length]} ${LAST[(h >> 5) % LAST.length]}`, 'MC', 20 + (h % 12), Math.max(48, reputation - 14)));
  }
  void short;
  return organizeRosterForFormation(roster.slice(0, 18), '4-3-3');
}

function youthRoster(clubId: string, reputation: number): Player[] {
  return YOUTH_POSITIONS.map((pos, i) => {
    const h = hash(clubId + 'y' + i);
    return makePlayer(clubId, i, `${FIRST[h % FIRST.length]} ${LAST[(h >> 4) % LAST.length]}`, pos, 16 + (h % 5), Math.max(42, Math.min(72, reputation - 24 + (h % 8))), true);
  });
}

const coachByTeam = new Map(REAL_COACHES.map(([name, team, formation, style, rating]) => [norm(team), { name, formation, style, rating }]));
const academyByClub = new Map(REAL_YOUTH_BASES.map(([clubId, , rep]) => [clubId, rep]));

/** Mescla os 425 times/seleções reais no mundo existente, preservando IDs de save. */
export function applyRealWorldData(clubs: Record<string, Club>): Record<string, Club> {
  const result: Record<string, Club> = { ...clubs };
  // Remove patrocinador real de qualquer kit herdado dos seeds antigos.
  for (const club of Object.values(result)) {
    if (club.customKits?.home?.sponsorText) {
      result[club.id] = { ...club, customKits: { ...club.customKits, home: { ...club.customKits.home, sponsorText: undefined, sponsorLogoUrl: undefined, badgeUrl: undefined } } };
    }
  }

  for (const [gameId, name, short, country, divisionRaw, c1, c2, reputation, pattern, players] of REAL_TEAMS) {
    const division = divisionRaw as Division;
    const existing = result[gameId];
    const realPlayers = players.map(([pName, pos, age, rating], i) =>
      makePlayer(gameId, i, pName, pos as Position, age, rating));
    const coach = coachByTeam.get(norm(name));
    const kits = {
      home: { primaryColor: c1, secondaryColor: c2, pattern: pattern as KitPattern, collarType: 'round' as const },
      away: { primaryColor: c2 === '#ffffff' || c2 === '#FFFFFF' ? '#18181b' : '#ffffff', secondaryColor: c1, pattern: 'solid' as KitPattern, collarType: 'v_neck' as const },
    };

    if (existing) {
      // Preserva jogador do usuário e craques já injetados que não duplicam nome real.
      const realNames = new Set(realPlayers.map((p) => norm(p.name)));
      const keep = (existing.roster || []).filter((p) =>
        p.id.startsWith('player-user-') || (p.id.includes('-star-') && !realNames.has(norm(p.name))));
      const merged = fillRoster(gameId, short, reputation, [...keep, ...realPlayers]);
      result[gameId] = {
        ...existing,
        name, shortName: short, country,
        primaryColor: c1, secondaryColor: c2,
        division, reputation,
        roster: merged,
        youthRoster: existing.youthRoster?.length ? existing.youthRoster : youthRoster(gameId, academyByClub.get(gameId) ?? reputation),
        lineup: merged.slice(0, 11).map((p) => p.id),
        captainPlayerId: merged[2]?.id || merged[0]?.id,
        customKits: kits,
        coachName: coach?.name ?? existing.coachName,
        isNationalTeam: division === 'SELECOES',
      };
    } else {
      const roster = fillRoster(gameId, short, reputation, realPlayers);
      const budget = Math.round(Math.pow(Math.max(30, reputation - 35), 2.6) * 900);
      result[gameId] = {
        id: gameId, name, shortName: short,
        primaryColor: c1, secondaryColor: c2,
        division, country, reputation,
        budget, transferBudget: Math.round(budget * 0.4),
        wageBudget: Math.max(30000, Math.round(budget / 55)),
        stadiumName: division === 'SELECOES' ? `Estádio Nacional (${country})` : `Estádio do ${name}`,
        stadiumCapacity: reputation >= 88 ? 60000 : reputation >= 78 ? 35000 : reputation >= 65 ? 18000 : 8000,
        stadiumLevel: reputation >= 88 ? 5 : reputation >= 78 ? 4 : reputation >= 62 ? 3 : reputation >= 50 ? 2 : 1,
        roster,
        youthRoster: youthRoster(gameId, academyByClub.get(gameId) ?? reputation),
        lineup: roster.slice(0, 11).map((p) => p.id),
        captainPlayerId: roster[2]?.id || roster[0]?.id,
        penaltyTakerPlayerId: roster[9]?.id || roster[8]?.id,
        freeKickTakerPlayerId: roster[7]?.id || roster[10]?.id,
        tactics: { formation: (coach?.formation as Club['tactics'] extends { formation?: infer F } ? F : never) || '4-3-3', philosophy: reputation >= 85 ? 'attacking' : 'balanced' },
        customKits: kits,
        coachName: coach?.name,
        isNationalTeam: division === 'SELECOES',
      };
    }
  }
  return result;
}
