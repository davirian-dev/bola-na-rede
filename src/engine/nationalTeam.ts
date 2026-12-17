// ==============================================================================
// BOLA NA REDE: CARREIRA - SELEÇÃO JOGÁVEL (src/engine/nationalTeam.ts) — Onda B
// Convocação por desempenho de verdade: OVR + nota média + reputação.
// Quem é convocado entra em campo nos fixtures do Mundial de Seleções
// (grupos + mata-mata já vivos no calendário) e acumula caps/gols reais.
// Sem bônus fake de modal: reputação/moral sobem uma vez, na 1ª convocação.
// ==============================================================================

import { Fixture, NationalTeamData, PlayerCareerProfile } from '@/types/game';

/** ID da Seleção Brasileira na base real (divisão SELECOES). */
export const BRAZIL_NATIONAL_TEAM_ID = 'brasil';

export interface CallUpEvaluation {
  status: 'none' | 'sub_20' | 'senior';
  eligible: boolean;
  reason: string;
  /** Quanto falta (OVR) p/ a próxima convocação, se não elegível. */
  overallNeeded?: number;
}

export function evaluateCallUp(profile: PlayerCareerProfile): CallUpEvaluation {
  const avg = profile.stats.averageRating || 0;
  const matches = profile.stats.matchesPlayed || 0;
  if (profile.age <= 20 && profile.isYouthTeam) {
    const eligible = profile.overall >= 62 && matches >= 4 && avg >= 6.8;
    return {
      status: eligible ? 'sub_20' : 'none',
      eligible,
      reason: eligible
        ? 'Convocado para a Seleção Sub-20 pelo desempenho na base.'
        : 'Seleção Sub-20 pede OVR 62+, 4+ jogos na base e média 6,8+.',
      overallNeeded: eligible ? undefined : Math.max(0, 62 - profile.overall),
    };
  }
  const eligible = profile.overall >= 76 && matches >= 8 && avg >= 6.9 && profile.reputation >= 45;
  return {
    status: eligible ? 'senior' : 'none',
    eligible,
    reason: eligible
      ? 'Convocado para a Seleção principal: você entra em campo no Mundial de Seleções.'
      : 'Seleção principal pede OVR 76+, 8+ jogos, média 6,9+ e reputação 45+.',
    overallNeeded: eligible ? undefined : Math.max(0, 76 - profile.overall),
  };
}

/** Atualiza o status de convocação preservando caps/gols já acumulados. */
export function refreshNationalTeamStatus(
  profile: PlayerCareerProfile,
): { nationalTeam: NationalTeamData; firstCallUp: boolean; evaluation: CallUpEvaluation } {
  const evaluation = evaluateCallUp(profile);
  const previous = profile.nationalTeam;
  const firstCallUp = evaluation.eligible && (!previous || previous.status === 'none');
  return {
    evaluation,
    firstCallUp,
    nationalTeam: {
      status: evaluation.status,
      caps: previous?.caps ?? 0,
      goals: previous?.goals ?? 0,
      assists: previous?.assists ?? 0,
      trophies: previous?.trophies ?? [],
      isCurrentlyCalledUp: evaluation.eligible,
      nextMatchOpponent: previous?.nextMatchOpponent,
    },
  };
}

/** Próximo fixture da seleção do usuário ainda não jogado. */
export function nextNationalFixture(fixtures: Fixture[], fromWeek: number): Fixture | undefined {
  return fixtures
    .filter((f) => f.competition === 'selecoes' && !f.isPlayed && f.week >= fromWeek
      && (f.homeClubId === BRAZIL_NATIONAL_TEAM_ID || f.awayClubId === BRAZIL_NATIONAL_TEAM_ID))
    .sort((a, b) => a.week - b.week)[0];
}

export function isUserNationalFixture(fixture: Fixture, profile?: PlayerCareerProfile): boolean {
  if (!profile || fixture.competition !== 'selecoes') return false;
  if (!profile.nationalTeam?.isCurrentlyCalledUp) return false;
  return fixture.homeClubId === BRAZIL_NATIONAL_TEAM_ID || fixture.awayClubId === BRAZIL_NATIONAL_TEAM_ID;
}
