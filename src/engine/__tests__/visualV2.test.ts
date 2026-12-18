import { describe, expect, it } from 'vitest';
import { atlasFrame, expressionFor, longShadow, parallaxOffset, particleBudget, texturePoints } from '../visualV2';
import { detectQuality } from '../momentPhysics';

describe('visual v2', () => {
  it('frames por estado', () => {
    expect(atlasFrame(0, {})).toBe(0);
    expect(atlasFrame(85 * 9, {})).toBe(1);
    expect([8, 9]).toContain(atlasFrame(1234, { tricking: true }));
    expect([10, 11]).toContain(atlasFrame(1234, { celebrating: true }));
  });
  it('expressão acompanha o lance', () => {
    expect(expressionFor({ celebrating: true })).toBe('joy');
    expect(expressionFor({ chain: 4 })).toBe('grin');
    expect(expressionFor({})).toBe('focus');
  });
  it('parallax e partículas por qualidade', () => {
    expect(Math.abs(parallaxOffset(1, 'far'))).toBeLessThan(Math.abs(parallaxOffset(1, 'mid')));
    expect(particleBudget('basico', 9)).toBe(0);
    expect(particleBudget('ultra', 3)).toBeGreaterThan(particleBudget('alto', 3));
  });
  it('textura determinística e sombra longa só fora do básico', () => {
    expect(texturePoints('quadra', 5)).toEqual(texturePoints('quadra', 5));
    expect(longShadow(100, 'ultra').dx).toBeGreaterThan(longShadow(100, 'equilibrado').dx);
    expect(longShadow(100, 'basico').dx).toBe(0);
  });
  it('Automático reconhece aparelho tipo Galaxy S23+ como Ultra', () => {
    expect(detectQuality({ deviceMemory: 8, hardwareConcurrency: 8, devicePixelRatio: 2.625, screenWidth: 412 })).toBe('ultra');
    expect(detectQuality({ deviceMemory: 6, hardwareConcurrency: 8, devicePixelRatio: 2.625, refreshRate: 120 })).toBe('ultra');
    expect(detectQuality({ deviceMemory: 8, hardwareConcurrency: 8, devicePixelRatio: 2.625, batteryLevel: 0.1, batteryCharging: false })).toBe('basico');
  });
});
