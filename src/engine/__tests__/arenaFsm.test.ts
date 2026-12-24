import { describe, expect, it } from 'vitest';
import {
  bufferInput, takeBuffered, fixedSteps, playerFsm, defenderFsm,
  hypeGain, hypeDecay, gamebreakerReady, gamebreakerShotBonus, FIXED_STEP_S,
} from '@/engine/arenaFsm';

describe('arena FSM contrato rua/X1', () => {
  it('buffer de input vale 120ms e expira depois', () => {
    const b = bufferInput(null, 'left', 1000);
    expect(takeBuffered(b, 1120)).toBe('left');
    expect(takeBuffered(b, 1121)).toBeNull();
  });
  it('fixed timestep: mesmo total em quadros diferentes', () => {
    const a = fixedSteps(0, 1 / 30);
    expect(a.steps).toBe(2);
    expect(a.dtS).toBeCloseTo(2 * FIXED_STEP_S);
    const b = fixedSteps(0, 1 / 120);
    expect(b.steps).toBe(0);
    expect(fixedSteps(b.accS, 1 / 120).steps).toBe(1);
  });
  it('FSM jogador prioriza fim/comemoração/desarmado', () => {
    const base = { started: true, finished: false, tricking: false, shooting: false, tackledAgoMs: 9999, goalAgoMs: 9999, moving: true };
    expect(playerFsm(base)).toBe('conduzindo');
    expect(playerFsm({ ...base, tricking: true })).toBe('driblando');
    expect(playerFsm({ ...base, tackledAgoMs: 100 })).toBe('desarmado');
    expect(playerFsm({ ...base, goalAgoMs: 100, tackledAgoMs: 100 })).toBe('comemorando');
    expect(playerFsm({ ...base, finished: true })).toBe('fim');
  });
  it('defensor telegrafa 450ms antes do bote', () => {
    const inRange = { distX: 0.05, z: 0.6, invulnerable: false, telegraphUntilMs: 0, recoverUntilMs: 0, nowMs: 1000 };
    const t = defenderFsm(inRange);
    expect(t.state).toBe('telegraph');
    expect(t.canTackle).toBe(false);
    expect(defenderFsm({ ...inRange, telegraphUntilMs: t.telegraphUntilMs, nowMs: 1200 }).canTackle).toBe(false);
    const bote = defenderFsm({ ...inRange, telegraphUntilMs: t.telegraphUntilMs, nowMs: 1500 });
    expect(bote.state).toBe('bote');
    expect(bote.canTackle).toBe(true);
    // driblou pra longe durante o telegraph: sem desarme
    expect(defenderFsm({ ...inRange, distX: 0.5, telegraphUntilMs: t.telegraphUntilMs, nowMs: 1500 }).state).toBe('perseguindo');
    // invulneravel no bote: telegraph persistiu, mas nao desarma (anti-spam SKILL)
    expect(defenderFsm({ ...inRange, invulnerable: true, telegraphUntilMs: t.telegraphUntilMs, nowMs: 1500 }).canTackle).toBe(false);
  });
  it('hype enche variando/perto, esfria e libera Gamebreaker', () => {
    expect(hypeGain({ repeated: false, nearDefender: true, chain: 3 })).toBeGreaterThan(hypeGain({ repeated: true, nearDefender: false, chain: 0 }));
    expect(hypeDecay(50, 1, false)).toBeLessThan(50);
    expect(gamebreakerReady(100)).toBe(true);
    expect(gamebreakerShotBonus(100)).toBeGreaterThan(0);
    expect(gamebreakerShotBonus(50)).toBe(0);
  });
});
