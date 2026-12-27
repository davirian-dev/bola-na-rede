import { describe, expect, it } from 'vitest';
import { chibi3dState, chibiAgePhase, chibiMoveForAction, shouldLoadChibi3d } from '@/engine/chibiAge';

describe('envelhecimento do chibi 3D', () => {
  it('mapeia idade da carreira pras 6 fases', () => {
    expect(chibiAgePhase(10)).toBe('crianca');
    expect(chibiAgePhase(16)).toBe('base');
    expect(chibiAgePhase(21)).toBe('adulto');
    expect(chibiAgePhase(28)).toBe('auge');
    expect(chibiAgePhase(35)).toBe('veterano');
    expect(chibiAgePhase(40)).toBe('lenda');
    expect(chibiAgePhase(undefined)).toBe('adulto');
  });

  it('Básico não baixa o pacote 3D', () => {
    expect(shouldLoadChibi3d('basico')).toBe(false);
    expect(shouldLoadChibi3d('equilibrado')).toBe(true);
    expect(shouldLoadChibi3d('alto')).toBe(true);
    expect(shouldLoadChibi3d('ultra')).toBe(true);
  });

  it('personalização salva vira estado do boneco', () => {
    const state = chibi3dState({
      skinTone: '#8d5524', hairStyle: 'dreads', hairColor: '#2563eb',
      facialHair: 'beard', clothingStyle: 'jersey', jerseyNumber: 7,
      chibiHair: 'moicano', tattoo: false, kitColor: '#dc2626',
    }, { age: 35, name: 'Marina', scene: 'apresentacao' });
    expect(state).toMatchObject({
      age: 'veterano', hair: 'moicano', beard: 'cheia', tattoo: false,
      kit: '#dc2626', number: '7', scene: 'apresentacao',
    });
  });
});

describe('boneco personalizado unificado (sem sprite genérico no DOM)', () => {
  it('ação antiga mapeia pra movimento 3D existente', () => {
    expect(chibiMoveForAction('embaixadinha')).toBe('embaixadinha');
    expect(chibiMoveForAction('equilibrio')).toBe('dominio');
    expect(chibiMoveForAction('chute')).toBe('chuteforte');
    expect(chibiMoveForAction('truque')).toBe('drible');
    expect(chibiMoveForAction('desconhecida')).toBe('');
    expect(chibiMoveForAction(undefined)).toBe('');
  });
});
