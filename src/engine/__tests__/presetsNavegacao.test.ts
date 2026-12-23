import { describe, expect, it } from 'vitest';
import { NAV_ITEMS, PORTAS, PRESETS, buscarItens, itensDaPorta, itensDoPreset, resolveNavPreset } from '../presetsNavegacao';

describe('presets de navegação', () => {
  it('essencial é curto: continuar + altinha + desafio do dia', () => {
    expect(itensDoPreset('essencial').map((i) => i.id)).toEqual(['continuar', 'altinha', 'desafios']);
  });
  it('nenhuma função some: completo cobre todos os itens e toda porta tem item', () => {
    expect(itensDoPreset('completo')).toHaveLength(NAV_ITEMS.length);
    for (const p of PORTAS) expect(itensDaPorta(p.id).length).toBeGreaterThan(0);
    const cobertos = new Set(PORTAS.flatMap((p) => itensDaPorta(p.id).map((i) => i.id)));
    expect(cobertos.size).toBe(NAV_ITEMS.length);
  });
  it('presets por objetivo existem e apontam pra itens reais', () => {
    expect(PRESETS.map((p) => p.id)).toEqual(['essencial', 'carreira', 'rapido', 'tecnico', 'amigos', 'completo']);
    for (const p of PRESETS) for (const i of itensDoPreset(p.id)) expect(i.href.startsWith('/')).toBe(true);
    expect(itensDoPreset('amigos').map((i) => i.id)).toContain('arena');
    expect(itensDoPreset('tecnico').map((i) => i.id)).toContain('elenco');
  });
  it('busca acha por nome e sinônimo, com ou sem acento', () => {
    expect(buscarItens('altinha').map((i) => i.id)).toContain('altinha');
    expect(buscarItens('tecnico').map((i) => i.id)).toContain('elenco');
    expect(buscarItens('').length).toBe(NAV_ITEMS.length);
    expect(buscarItens('xyzzy')).toHaveLength(0);
  });
  it('save antigo/inválido cai no essencial', () => {
    expect(resolveNavPreset(undefined)).toBe('essencial');
    expect(resolveNavPreset('lixo')).toBe('essencial');
    expect(resolveNavPreset('amigos')).toBe('amigos');
  });
});
