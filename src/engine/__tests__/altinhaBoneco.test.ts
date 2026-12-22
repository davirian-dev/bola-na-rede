import { describe, expect, it } from 'vitest';
import {
  ALTINHA_BONECO_RANGE_PX,
  altinhaBallDropY,
  bonecoActionForFeedback,
  stepBoneco,
} from '../altinhaBoneco';

describe('boneco da altinha', () => {
  it('persegue a bola pra direita e esquerda sem passar do ponto', () => {
    let x = 0;
    for (let i = 0; i < 60; i++) x = stepBoneco(x, 0.8, 16).x;
    expect(x).toBeGreaterThan(0.8 * ALTINHA_BONECO_RANGE_PX - 2);
    expect(x).toBeLessThanOrEqual(0.8 * ALTINHA_BONECO_RANGE_PX);

    for (let i = 0; i < 90; i++) x = stepBoneco(x, -0.8, 16).x;
    expect(x).toBeLessThan(-0.8 * ALTINHA_BONECO_RANGE_PX + 2);
    expect(x).toBeGreaterThanOrEqual(-0.8 * ALTINHA_BONECO_RANGE_PX);
  });

  it('inclina e vira pro lado da busca; parado no centro não inclina', () => {
    const right = stepBoneco(0, 1, 16);
    expect(right.tiltDeg).toBeGreaterThan(0);
    expect(right.facing).toBe(1);
    expect(right.chasing).toBe(true);

    const left = stepBoneco(0, -1, 16);
    expect(left.tiltDeg).toBeLessThan(0);
    expect(left.facing).toBe(-1);

    const still = stepBoneco(0, 0, 16);
    expect(still.x).toBe(0);
    expect(still.tiltDeg).toBe(0);
    expect(still.chasing).toBe(false);
  });

  it('dt gigante (aba oculta) não teleporta', () => {
    const step = stepBoneco(0, 1, 60_000);
    expect(step.x).toBeLessThan(ALTINHA_BONECO_RANGE_PX);
  });

  it('bola desce pro toque quando o anel fecha', () => {
    expect(altinhaBallDropY(1.75)).toBeLessThan(altinhaBallDropY(1));
    expect(altinhaBallDropY(1)).toBe(0);
    expect(altinhaBallDropY(0.6)).toBeGreaterThan(0);
  });

  it('ação reage ao resultado do toque', () => {
    expect(bonecoActionForFeedback('perfeito')).toBe('comemoracao');
    expect(bonecoActionForFeedback('bom', 'buscou')).toBe('truque');
    expect(bonecoActionForFeedback('bom', 'centrado')).toBe('embaixadinha');
    expect(bonecoActionForFeedback('timeout')).toBe('tristeza');
    expect(bonecoActionForFeedback('erro', 'fora')).toBe('tristeza');
    expect(bonecoActionForFeedback('erro')).toBe('equilibrio');
  });
});
