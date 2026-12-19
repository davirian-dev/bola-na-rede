import { describe, expect, it } from 'vitest';
import { clutchMultiplier, isClutchMoment, signatureMomentFor } from '../signatureMoment';
import type { Player } from '@/types/game';

const star = (traits: string[], overall = 95) => ({ signatureTraits: traits, overall }) as Pick<Player, 'signatureTraits' | 'overall'>;
const common = star([], 78);

describe('assinatura visível + clutch', () => {
  it('clutch só na reta final de jogo apertado ou grande', () => {
    expect(isClutchMoment({ minute: 88, goalDiff: 0 })).toBe(true);
    expect(isClutchMoment({ minute: 76, goalDiff: 1 })).toBe(true);
    expect(isClutchMoment({ minute: 88, goalDiff: 3 })).toBe(false);
    expect(isClutchMoment({ minute: 88, goalDiff: 3, bigMatch: true })).toBe(true);
    expect(isClutchMoment({ minute: 40, goalDiff: 0 })).toBe(false);
  });

  it('multiplicador cresce com o nível e não mexe em quem não tem assinatura', () => {
    const ctx = { minute: 85, goalDiff: 1 };
    expect(clutchMultiplier(common, ctx)).toBe(1);
    expect(clutchMultiplier(star(['trait_relentless_finisher:1']), ctx)).toBeCloseTo(1.18);
    expect(clutchMultiplier(star(['trait_relentless_finisher:2']), ctx)).toBeCloseTo(1.3);
    expect(clutchMultiplier(star(['trait_relentless_finisher:3']), ctx)).toBeCloseTo(1.45);
    expect(clutchMultiplier(star(['trait_relentless_finisher:3']), { ...ctx, bigMatch: true })).toBeCloseTo(1.55);
    expect(clutchMultiplier(star(['trait_relentless_finisher:3']), { minute: 20, goalDiff: 0 })).toBe(1);
  });

  it('selo pra tela traz nome, nível e flag clutch', () => {
    const moment = signatureMomentFor(star(['trait_supernatural_vision:3']), { minute: 90, goalDiff: 0 });
    expect(moment?.label).toContain('Visão sobrenatural');
    expect(moment?.label).toContain('III · Lenda');
    expect(moment?.clutch).toBe(true);
    expect(signatureMomentFor(common, { minute: 90, goalDiff: 0 })).toBeUndefined();
    expect(signatureMomentFor(star(['trait_wall:2'], 91), { minute: 10, goalDiff: 0 })?.clutch).toBe(false);
  });
});
