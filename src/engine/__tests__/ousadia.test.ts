import { describe, expect, it } from 'vitest';
import {
  addOusadia,
  canGamebreaker,
  classifyDribbleSwipe,
  defenderLean,
  evaluateDribble,
  normalizeOusadia,
  ousadiaGainForMoment,
  ousadiaReplayAction,
  ousadiaSceneAction,
  resolveGamebreaker,
  OUSADIA_MAX,
} from '../ousadia';
import { resolveMoment } from '../momentPhysics';
import { migratePersistedState } from '@/store/saveFile';

describe('barra Ousadia / save antigo', () => {
  it('save antigo sem o campo = barra vazia, sem quebrar', () => {
    expect(normalizeOusadia(undefined)).toBe(0);
    expect(normalizeOusadia(null)).toBe(0);
    expect(normalizeOusadia('cheia')).toBe(0);
    expect(normalizeOusadia(Number.NaN)).toBe(0);
  });

  it('clampa piso/teto e arredonda', () => {
    expect(normalizeOusadia(-20)).toBe(0);
    expect(normalizeOusadia(140)).toBe(OUSADIA_MAX);
    expect(normalizeOusadia(41.6)).toBe(42);
    expect(addOusadia(90, 34)).toBe(100);
    expect(addOusadia(5, -10)).toBe(0);
    expect(addOusadia(undefined, 34)).toBe(34);
  });

  it('migração: save antigo ganha barra 0 e preserva a carreira; valor corrompido saneia', () => {
    const antigo = migratePersistedState(
      { playerProfile: { name: 'Davi', overall: 80 }, clubs: {} },
      1,
    ) as { playerProfile: Record<string, unknown> };
    expect(antigo.playerProfile.ousadiaBar).toBeUndefined();
    expect(normalizeOusadia(antigo.playerProfile.ousadiaBar)).toBe(0);
    expect(antigo.playerProfile.name).toBe('Davi');
    expect(antigo.playerProfile.overall).toBe(80);

    const corrompido = migratePersistedState(
      { playerProfile: { name: 'Davi', ousadiaBar: 9999 } },
      1,
    ) as { playerProfile: Record<string, unknown> };
    expect(corrompido.playerProfile.ousadiaBar).toBe(100);

    const valido = migratePersistedState(
      { playerProfile: { name: 'Davi', ousadiaBar: 57 } },
      1,
    ) as { playerProfile: Record<string, unknown> };
    expect(valido.playerProfile.ousadiaBar).toBe(57);
  });

  it('ganho por execução: limpo enche mais, erro não enche', () => {
    expect(ousadiaGainForMoment({ outcome: 'goal', success: true, executionQuality: 90 })).toBe(16);
    expect(ousadiaGainForMoment({ outcome: 'goal', success: true, executionQuality: 40 })).toBe(10);
    expect(ousadiaGainForMoment({ outcome: 'received', success: true, executionQuality: 90 })).toBe(10);
    expect(ousadiaGainForMoment({ outcome: 'saved', success: false, executionQuality: 95 })).toBe(0);
  });
});

