// ==============================================================================
// BOLA NA REDE: CARREIRA - MÉRITO PRA PAPEL TÁTICO (src/engine/roleMerit.ts)
// Jogador bom ganha pênalti/falta/escanteio/capitão disputando com o dono
// atual do papel (real ou melhor do elenco): atributo da função + desempenho
// + confiança do técnico. Nada de assumir no clique sem mérito.
// ==============================================================================

import { Club, Player, PlayerCareerProfile } from '@/types/game';
import { resolveTeamRoles, roleScore, TeamRoleKind } from '@/engine/teamRoles';

export type { TeamRoleKind };

export const ROLE_LABEL: Record<TeamRoleKind, string> = {
  captain: 'Capitão',
  penalty: 'Cobrador de pênaltis',
  freeKick: 'Cobrador de faltas',
  corner: 'Cobrador de escanteios',
};

export const ROLE_ICON: Record<TeamRoleKind, string> = {
  captain: '©️',
  penalty: '🎯',
  freeKick: '☄️',
  corner: '🚩',
};

const ROLE_FIELD: Record<TeamRoleKind, 'captainPlayerId' | 'penaltyTakerPlayerId' | 'freeKickTakerPlayerId' | 'cornerTakerPlayerId'> = {
  captain: 'captainPlayerId',
  penalty: 'penaltyTakerPlayerId',
  freeKick: 'freeKickTakerPlayerId',
  corner: 'cornerTakerPlayerId',
};

const PROFILE_FLAG: Record<TeamRoleKind, 'isCaptain' | 'isPenaltyTaker' | 'isFreeKickTaker' | 'isCornerTaker'> = {
  captain: 'isCaptain',
  penalty: 'isPenaltyTaker',
  freeKick: 'isFreeKickTaker',
  corner: 'isCornerTaker',
};

