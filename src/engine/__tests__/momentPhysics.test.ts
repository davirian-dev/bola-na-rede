import { describe, expect, it } from 'vitest';
import {
  MOMENT_TYPES,
  PASS_TYPES,
  SHOT_TYPES,
  comboMultiplier,
  continuityRating,
  continuitySequence,
  deriveSeed,
  detectQuality,
  downgradeQuality,
  evaluateSwipe,
  hashSeed,
  resolveMoment,
  resolveQuality,
  shouldDowngradeForFps,
  stageTimeLimit,
  swipeLayout,
} from '../momentPhysics';

const base = { aimX: 0.72, aimY: 0.55, power: 0.85, attribute: 78, opponentOverall: 70 };

describe('momentPhysics — catálogo Onda A', () => {
  it('tem 7 passes e 11 chutes', () => {
    expect(PASS_TYPES).toHaveLength(7);
    expect(SHOT_TYPES).toHaveLength(11);
    expect(Object.keys(MOMENT_TYPES)).toHaveLength(18);
  });

  it('todos os tipos terminam com trajetória finita em várias seeds', () => {
    for (const def of [...PASS_TYPES, ...SHOT_TYPES]) {
      for (let s = 0; s < 12; s++) {
        const r = resolveMoment({ ...base, typeId: def.id, seed: `seed-${s}` });
        expect(r.trajectory.length).toBeGreaterThan(2);
        for (const p of r.trajectory) {
          expect(Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z)).toBe(true);
          expect(p.y).toBeGreaterThanOrEqual(0);
        }
        expect(r.outcome).toBeTruthy();
      }
    }
  });
});

describe('momentPhysics — determinismo anti-reroll', () => {
  it('mesma seed + mesmo gesto = mesmo resultado', () => {
    const a = resolveMoment({ ...base, typeId: 'falta', seed: 'fixture-9-min-73' });
    const b = resolveMoment({ ...base, typeId: 'falta', seed: 'fixture-9-min-73' });
    expect(b.outcome).toBe(a.outcome);
    expect(b.impact).toEqual(a.impact);
    expect(b.keeperDiveX).toBe(a.keeperDiveX);
  });

  it('seed derivada por etapa muda o sorteio sem perder determinismo', () => {
    expect(deriveSeed('lance', 2)).toBe('lance#2');
    expect(hashSeed('a')).not.toBe(hashSeed('b'));
  });

  it('atributo alto acerta mais que atributo baixo (amostra determinística)', () => {
    const rate = (attribute: number) => {
      let ok = 0;
      for (let s = 0; s < 200; s++) {
        const r = resolveMoment({ ...base, typeId: 'colocado', seed: s, attribute });
        if (r.success) ok++;
      }
      return ok / 200;
    };
    expect(rate(92)).toBeGreaterThan(rate(45));
  });

  it('combo reduz erro: pressão aumenta desvio médio', () => {
    const spread = (pressureFactor: number) => {
      let total = 0;
      for (let s = 0; s < 120; s++) {
        const r = resolveMoment({ ...base, typeId: 'letra', seed: s, aimX: 0, pressureFactor });
        total += Math.abs(r.impact.x - (-2.6));
      }
      return total / 120;
    };
    expect(spread(1.8)).toBeGreaterThan(spread(1));
  });

  it('falta rasteira no meio bate na barreira', () => {
    const outcomes = new Set<string>();
    for (let s = 0; s < 40; s++) {
      outcomes.add(resolveMoment({ typeId: 'falta', seed: s, aimX: 0, aimY: 0.05, power: 0.8, attribute: 85 }).outcome);
    }
    expect(outcomes.has('wall')).toBe(true);
  });
});

describe('continuidade/combo', () => {
  it('sequência é determinística e termina em chute', () => {
    const seq = continuitySequence('fixture-1-min-20');
    expect(seq).toEqual(continuitySequence('fixture-1-min-20'));
    expect(MOMENT_TYPES[seq[seq.length - 1]].kind).toBe('shot');
    expect(seq.length).toBeGreaterThanOrEqual(3);
  });

  it('multiplicador sobe x1 → x3 e pressão aperta', () => {
    expect(comboMultiplier(0)).toBe(1);
    expect(comboMultiplier(4)).toBe(3);
    expect(comboMultiplier(99)).toBe(3);
    expect(stageTimeLimit(0)).toBe(7);
    expect(stageTimeLimit(10)).toBe(4.5);
    expect(continuityRating(900, 5, 5, true)).toBeGreaterThan(continuityRating(100, 1, 5, false));
  });
});

describe('deslize contínuo', () => {
  it('caminho pelos companheiros até o gol completa', () => {
    const { teammates } = swipeLayout('treino');
    const path = [{ x: 0, z: 0 }];
    for (const t of teammates) {
      const prev = path[path.length - 1];
      const steps = Math.ceil(Math.hypot(t.x - prev.x, t.z - prev.z) / 2);
      for (let i = 1; i <= steps; i++) {
        path.push({ x: prev.x + ((t.x - prev.x) * i) / steps, z: prev.z + ((t.z - prev.z) * i) / steps });
      }
    }
    const last = path[path.length - 1];
    for (let z = last.z + 2; z <= 46; z += 2) path.push({ x: last.x * (1 - (z - last.z) / 14), z });
    path.push({ x: 0, z: 46.5 });
    const r = evaluateSwipe(path, teammates, [], false);
    expect(r.reached).toBe(6);
    expect(r.outcome).toBe('goal');
  });

  it('soltar, lateral, interceptação e perder contato encerram', () => {
    const { teammates, defenders } = swipeLayout('x');
    expect(evaluateSwipe([{ x: 0, z: 0 }, { x: 0, z: 3 }], teammates, [], true).outcome).toBe('released');
    expect(evaluateSwipe([{ x: 0, z: 0 }, { x: 3, z: 1.5 }, { x: 6, z: 3 }, { x: 9, z: 4.5 }, { x: 11, z: 6 }], teammates, [], false).outcome).toBe('out');
    const d = defenders[0];
    expect(evaluateSwipe([{ x: d.x, z: d.z - 3 }, { x: d.x, z: d.z }, { x: d.x, z: d.z + 3 }], teammates, defenders, false).outcome).toBe('intercepted');
    expect(evaluateSwipe([{ x: 0, z: 0 }, { x: 0, z: 9 }], teammates, [], false).outcome).toBe('lost_contact');
  });
});

describe('qualidade gráfica', () => {
  it('automático detecta aparelho fraco/forte e bateria baixa', () => {
    expect(detectQuality({ deviceMemory: 2, hardwareConcurrency: 4 })).toBe('basico');
    expect(detectQuality({ deviceMemory: 8, hardwareConcurrency: 8, devicePixelRatio: 3 })).toBe('ultra');
    expect(detectQuality({ deviceMemory: 8, hardwareConcurrency: 8, batteryLevel: 0.1, batteryCharging: false })).toBe('basico');
    expect(detectQuality({})).toBe('equilibrado');
  });

  it('ultra em aparelho fraco cai pra alto; downgrade por fps', () => {
    expect(resolveQuality('ultra', { deviceMemory: 2, hardwareConcurrency: 2 }).id).toBe('alto');
    expect(resolveQuality('basico', {}).fpsCap).toBe(30);
    expect(downgradeQuality('alto')).toBe('equilibrado');
    expect(downgradeQuality('basico')).toBe('basico');
    expect(shouldDowngradeForFps(30, resolveQuality('alto', {}))).toBe(true);
    expect(shouldDowngradeForFps(58, resolveQuality('alto', {}))).toBe(false);
  });
});
