import { describe, expect, it } from 'vitest';
import {
  altinhaDailyTarget, altinhaTier, arenaCareerReward, arenaDivisionForElo,
  freestyleDailyObjective, legendsDivisionForTitles, legendsTitlesToNextDivision,
} from '../modosLoop';

describe('loop dos modos menores', () => {
  it('altinha: meta do dia alcançável e nível sobe com recorde', () => {
    for (let d = 1; d <= 28; d += 1) {
      const target = altinhaDailyTarget(`2026-12-${d}`, 40);
      expect(target).toBeGreaterThanOrEqual(10);
      expect(target).toBeLessThanOrEqual(50);
    }
    expect(altinhaTier(0).label).not.toBe(altinhaTier(90).label);
  });

  it('arena: divisão coerente com o Elo inicial e recompensa com teto', () => {
    expect(arenaDivisionForElo(1200)).toBe('Prata');
    expect(arenaDivisionForElo(980)).toBe('Bronze');
    expect(arenaDivisionForElo(1600)).toBe('Diamante');
    const paid = arenaCareerReward({ result: 'win', mode: 'manager', rewardsThisWeek: 0, winStreak: 1 });
    expect(paid.money).toBeGreaterThan(0);
    expect(paid.boardConfidence).toBeGreaterThan(0);
    const capped = arenaCareerReward({ result: 'win', mode: 'manager', rewardsThisWeek: 3, winStreak: 5 });
    expect(capped.money).toBe(0);
    expect(capped.countedForCap).toBe(false);
    expect(arenaCareerReward({ result: 'loss', mode: 'player', rewardsThisWeek: 0, winStreak: 0 }).money).toBe(0);
  });

  it('lendas: escada sobe de divisão e endurece', () => {
    expect(legendsDivisionForTitles(0).id).toBe('bronze');
    expect(legendsDivisionForTitles(1).id).toBe('prata');
    expect(legendsDivisionForTitles(2).id).toBe('ouro');
    expect(legendsDivisionForTitles(99).id).toBe('mitica');
    expect(legendsDivisionForTitles(99).opponentBoost).toBeGreaterThan(legendsDivisionForTitles(0).opponentBoost);
    expect(legendsTitlesToNextDivision(0)).toBe(1);
    expect(legendsTitlesToNextDivision(99)).toBeNull();
  });

  it('freestyle: objetivo do dia estável e variado', () => {
    expect(freestyleDailyObjective('2026-12-19')).toEqual(freestyleDailyObjective('2026-12-19'));
    const modes = new Set(Array.from({ length: 30 }, (_, i) => freestyleDailyObjective(`2026-12-${i + 1}`).mode));
    expect(modes.size).toBeGreaterThan(4);
    expect(freestyleDailyObjective('2026-12-19').targetScore).toBeGreaterThanOrEqual(3500);
  });
});