export interface RoleMerit {
  role: TeamRoleKind;
  /** Nota de mérito do usuário (atributo + desempenho + confiança). */
  score: number;
  /** Nota do dono atual do papel (só atributo/OVR: NPC não tem confiança). */
  incumbentScore: number;
  incumbentName?: string;
  incumbentIsUser: boolean;
  /** 0-100: quanto falta pra tomar o papel. */
  progress: number;
  stage: 'dono' | 'pronto' | 'disputando' | 'longe';
  /** O que ainda falta (vazio quando pronto/dono). */
  missing: string[];
  eligible: boolean;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function profileAsPlayer(p: PlayerCareerProfile): Player {
  return {
    id: p.id,
    name: p.name,
    age: p.age,
    position: p.position,
    attributes: p.attributes,
    overall: p.overall,
  } as Player;
}

/** Desempenho recente: nota média e participação em gol, com teto. */
function performanceBonus(p: PlayerCareerProfile, role: TeamRoleKind): number {
  const matches = p.stats?.matchesPlayed || 0;
  if (matches < 3) return 0;
  const rating = p.stats?.averageRating || 6;
  let bonus = clamp((rating - 6.5) * 4, -4, 8);
  if (role !== 'captain') {
    const involvement = ((p.stats?.goals || 0) + (p.stats?.assists || 0)) / matches;
    bonus += clamp(involvement * 6, 0, 6);
  }
  return bonus;
}

export function userMeritScore(p: PlayerCareerProfile, role: TeamRoleKind): number {
  const base = roleScore(profileAsPlayer(p), role);
  const trust = p.coachTrust ?? p.relationshipManager ?? 60;
  const trustBonus = clamp((trust - 60) * 0.15, -6, 6);
  let score = base + performanceBonus(p, role) + trustBonus;
  if (role === 'captain') {
    score += clamp(((p.reputation ?? 50) - 50) * 0.08, -4, 4);
    score += clamp(((p.squadChemistry ?? 65) - 65) * 0.06, -3, 3);
  }
  return Math.round(score * 10) / 10;
}

function gates(p: PlayerCareerProfile, role: TeamRoleKind): string[] {
  const missing: string[] = [];
  const trust = p.coachTrust ?? p.relationshipManager ?? 60;
  const matches = (p.careerStats?.matchesPlayed ?? 0) + (p.stats?.matchesPlayed || 0);
  if (role !== 'captain' && p.position === 'GOL') {
    missing.push('Goleiro não bate bola parada');
  }
  if (role === 'captain') {
    if (trust < 65) missing.push(`Confiança do técnico ${Math.round(trust)}/65`);
    if (matches < 15 && (p.reputation ?? 0) < 60) {
      missing.push(`Rodagem: ${matches}/15 jogos (ou reputação 60)`);
    }
  } else {
    if (trust < 50) missing.push(`Confiança do técnico ${Math.round(trust)}/50`);
    if (matches < 3) missing.push(`Jogar: ${matches}/3 jogos`);
  }
  if (p.isBenched) missing.push('Sair do banco (confiança baixa)');
  return missing;
}

export function evaluateRoleMerit(
  club: Club,
  profile: PlayerCareerProfile,
  role: TeamRoleKind,
): RoleMerit {
  const roster = [...(club.roster || []), ...(club.youthRoster || [])];
  const field = ROLE_FIELD[role];
  const incumbentId = club[field];
  const incumbentIsUser = incumbentId === profile.id || Boolean(profile[PROFILE_FLAG[role]]);
  const incumbent = roster.find((pl) => pl.id === incumbentId && pl.id !== profile.id);

  // Dono atual de verdade: quem está no papel ou, sem papel definido, o
  // resolvido pelo real/fallback. Usuário fora da conta.
  let rival = incumbent;
  if (!rival && !incumbentIsUser) {
    const resolvedId = resolveTeamRoles(club)[field];
    rival = roster.find((pl) => pl.id === resolvedId && pl.id !== profile.id);
  }
  if (!rival && incumbentIsUser) {
    // Dono é o usuário: rival é o melhor outro, pra medir se ele caiu demais.
    const pool = roster.filter(
      (pl) => pl.id !== profile.id && (role === 'captain' || pl.position !== 'GOL'),
    );
    rival = [...pool].sort((a, b) => roleScore(b, role) - roleScore(a, role))[0];
  }
  const incumbentScore = rival ? Math.round(roleScore(rival, role) * 10) / 10 : 0;
  const score = userMeritScore(profile, role);
  const missing = gates(profile, role);
  if (!incumbentIsUser && rival && score < incumbentScore) {
    missing.push(`Passar ${rival.name}: mérito ${score} de ${incumbentScore}`);
  }
  const eligible = missing.length === 0;
  const progress = incumbentIsUser
    ? 100
    : clamp(Math.round((score / Math.max(1, incumbentScore)) * 100), 0, eligible ? 100 : 99);
  const stage: RoleMerit['stage'] = incumbentIsUser
    ? 'dono'
    : eligible
      ? 'pronto'
      : progress >= 85
        ? 'disputando'
        : 'longe';
  return {
    role,
    score,
    incumbentScore,
    incumbentName: incumbentIsUser ? profile.name : rival?.name,
    incumbentIsUser,
    progress,
    stage,
    missing,
    eligible,
  };
}

export function evaluateAllRoleMerits(
  club: Club,
  profile: PlayerCareerProfile,
): Record<TeamRoleKind, RoleMerit> {
  return {
    captain: evaluateRoleMerit(club, profile, 'captain'),
    penalty: evaluateRoleMerit(club, profile, 'penalty'),
    freeKick: evaluateRoleMerit(club, profile, 'freeKick'),
    corner: evaluateRoleMerit(club, profile, 'corner'),
  };
}

export interface RoleReviewChange {
  role: TeamRoleKind;
  kind: 'ganhou' | 'perdeu';
  previousName?: string;
}

/**
 * Revisão semanal do técnico: entrega o papel a quem atingiu o mérito e
 * tira de quem caiu muito abaixo do rival (histerese de 10 pra não trocar
 * toda semana). Papel que o usuário dispensou (opt-out) não volta sozinho.
 */
export function reviewUserRoles(
  club: Club,
  profile: PlayerCareerProfile,
): { club: Club; profile: PlayerCareerProfile; changes: RoleReviewChange[] } {
  let nextClub = club;
  let nextProfile = profile;
  const changes: RoleReviewChange[] = [];
  const optOut = new Set(profile.roleMeritOptOut || []);

  (Object.keys(ROLE_FIELD) as TeamRoleKind[]).forEach((role) => {
    const merit = evaluateRoleMerit(nextClub, nextProfile, role);
    const field = ROLE_FIELD[role];
    const flag = PROFILE_FLAG[role];
    if (!merit.incumbentIsUser && merit.eligible && !optOut.has(role)) {
      nextClub = { ...nextClub, [field]: nextProfile.id };
      nextProfile = { ...nextProfile, [flag]: true };
      changes.push({ role, kind: 'ganhou', previousName: merit.incumbentName });
    } else if (
      merit.incumbentIsUser
      && merit.incumbentScore > 0
      && merit.score < merit.incumbentScore - 10
    ) {
      // Caiu demais: papel volta pro resolvido real/fallback (sem o usuário).
      const cleared = { ...nextClub, [field]: undefined };
      const resolvedId = resolveTeamRoles(cleared)[field];
      const fallbackId = resolvedId && resolvedId !== nextProfile.id ? resolvedId : undefined;
      nextClub = { ...nextClub, [field]: fallbackId };
      nextProfile = { ...nextProfile, [flag]: false };
      changes.push({ role, kind: 'perdeu' });
    }
  });

  return { club: nextClub, profile: nextProfile, changes };
}
