import { describe, expect, it } from 'vitest';
import { atlasFrameV3, ballLiftV3, beardAssetKey, footAnchor, hairAssetKey, hitboxMatchesSprite, PLAYER_HITBOX, recolorMap, spriteScale } from '../visualV3';
import { equilibrioZone, gearForShells, newEquilibrio, startPose, stepEquilibrio } from '../equilibrio';
import { DEFAULT_CUSTOMIZATION, finishFreestyle, sanitizeCustomization } from '../freestyle';

describe('personagem v3 — frames/contato/hitbox', () => {
  it('frames por estado sem sair do atlas', () => {
    for (let t = 0; t < 5000; t += 37) {
      expect(atlasFrameV3(t, {})).toBeGreaterThanOrEqual(0);
      expect(atlasFrameV3(t, {})).toBeLessThan(12);
      expect(atlasFrameV3(t, { tricking: true })).toBeGreaterThanOrEqual(12);
      expect(atlasFrameV3(t, { tricking: true })).toBeLessThan(16);
      expect(atlasFrameV3(t, { kicking: true })).toBeGreaterThanOrEqual(16);
      expect(atlasFrameV3(t, { kicking: true })).toBeLessThan(20);
      expect(atlasFrameV3(t, { celebrating: true })).toBeGreaterThanOrEqual(20);
      expect(atlasFrameV3(t, { celebrating: true })).toBeLessThan(24);
    }
  });
  it('ciclo de corrida preso à velocidade (sem deslizar)', () => {
    // Em 1020ms: velocidade 1 = 12 frames (1 ciclo), velocidade 2 = 2 ciclos.
    expect(atlasFrameV3(1020, {}, 1)).toBe(0);
    expect(atlasFrameV3(510, {}, 2)).toBe(0);
    expect(atlasFrameV3(255, {}, 2)).toBe(6);
  });
  it('pé plantado no chão na corrida e bola toca no ritmo', () => {
    for (let f = 0; f < 12; f++) {
      const a = footAnchor(f);
      expect(a.planted).toBe(true);
      expect(a.y).toBeCloseTo(306 / 320, 3);
      expect(a.x).toBeGreaterThan(0.25); expect(a.x).toBeLessThan(0.75);
    }
    expect(ballLiftV3(0, {})).toBe(0);
    expect(ballLiftV3(255, {})).toBeGreaterThan(0.1);
    expect(footAnchor(18).planted).toBe(false); // impacto do chute no ar
  });
  it('hitbox alinhada ao tronco desenhado', () => {
    expect(Math.abs(hitboxMatchesSprite() - PLAYER_HITBOX)).toBeLessThan(0.02);
  });
  it('recolor da personalização cobre pele/cabelo/kit e escala por corpo', () => {
    const map = recolorMap({ ...DEFAULT_CUSTOMIZATION, skin: '#5c3836', shirtColor: '#dc2626' });
    expect(map.get('198,134,66')).toEqual([92, 56, 54]);
    expect(map.get('22,163,74')).toEqual([220, 38, 38]);
    expect(spriteScale({ ...DEFAULT_CUSTOMIZATION, body: 'forte' }).x).toBeGreaterThan(1);
    expect(spriteScale({ ...DEFAULT_CUSTOMIZATION, body: 'leve' }).x).toBeLessThan(1);
  });
  it('cabelo/barba genéricos mapeiam pro atlas', () => {
    expect(hairAssetKey('tranca nagô')).toBe('TRANCA_NAGO');
    expect(hairAssetKey('risco na sobrancelha')).toBe('RISCO');
    expect(hairAssetKey('inexistente')).toBe('CACHEADO');
    expect(beardAssetKey('cavanhaque')).toBe('CAVANHAQUE');
    expect(beardAssetKey('sem')).toBeNull();
    expect(hairAssetKey('longo')).toBe('LONGO');
    expect(hairAssetKey('black power')).toBe('BLACK_POWER');
    expect(hairAssetKey('topete')).toBe('TOPETE');
    expect(hairAssetKey('raspado')).toBe('RASPADO');
    expect(hairAssetKey('franja')).toBe('FRANJA');
    expect(beardAssetKey('bigode')).toBe('BIGODE');
    expect(beardAssetKey('costeletas')).toBe('COSTELETAS');
    expect(beardAssetKey('sombreada')).toBe('SOMBREADA');
    expect(sanitizeCustomization({ hairStyle: 'black power', beardStyle: 'bigode' } as never).hairStyle).toBe('black power');
    expect(sanitizeCustomization({ hairStyle: 'franja', beardStyle: 'costeletas' } as never).beardStyle).toBe('costeletas');
  });
  it('save antigo de personalização migra sem quebrar', () => {
    const old = sanitizeCustomization({ beard: true, tattoo: 'braço tribal genérico' } as never);
    expect(old.beardStyle).toBe('cheia');
    expect(old.tattoo).toBe('tribal original');
    expect(old.browSlit).toBe('sem');
    expect(sanitizeCustomization({ hairStyle: 'risco na sobrancelha' } as never).browSlit).toBe('1-direita');
  });
});

describe('modo Equilíbrio da Bola', () => {
  const gear = gearForShells(0);
  function run(controller: (angle: number, vel: number) => number, seconds = 90, grip = 1) {
    let s = newEquilibrio();
    for (let t = 0; t < seconds * 60 && !s.fallen; t++) {
      s = stepEquilibrio(s, { dt: 1 / 60, lean: controller(s.angle, s.vel), terrainGrip: grip, gear, now: t * 16.7 });
    }
    return s;
  }
  it('sem microajuste cai rápido; segurar um lado também cai', () => {
    expect(run(() => 0).fallen).toBe(true);
    expect(run(() => 0).distanceM).toBeLessThan(15);
    expect(run(() => 1).fallen).toBe(true);
  });
  it('microajuste proporcional vai longe; iniciante atrasado cai no meio', () => {
    const expert = run((a, v) => Math.max(-1, Math.min(1, a * 3 + v * 0.8)));
    expect(expert.distanceM).toBeGreaterThan(180);
    const beginner = run((a) => (a > 0.12 ? 0.7 : a < -0.12 ? -0.7 : 0));
    expect(beginner.fallen).toBe(true);
    expect(beginner.distanceM).toBeGreaterThan(20);
    expect(beginner.distanceM).toBeLessThan(expert.distanceM);
  });
  it('pose estreita a zona e equipamento melhor alarga', () => {
    expect(equilibrioZone(gear, true)).toBeLessThan(equilibrioZone(gear, false));
    expect(gearForShells(18).zone).toBeGreaterThan(gearForShells(0).zone);
    const posed = startPose(newEquilibrio(), 1000);
    expect(posed.poses).toBe(1);
    expect(startPose(posed, 1500).poses).toBe(1); // sem spam de pose
  });
  it('resultado do equilíbrio é elegível a recompensa', () => {
    const r = finishFreestyle({ sessionId: 'eq1', mode: 'equilibrio', score: 3000, bestChain: 4, tricks: 30, finished: true });
    expect(r.rewardEligible).toBe(true);
    expect(r.shells).toBeGreaterThan(0);
  });
});
