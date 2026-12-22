import { describe, expect, it } from 'vitest';
import {
  DEFAULT_KIT_COLOR,
  hslToRgb,
  kitPixelWeight,
  kitTintFor,
  parseHexColor,
  recolorKitPixel,
  recolorKitPixels,
  rgbToHsl,
} from '../playerSprite';

// Pixels reais amostrados do frame respiracao/chute do pacote 256.
const KIT_GREEN: [number, number, number] = [0x81, 0xb3, 0x89]; // miolo da camisa
const KIT_DARK: [number, number, number] = [0x3f, 0x7a, 0x4d]; // sombreado do calção
const SKIN: [number, number, number] = [0xe8, 0xa8, 0x7c];
const HAIR: [number, number, number] = [0xd8, 0xd2, 0xc4]; // platinado, quase acromático
const EYE_BLUE: [number, number, number] = [0x35, 0x47, 0x9e];
const SASH_GOLD: [number, number, number] = [0xe0, 0xb0, 0x5a];

// Paleta do AvatarCreatorModal.
const PALETTE = ['#16a34a', '#dc2626', '#2563eb', '#facc15', '#111827', '#f8fafc', '#9333ea', '#ea580c'];

describe('kitTintFor — quando NÃO repinta (golden intacto)', () => {
  it('sem cor, inválida ou verde padrão = identidade', () => {
    expect(kitTintFor(undefined)).toBeNull();
    expect(kitTintFor(null)).toBeNull();
    expect(kitTintFor('')).toBeNull();
    expect(kitTintFor('vermelho')).toBeNull();
    expect(kitTintFor('#12345')).toBeNull();
    expect(kitTintFor(DEFAULT_KIT_COLOR)).toBeNull();
    expect(kitTintFor('#22c55e')).toBeNull(); // outro verde perto do render
    expect(kitTintFor('#4ade80')).toBeNull();
  });

  it('cores da paleta fora do verde geram tint', () => {
    for (const c of PALETTE.slice(1)) expect(kitTintFor(c), c).not.toBeNull();
    expect(kitTintFor('#111827')?.achromatic).toBe(true);
    expect(kitTintFor('#f8fafc')?.achromatic).toBe(true);
    expect(kitTintFor('#dc2626')?.achromatic).toBe(false);
  });
});

describe('recolorKitPixel — só a faixa verde do kit muda', () => {
  it('pele, cabelo, olhos e faixa dourada intocados em toda a paleta', () => {
    for (const c of PALETTE) {
      const tint = kitTintFor(c);
      if (!tint) continue;
      for (const px of [SKIN, HAIR, EYE_BLUE, SASH_GOLD]) {
        expect(recolorKitPixel(...px, tint), `${c} em ${px}`).toEqual(px);
      }
    }
  });

  it('miolo da camisa assume o matiz escolhido', () => {
    const cases: Array<[string, number]> = [
      ['#dc2626', 0], ['#2563eb', 221], ['#facc15', 48], ['#9333ea', 271], ['#ea580c', 21],
    ];
    for (const [hex, expectedHue] of cases) {
      const tint = kitTintFor(hex)!;
      const out = recolorKitPixel(...KIT_GREEN, tint);
      const [hue, saturation] = rgbToHsl(...out);
      const dist = Math.abs(((hue - expectedHue + 540) % 360) - 180);
      expect(dist, hex).toBeLessThan(12);
      expect(saturation, hex).toBeGreaterThan(0.35); // não fica lavado
    }
  });

  it('preto escurece e branco clareia sem deixar verde', () => {
    const black = recolorKitPixel(...KIT_GREEN, kitTintFor('#111827')!);
    const [, blackSat, blackLight] = rgbToHsl(...black);
    expect(blackLight).toBeLessThan(0.22);
    expect(blackSat).toBeLessThan(0.12);

    const white = recolorKitPixel(...KIT_GREEN, kitTintFor('#f8fafc')!);
    const [, whiteSat, whiteLight] = rgbToHsl(...white);
    expect(whiteLight).toBeGreaterThan(0.8);
    expect(whiteSat).toBeLessThan(0.12);
  });

  it('sombreado preservado: pixel escuro do kit continua mais escuro que o claro', () => {
    for (const c of PALETTE.slice(1)) {
      const tint = kitTintFor(c)!;
      const light = rgbToHsl(...recolorKitPixel(...KIT_GREEN, tint))[2];
      const dark = rgbToHsl(...recolorKitPixel(...KIT_DARK, tint))[2];
      expect(dark, c).toBeLessThan(light);
    }
  });

  it('peso zero fora da faixa, um no miolo verde', () => {
    expect(kitPixelWeight(25, 0.5)).toBe(0); // pele/faixa
    expect(kitPixelWeight(212, 0.5)).toBe(0); // olhos
    expect(kitPixelWeight(125, 0.05)).toBeLessThan(0.2); // highlight quase branco
    expect(kitPixelWeight(122, 0.28)).toBe(1); // miolo da camisa
  });
});

describe('recolorKitPixels — buffer RGBA', () => {
  it('kit padrão/ausente não toca no buffer', () => {
    const data = new Uint8ClampedArray([...KIT_GREEN, 255, ...SKIN, 255]);
    const before = [...data];
    expect(recolorKitPixels(data, DEFAULT_KIT_COLOR)).toBe(false);
    expect(recolorKitPixels(data, undefined)).toBe(false);
    expect([...data]).toEqual(before);
  });

  it('recolore o kit, preserva pele e alfa, ignora transparente', () => {
    const data = new Uint8ClampedArray([
      ...KIT_GREEN, 255,
      ...SKIN, 200,
      ...KIT_GREEN, 0,
    ]);
    expect(recolorKitPixels(data, '#dc2626')).toBe(true);
    expect(rgbToHsl(data[0], data[1], data[2])[0]).toBeLessThan(12); // virou vermelho
    expect([data[4], data[5], data[6], data[7]]).toEqual([...SKIN, 200]);
    expect([data[8], data[9], data[10], data[11]]).toEqual([...KIT_GREEN, 0]);
  });
});

describe('parseHexColor / HSL round-trip', () => {
  it('aceita com e sem #', () => {
    expect(parseHexColor('#dc2626')).toEqual([220, 38, 38]);
    expect(parseHexColor('dc2626')).toEqual([220, 38, 38]);
    expect(parseHexColor('#fff')).toBeNull();
  });

  it('rgb->hsl->rgb volta (tolerância de arredondamento)', () => {
    for (const px of [KIT_GREEN, SKIN, EYE_BLUE, SASH_GOLD]) {
      const back = hslToRgb(...rgbToHsl(...px));
      back.forEach((v, i) => expect(Math.abs(v - px[i])).toBeLessThanOrEqual(1));
    }
  });
});
