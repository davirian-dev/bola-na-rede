// ==============================================================================
// BOLA NA REDE: CARREIRA - CAPITÃO E BATEDORES (src/engine/teamRoles.ts)
// Time famoso: capitão/batedores reais (data/teamRolesSeed). Sem nome real
// no elenco: fallback pelo melhor atributo pra função, entre os titulares
// (lineup) — nunca goleiro batendo pênalti/falta/escanteio, salvo capitão.
// Escolha do usuário (jogador dele num papel) nunca é sobrescrita.
// ==============================================================================

import { Club, Player } from '@/types/game';
import { REAL_TEAM_ROLES } from '@/data/teamRolesSeed';

export type TeamRoleKind = 'captain' | 'penalty' | 'freeKick' | 'corner';

export interface ResolvedTeamRoles {
  captainPlayerId?: string;
  penaltyTakerPlayerId?: string;
  freeKickTakerPlayerId?: string;
  cornerTakerPlayerId?: string;
  /** Papéis que vieram do nome real (não do fallback por atributo). */
  fromReal: TeamRoleKind[];
}

const norm = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

const attr = (p: Player, k: keyof Player['attributes']) =>
  typeof p.attributes?.[k] === 'number' ? (p.attributes[k] as number) : p.overall;

/** Nota do jogador pra cada função (fallback sem nome real). */
export function roleScore(p: Player, role: TeamRoleKind): number {
  switch (role) {
    case 'captain': {
      // Liderança: idade + OVR, com peso pra quem joga atrás/meio.
      const posBonus = ['ZAG', 'VOL', 'MC', 'GOL'].includes(p.position) ? 6
        : ['LD', 'LE', 'MEI'].includes(p.position) ? 3 : 0;
      return p.overall + Math.min(14, Math.max(0, p.age - 24)) + posBonus;
    }
    case 'penalty':
      return attr(p, 'finishing') * 0.55 + attr(p, 'shooting') * 0.3 + attr(p, 'positioning') * 0.15;
    case 'freeKick':
      return attr(p, 'shooting') * 0.45 + attr(p, 'crossing') * 0.3 + attr(p, 'passing') * 0.25;
    case 'corner':
      return attr(p, 'crossing') * 0.6 + attr(p, 'passing') * 0.4;
  }
}

function pickByName(pool: Player[], name?: string): Player | undefined {
  if (!name) return undefined;
  const target = norm(name);
  return pool.find((p) => norm(p.name) === target)
    || pool.find((p) => norm(p.name).includes(target) || target.includes(norm(p.name)));
}

function pickFallback(pool: Player[], role: TeamRoleKind): Player | undefined {
  const eligible = role === 'captain' ? pool : pool.filter((p) => p.position !== 'GOL');
  const list = eligible.length ? eligible : pool;
  return [...list].sort((a, b) => roleScore(b, role) - roleScore(a, role))[0];
}

/**
 * Resolve os 4 papéis de um clube. Pool = titulares (lineup) quando há;
 * nome real fora do pool mas no elenco ainda vale (capitão real no banco
 * continua capitão; batedor real idem — na hora do lance o quickSim só
 * usa quem está em campo).
 */
export function resolveTeamRoles(club: Club): ResolvedTeamRoles {
  const roster = club.roster || [];
  if (!roster.length) return { fromReal: [] };
  const starters = (club.lineup || [])
    .map((id) => roster.find((p) => p.id === id))
    .filter((p): p is Player => Boolean(p));
  const pool = starters.length >= 7 ? starters : roster;
  const real = REAL_TEAM_ROLES[club.id];
  const fromReal: TeamRoleKind[] = [];

  const resolve = (role: TeamRoleKind, realName?: string): string | undefined => {
    const byName = pickByName(roster, realName);
    if (byName) {
      fromReal.push(role);
      return byName.id;
    }
    return pickFallback(pool, role)?.id;
  };

  return {
    captainPlayerId: resolve('captain', real?.captain),
    penaltyTakerPlayerId: resolve('penalty', real?.penalty),
    freeKickTakerPlayerId: resolve('freeKick', real?.freeKick),
    cornerTakerPlayerId: resolve('corner', real?.corner),
    fromReal,
  };
}

const isUserPlayer = (id?: string) => Boolean(id && id.startsWith('player-user-'));

/**
 * Aplica capitão/batedores em todos os clubes. Papel ocupado pelo jogador
 * do usuário fica como está (escolha dele manda); o resto segue o real/
 * fallback. Usado na migração do mundo (applyRealWorldData).
 */
export function applyTeamRoles(clubs: Record<string, Club>): Record<string, Club> {
  const result: Record<string, Club> = { ...clubs };
  for (const club of Object.values(result)) {
    if (!club.roster?.length) continue;
    const roles = resolveTeamRoles(club);
    result[club.id] = {
      ...club,
      captainPlayerId: isUserPlayer(club.captainPlayerId) ? club.captainPlayerId : roles.captainPlayerId,
      penaltyTakerPlayerId: isUserPlayer(club.penaltyTakerPlayerId) ? club.penaltyTakerPlayerId : roles.penaltyTakerPlayerId,
      freeKickTakerPlayerId: isUserPlayer(club.freeKickTakerPlayerId) ? club.freeKickTakerPlayerId : roles.freeKickTakerPlayerId,
      cornerTakerPlayerId: isUserPlayer(club.cornerTakerPlayerId) ? club.cornerTakerPlayerId : roles.cornerTakerPlayerId,
    };
  }
  return result;
}
