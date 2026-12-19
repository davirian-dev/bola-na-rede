import { describe, expect, it } from 'vitest';
import { dailyObjective, dayKey, nextReturnLoop } from '../returnLoop';

describe('voltar amanhã: sequência de dias', () => {
  it('primeira visita começa em 1', () => {
    expect(nextReturnLoop(null, new Date(2026, 11, 18, 21, 0))).toEqual({ day: '2026-12-18', streak: 1 });
  });

  it('mesmo dia não soma de novo', () => {
    expect(nextReturnLoop({ day: '2026-12-18', streak: 3 }, new Date(2026, 11, 18, 23, 59)))
      .toEqual({ day: '2026-12-18', streak: 3 });
  });

  it('dia seguinte soma; faltar um dia recomeça', () => {
    expect(nextReturnLoop({ day: '2026-12-18', streak: 3 }, new Date(2026, 11, 19, 8, 0)).streak).toBe(4);
    expect(nextReturnLoop({ day: '2026-12-18', streak: 3 }, new Date(2026, 11, 20, 8, 0)).streak).toBe(1);
  });

  it('dayKey usa o dia local', () => {
    expect(dayKey(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05');
  });
});

describe('voltar amanhã: objetivo curto verdadeiro', () => {
  it('com jogo na semana, objetivo é a rodada', () => {
    expect(dailyObjective({ hasMatchThisWeek: true, opponentName: 'Tombense', currentWeek: 3 }))
      .toContain('Tombense');
  });

  it('folga com treino disponível manda treinar; sem treino, preparar', () => {
    expect(dailyObjective({ hasMatchThisWeek: false, currentWeek: 3, trainingGainsLeft: 2 })).toContain('treina');
    expect(dailyObjective({ hasMatchThisWeek: false, currentWeek: 3, trainingGainsLeft: 0 })).toContain('folga');
  });

  it('aposentado e fim de temporada têm objetivo próprio', () => {
    expect(dailyObjective({ hasMatchThisWeek: false, currentWeek: 3, retired: true })).toContain('legado');
    expect(dailyObjective({ hasMatchThisWeek: false, currentWeek: 49 })).toContain('temporada');
  });
});
