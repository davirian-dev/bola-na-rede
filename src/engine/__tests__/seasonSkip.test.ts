import { afterEach, describe, expect, it, vi } from 'vitest';
import { weeksRemainingInSeason } from '@/engine/seasonSkip';
import LZString from 'lz-string';
import {
  createCompressedStorage,
  isPersistPaused,
  parseSaveFile,
  serializeSaveFile,
  setPersistPaused,
} from '@/store/saveFile';
import { useGameStore } from '@/store/gameStore';

/** RNG determinístico (LCG) para a temporada simulada ser reproduzível. */
function seedRandom(seed = 42) {
  let s = seed;
  return vi.spyOn(Math, 'random').mockImplementation(() => {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  setPersistPaused(false);
});

describe('simular temporada / ano inteiro', () => {
  it('calcula as semanas restantes do ano', () => {
    expect(weeksRemainingInSeason(1)).toBe(48);
    expect(weeksRemainingInSeason(48)).toBe(1);
    expect(weeksRemainingInSeason(49)).toBe(0);
  });

  it('pausa a gravação do persist durante o pulo e retoma depois', () => {
    const written: Record<string, string> = {};
    const storage = createCompressedStorage(() => ({
      getItem: (k: string) => written[k] ?? null,
      setItem: (k: string, v: string) => {
        written[k] = v;
      },
      removeItem: (k: string) => {
        delete written[k];
      },
    }));

    setPersistPaused(true);
    expect(isPersistPaused()).toBe(true);
    storage.setItem('save', '{"a":1}');
    expect(written['save']).toBeUndefined();

    setPersistPaused(false);
    storage.setItem('save', '{"a":1}');
    expect(written['save']).toBeDefined();
    expect(storage.getItem('save')).toBe('{"a":1}');
  });

  it('backup cru comprimido (LZ:) volta pelo import', () => {
    const state = {
      mode: 'player',
      seasonYear: 2026,
      currentWeek: 10,
      generation: 1,
      clubs: { fla: { id: 'fla', name: 'Flamengo' } },
      leagues: {},
      allFixtures: [],
      playerProfile: { name: 'Teste', clubId: 'fla' },
    };
    const raw = 'LZ:' + LZString.compressToUTF16(
      JSON.stringify({ state, version: 1 }),
    );
    const parsed = parseSaveFile(raw);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.summary.clubName).toBe('Flamengo');
    // E o envelope exportado continua valendo.
    expect(parseSaveFile(serializeSaveFile(state)).ok).toBe(true);
  });

  it(
    'simula a temporada completa, vira o ano e gera o resumo daquele ano',
    async () => {
      seedRandom(2026);
      const store = useGameStore.getState();
      // Gate free/pro: começar no Flamengo (Série A) exige plano pro;
      // free cairia p/ a Série D e o resumo seria de outro clube.
      store.setPlanTier('pro');
      store.startPlayerCareer({
        name: 'Teste Temporada',
        nickname: 'Teste',
        age: 19,
        position: 'ATA',
        clubId: 'fla',
      });
      expect(useGameStore.getState().seasonYear).toBe(2026);
      expect(useGameStore.getState().currentWeek).toBe(1);

      const startedAt = Date.now();
      const summary = await useGameStore.getState().simulateSeason();
      const elapsedMs = Date.now() - startedAt;

      const state = useGameStore.getState();
      expect(summary).not.toBeNull();
      expect(summary!.completedSeason).toBe(true);
      expect(summary!.year).toBe(2026);
      expect(summary!.nextYear).toBe(2027);
      expect(summary!.weeksSimulated).toBe(48);
      expect(summary!.matchesSimulated).toBeGreaterThan(1000);
      expect(summary!.club.name).toBe(state.clubs['fla'].name);
      expect(summary!.club.position).toBeGreaterThanOrEqual(1);
      expect(summary!.club.position).toBeLessThanOrEqual(20);
      expect(summary!.player).toBeDefined();
      expect(summary!.player!.matches).toBeGreaterThan(10);
      expect(summary!.player!.ageAfter).toBe(summary!.player!.ageBefore + 1);
      expect(summary!.champions?.serieA).toBeTruthy();
      expect(summary!.topScorers.length).toBeGreaterThan(0);

      // Ano virou, calendário novo limpo e modal do resumo aberto.
      expect(state.seasonYear).toBe(2027);
      expect(state.currentWeek).toBe(1);
      expect(state.allFixtures.every((f) => !f.isPlayed)).toBe(true);
      expect(state.yearSummaryModalOpen).toBe(true);
      expect(state.lastYearSummary?.year).toBe(2026);
      expect(state.seasonSkipProgress).toBeNull();
      expect(state.roundResultModalOpen).toBe(false);
      // Decisões interativas não nascem no meio do pulo.
      expect(state.pendingControversy).toBeUndefined();
      expect(state.pendingDilemma).toBeNull();
      // Não pode travar o celular: temporada inteira em poucos segundos.
      expect(elapsedMs).toBeLessThan(60000); // VM compartilhada; no aparelho o chunk+progresso evita travar
    },
    120000,
  );

  it(
    'parar no meio mantém as semanas simuladas e resume o parcial',
    async () => {
      seedRandom(7);
      const store = useGameStore.getState();
      store.setPlanTier('pro'); // Palmeiras (Série A) é clube pro no gate free/pro
      store.startManagerCareer({
        name: 'Treinador Teste',
        age: 45,
        philosophy: 'balanced',
        formation: '4-3-3',
        clubId: 'pal',
      });
      const yearBefore = useGameStore.getState().seasonYear;

      const promise = useGameStore.getState().simulateSeason();
      // Cancela logo no começo: o loop cede a thread a cada 2 semanas.
      useGameStore.getState().cancelSeasonSimulation();
      const summary = await promise;

      const state = useGameStore.getState();
      expect(summary).not.toBeNull();
      expect(summary!.completedSeason).toBe(false);
      expect(summary!.manager).toBeDefined();
      expect(state.seasonYear).toBe(yearBefore);
      expect(state.currentWeek).toBeGreaterThan(1);
      expect(state.currentWeek).toBeLessThan(48);
      expect(state.yearSummaryModalOpen).toBe(true);
    },
    120000,
  );
});
