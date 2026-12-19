import { describe, expect, it } from 'vitest';
import { dribbleTimingBonusPx, footAdvantage, sideFromAim } from '../ambidexterity';
import { resolveMoment } from '../momentPhysics';

describe('ambidestria — vantagens com teto', () => {
  it('ambidestro: mesmo bônus dos dois lados, sem pé fraco, defesa lê menos', () => {
    for (const side of [-1, 0, 1] as const) {
      const f = footAdvantage('both', 'shot', side);
      expect(f.attributeBonus).toBe(3);
      expect(f.weakFoot).toBe(false);
      expect(f.sigmaFactor).toBeLessThan(1);
      expect(f.readDelta).toBeLessThan(0);
    }
    expect(footAdvantage('both', 'pass', -1).attributeBonus).toBe(3);
    expect(footAdvantage('both', 'cross', 1).attributeBonus).toBe(3);
    expect(footAdvantage('both', 'dribble', 1).readDelta).toBeLessThan(footAdvantage('both', 'shot', 1).readDelta);
    expect(dribbleTimingBonusPx('both')).toBeGreaterThan(0);
    expect(dribbleTimingBonusPx('right')).toBe(0);
  });

  it('um pé só: lado forte ganha pouco, pé fraco perde e fica previsível', () => {
    expect(footAdvantage('right', 'shot', 1).attributeBonus).toBe(2);
    const weak = footAdvantage('right', 'shot', -1);
    expect(weak.weakFoot).toBe(true);
    expect(weak.attributeBonus).toBe(-5);
    expect(weak.sigmaFactor).toBeGreaterThan(1);
    expect(weak.readDelta).toBeGreaterThan(0);
    expect(footAdvantage('left', 'cross', 1).attributeBonus).toBe(-6);
    expect(footAdvantage('left', 'shot', -1).attributeBonus).toBe(2);
  });

  it('tetos duros: bônus ≤ +3, penalidade ≥ -6, leitura ±5pp no máximo', () => {
    for (const foot of ['right', 'left', 'both'] as const)
      for (const action of ['shot', 'pass', 'cross', 'dribble'] as const)
        for (const side of [-1, 0, 1] as const) {
          const f = footAdvantage(foot, action, side);
          expect(f.attributeBonus).toBeLessThanOrEqual(3);
          expect(f.attributeBonus).toBeGreaterThanOrEqual(-6);
          expect(Math.abs(f.readDelta)).toBeLessThanOrEqual(0.05);
        }
    expect(footAdvantage(undefined, 'shot', 1).attributeBonus).toBe(0);
    expect(sideFromAim(-0.7)).toBe(-1);
    expect(sideFromAim(0)).toBe(0);
    expect(sideFromAim(0.7)).toBe(1);
  });

  it('simulação: ambidestro converte mais que pé fraco e um pouco mais que pé forte, sem quebrar', () => {
    const rate = (foot: 'right' | 'both', aimX: number) => {
      let goals = 0;
      const n = 1500;
      for (let i = 0; i < n; i++) {
        const r = resolveMoment({ typeId: 'colocado', seed: `ambi-${i}`, aimX, aimY: 0.45, power: 0.85, attribute: 75, opponentOverall: 75, preferredFoot: foot });
        if (r.outcome === 'goal') goals++;
      }
      return goals / n;
    };
    const ambiLeft = rate('both', -0.72);
    const weakLeft = rate('right', -0.72); // destro chutando pra esquerda = pé fraco
    const strongRight = rate('right', 0.72);
    const ambiRight = rate('both', 0.72);
    expect(ambiLeft).toBeGreaterThan(weakLeft + 0.03);
    expect(ambiRight).toBeGreaterThanOrEqual(strongRight - 0.01);
    expect(ambiRight).toBeLessThan(strongRight + 0.12); // vantagem, não cheat
    expect(Math.abs(ambiLeft - ambiRight)).toBeLessThan(0.06); // igual dos dois lados
  });

  it('simulação: passe ambidestro chega mais que passe de pé fraco', () => {
    const rate = (foot: 'right' | 'left' | 'both') => {
      let ok = 0;
      const n = 1200;
      for (let i = 0; i < n; i++) {
        const r = resolveMoment({ typeId: 'cruzamento', seed: `cross-${i}`, aimX: 0, aimY: 0.5, power: 0.85, attribute: 75, opponentOverall: 75, preferredFoot: foot });
        if (r.success) ok++;
      }
      return ok / n;
    };
    // Cruzamento vai pro companheiro à direita: canhoto cruza de pé fraco.
    expect(rate('both')).toBeGreaterThan(rate('left'));
  });
});
