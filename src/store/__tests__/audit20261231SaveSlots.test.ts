import { describe, expect, it } from 'vitest';
import {
  buildReplacementState,
  createCompressedPersistStorage,
  flushPersistStorage,
  prepareEmptySlot,
  quarantineCorruptMainSave,
  SAVE_STORAGE_KEY,
  type StorageLike,
} from '../saveFile';

function makeMemStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => { data.set(k, v); },
    removeItem: (k) => { data.delete(k); },
  };
}

describe('Auditoria 2026-12-31 — Save 3 Slots', () => {
  it('buildReplacementState reconstrói leagues.A.fixtures a partir de allFixtures', () => {
    const fixture = {
      id: 'fix-1',
      week: 1,
      homeClubId: 'c1',
      awayClubId: 'c2',
      competition: 'serie_a',
      division: 'A',
      isPlayed: false,
      homeGoals: 0,
      awayGoals: 0,
    };
    const imported = {
      mode: 'player',
      allFixtures: [fixture],
      leagues: { A: { division: 'A', name: 'Série A', teams: ['c1', 'c2'], standings: [], fixtures: [fixture] } },
      copaDoBrasil: { name: 'Copa', fixtures: [], currentRound: '1' },
      sub20Tournament: { name: 'Sub-20', fixtures: [], standings: [] },
    };
    const next = buildReplacementState({ planTier: 'free' }, imported) as {
      leagues: { A: { fixtures: unknown[] } };
    };
    expect(next.leagues.A.fixtures.length).toBe(1);
  });

  it('prepareEmptySlot cancela pendingPersist para evitar ressurreição no flushPersistStorage', () => {
    const mem = makeMemStorage();
    const origLocal = (globalThis as Record<string, unknown>).localStorage;
    (globalThis as Record<string, unknown>).localStorage = mem;
    try {
      const storage = createCompressedPersistStorage(() => mem);
      storage.setItem(SAVE_STORAGE_KEY, { state: { mode: 'player' }, version: 1 });
      expect(prepareEmptySlot(mem, 1)).toBe(true);
      flushPersistStorage();
      expect(mem.getItem(SAVE_STORAGE_KEY)).toBeNull();
    } finally {
      (globalThis as Record<string, unknown>).localStorage = origLocal;
    }
  });

  it('quarantineCorruptMainSave não trava quando localStorage está cheio (QuotaExceededError)', () => {
    const data = new Map<string, string>([[SAVE_STORAGE_KEY, '{corrupt-json']]);
    const quotaStorage: StorageLike = {
      getItem: (k) => data.get(k) ?? null,
      setItem: () => { throw new Error('QuotaExceededError'); },
      removeItem: (k) => { data.delete(k); },
    };
    expect(quarantineCorruptMainSave(quotaStorage)).toBe(true);
    expect(quotaStorage.getItem(SAVE_STORAGE_KEY)).toBeNull();
  });

  it('createCompressedPersistStorage bloqueia gravação se outra aba trocou ACTIVE_SLOT_KEY', () => {
    const mem = makeMemStorage();
    mem.setItem('bola-na-rede-active-slot', '1');
    const storage = createCompressedPersistStorage(() => mem);
    mem.setItem('bola-na-rede-active-slot', '2');
    storage.setItem(SAVE_STORAGE_KEY, { state: { mode: 'player' }, version: 1 });
    flushPersistStorage();
    expect(mem.getItem(SAVE_STORAGE_KEY)).toBeNull();
  });
});
