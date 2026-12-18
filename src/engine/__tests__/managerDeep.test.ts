import { describe, expect, it } from 'vitest';
import { DEFAULT_STADIUM, pressQuestionForWeek, scoutReport, stadiumEconomics, stadiumTier, upgradeCost, weeklyTrainingOutcome } from '../managerDeep';

describe('treinador profundo', () => {
  it('treino semanal tem ganho e custo por foco', () => {
    expect(weeklyTrainingOutcome('fisico', 1, 1).injuryRisk).toBeGreaterThan(weeklyTrainingOutcome('moral', 1, 1).injuryRisk);
    expect(weeklyTrainingOutcome('bola-parada', 1, 3).setPiece).toBeGreaterThan(3);
    expect(weeklyTrainingOutcome('tatico', 4, 1).entrosamento).toBeLessThan(weeklyTrainingOutcome('tatico', 1, 1).entrosamento);
    expect(weeklyTrainingOutcome('moral', 1, 1).morale).toBeGreaterThan(0);
  });
  it('coletiva tem trade-off e olheiro revela base determinística', () => {
    const q = pressQuestionForWeek('m1', 3);
    expect(q).toEqual(pressQuestionForWeek('m1', 3));
    expect(q.choices.length).toBeGreaterThanOrEqual(2);
    const prospects = scoutReport('m1', 3, 3);
    expect(prospects).toEqual(scoutReport('m1', 3, 3));
    expect(prospects.every((p) => p.potential >= p.overall && p.age >= 15)).toBe(true);
  });
  it('estádio evolui da terra à arena com economia e custo', () => {
    expect(stadiumTier(DEFAULT_STADIUM).name).toContain('terra');
    const arena = { arquibancada: 5, gramado: 5, iluminacao: 5, ct: 5, base: 5, medicina: 5, marketing: 5 } as const;
    expect(stadiumTier(arena).capacity).toBeGreaterThan(stadiumTier(DEFAULT_STADIUM).capacity);
    expect(upgradeCost(4)).toBeGreaterThan(upgradeCost(1));
    const econ = stadiumEconomics(arena, 40, 80);
    expect(econ.ticketRevenue).toBeGreaterThan(econ.maintenance);
    expect(econ.attendance).toBeLessThanOrEqual(econ.capacity);
  });
});
