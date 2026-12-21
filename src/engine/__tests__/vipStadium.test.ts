import { describe, expect, it } from 'vitest';
import { resolvePreferredFoot, resolveVipStadium } from '../vipStadium';

describe('gramado/clima VIP (gate no consumo)', () => {
  it('PRO usa a escolha salva', () => {
    const vip = resolveVipStadium('pro', 'varzea', 'rainy');
    expect(vip.pattern).toBe('varzea');
    expect(vip.weather).toBe('rainy');
    expect(vip.base).not.toBe(resolveVipStadium('pro', 'striped', 'sunny').base);
  });

  it('free com valor forjado no save cai no padrão', () => {
    const free = resolveVipStadium('free', 'futuristic', 'snowy');
    expect(free.pattern).toBe('striped');
    expect(free.weather).toBe('sunny');
  });

  it('valor inválido/ausente não quebra nem libera', () => {
    expect(resolveVipStadium('pro', 'neon-x', 42).pattern).toBe('striped');
    expect(resolveVipStadium('pro', undefined, null).weather).toBe('sunny');
  });
});

describe('ambidestro PRO (gate na store)', () => {
  it('free rebaixado depois de selecionar não cria ambidestro', () => {
    expect(resolvePreferredFoot('free', 'both')).toBe('right');
  });
  it('PRO mantém ambidestro e free mantém destro/canhoto', () => {
    expect(resolvePreferredFoot('pro', 'both')).toBe('both');
    expect(resolvePreferredFoot('free', 'left')).toBe('left');
    expect(resolvePreferredFoot('free', 'right')).toBe('right');
  });
});