describe('gesto do drible (swipe e botões, mesma regra)', () => {
  it('classifica swipe e ignora toque curto/diagonal ambígua', () => {
    expect(classifyDribbleSwipe(-80, 10)).toBe('esquerda');
    expect(classifyDribbleSwipe(80, -10)).toBe('direita');
    expect(classifyDribbleSwipe(10, -90)).toBe('chapeu');
    expect(classifyDribbleSwipe(10, 10)).toBeNull();
    expect(classifyDribbleSwipe(60, -55)).toBeNull();
    expect(classifyDribbleSwipe(0, 90)).toBeNull(); // pra baixo não é gesto
  });

  it('determinístico pela seed: mesmo lance, mesmo drible (anti-reroll)', () => {
    const input = { gesture: 'esquerda' as const, seed: 'fixture-1-min-88', dribbling: 82, opponentOverall: 74 };
    expect(evaluateDribble(input)).toEqual(evaluateDribble(input));
    expect(defenderLean('fixture-1-min-88')).toBe(defenderLean('fixture-1-min-88'));
  });

  it('cortar contra a inclinação passa limpo bem mais que cortar pra cima do marcador', () => {
    let contra = 0;
    let emCima = 0;
    const N = 600;
    for (let i = 0; i < N; i++) {
      const seed = `lance-${i}`;
      const lean = defenderLean(seed);
      const outro = lean === 'esquerda' ? 'direita' : 'esquerda';
      if (evaluateDribble({ gesture: outro, seed, dribbling: 78, opponentOverall: 74 }).outcome === 'limpo') contra++;
      if (evaluateDribble({ gesture: lean, seed, dribbling: 78, opponentOverall: 74 }).outcome === 'limpo') emCima++;
    }
    expect(contra / N).toBeGreaterThan(0.55);
    expect(emCima / N).toBeLessThan(0.45);
    expect(contra).toBeGreaterThan(emCima * 1.6);
  });

  it('drible limpo enche a barra e ajuda o chute; desarmado cobra pressão', () => {
    let limpo = null as ReturnType<typeof evaluateDribble> | null;
    let desarmado = null as ReturnType<typeof evaluateDribble> | null;
    for (let i = 0; i < 200 && (!limpo || !desarmado); i++) {
      const r = evaluateDribble({ gesture: 'chapeu', seed: `busca-${i}`, dribbling: 75, opponentOverall: 75 });
      if (r.outcome === 'limpo') limpo = r;
      if (r.outcome === 'desarmado') desarmado = r;
    }
    expect(limpo?.ousadiaDelta).toBe(42);
    expect(limpo?.comboBonus).toBe(1);
    expect(limpo?.pressureFactor).toBe(1);
    expect(desarmado?.ousadiaDelta).toBeLessThan(0);
    expect(desarmado?.pressureFactor).toBeGreaterThan(1.2);
  });

  it('ninguém tem drible garantido: craque ainda perde, perna de pau ainda passa', () => {
    let craquePerdeu = 0;
    let fracoPassou = 0;
    for (let i = 0; i < 400; i++) {
      const seed = `extremo-${i}`;
      const lean = defenderLean(seed);
      const outro = lean === 'esquerda' ? 'direita' : 'esquerda';
      if (evaluateDribble({ gesture: outro, seed, dribbling: 99, opponentOverall: 50 }).outcome !== 'limpo') craquePerdeu++;
      if (evaluateDribble({ gesture: outro, seed, dribbling: 45, opponentOverall: 90 }).outcome === 'limpo') fracoPassou++;
    }
    expect(craquePerdeu).toBeGreaterThan(0);
    expect(fracoPassou).toBeGreaterThan(0);
  });
});

describe('Gamebreaker sem gol garantido', () => {
  const base = {
    typeId: 'colocado' as const, aimX: 0.72, aimY: 0.55, power: 0.85,
    attribute: 80, opponentOverall: 78,
  };

  it('só com a barra cheia, e consome a barra inteira', () => {
    expect(canGamebreaker(99)).toBe(false);
    expect(canGamebreaker(100)).toBe(true);
    expect(resolveGamebreaker({ ...base, seed: 'gb-1', ousadiaBar: 99 })).toBeNull();
    const usado = resolveGamebreaker({ ...base, seed: 'gb-1', ousadiaBar: 100 });
    expect(usado?.ousadiaAfter).toBe(0);
    expect(usado?.result.label).toMatch(/Gamebreaker|GAMEBREAKER/);
  });

  it('melhora a conversão, mas goleiro defende e bola sai: nunca 100%', () => {
    let golsGb = 0;
    let golsNormal = 0;
    const desfechos = new Set<string>();
    const N = 800;
    for (let i = 0; i < N; i++) {
      const seed = `gb-lance-${i}`;
      const gb = resolveGamebreaker({ ...base, seed, ousadiaBar: 100 });
      if (gb?.result.outcome === 'goal') golsGb++;
      if (gb) desfechos.add(gb.result.outcome);
      if (resolveMoment({ ...base, seed }).outcome === 'goal') golsNormal++;
    }
    expect(golsGb).toBeGreaterThan(golsNormal);
    expect(golsGb / N).toBeLessThan(0.95);
    expect(desfechos.has('saved') || desfechos.has('out') || desfechos.has('post')).toBe(true);
  });

  it('mira pra fora continua pra fora mesmo de Gamebreaker', () => {
    let fora = 0;
    for (let i = 0; i < 200; i++) {
      const gb = resolveGamebreaker({ ...base, seed: `gb-fora-${i}`, aimX: 1.25, aimY: 1.1, power: 1.15, ousadiaBar: 100 });
      if (gb && gb.result.outcome !== 'goal') fora++;
    }
    expect(fora).toBeGreaterThan(100);
  });
});

describe('sprite reaproveitado', () => {
  it('corte usa extra Mixamo; cena de costas usa ação que existe de costas', () => {
    expect(ousadiaReplayAction('esquerda')).toBe('akka');
    expect(ousadiaReplayAction('chapeu')).toBe('bicicleta');
    expect(ousadiaReplayAction('gamebreaker')).toBe('bicicleta');
    expect(ousadiaSceneAction('direita')).toBe('truque');
    expect(ousadiaSceneAction('gamebreaker')).toBe('chute');
  });
});
