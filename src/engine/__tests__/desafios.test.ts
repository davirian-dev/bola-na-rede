import { describe, expect, it } from 'vitest';
import {
  DESAFIO_SCENARIOS, dailyDesafio, evaluateDesafio, parseDesafioSave, playDesafioMatch,
  type DesafioMatchResult,
} from '../desafios';

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

describe('desafios jogáveis', () => {
  it('pool de 20 cenários únicos com metas alcançáveis', () => {
    expect(DESAFIO_SCENARIOS).toHaveLength(20);
    expect(new Set(DESAFIO_SCENARIOS.map((s) => s.id)).size).toBe(20);
    for (const sc of DESAFIO_SCENARIOS) {
      expect(sc.matches).toBeGreaterThanOrEqual(2);
      if (sc.kind === 'pontos') expect(sc.target).toBeLessThanOrEqual(sc.matches * 3);
      if (sc.kind === 'invicto') expect(sc.target).toBe(sc.matches);
    }
  });

  it('postura muda o jogo: atacar marca e sofre mais que defender', () => {
    const sc = DESAFIO_SCENARIOS[0];
    const run = (posture: 'atacar' | 'defender') => {
      const rng = seeded(42);
      let gf = 0; let ga = 0;
      for (let i = 0; i < 4000; i += 1) { const r = playDesafioMatch(sc, posture, rng); gf += r.goalsFor; ga += r.goalsAgainst; }
      return { gf: gf / 4000, ga: ga / 4000 };
    };
    const atk = run('atacar'); const def = run('defender');
    expect(atk.gf).toBeGreaterThan(def.gf + 0.4);
    expect(atk.ga).toBeGreaterThan(def.ga + 0.3);
  });

  it('missão se ganha e se perde de verdade (nem sempre, nem nunca)', () => {
    for (const sc of DESAFIO_SCENARIOS) {
      let wins = 0;
      const rng = seeded(sc.id.length * 977 + sc.target);
      for (let t = 0; t < 300; t += 1) {
        const results: DesafioMatchResult[] = [];
        for (let m = 0; m < sc.matches; m += 1) {
          results.push(playDesafioMatch(sc, sc.kind === 'invicto' ? 'defender' : 'atacar', rng, 78));
        }
        if (evaluateDesafio(sc, results).won) wins += 1;
      }
      expect(wins, sc.id).toBeGreaterThan(5);
      expect(wins, sc.id).toBeLessThan(295);
    }
  });

  it('desafio do dia é estável na data e gira entre dias', () => {
    expect(dailyDesafio('2026-12-19').id).toBe(dailyDesafio('2026-12-19').id);
    const ids = new Set(Array.from({ length: 30 }, (_, i) => dailyDesafio(`2026-12-${i + 1}`).id));
    expect(ids.size).toBeGreaterThan(8);
  });

  it('save corrompido não quebra e id desconhecido é descartado', () => {
    expect(parseDesafioSave('lixo').completed).toEqual([]);
    expect(parseDesafioSave(JSON.stringify({ completed: ['degola-serie-a', 'inventado'], points: 120 })).completed).toEqual(['degola-serie-a']);
  });
});
