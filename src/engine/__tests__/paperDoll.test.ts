import { describe, expect, it } from 'vitest';
import { DEFAULT_CUSTOMIZATION } from '../freestyle';
import {
  breathLiftAt, eyesClosedAt, multiplyTint, paperDollLayers, paperDollState,
  paperDollStateJson, parsePaperDollState,
} from '../paperDoll';

describe('paper-doll 512x1024', () => {
  it('estado JSON ida e volta + cache key estável', () => {
    const state = paperDollState({ ...DEFAULT_CUSTOMIZATION, hairStyle: 'platinado', tattoo: 'estrela' });
    expect(state.hairColor).toBe('#e8c97a'); // loiro, não cinza
    const json = paperDollStateJson(state);
    expect(parsePaperDollState(json)).toEqual(state);
    expect(paperDollStateJson(parsePaperDollState(json)!)).toBe(json);
    expect(parsePaperDollState('lixo')).toBeNull();
    expect(parsePaperDollState(null)).toBeNull();
  });

  it('camadas alinhadas na ordem, tattoo multiply+alpha, raiz sem tint', () => {
    const state = paperDollState({ ...DEFAULT_CUSTOMIZATION, hairStyle: 'platinado', tattoo: 'tribal original', beardStyle: 'cheia' });
    const layers = paperDollLayers(state, false);
    expect(layers[0].part).toBe('skin');
    const tattoo = layers.find((l) => l.part.startsWith('tattoo-'));
    expect(tattoo?.mode).toBe('multiply');
    expect(tattoo?.alpha).toBe(0.85);
    const root = layers.find((l) => l.part === 'hair-platinado-root');
    expect(root?.tint).toBeNull();
    expect(layers[layers.length - 1].part).toBe('hair-platinado');
    expect(layers.some((l) => l.part === 'eyes-open')).toBe(true);
    expect(paperDollLayers(state, true).some((l) => l.part === 'eyes-closed')).toBe(true);
  });

  it('multiply tint preserva sombra (cinza menor = cor mais escura)', () => {
    const light = multiplyTint(246, [22, 163, 74]);
    const shadow = multiplyTint(150, [22, 163, 74]);
    expect(light[1]).toBeGreaterThan(shadow[1]);
    expect(multiplyTint(255, [22, 163, 74])).toEqual([22, 163, 74]);
    expect(multiplyTint(0, [22, 163, 74])).toEqual([0, 0, 0]);
  });

  it('piscar e respiração determinísticos', () => {
    expect(eyesClosedAt(0)).toBe(true);
    expect(eyesClosedAt(1000)).toBe(false);
    expect(eyesClosedAt(3600)).toBe(true);
    expect(breathLiftAt(0)).toBeCloseTo(0);
    expect(breathLiftAt(1700)).toBeCloseTo(3);
    expect(breathLiftAt(3400)).toBeCloseTo(0);
  });
});
