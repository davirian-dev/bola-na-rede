import { describe, expect, it } from 'vitest';
import {
  decideQuickStart,
  isQuickPlaySearch,
  pickQuickStartClubId,
  QUICK_PLAY_PATH,
} from '../quickStart';
import type { Club } from '@/types/game';

function club(id: string, division: Club['division']): Club {
  return { id, division } as Club;
}

describe('decideQuickStart', () => {
  it('preserva carreira de jogador existente (só continua, nunca recria)', () => {
    const decision = decideQuickStart({
      playerProfile: { id: 'player-user-1' },
      clubs: { d1: club('d1', 'D') },
    });
    expect(decision).toEqual({ action: 'continue' });
  });

  it('preserva carreira de treinador existente', () => {
    const decision = decideQuickStart({ managerProfile: { id: 'manager-1' }, clubs: {} });
    expect(decision).toEqual({ action: 'continue' });
  });

  it('sem save, cria carreira rápida padrão em clube da Série D', () => {
    const decision = decideQuickStart({
      clubs: { a1: club('a1', 'A'), d1: club('d1', 'D'), d2: club('d2', 'D') },
    });
    expect(decision.action).toBe('create');
    if (decision.action !== 'create') throw new Error('esperava create');
    expect(decision.params.clubId).toBe('d1');
    expect(decision.params.age).toBe(17);
    expect(decision.params.position).toBe('ATA');
    expect(decision.params.name.trim()).not.toBe('');
  });

  it('sem Série D na base, usa o primeiro clube disponível', () => {
    const decision = decideQuickStart({ clubs: { a1: club('a1', 'A') } });
    if (decision.action !== 'create') throw new Error('esperava create');
    expect(decision.params.clubId).toBe('a1');
  });

  it('base vazia usa o fallback histórico do /new-career', () => {
    expect(pickQuickStartClubId({})).toBe('agu_mar');
    expect(pickQuickStartClubId(undefined)).toBe('agu_mar');
    expect(pickQuickStartClubId(null)).toBe('agu_mar');
  });
});

describe('isQuickPlaySearch', () => {
  it('reconhece o link de reel /?play=1', () => {
    expect(isQuickPlaySearch('?play=1')).toBe(true);
    expect(isQuickPlaySearch('play=1&utm_source=reel')).toBe(true);
    expect(isQuickPlaySearch(new URLSearchParams('play=true'))).toBe(true);
    expect(isQuickPlaySearch('?play')).toBe(true);
  });

  it('ignora home normal e play desligado', () => {
    expect(isQuickPlaySearch('')).toBe(false);
    expect(isQuickPlaySearch('?utm_source=reel')).toBe(false);
    expect(isQuickPlaySearch('?play=0')).toBe(false);
    expect(isQuickPlaySearch('?play=nao')).toBe(false);
  });

  it('rota curta divulgável é /jogar', () => {
    expect(QUICK_PLAY_PATH).toBe('/jogar');
  });
});
