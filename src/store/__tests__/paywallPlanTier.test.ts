import { describe, expect, it } from 'vitest';
import {
  buildReplacementState,
  parseSaveFile,
  sanitizeImportedState,
  serializeSaveFile,
} from '../saveFile';

// Matriz 24/12/2026: planTier editável no save importado concedia PRO.
// PRO é entitlement da conta (profiles.plan); arquivo nunca concede,
// importação nunca derruba quem já é PRO neste aparelho/conta.
describe('paywall: planTier não vem do arquivo importado', () => {
  it('sanitize força free mesmo com planTier pro no arquivo', () => {
    expect(sanitizeImportedState({ planTier: 'pro' }).planTier).toBe('free');
    expect(sanitizeImportedState({ planTier: 'superpro' }).planTier).toBe('free');
    expect(sanitizeImportedState({}).planTier).toBe('free');
  });

  it('importar save pro sendo free continua free (sem ganho)', () => {
    const next = buildReplacementState(
      { planTier: 'free', mode: 'player' },
      { planTier: 'pro', mode: 'manager' },
    );
    expect(next.planTier).toBe('free');
    expect(next.mode).toBe('manager');
  });

  it('importar save free sendo pro mantém pro (sem perda)', () => {
    const next = buildReplacementState(
      { planTier: 'pro', mode: 'player' },
      { planTier: 'free', mode: 'manager' },
    );
    expect(next.planTier).toBe('pro');
  });

  it('export não carrega planTier e o arquivo segue importável', () => {
    const state = {
      mode: 'player',
      generation: 1,
      seasonYear: 2027,
      currentWeek: 18,
      planTier: 'pro',
      isGuest: true,
      playerProfile: {
        id: 'p1', name: 'Teste', clubId: 'bah', overall: 80,
        attributes: { pace: 70 }, morale: 80, energy: 90,
        stats: { matchesPlayed: 1, goals: 0, assists: 0 },
      },
      clubs: { bah: { id: 'bah', name: 'Bahia', roster: [] } },
      leagues: { A: { id: 'A', table: [] } },
      allFixtures: [],
      trophies: [],
    };
    const text = serializeSaveFile(state);
    expect(text).not.toContain('planTier');
    const parsed = parseSaveFile(text);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.state.planTier).toBe('free');
  });

  it('arquivo antigo com planTier pro importa, mas nasce free', () => {
    const legacy = JSON.stringify({
      mode: 'player',
      generation: 1,
      seasonYear: 2027,
      currentWeek: 18,
      planTier: 'pro',
      playerProfile: {
        id: 'p1', name: 'Teste', clubId: 'bah', overall: 80,
        attributes: { pace: 70 }, morale: 80, energy: 90,
        stats: { matchesPlayed: 1, goals: 0, assists: 0 },
      },
      clubs: { bah: { id: 'bah', name: 'Bahia', roster: [] } },
      leagues: { A: { id: 'A', table: [] } },
      allFixtures: [],
      trophies: [],
    });
    const parsed = parseSaveFile(legacy);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.state.planTier).toBe('free');
  });
});
