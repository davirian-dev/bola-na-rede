import { describe, expect, it } from 'vitest';
import { evaluateRoleMerit, reviewUserRoles, userMeritScore } from '@/engine/roleMerit';
import type { Club, Player, PlayerCareerProfile } from '@/types/game';

const attrs = (v: number) => ({
  pace: v, shooting: v, passing: v, dribbling: v, defending: v, physical: v,
  finishing: v, crossing: v, positioning: v, vision: v, stamina: v,
  strength: v, heading: v, tackling: v, marking: v, reflexes: v,
  handling: v, kicking: v, composure: v, agility: v, balance: v,
  acceleration: v, sprintSpeed: v, ballControl: v, shortPassing: v,
  longPassing: v, shotPower: v, longShots: v, penalties: v, freeKick: v,
  curve: v, volleys: v, interceptions: v, awareness: v, reactions: v,
  jumping: v, aggression: v, attacking: v, playmaker: v, elasticity: v,
});

const npc = (id: string, name: string, ovr: number, position = 'ATA'): Player => ({
  id, name, age: 29, position, overall: ovr, potential: ovr,
  attributes: attrs(ovr), energy: 90, morale: 70, marketValue: 1,
  wage: 1, contractWeeks: 52, isYouth: false,
  stats: { goals: 0, assists: 0, matches: 0, averageRating: 6.5 },
} as unknown as Player);

const club = (roster: Player[], extra: Partial<Club> = {}): Club => ({
  id: 'teste', name: 'Teste FC', shortName: 'TES', roster,
  lineup: roster.map((p) => p.id), youthRoster: [],
  ...extra,
} as unknown as Club);

const profile = (extra: Partial<PlayerCareerProfile> = {}): PlayerCareerProfile => ({
  id: 'player-user-1', name: 'Davi', age: 22, position: 'ATA',
  overall: 70, potential: 90, attributes: attrs(70), clubId: 'teste',
  coachTrust: 60, relationshipManager: 60, reputation: 50,
  squadChemistry: 65, morale: 70,
  stats: { matchesPlayed: 10, goals: 5, assists: 2, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 7.2 },
  ...extra,
} as unknown as PlayerCareerProfile);

describe('mérito de papel tático', () => {
  it('jogador fraco não toma pênalti do batedor forte', () => {
    const c = club([npc('a', 'Arrascaeta', 88, 'MEI')], { penaltyTakerPlayerId: 'a' });
    const merit = evaluateRoleMerit(c, profile(), 'penalty');
    expect(merit.eligible).toBe(false);
    expect(merit.incumbentName).toBe('Arrascaeta');
    expect(merit.progress).toBeLessThan(100);
    expect(merit.missing.join(' ')).toContain('Arrascaeta');
  });

  it('craque em forma com confiança ganha os papéis na revisão semanal', () => {
    const c = club(
      [npc('a', 'Veterano', 72, 'MEI'), npc('b', 'Zagueiro', 70, 'ZAG')],
      { penaltyTakerPlayerId: 'a', freeKickTakerPlayerId: 'a', cornerTakerPlayerId: 'a', captainPlayerId: 'b' },
    );
    const star = profile({
      overall: 92, attributes: attrs(92), coachTrust: 85, reputation: 80,
      stats: { matchesPlayed: 30, goals: 25, assists: 10, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 8.4 },
    });
    const review = reviewUserRoles(c, star);
    expect(review.changes.map((ch) => ch.role).sort()).toEqual(['captain', 'corner', 'freeKick', 'penalty']);
    expect(review.club.penaltyTakerPlayerId).toBe(star.id);
    expect(review.profile.isCaptain).toBe(true);
  });

  it('capitão exige confiança e rodagem mesmo com atributo alto', () => {
    const c = club([npc('b', 'Zagueiro', 65, 'ZAG')], { captainPlayerId: 'b' });
    const kid = profile({
      overall: 95, attributes: attrs(95), coachTrust: 40, reputation: 30,
      stats: { matchesPlayed: 2, goals: 3, assists: 0, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 8 },
    });
    const merit = evaluateRoleMerit(c, kid, 'captain');
    expect(merit.eligible).toBe(false);
    expect(merit.missing.join(' ')).toContain('Confiança');
  });

  it('goleiro não bate bola parada, mas pode ser capitão', () => {
    const c = club([npc('a', 'Meia', 60, 'MEI')], { penaltyTakerPlayerId: 'a' });
    const gk = profile({ position: 'GOL', overall: 95, attributes: attrs(95), coachTrust: 90 });
    expect(evaluateRoleMerit(c, gk, 'penalty').eligible).toBe(false);
    expect(evaluateRoleMerit(c, gk, 'penalty').missing.join(' ')).toContain('Goleiro');
  });

  it('desempenho e confiança sobem o mérito', () => {
    const base = profile();
    const hot = profile({
      coachTrust: 90,
      stats: { matchesPlayed: 20, goals: 18, assists: 6, cleanSheets: 0, yellowCards: 0, redCards: 0, averageRating: 8.5 },
    });
    expect(userMeritScore(hot, 'penalty')).toBeGreaterThan(userMeritScore(base, 'penalty') + 5);
  });

  it('papel dispensado não volta sozinho; queda grande perde o papel', () => {
    const c = club([npc('a', 'Meia', 72, 'MEI')], { penaltyTakerPlayerId: 'a' });
    const star = profile({ overall: 92, attributes: attrs(92), coachTrust: 85, roleMeritOptOut: ['penalty'] });
    expect(reviewUserRoles(c, star).changes.some((ch) => ch.role === 'penalty')).toBe(false);

    const ownerClub = club([npc('a', 'Meia', 88, 'MEI')], { penaltyTakerPlayerId: 'player-user-1' });
    const fallen = profile({ overall: 55, attributes: attrs(55), coachTrust: 30, isPenaltyTaker: true });
    const review = reviewUserRoles(ownerClub, fallen);
    expect(review.changes).toContainEqual(expect.objectContaining({ role: 'penalty', kind: 'perdeu' }));
    expect(review.profile.isPenaltyTaker).toBe(false);
  });
});
