// Regressões dos resíduos/QA A-D de 21/12/2026 (S23+, Safari/WebKit,
// Antigravity revisão 2). Cada bloco = um item do pedido de correção.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  activateSlot, exportSlotSaveFile, isValidSlot, parseSaveFile, prepareEmptySlot,
  readSlotMeta, sanitizeImportedState, serializeSaveFile, snapshotCurrentToSlot,
  type StorageLike,
} from '../saveFile';
import { chibiHairForHairStyle } from '@/engine/chibiAge';
import { looksIncognito } from '@/lib/incognito';
import { generateBrazilDatabase } from '@/data/brazilSeed';
import { generateEuropeanClubs } from '@/data/europeanLeaguesSeed';
import { generateGlobalClubs } from '@/data/globalLeaguesSeed';
import { applyRealWorldData } from '@/data/realWorldIntegration';
import { generateAnnualCalendar } from '@/engine/calendar';

function memoryStorage(seed: Record<string, string> = {}): StorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(seed));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => { data.set(k, v); },
    removeItem: (k) => { data.delete(k); },
  };
}

function minimalSave(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    mode: 'player', seasonYear: 2026, currentWeek: 2,
    playerProfile: { name: 'Teste', clubId: 'bah' },
    clubs: { bah: { id: 'bah', name: 'Bahia' } },
    leagues: {}, allFixtures: [],
    ...overrides,
  };
}

describe('1) CSP + hairStyle->chibiHair', () => {
  it('connect-src libera blob: e data: (textura GLTF do chibi / colormap altinha)', () => {
    const config = readFileSync('next.config.ts', 'utf8');
    expect(config).toContain("connect-src 'self' blob: data:");
  });
  it('corte 2D sincroniza o cabelo do boneco 3D', () => {
    expect(chibiHairForHairStyle('dreads')).toBe('cornrows');
    expect(chibiHairForHairStyle('afro')).toBe('cornrows');
    expect(chibiHairForHairStyle('bald')).toBe('none');
    expect(chibiHairForHairStyle('short')).toBe('fade');
    expect(chibiHairForHairStyle('undercut')).toBe('fade');
  });
});

describe('2) import incompleto não quebra o dashboard', () => {
  it('rejeita save de jogador sem playerProfile (e treinador sem managerProfile)', () => {
    const noPlayer = parseSaveFile(serializeSaveFile(minimalSave({ playerProfile: undefined })));
    expect(noPlayer.ok).toBe(false);
    const noManager = parseSaveFile(serializeSaveFile(minimalSave({ mode: 'manager' })));
    expect(noManager.ok).toBe(false);
  });
  it('completa attributes e clamp morale/energy/onlineStats', () => {
    const state = sanitizeImportedState(minimalSave({
      playerProfile: { name: 'Teste', clubId: 'bah', morale: 999, energy: -5, attributes: { pace: 500, shooting: 'x' } },
      onlineStats: { elo: 99999, wins: -3, losses: 10 ** 9, division: 'Ouro'.repeat(30), matchHistory: Array(50).fill({}) },
    }));
    const profile = state.playerProfile as Record<string, unknown>;
    const attributes = profile.attributes as Record<string, number>;
    expect(attributes.pace).toBe(99);
    expect(attributes.shooting).toBe(50);
    expect(attributes.dribbling).toBe(50);
    expect(profile.morale).toBe(100);
    expect(profile.energy).toBe(0);
    const online = state.onlineStats as Record<string, unknown>;
    expect(online.elo).toBe(4000);
    expect(online.wins).toBe(0);
    expect(online.losses).toBe(100_000);
    expect((online.division as string).length).toBeLessThanOrEqual(30);
    expect(online.matchHistory).toHaveLength(20);
  });
  it('onlineStats malformado é removido, não quebra', () => {
    const state = sanitizeImportedState(minimalSave({ onlineStats: 'lixo' }));
    expect(state.onlineStats).toBeUndefined();
  });
});

describe('3) slots: meta corrompida, bounds 1-3', () => {
  it('meta corrompida não esconde carreira existente', () => {
    const storage = memoryStorage({
      'bola-na-rede-slot-2': '{"state":{}}',
      'bola-na-rede-slot-2-meta': '{corrompido',
    });
    expect(readSlotMeta(storage, 2)?.name).toBe('Carreira salva');
    const storage2 = memoryStorage({
      'bola-na-rede-slot-2': '{"state":{}}',
      'bola-na-rede-slot-2-meta': '{"semNome":true}',
    });
    expect(readSlotMeta(storage2, 2)?.name).toBe('Carreira salva');
  });
  it('slot fora de 1-3 é recusado em todas as operações', () => {
    const storage = memoryStorage({ 'bola-na-rede-storage': '{"state":{}}' });
    for (const bad of [0, 4, -1, 1.5, Number.NaN]) {
      expect(isValidSlot(bad)).toBe(false);
      expect(readSlotMeta(storage, bad)).toBeNull();
      expect(activateSlot(storage, bad)).toBe(false);
      expect(prepareEmptySlot(storage, bad)).toBe(false);
      expect(exportSlotSaveFile(storage, bad)).toBeNull();
      expect(snapshotCurrentToSlot(storage, bad, { name: 'x', modeLabel: '', clubName: '', seasonYear: 2026, currentWeek: 1 })).toBe(false);
    }
    expect(storage.data.has('bola-na-rede-slot-0')).toBe(false);
    expect(storage.data.has('bola-na-rede-slot-4')).toBe(false);
  });
});

describe('6) anônima: cota grande não basta, FileSystem negado conta', () => {
  it('heurística combinada sem falso positivo por falta de prova', () => {
    expect(looksIncognito({ quota: 10_737_927_224, fileSystemAvailable: false })).toBe(true);
    expect(looksIncognito({ quota: 10_737_927_224, fileSystemAvailable: true })).toBe(false);
    expect(looksIncognito({ quota: 10_737_927_224 })).toBe(false);
    expect(looksIncognito({ quota: 120 * 1024 * 1024 })).toBe(true);
    expect(looksIncognito({})).toBe(false);
  });
});

describe('7) SW: fallback só navegação', () => {
  it('sw.js não mascara RSC/API offline com a landing', () => {
    const sw = readFileSync('public/sw.js', 'utf8');
    expect(sw).toContain("event.request.mode === 'navigate'");
    expect(sw).toContain('status: 504');
    expect(sw).not.toContain('return cached || caches.match');
  });
});

describe('Libertadores sem CONCACAF / Champions com Itália', () => {
  it('participantes corrigidos, formato 32 mantido', () => {
    const clubs = applyRealWorldData({
      ...generateBrazilDatabase().clubs,
      ...generateEuropeanClubs(),
      ...generateGlobalClubs(),
    });
    const cal = generateAnnualCalendar(clubs, 2026);
    const participants = (comp: string) => new Set(
      cal.allFixtures.filter((f) => f.competition === comp && f.stage === 'grupo')
        .flatMap((f) => [f.homeClubId, f.awayClubId]),
    );
    const liberta = participants('libertadores');
    expect(liberta.size).toBe(32);
    for (const id of liberta) {
      expect(['MEXICO', 'MLS'], `${clubs[id]?.name} na Libertadores`).not.toContain(clubs[id]?.division);
    }
    const champions = participants('champions_league');
    expect(champions.size).toBe(32);
    const italians = [...champions].filter((id) => clubs[id]?.division === 'SERIE_A_ITA');
    expect(italians.length).toBeGreaterThanOrEqual(4);
  });
});
