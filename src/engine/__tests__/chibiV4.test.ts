import { describe, expect, it } from 'vitest';
import { CHIBI_ACTIONS, chibiFrame, chibiFramePath, chibiPackForQuality, chibiPreviewFrame } from '../chibiV4';

describe('chibi v4 — pacote por qualidade', () => {
  it('Básico não baixa nada; Equilibrado 256; Alto/Ultra 384', () => {
    expect(chibiPackForQuality('basico')).toBeNull();
    expect(chibiPackForQuality('equilibrado')).toBe('256');
    expect(chibiPackForQuality('alto')).toBe('384');
    expect(chibiPackForQuality('ultra')).toBe('384');
  });
  it('caminho do frame com índice circular', () => {
    expect(chibiFramePath('256', 'corrida', 3)).toBe('/chibi/256/corrida_3.webp');
    expect(chibiFramePath('384', 'truque', 8)).toBe('/chibi/384/truque_0.webp');
    expect(chibiFramePath('384', 'chute', -1)).toBe('/chibi/384/chute_7.webp');
  });
  it('estado escolhe ação; índice sempre 0–7', () => {
    expect(chibiFrame(0, { celebrating: true }).action).toBe('comemoracao');
    expect(chibiFrame(0, { balancing: true }).action).toBe('equilibrio');
    expect(chibiFrame(0, { tricking: true }).action).toBe('truque');
    expect(chibiFrame(0, { shooting: true }).action).toBe('chute');
    expect(chibiFrame(0, {}).action).toBe('corrida');
    for (const action of CHIBI_ACTIONS) expect(action.length).toBeGreaterThan(0);
    for (let t = 0; t < 100000; t += 137) {
      const f = chibiFrame(t, {}, 1.7);
      expect(f.index).toBeGreaterThanOrEqual(0);
      expect(f.index).toBeLessThan(8);
    }
  });
  it('prévia respira e pisca', () => {
    const seen = new Set<string>();
    for (let t = 0; t < 160 * 24; t += 160) seen.add(chibiPreviewFrame(t).action);
    expect(seen.has('respiracao')).toBe(true);
    expect(seen.has('piscar')).toBe(true);
  });
});
